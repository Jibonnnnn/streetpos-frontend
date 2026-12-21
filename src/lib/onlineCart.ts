/**
 * The landing page's customer cart lives inside OnlineOrderSection and is
 * persisted to localStorage. The header needs to show its count and open it,
 * so both sides communicate through these tiny helpers instead of each
 * keeping separate state (the header used to read the POS cart, which is
 * always empty for a customer - "cart shows empty orders" bug).
 */

export const ONLINE_CART_KEY = "streetpos_online_cart";
export const ONLINE_CART_CHANGED_EVENT = "streetpos:online-cart-changed";
export const OPEN_ONLINE_CART_EVENT = "streetpos:open-online-cart";

type OnlineCartLike = { quantity?: number };

export function readOnlineCartQuantity(): number {
  try {
    const raw = localStorage.getItem(ONLINE_CART_KEY);
    if (!raw) return 0;
    const items = JSON.parse(raw) as OnlineCartLike[];
    if (!Array.isArray(items)) return 0;
    return items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  } catch {
    return 0;
  }
}

/** Called by the cart owner after persisting, so the header badge updates. */
export function notifyOnlineCartChanged() {
  window.dispatchEvent(new Event(ONLINE_CART_CHANGED_EVENT));
}

/** Ask the online order section to open its cart drawer. */
export function requestOpenOnlineCart() {
  window.dispatchEvent(new Event(OPEN_ONLINE_CART_EVENT));
}
