export default function StickyActionBar({ children, className = '' }) {
  return (
    <div
      className={`action-bar fixed inset-x-0 z-30 glass-strong border-t border-border px-4 py-3 flex items-center gap-3 lg:hidden ${className}`}
    >
      {children}
    </div>
  );
}
