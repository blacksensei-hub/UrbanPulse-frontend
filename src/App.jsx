import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Routes, Route, useLocation, Navigate } from 'react-router-dom';
import ViewAsBanner from './components/ViewAsBanner.jsx';
import LoadingBar from './components/layout/LoadingBar.jsx';
import CookieConsent from './components/CookieConsent.jsx';
import ScrollRestoration from './components/ScrollRestoration.jsx';

import MainLayout from './layouts/MainLayout.jsx';
// Loaded on demand: shoppers never need the admin shell or its command
// palette, and it was ~30KB of every visitor's first download.
const AdminLayout = lazy(() => import('./layouts/AdminLayout.jsx'));

import { useAuthStore } from './stores/authStore.js';
import { useCartStore } from './stores/cartStore.js';
import { useWishlistStore } from './stores/wishlistStore.js';
import { useSettingsStore } from './stores/settingsStore.js';
import { useLoadingStore } from './stores/loadingStore.js';
import { storeRefCode } from './utils/referral.js';
import { authService } from './services/index.js';
import { hasSessionHint, setSessionHint } from './utils/sessionHint.js';
import { recordPageView } from './lib/visitStats.js';
import DropLink from './pages/DropLink.jsx';
import { readConsent } from './utils/cookieConsent.js';

