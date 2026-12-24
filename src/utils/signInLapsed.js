// At these addresses a 401 is about what was just sent: a wrong password, an old
// code, or a sign-in that has ended.
const SIGNING_IN = new Set([
  '/auth/login', '/auth/login/verify-totp', '/auth/register', '/auth/google',
  '/auth/refresh', '/auth/logout', '/auth/forgot-password', '/auth/reset-password',
]);

// Whether the API refused a request because the access token ran out. It lasts 15
// minutes; after that the sign-in is renewed and the request sent again. Nothing
// was done with the first one, so whatever it carried counts once.
export const signInLapsed = ({ response, config }) => response?.status === 401 && Boolean(config) && !SIGNING_IN.has(config.url);
