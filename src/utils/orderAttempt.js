// One try at placing an order: from pressing the button until the API has said
// what came of it. If the connection drops in between, the order may have been
// placed or not, and pressing again carries on with the same try. The API gave
// it an order id first (signed, the `attempt_token`), and places one order with
// each, so it knows whether that one is there already.
const KEY = 'urbanpulse-order-attempt';
const DAY = 24 * 60 * 60 * 1000; // how long the API takes a token
let here; // for a browser that keeps nothing, while the page is open

const kept = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? here; } catch { return here; }
};

/** The token of the try whose outcome isn't known yet, if there is one. */
export const openAttempt = () => {
  const attempt = kept();
  return attempt && Date.now() - attempt.at < DAY ? attempt.token : undefined;
};

export const keepAttempt = (token) => {
  here = { token, at: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(here)); } catch { /* loading the page again loses it */ }
  return token;
};

export const closeAttempt = () => {
  here = undefined;
  try { localStorage.removeItem(KEY); } catch { /* as above */ }
};

/** Whether the API refused the order, so there isn't one. After any other error there may be. */
export const refused = ({ response }) => response?.status < 500 && response.status !== 429;

/** Whether an order needs nothing more from the checkout: it's paid, or will be at the door. */
export const isSettled = ({ status, payment_method: method, payment_status: payment }) =>
  payment === 'paid' || (method === 'cod' && status !== 'cancelled');
