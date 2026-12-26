import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';
import { ArrowLeft, Info } from 'lucide-react';

import { Button, Input } from '../components/ui/index.jsx';
import GoogleSignInButton from '../components/auth/GoogleSignInButton.jsx';
import { useAuthStore } from '../stores/authStore.js';
import { authService } from '../services/index.js';
import { setSessionHint } from '../utils/sessionHint.js';
import { sameSitePath } from '../utils/sameSitePath.js';
import { fadeInUp } from '../lib/motion.js';
import { getServerMessage } from '../utils/errors.js';

export default function Login() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = sameSitePath(searchParams.get('next'));
  const notice = searchParams.get('notice');
  // From an order's link in an email. Whoever ordered without an account has
  // nothing to sign in to, so they need the way to tracking.
  const forOrder = /^\/account\/orders\/\d+$/.test(next ?? '');
  const { setUser, login, loginWithGoogle } = useAuthStore();

  // Honor `next` when present, except a non-admin landing on an admin `next`
  // would just bounce straight back to this same wrong-account redirect ·
  // fall through to the normal role-based destination instead.
  function destinationFor(user) {
    if (next && !(next.startsWith('/admin') && user.role !== 'admin')) return next;
    return user.role === 'admin' ? '/admin' : '/';
  }

  const [form, setForm] = useState({ email: '', password: '' });
  const [submitting, setSubmitting] = useState(false);

  // Google's answer and address, while we ask for the password of the account
  // that's already there. That's once: from then on Google is enough. The sign-up
  // page hands it over too.
  const [google, setGoogle] = useState(() => useAuthStore.getState().googleWaiting);
  const [googlePassword, setGooglePassword] = useState('');
  useEffect(() => { useAuthStore.setState({ googleWaiting: null }); }, []);

  const [step, setStep] = useState(google ? 'google' : 'credentials'); // 'credentials' | 'google' | 'totp'

  // TOTP step state
  const [challengeToken, setChallengeToken] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const totpInputRef = useRef(null);

  // After a wrong code, back to the box. It can't have the focus while one is sent.
  useEffect(() => {
    if (!submitting) totpInputRef.current?.focus();
  }, [submitting]);

  async function handleGoogleCredential(credential, password) {
    setSubmitting(true);
    try {
      const data = await loginWithGoogle(credential, { password });
      if (data.requires_totp) {
        setChallengeToken(data.challenge_token);
        setStep('totp');
      } else if (data.user) {
        toast.success('Welcome back');
        navigate(destinationFor(data.user));
      }
    } catch (err) {
      const { requires_password, email } = err?.response?.data ?? {};
      if (requires_password) {
        setGoogle({ credential, email });
        setStep('google');
        return;
      }
      toast.error(getServerMessage(err, 'Google sign-in failed. Try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function submitCredentials(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      // Go through the store's login action (not authService directly) · it's
      // the one place that sets the session hint alongside the user, same as
      // loginWithGoogle below. Calling authService.login() directly here was
      // the bug: it set the user but never the hint, so refresh saw no hint,
      // skipped /auth/me entirely, and resolved logged-out.
      const data = await login(form.email, form.password);
      if (data.requires_totp) {
        setChallengeToken(data.challenge_token);
        setStep('totp');
      } else if (data.user) {
        toast.success('Welcome back');
        navigate(destinationFor(data.user));
      }
    } catch (err) {
      toast.error(getServerMessage(err, "We couldn't sign you in. Check your connection and try again."));
    } finally {
      setSubmitting(false);
    }
  }

  async function submitTotp(code = totpCode) {
    const maxLen = useRecovery ? 8 : 6;
    if (code.length < maxLen) return;
    setSubmitting(true);
    try {
      const data = await authService.verifyTotp({ challenge_token: challengeToken, code });
      setUser(data.user);
      setSessionHint();
      toast.success('Welcome back');
      navigate(destinationFor(data.user));
    } catch (err) {
      toast.error(getServerMessage(err, "We couldn't check that code. Check your connection and try again."));
      setTotpCode('');
    } finally {
      setSubmitting(false);
    }
  }

  // Recovery-code alphabet must match backend/src/routes/auth.js's
  // RECOVERY_CODE_ALPHABET (uppercase letters + digits, excluding 0/O/1/I) ·
  // the frontend can't import the backend constant directly (separate app),
  // so keep these two in sync if either changes.
  const RECOVERY_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  function handleTotpChange(e) {
    const raw = e.target.value.replace(/\s/g, '').toUpperCase();
    const maxLen = useRecovery ? 8 : 6;
    // Only filter to the allowed alphabet in recovery mode · TOTP's numeric
    // input stays untouched.
    const val = useRecovery
      ? raw.split('').filter((ch) => RECOVERY_CODE_ALPHABET.includes(ch)).join('')
      : raw;
    const trimmed = val.slice(0, maxLen);
    setTotpCode(trimmed);
    // Auto-submit when 6-digit TOTP is complete (not for recovery codes). It's
    // passed along, because totpCode only has it from the next render on.
    if (!useRecovery && /^\d{6}$/.test(trimmed)) submitTotp(trimmed);
  }

  return (
    <>
      <Helmet>
        <title>Sign in · UrbanPulse</title>
      </Helmet>
      <div className="container-site grid place-items-center py-12 md:py-20">
        <AnimatePresence mode="wait">
          {step === 'credentials' ? (
            <motion.div
              key="credentials"
              variants={fadeInUp}
              initial="hidden"
              animate="show"
              exit={{ opacity: 0, y: -10 }}
              className="w-full max-w-md rounded-xl border border-border bg-surface p-8 md:p-10"
            >
              <p className="eyebrow mb-2">Account / Sign in</p>
              <h1 className="font-display text-h2 font-bold tracking-tight">Welcome back.</h1>
              <p className="mt-2 text-sm text-muted">Pick up where you left off.</p>

              {notice === 'wrong-account' && (
                <div className="mt-4 flex items-start gap-2 rounded-lg bg-highlight px-3 py-2.5 text-xs text-muted">
                  <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>You&apos;re signed in as a different account. Sign in with an admin account to continue.</span>
                </div>
              )}

              {forOrder && (
                <div className="mt-4 flex items-start gap-2 rounded-lg bg-highlight px-3 py-2.5 text-xs text-muted">
                  <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>
                    Sign in to see your order. Ordered without an account?{' '}
                    <Link to="/track" className="text-accent-text underline underline-offset-2">Track your order</Link>
                  </span>
                </div>
              )}

              <div className="mt-6">
                <GoogleSignInButton text="signin_with" onCredential={handleGoogleCredential} />
              </div>

              <div className="my-6 flex items-center gap-3">
                <hr className="flex-1 border-border" />
                <span className="text-xs text-muted">or</span>
                <hr className="flex-1 border-border" />
              </div>

              <form onSubmit={submitCredentials} className="space-y-4">
                <Input
                  floating
                  label="Email"
                  type="email"
                  required
                  autoComplete="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
                <Input
                  floating
                  label="Password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
                <div className="flex justify-end">
                  <Link to="/forgot-password" className="text-xs text-muted hover:text-text">
                    Forgot password?
                  </Link>
                </div>
                <Button type="submit" size="lg" className="w-full" loading={submitting}>
                  Sign in
                </Button>
              </form>

              <p className="mt-6 text-center text-sm text-muted">
                Don&apos;t have an account?{' '}
                <Link to="/register" className="text-accent-text hover:text-accent-hover">
                  Create one
                </Link>
              </p>
            </motion.div>
          ) : step === 'google' ? (
            <motion.div
              key="google"
              variants={fadeInUp}
              initial="hidden"
              animate="show"
              exit={{ opacity: 0, y: -10 }}
              className="w-full max-w-md rounded-xl border border-border bg-surface p-8 md:p-10"
            >
              <button
                onClick={() => { setStep('credentials'); setGooglePassword(''); }}
                className="mb-6 flex items-center gap-1.5 text-sm text-muted hover:text-text transition-colors"
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </button>

              <p className="eyebrow mb-2">Account / Google</p>
              <h1 className="font-display text-h2 font-bold tracking-tight">You already have an account.</h1>
              <p className="mt-2 text-sm text-muted">
                Enter your UrbanPulse password for <span className="break-words font-medium text-text">{google.email}</span>.
                It&apos;s only this once: after that, you can sign in with Google alone.
              </p>

              <form
                onSubmit={(e) => { e.preventDefault(); handleGoogleCredential(google.credential, googlePassword); }}
                className="mt-7 space-y-4"
              >
                <Input
                  floating
                  autoFocus
                  label="UrbanPulse password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={googlePassword}
                  onChange={(e) => setGooglePassword(e.target.value)}
                />
                <div className="flex justify-end">
                  <Link to="/forgot-password" className="text-xs text-muted hover:text-text">
                    Don&apos;t know it? Reset it by email
                  </Link>
                </div>
                <Button type="submit" size="lg" className="w-full" loading={submitting}>
                  Sign in
                </Button>
              </form>
            </motion.div>
          ) : (
            <motion.div
              key="totp"
              variants={fadeInUp}
              initial="hidden"
              animate="show"
              exit={{ opacity: 0, y: -10 }}
              className="w-full max-w-md rounded-xl border border-border bg-surface p-8 md:p-10"
            >
              <button
                onClick={() => { setStep('credentials'); setTotpCode(''); setUseRecovery(false); }}
                className="mb-6 flex items-center gap-1.5 text-sm text-muted hover:text-text transition-colors"
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </button>

              <p className="eyebrow mb-2">Account / Verify</p>
              <h1 className="font-display text-h2 font-bold tracking-tight">Two-factor authentication</h1>
              <p className="mt-2 text-sm text-muted">
                {useRecovery
                  ? 'Enter one of your 8-character recovery codes.'
                  : 'Enter the 6-digit code from your authenticator app.'}
              </p>

              <div className="mt-7 space-y-4">
                <input
                  ref={totpInputRef}
                  autoFocus
                  type="text"
                  inputMode={useRecovery ? 'text' : 'numeric'}
                  maxLength={useRecovery ? 8 : 6}
                  value={totpCode}
                  onChange={handleTotpChange}
                  onKeyDown={(e) => { if (e.key === 'Enter') submitTotp(); }}
                  placeholder={useRecovery ? 'XXXXXXXX' : '000000'}
                  autoComplete="one-time-code"
                  disabled={submitting}
                  className={`w-full rounded-xl border border-border bg-bg px-4 py-4 text-center font-mono text-3xl font-bold tracking-[0.4em] focus:border-accent focus:outline-none transition-colors ${submitting ? 'opacity-50' : ''}`}
                />

                <Button
                  size="lg"
                  className="w-full"
                  loading={submitting}
                  onClick={() => submitTotp()}
                  disabled={totpCode.length < (useRecovery ? 8 : 6)}
                >
                  Verify
                </Button>

                <button
                  type="button"
                  onClick={() => { setUseRecovery((v) => !v); setTotpCode(''); totpInputRef.current?.focus(); }}
                  className="w-full text-center text-xs text-muted hover:text-text transition-colors"
                >
                  {useRecovery ? 'Use authenticator app instead' : 'Use a recovery code instead'}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
