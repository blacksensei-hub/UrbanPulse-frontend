// The most of one size that fits in the bag. The API stops there too.
const MOST = 99;

/**
 * How many of a line there can be: as many as are in stock. A pre-order is sold
 * before it's in stock, so for one of those it's as many as fit.
 */
export const mostOf = ({ is_preorder: preorder, stock }) => (preorder ? MOST : Math.min(stock, MOST));

/**
 * The quantity that pressing − or + leads to. Fewer is always possible: with 3
 * in the bag and 1 in stock, − goes to 2. An order the customer hasn't paid yet
 * may be holding the others for them.
 */
export const allowedQuantity = (item, wanted, floor) =>
  Math.max(floor, Math.min(wanted, Math.max(mostOf(item), item.quantity)));
