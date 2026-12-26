import toast from 'react-hot-toast';
import { getServerMessage } from './errors.js';

/**
 * Tells an admin that a refund didn't work: Paystack's reason, and where to find
 * the refund if it has to wait. When the connection was lost there's no telling,
 * and pressing the button again could send the money twice. So reload what the
 * page shows after this.
 */
export const refundFailed = (err) => toast.error(
  getServerMessage(err, "We can't tell whether the refund went through. Check the order's history before trying again."),
  { duration: 10_000 },
);
