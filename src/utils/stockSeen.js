// The store goes on selling while a product's form is open. So each size keeps
// the stock the form was given (`stock_seen`), and a save sends it along: the
// store leaves a number nobody touched as it is, and refuses one typed over a
// number that has changed since.
export const withStockSeen = (variants) => variants.map((v) => ({ ...v, stock_seen: v.stock }));

const sizeName = (v) => [v.size, v.color].filter(Boolean).join(' / ') || v.sku || `#${v.id}`;

// After a refusal: the form's sizes and what to tell the admin. `stockNow` is
// each size's stock in the store, and what was typed counts from there: 15 typed
// over 10 is 5 more, so 11 when 6 are left. A 0 means no more to sell, so it stays.
export function recountStock(variants, stockNow) {
  const notes = [];
  const recounted = variants.map((v) => {
    const now = stockNow[v.id];
    if (now === undefined) return v;
    const typed = Number(v.stock) || 0;
    if (typed === v.stock_seen) return { ...v, stock: now, stock_seen: now };
    const stock = typed === 0 || typed === now ? typed : Math.max(0, now + typed - v.stock_seen);
    if (stock !== typed) notes.push(`${sizeName(v)} went from ${v.stock_seen} to ${now}, so your ${typed} is now ${stock}.`);
    return { ...v, stock, stock_seen: now };
  });
  return {
    variants: recounted,
    message: ['The stock changed while you were editing, so nothing was saved yet.', ...notes, 'Check it and save again.'].join(' '),
  };
}
