import { useEffect, useRef, useState } from 'react';

// An amount that counts to its new value when it changes. `value` is null until
// it's known: the first real amount is shown as it is, not counted up to from
// GH₵ 0.00 as if there had been nothing.
export function useCountUp(value, duration = 400) {
  const [display, setDisplay] = useState(value);
  // Counts start from what's on screen, which can be half-way through another
  // count: + and then - goes back to an amount that was never left for good.
  const onScreen = useRef(value);

  useEffect(() => {
    const from = onScreen.current;
    if (from === null) onScreen.current = value;
    if (from === null || from === value) return undefined;

    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      // A frame can be stamped a moment before `start`.
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      onScreen.current = t < 1 ? from + (value - from) * t : value;
      setDisplay(onScreen.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);

  return display ?? value;
}
