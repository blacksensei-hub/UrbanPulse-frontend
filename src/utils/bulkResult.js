import toast from 'react-hot-toast';

// What there is to say about the first few rows, a line each. `nameOf` turns a
// row's id into what the admin knows it by, such as an order number.
function about(rows, nameOf) {
  const lines = rows
    .slice(0, 3)
    .map(({ id, reason, message }) => [nameOf(id), reason ?? message].filter(Boolean).join(': '));
  if (rows.length > 3) lines.push(`and ${rows.length - 3} more`);
  return lines;
}

// How a bulk action went: how many rows changed as asked, which were changed in
// another way (the server's `warnings`: a product with orders is deactivated, not
// deleted), and which were left alone and why. A part with nothing to say is empty.
export function bulkSummary(label, { succeeded, failed, warnings = [] }, nameOf) {
  const asAsked = succeeded.length - warnings.length;
  return {
    done: asAsked ? `${label}: ${asAsked} succeeded` : '',
    instead: about(warnings, nameOf).join('\n'),
    left: failed.length ? [`${label}: ${failed.length} failed`, ...about(failed, nameOf)].join('\n') : '',
  };
}

export function showBulkResult(label, result, nameOf) {
  const { done, instead, left } = bulkSummary(label, result, nameOf);
  const long = { duration: 8000, style: { whiteSpace: 'pre-line' } };
  if (done) toast.success(done);
  if (instead) toast(instead, { icon: '⚠️', ...long });
  if (left) toast.error(left, long);
}
