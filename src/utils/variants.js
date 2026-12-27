import { forSale } from './preorder.js';

// A product's variants are its sizes in each of its colours, with their own
// stock. A colour may not come in every size.

const namesOf = (product, kind) => [...new Set(product.variants.map((v) => v[kind]).filter(Boolean))];

/** A product's colours and sizes, in the order they're shown. */
export const colorsOf = (product) => namesOf(product, 'color');
export const sizesOf = (product) => namesOf(product, 'size');

/** Whether any of it can be bought. */
export const sellsAny = (product) => product.variants.some((v) => forSale(product, v) > 0);

/** Whether a colour can be bought in any size. */
export const sellsColor = (product, color) =>
  product.variants.some((v) => v.color === color && forSale(product, v) > 0);

/**
 * What a product opens on: the first colour that can be bought, in the first
 * size that can. If it's all sold out, its first colour and size.
 */
export function openingVariant(product) {
  const colors = colorsOf(product);
  const sizes = sizesOf(product);
  const shown = [...product.variants].sort((a, b) => (
    colors.indexOf(a.color) - colors.indexOf(b.color) || sizes.indexOf(a.size) - sizes.indexOf(b.size)
  ));
  return shown.find((v) => forSale(product, v) > 0) ?? shown[0];
}
