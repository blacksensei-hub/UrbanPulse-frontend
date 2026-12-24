import { cn } from '../../utils/format.js';

// Next to a product customers can't see, or a code they can't use.
export default function InactiveTag({ className }) {
  return <span className={cn('shrink-0 rounded-pill bg-border px-2 py-0.5 text-eyebrow text-muted', className)}>Inactive</span>;
}
