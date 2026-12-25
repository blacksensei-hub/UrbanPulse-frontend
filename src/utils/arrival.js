// Whether something that was asked for has arrived: 'ready', 'failed' or
// 'loading'. Until it's ready its starting value (an empty bag, no settings)
// means "not known yet", and a page mustn't show it as "there is nothing".
export const arrival = ({ loaded, failed }) => (loaded ? 'ready' : failed ? 'failed' : 'loading');

// The same for things that are only of use together.
export const arrivalOfAll = (...states) =>
  ['failed', 'loading'].find((state) => states.includes(state)) ?? 'ready';
