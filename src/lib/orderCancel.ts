import { ordersService } from "@/services/orders.service";
import { getApiErrorMessage } from "@/lib/apiError";
import { toast } from "sonner";
import type { OrderResponse } from "@/types";

type CancelOptions = {
  isOnline: boolean;
  /** Paid/checked-out order: the backend requires a Manager/Admin override. */
  isCheckedOut: boolean;
  isManager: boolean;
};

/**
 * Confirms and cancels an order with consistent messaging. Returns true when
 * the order was cancelled, so the caller can refresh its lists.
 */
export async function confirmAndCancelOrder(
  order: OrderResponse,
  opts: CancelOptions,
): Promise<boolean> {
  if (!opts.isOnline) {
    toast.error("This action needs an internet connection.");
    return false;
  }
  if (opts.isCheckedOut && !opts.isManager) {
    toast.error(
      "Only a Manager or Admin can cancel a paid or checked-out order.",
    );
    return false;
  }

  const confirmed = confirm(
    opts.isCheckedOut
      ? `Void order ${order.orderNumber} (₱${(order.total || 0).toFixed(2)})? Deducted stock will be restored; any payment already collected must be refunded manually.`
      : `Cancel order ${order.orderNumber}?`,
  );
  if (!confirmed) return false;

  try {
    await ordersService.cancelOrder(order.id);
    toast.success(opts.isCheckedOut ? "Order voided." : "Order cancelled.");
    return true;
  } catch (err) {
    toast.error(getApiErrorMessage(err, "Failed to cancel order."));
    return false;
  }
}
