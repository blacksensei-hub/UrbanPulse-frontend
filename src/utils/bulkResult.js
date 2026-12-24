import toast from 'react-hot-toast';

// How a bulk action went: how many rows changed, and which were left alone and
// why, a line each. Either part is empty when there's nothing to say. `nameOf`
// turns a row's id into what the admin knows it by, such as an order number.
export function bulkSummary(label, { succeeded, failed }, nameOf) {
  const reasons = failed
    .slice(0, 3)
    .map(({ id, reason }) => [nameOf(id), reason].filter(Boolean).join(': '));
  if (failed.length > 3) reasons.push(`and ${failed.length - 3} more`);
  return {
    done: succeeded.length ? `${label}: ${succeeded.length} succeeded` : '',
    left: failed.length ? [`${label}: ${failed.length} failed`, ...reasons].join('\n') : '',
  };
}

export function showBulkResult(label, result, nameOf) {
  const { done, left } = bulkSummary(label, result, nameOf);
  if (done) toast.success(done);
  if (left) toast.error(left, { duration: 8000, style: { whiteSpace: 'pre-line' } });
}
