// The order last placed from this browser's bag, for as long as it isn't paid.
// If its customer comes back to the checkout, the next order takes its place:
// the API is told its id, and decides whether that's still possible.
const KEY = 'urbanpulse-unpaid-order';

export const unpaidOrderId = () => {
  try { return Number(localStorage.getItem(KEY)) || undefined; } catch { return undefined; }
};

export const rememberUnpaidOrder = (id) => {
  try { localStorage.setItem(KEY, id); } catch { /* the API releases it after 2 hours */ }
};

// Once it's paid (`id`), or another order has taken its place.
export const forgetUnpaidOrder = (id = unpaidOrderId()) => {
  try { if (Number(id) === unpaidOrderId()) localStorage.removeItem(KEY); } catch { /* as above */ }
};

const same = (a, b) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();

/** Which of the customer's saved addresses an order goes to: placing it saved the address. */
export const savedAddressOf = ({ shipping_address: to }, addresses) =>
  addresses.find((a) => same(a.line1, to.line1) && same(a.city, to.city) && same(a.phone, to.phone));

/**
 * The store credit and points a customer can use, from their balances and their
 * last order. What that one holds counts too while it isn't paid, since they
 * get it back as soon as they order something else.
 */
export function creditAndPoints({ credit, points }, order) {
  const held = order.status === 'pending' ? order : {};
  return {
    credit: Number(credit ?? 0) + Number(held.store_credit_used_ghs ?? 0),
    points: Number(points ?? 0) + Number(held.loyalty?.points_redeemed ?? 0),
  };
}
