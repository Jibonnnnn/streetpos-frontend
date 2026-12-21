import { ordersService } from "@/services/orders.service";
import {
  getQueuedOrders,
  removeQueuedOrder,
  updateQueuedOrder,
} from "./orderQueue";
import type { QueuedOrder } from "./db";

export type SyncResult = {
  synced: number;
  failed: number;
  remaining: number;
  errors: { id: string; localOrderNumber: string; message: string }[];
};

let syncInFlight: Promise<SyncResult> | null = null;

function isNetworkError(err: unknown): boolean {
  const e = err as { code?: string; message?: string; response?: unknown };
  if (!e) return true;
  if (e.code === "ERR_NETWORK" || e.code === "ECONNABORTED") return true;
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  if (e.response === undefined && e.message) return true;
  return false;
}

function errorMessage(err: unknown): string {
  const e = err as {
    response?: { data?: { message?: string; title?: string } };
    message?: string;
  };
  return (
    e?.response?.data?.message ||
    e?.response?.data?.title ||
    e?.message ||
    "Unknown sync error"
  );
}

function isClientError(err: unknown): boolean {
  const status = (err as { response?: { status?: number } })?.response?.status;
  return typeof status === "number" && status >= 400 && status < 500;
}

/**
 * The server rejected checkout because this order was already checked out
 * (e.g. the previous attempt committed but its response was lost). The queued
 * sale already exists server-side, so retrying can never succeed — treat it
 * as synced instead of a permanently failing row (BUG-03).
 *
 * Deliberately matches ONLY the checked-out message: "already been
 * finalized" also covers cancelled orders, which must stay visible as
 * failures rather than being silently deleted.
 */
function wasAlreadyCheckedOut(err: unknown): boolean {
  if (!isClientError(err)) return false;
  return errorMessage(err).toLowerCase().includes("already been checked out");
}

async function markSynced(q: QueuedOrder): Promise<void> {
  await updateQueuedOrder(q.id, { status: "synced", lastError: undefined });
  await removeQueuedOrder(q.id);
}

async function syncOne(q: QueuedOrder): Promise<"synced" | "failed" | "retry"> {
  await updateQueuedOrder(q.id, {
    status: "syncing",
    attempts: q.attempts + 1,
    lastAttemptAt: new Date().toISOString(),
  });

  let serverOrderId = q.serverOrderId;

  try {
    if (!serverOrderId) {
      // Idempotency key on EVERY retry: the queue record id is stable, and
      // older records (queued before clientOrderId existed) fall back to it.
      const createRes = await ordersService.createOrder({
        ...q.orderPayload,
        clientOrderId: q.orderPayload.clientOrderId ?? q.id,
      });
      const data = createRes.data as { id?: number; orderNumber?: string };
      if (!data?.id) throw new Error("Server did not return an order id");
      serverOrderId = data.id;
      await updateQueuedOrder(q.id, {
        serverOrderId,
        serverOrderNumber: data.orderNumber,
      });
    }

    await ordersService.checkoutOrder({
      orderId: serverOrderId,
      paymentMethod: q.checkoutPayload.paymentMethod,
      amountTendered: q.checkoutPayload.amountTendered,
      transactionId: q.checkoutPayload.transactionId,
      notes: q.checkoutPayload.notes ?? "",
      promotionId: q.checkoutPayload.promotionId ?? undefined,
      customerName: q.checkoutPayload.customerName,
    });

    await markSynced(q);
    return "synced";
  } catch (err) {
    if (isNetworkError(err)) {
      await updateQueuedOrder(q.id, {
        status: "pending",
        lastError: "Network error — will retry when online",
      });
      return "retry";
    }
    if (wasAlreadyCheckedOut(err)) {
      // Server already has this sale: drop the queue row, don't retry-loop.
      await markSynced(q);
      return "synced";
    }
    if (isClientError(err)) {
      await updateQueuedOrder(q.id, {
        status: "failed",
        lastError: errorMessage(err),
      });
      return "failed";
    }
    await updateQueuedOrder(q.id, {
      status: "pending",
      lastError: errorMessage(err),
    });
    return "retry";
  }
}

export async function syncOfflineOrderQueue(): Promise<SyncResult> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    const remaining = (await getQueuedOrders()).filter(
      (q) => q.status !== "synced",
    ).length;
    return { synced: 0, failed: 0, remaining, errors: [] };
  }

  if (syncInFlight) return syncInFlight;

  syncInFlight = (async () => {
    const result: SyncResult = {
      synced: 0,
      failed: 0,
      remaining: 0,
      errors: [],
    };

    const queue = (await getQueuedOrders()).filter(
      (q) =>
        q.status === "pending" ||
        q.status === "failed" ||
        q.status === "syncing",
    );

    for (const q of queue) {
      if (typeof navigator !== "undefined" && !navigator.onLine) break;
      const outcome = await syncOne(q);
      if (outcome === "synced") result.synced += 1;
      else if (outcome === "failed") {
        result.failed += 1;
        const fresh = await getQueuedOrders();
        const row = fresh.find((x) => x.id === q.id);
        result.errors.push({
          id: q.id,
          localOrderNumber: q.localOrderNumber,
          message: row?.lastError || "Failed",
        });
      }
    }

    result.remaining = (await getQueuedOrders()).filter(
      (q) => q.status !== "synced",
    ).length;
    return result;
  })().finally(() => {
    syncInFlight = null;
  });

  return syncInFlight;
}