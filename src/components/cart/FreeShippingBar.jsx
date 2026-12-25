import { motion, useReducedMotion } from 'framer-motion';
import { Check } from 'lucide-react';
import { useFreeDeliveryFrom } from '../../stores/settingsStore.js';
import { formatCurrency } from '../../utils/format.js';
import { springSoft } from '../../lib/motion.js';

// `subtotal`: null while the bag isn't here yet.
export default function FreeShippingBar({ subtotal }) {
  const prefersReduced = useReducedMotion();
  const threshold = useFreeDeliveryFrom();
  // Its place is kept, so the Checkout button below doesn't move when it comes.
  if (threshold === null || subtotal === null) return <div aria-hidden className="mb-3 h-[26px]" />;
  const pct = Math.min(100, (Number(subtotal) / threshold) * 100);
  const unlocked = Number(subtotal) >= threshold;
  const remaining = threshold - Number(subtotal);

  return (
    <div className="mb-3">
      {unlocked ? (
        <p className="flex items-center gap-1.5 text-xs font-medium text-success mb-1.5">
          <Check className="h-3.5 w-3.5 flex-shrink-0" />
          You&apos;ve unlocked free shipping
        </p>
      ) : (
        <p className="text-xs text-muted mb-1.5">
          Add <span className="font-semibold text-text">{formatCurrency(remaining)}</span> more for free shipping
        </p>
      )}
      <div className="h-1 w-full rounded-full bg-border overflow-hidden">
        <motion.div
          className="h-full rounded-full bg-accent"
          initial={prefersReduced ? false : { width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={prefersReduced ? { duration: 0 } : springSoft}
        />
      </div>
    </div>
  );
}
