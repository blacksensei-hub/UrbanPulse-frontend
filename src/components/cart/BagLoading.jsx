import { Skeleton } from '../ui/index.jsx';

// What stands in for the bag while it's on its way.

/** One line of it. */
export function LineLoading() {
  return (
    <div className="flex gap-4">
      <Skeleton className="h-24 w-20 shrink-0 sm:h-28 sm:w-24" />
      <div className="flex-1 space-y-3 pt-1">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-1/4" />
        <Skeleton className="h-10 w-28" />
      </div>
    </div>
  );
}

/** The order summary, before there's anything to add up. */
export function SummaryLoading() {
  return (
    <div className="self-start rounded-xl border border-border bg-surface p-6">
      <h2 className="font-display text-lg font-semibold">Order summary</h2>
      <div className="mt-6 space-y-4">
        <Skeleton className="h-4" />
        <Skeleton className="h-4" />
        <Skeleton className="h-4" />
        <Skeleton className="h-6" />
      </div>
    </div>
  );
}
