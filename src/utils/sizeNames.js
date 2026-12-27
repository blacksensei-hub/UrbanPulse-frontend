// Sizes and colours are typed by hand. The store saves new ones in one spelling
// (src/utils/sizeNames.js in the back end), but older ones are as they were typed.

/** A size or colour without what doesn't count: "xl " and "XL" are the same one. */
export const nameKey = (name) => String(name ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

/** Whether two sizes, or two colours, are the same one. */
export const sameName = (a, b) => nameKey(a) === nameKey(b);

/** What a filter offers. What's chosen stays there, so that it can be taken off again. */
export const withChosen = (names, chosen) => (
  !nameKey(chosen) || names.some((name) => sameName(name, chosen)) ? names : [...names, chosen]
);
