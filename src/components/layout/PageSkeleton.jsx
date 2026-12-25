// What's in a page's place while its code loads.
//
// Each layout has a <Suspense> of its own around its page, so that only the page
// waits. When the whole frame waited, a panel that was just closing (the bag
// after "Checkout", the phone's menu after a link) was hidden halfway, came back
// with the new page and stayed open on top of it.
export default function PageSkeleton() {
  return (
    <div className="container-site space-y-4 py-10">
      <div className="skeleton h-8 w-1/3 rounded" />
      <div className="skeleton h-4 w-2/3 rounded" />
      <div className="skeleton h-64 w-full rounded" />
    </div>
  );
}
