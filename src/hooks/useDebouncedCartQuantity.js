import { useCallback, useState } from 'react';
import toast from 'react-hot-toast';

import { allowedQuantity } from '../utils/bagQuantity.js';
import { getErrorMessage } from '../utils/errors.js';
import { quantityChanges } from '../utils/quantityChanges.js';

// The number between − and +: what was clicked, until the bag has it, and then
// what's in the bag. If it can't be saved, a message says why.
export function useDebouncedCartQuantity(update, { wait = 400 } = {}) {
  const [clicked, setClicked] = useState({});
  const [change] = useState(() => quantityChanges({
    send: update,
    show: setClicked,
    failed: (err) => toast.error(getErrorMessage(err, 'Could not update cart')),
    wait,
  }));

  const setQuantity = useCallback((item, nextQty, floor = 1) => {
    change(item.id, allowedQuantity(item, nextQty, floor));
  }, [change]);

  const getQuantity = useCallback((item) => clicked[item.id] ?? item.quantity, [clicked]);

  return { getQuantity, setQuantity };
}