const Home           = lazy(() => import('./pages/Home.jsx'));
const Shop           = lazy(() => import('./pages/Shop.jsx'));
const ProductDetail  = lazy(() => import('./pages/ProductDetail.jsx'));
const Cart           = lazy(() => import('./pages/Cart.jsx'));
const Checkout       = lazy(() => import('./pages/Checkout.jsx'));
const OrderSuccess   = lazy(() => import('./pages/OrderSuccess.jsx'));
const SearchResults  = lazy(() => import('./pages/SearchResults.jsx'));
const Account        = lazy(() => import('./pages/Account.jsx'));
const FAQ            = lazy(() => import('./pages/FAQ.jsx'));
const TrackOrder     = lazy(() => import('./pages/TrackOrder.jsx'));
const StopDrops      = lazy(() => import('./pages/StopDrops.jsx'));
const Login          = lazy(() => import('./pages/Login.jsx'));
const Register       = lazy(() => import('./pages/Register.jsx'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword.jsx'));
const ResetPassword  = lazy(() => import('./pages/ResetPassword.jsx'));
const NotFound       = lazy(() => import('./pages/NotFound.jsx'));
const Lookbook       = lazy(() => import('./pages/Lookbook.jsx'));
const LookbookDetail = lazy(() => import('./pages/Lookbook.jsx').then((m) => ({ default: m.LookbookDetail })));
const About          = lazy(() => import('./pages/About.jsx'));
const PrivacyPolicy  = lazy(() => import('./pages/legal/PrivacyPolicy.jsx'));
const Terms          = lazy(() => import('./pages/legal/Terms.jsx'));
const ReturnsPolicy  = lazy(() => import('./pages/legal/ReturnsPolicy.jsx'));
const ShippingInfo   = lazy(() => import('./pages/legal/ShippingInfo.jsx'));
const Contact        = lazy(() => import('./pages/legal/Contact.jsx'));

const AdminToday       = lazy(() => import('./pages/admin/AdminToday.jsx'));
const AdminDashboard   = lazy(() => import('./pages/admin/AdminDashboard.jsx'));
const AdminProducts    = lazy(() => import('./pages/admin/AdminProducts.jsx'));
const AdminProductForm = lazy(() => import('./pages/admin/AdminProductForm.jsx'));
const AdminOrders      = lazy(() => import('./pages/admin/AdminOrders.jsx'));
const AdminUsers       = lazy(() => import('./pages/admin/AdminUsers.jsx'));
const AdminCoupons     = lazy(() => import('./pages/admin/AdminCoupons.jsx'));
const AdminAnalytics   = lazy(() => import('./pages/admin/AdminAnalytics.jsx'));
const AdminLoyalty     = lazy(() => import('./pages/admin/AdminLoyalty.jsx'));
const AdminLogs        = lazy(() => import('./pages/admin/AdminLogs.jsx'));
const AdminSettings    = lazy(() => import('./pages/admin/AdminSettings.jsx'));
const AdminReturns        = lazy(() => import('./pages/admin/AdminReturns.jsx'));
const AdminCustomerDetail = lazy(() => import('./pages/admin/AdminCustomerDetail.jsx'));
const AdminActivity       = lazy(() => import('./pages/admin/AdminActivity.jsx'));
const AdminOrderDetail    = lazy(() => import('./pages/admin/AdminOrderDetail.jsx'));
const AdminTemplates      = lazy(() => import('./pages/admin/AdminTemplates.jsx'));
const AdminPages          = lazy(() => import('./pages/admin/AdminPages.jsx'));
const AdminPageEdit       = lazy(() => import('./pages/admin/AdminPageEdit.jsx'));
const AdminDrops          = lazy(() => import('./pages/admin/AdminDrops.jsx'));

function PageSkeleton() {
  return (
    <div className="container-site space-y-4 py-10">
      <div className="skeleton h-8 w-1/3 rounded" />
      <div className="skeleton h-4 w-2/3 rounded" />
      <div className="skeleton h-64 w-full rounded" />
    </div>
  );
}

function ProtectedRoute({ children, adminOnly = false }) {
  const { user, loading, setUser } = useAuthStore();
  const [fallbackDone, setFallbackDone] = useState(false);
  const location = useLocation();

  // The session hint is an optimization, never the source of truth: init()
  // skips /auth/me entirely when the hint is missing (fast path for genuinely
  // anonymous visitors on public pages, which never render this component).
  // But a missing hint doesn't mean a missing session · localStorage can be
  // cleared while the httpOnly cookie is still valid. On a protected route,
  // try exactly one /auth/me before trusting "logged out" and redirecting;
  // success also repairs the hint so this doesn't recur next load.
  useEffect(() => {
    if (loading || user || fallbackDone || hasSessionHint()) return;
    let cancelled = false;
    authService.me()
      .then(({ user: u }) => {
        if (cancelled) return;
        setUser(u);
        setSessionHint();
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setFallbackDone(true); });
    return () => { cancelled = true; };
  }, [loading, user, fallbackDone, setUser]);

  if (loading) return null;
  if (!user) {
    if (!hasSessionHint() && !fallbackDone) return null; // one-shot check in flight
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  }
  if (adminOnly && user.role !== 'admin') {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}&notice=wrong-account`} replace />;
  }
  return children;
}

export default function App() {
  const location = useLocation();
  const initAuth = useAuthStore((s) => s.init);
  const user = useAuthStore((s) => s.user);
  const refreshCart = useCartStore((s) => s.refresh);
  const refreshWishlist = useWishlistStore((s) => s.refresh);
  const loadSettings = useSettingsStore((s) => s.load);
  const startLoading = useLoadingStore((s) => s.start);
  const completeFirstLoad = useLoadingStore((s) => s.completeFirstLoad);

  useEffect(() => {
    initAuth();
    refreshCart();
    // Capture referral code from URL on any page load and persist for 30 days
    const ref = new URLSearchParams(window.location.search).get('ref');
    if (ref) storeRefCode(ref);
  }, [initAuth, refreshCart]);

  // Re-check settings on mount and on every navigation · a cheap no-op while
  // the cache is still fresh (see STALE_MS in settingsStore.js), but it's
  // what makes an admin's change to shipping/tax/etc. show up on the
  // storefront without requiring a hard refresh.
  useEffect(() => {
    loadSettings();
  }, [location.pathname, loadSettings]);

  // Wishlist requires a real session · only fetch once auth resolves to a logged-in
  // user, never in parallel with the boot auth check (avoids a guaranteed 401 for
  // anonymous visitors, and as a side effect now also refreshes on a mid-session login).
  useEffect(() => {
    if (user) refreshWishlist();
  }, [user, refreshWishlist]);

  // Dismiss the inline splash (index.html) now that React has mounted. Enforces a
  // minimum visible time so a fast load doesn't flash the splash for under 500ms,
  // and skips the fade entirely for prefers-reduced-motion.
  useEffect(() => {
    clearTimeout(window.__splashTimeoutId);
    const splash = document.getElementById('splash');
    if (!splash) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const elapsed = Date.now() - (window.__splashStart ?? Date.now());
    const remaining = Math.max(0, 500 - elapsed);

    const dismiss = () => {
      if (reducedMotion) {
        splash.remove();
        return;
      }
      splash.classList.add('splash-exit');
      const remove = () => splash.remove();
      splash.addEventListener('transitionend', remove, { once: true });
      // Fallback in case transitionend never fires (e.g. element already hidden by devtools).
      setTimeout(remove, 300);
    };

    const t = setTimeout(dismiss, remaining);
    return () => clearTimeout(t);
  }, []);

  // Arms the route-loading bar system. Deferred a tick so the one start() call
  // that fires synchronously on mount (below) always sees hasCompletedFirstLoad
  // still false and is correctly suppressed · the splash owns the first load.
  useEffect(() => {
    const t = setTimeout(completeFirstLoad, 0);
    return () => clearTimeout(t);
  }, [completeFirstLoad]);

  useEffect(() => {
    startLoading();
  }, [location.pathname, startLoading]);

  // Anonymous page-view count (lib/visitStats.js). Waits until we know who's
  // signed in, so a shopper who rejected analytics is never counted.
  const authLoading = useAuthStore((s) => s.loading);
  useEffect(() => {
    if (authLoading) return;
    const c = readConsent();
    const optedOut = !!user && !!c && (c.user_id == null || c.user_id === user.id) && c.analytics === false;
    recordPageView(location.pathname, { optedOut });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, authLoading]);

  // Signing in or out changes whose bag it is. Finding out at the start who's
  // here doesn't: the bag asked for above is already theirs.
  const userId = user?.id ?? null;
  const bagOwner = useRef();
  useEffect(() => {
    if (authLoading) return;
    if (bagOwner.current !== undefined && bagOwner.current !== userId) refreshCart().catch(() => {});
    bagOwner.current = userId;
  }, [authLoading, userId, refreshCart]);

  return (
    <>
    <ScrollRestoration />
    <LoadingBar />
    <ViewAsBanner />
    <CookieConsent />
    <Suspense fallback={<PageSkeleton />}>
        {/* No `key` here · MainLayout/AdminLayout own the page-transition animation via
            their own locally-scoped AnimatePresence wrapping their motion.main directly.
            A `key` here previously forced this whole Routes subtree (Navbar, Footer, the
            works) to hard-remount every navigation, while ALSO being wrapped by an
            AnimatePresence too far away from the actual animated element to ever
            correctly detect when its exit finished — the old page's content stayed
            mounted (sometimes forever) under the new URL until a hard reload. */}
        <Routes location={location}>
          {/* Short links in drop texts: straight redirects, no layout. */}
          <Route path="d" element={<DropLink />} />
          <Route path="d/:slug" element={<DropLink />} />

          {/* Customer */}
          <Route element={<MainLayout />}>
            <Route index element={<Home />} />
            <Route path="shop" element={<Shop />} />
            <Route path="products/:slug" element={<ProductDetail />} />
            <Route path="cart" element={<Cart />} />
            <Route path="checkout" element={<Checkout />} />
            <Route path="order-success" element={<OrderSuccess />} />
            <Route path="search" element={<SearchResults />} />
            <Route path="faq" element={<FAQ />} />
            <Route path="track" element={<TrackOrder />} />
            <Route path="stop/:token" element={<StopDrops />} />
            <Route path="about"          element={<About />} />
            <Route path="privacy"        element={<PrivacyPolicy />} />
            <Route path="terms"          element={<Terms />} />
            <Route path="returns-policy" element={<ReturnsPolicy />} />
            <Route path="shipping"       element={<ShippingInfo />} />
            <Route path="contact"        element={<Contact />} />
            <Route path="lookbook" element={<Lookbook />} />
            <Route path="lookbook/:slug" element={<LookbookDetail />} />
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />
            <Route path="forgot-password" element={<ForgotPassword />} />
            <Route path="reset-password" element={<ResetPassword />} />
            <Route path="account/*" element={<ProtectedRoute><Account /></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Route>

          {/* Admin */}
          <Route
            path="admin"
            element={<ProtectedRoute adminOnly><AdminLayout /></ProtectedRoute>}
          >
            <Route index element={<AdminToday />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="products" element={<AdminProducts />} />
            <Route path="products/new" element={<AdminProductForm />} />
            <Route path="products/:id/edit" element={<AdminProductForm />} />
            <Route path="orders" element={<AdminOrders />} />
            <Route path="orders/:id" element={<AdminOrderDetail />} />
            <Route path="returns" element={<AdminReturns />} />
            <Route path="returns/:id" element={<AdminReturns />} />
            <Route path="customers/:id" element={<AdminCustomerDetail />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="coupons" element={<AdminCoupons />} />
            <Route path="drops" element={<AdminDrops />} />
            <Route path="analytics" element={<AdminAnalytics />} />
            <Route path="loyalty" element={<AdminLoyalty />} />
            <Route path="logs" element={<AdminLogs />} />
            <Route path="settings" element={<AdminSettings />} />
            <Route path="settings/templates" element={<AdminTemplates />} />
            <Route path="pages" element={<AdminPages />} />
            <Route path="pages/:slug" element={<AdminPageEdit />} />
            <Route path="activity" element={<AdminActivity />} />
          </Route>
        </Routes>
    </Suspense>
    </>
  );
}
