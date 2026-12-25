import { mostOf } from './bagQuantity.js';

// A pre-order is sold before it's in stock: every size and colour of it, until
// the product's own limit is reached. The API counts the same way.

/** How many more can be ordered ahead, or null if there's no limit. */
export const spotsLeft = ({ preorder_limit: limit, preorder_count: taken }) =>
  (limit === null || limit === undefined ? null : Math.max(0, Number(limit) - Number(taken ?? 0)));

/** How many of a size can be bought now. 0 is sold out, or a size that isn't made. */
export function forSale(product, variant) {
  if (!variant) return 0;
  const most = Math.max(0, mostOf({ is_preorder: product.is_preorder, stock: variant.stock }));
  return product.is_preorder ? Math.min(most, spotsLeft(product) ?? most) : most;
}
