import { spotsLeft } from '../../utils/preorder.js';
import { cn, formatDate, pluralize } from '../../utils/format.js';

/** When a pre-order ships, and how many can still be ordered once that's few. */
export default function PreorderNote({ product, className }) {
  if (!product.is_preorder) return null;
  const left = spotsLeft(product);
  const few = left !== null && left <= 20;
  if (!product.preorder_ships_at && !few) return null;
  return (
    <div className={cn('space-y-1', className)}>
      {product.preorder_ships_at && (
        <p className="text-sm font-medium text-accent-text">Ships {formatDate(product.preorder_ships_at)}</p>
      )}
      {few && (
        <p className="text-xs text-muted">{left === 0 ? 'No spots left' : `${left} ${pluralize(left, 'spot')} left`}</p>
      )}
    </div>
  );
}
