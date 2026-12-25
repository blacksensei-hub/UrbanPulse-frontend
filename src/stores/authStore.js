import { create } from 'zustand';
import { authService } from '../services/index.js';
import { hasSessionHint, setSessionHint, clearSessionHint } from '../utils/sessionHint.js';

export const useAuthStore = create((set) => ({
  user: null,
  loading: true,
  // Google's answer from the sign-up page, for the sign-in page to finish with:
  // { credential, email }. Only in memory, and only until it's picked up.
  googleWaiting: null,
  init: async () => {
    if (!hasSessionHint()) {
      set({ user: null, loading: false });
      return;
    }
    // services/api.js renews the sign-in if it has to, and clears the hint only
    // when the server says it has ended. After any other failure, such as no
    // connection, just this load is signed out.
    try {
      const { user } = await authService.me();
      set({ user, loading: false });
    } catch {
      set({ user: null, loading: false });
    }
  },
  setUser: (user) => set({ user }),
  // After something that changed the account, such as an order that took store
  // credit. Without an answer, what's here stays.
  refresh: async () => {
    try {
      const { user } = await authService.me();
      set({ user });
    } catch { /* the next page load asks again */ }
  },
  login: async (email, password) => {
    const data = await authService.login(email, password);
    // If TOTP required, data has { requires_totp, challenge_token } — don't set user yet
    if (data.user) { set({ user: data.user }); setSessionHint(); }
    return data;
  },
  register: async (email, password, name, referralCode) => {
    const { user } = await authService.register(email, password, name, referralCode);
    set({ user });
    setSessionHint();
    return user;
  },
  logout: async () => {
    await authService.logout();
    set({ user: null });
    clearSessionHint();
  },
  // `extra` is { referral_code } or { password }: see googleSignIn
  loginWithGoogle: async (idToken, extra) => {
    const data = await authService.googleSignIn(idToken, extra);
    // If TOTP required, data has { requires_totp, challenge_token } — don't set user yet
    if (data.user) { set({ user: data.user }); setSessionHint(); }
    return data;
  },
}));
