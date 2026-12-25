import { debounce } from './debounce.js';

/**
 * What − and + do. Each click shows at once, and the number is sent `wait` ms
 * after the last one. The next number for a line waits for the answer to the
 * one before: two requests at once could arrive the wrong way round, and leave
 * the older number in the bag.
 *
 * `show` gets the numbers the bag doesn't have yet, by line. Once it has them,
 * the bag says how many there are, because a line can change in another place
 * too: on the bag page, in the bag's panel, or by adding the same thing again.
 */
export function quantityChanges({ send, show, failed, wait = 400 }) {
  let wanted = {};
  const soon = {};
  const onTheWay = new Set();

  async function sendLatest(id) {
    if (onTheWay.has(id) || !(id in wanted)) return;
    const quantity = wanted[id];
    onTheWay.add(id);
    const problem = await send(id, quantity).then(() => null, (err) => err);
    onTheWay.delete(id);
    if (wanted[id] !== quantity) { // clicked again since
      sendLatest(id);
      return;
    }
    const { [id]: _done, ...rest } = wanted;
    wanted = rest;
    show(wanted);
    if (problem) failed(problem);
  }

  return (id, quantity) => {
    wanted = { ...wanted, [id]: quantity };
    show(wanted);
    soon[id] ??= debounce(() => sendLatest(id), wait);
    soon[id]();
  };
}
