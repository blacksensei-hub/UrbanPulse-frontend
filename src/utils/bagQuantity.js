/**
 * The quantity that pressing − or + leads to. More only if it's in stock, but
 * fewer is always possible: with 3 in the bag and 1 in stock, − goes to 2. An
 * order the customer hasn't paid yet may be holding the others for them.
 */
export const allowedQuantity = (item, wanted, floor) =>
  Math.max(floor, Math.min(wanted, Math.max(item.stock, item.quantity)));
