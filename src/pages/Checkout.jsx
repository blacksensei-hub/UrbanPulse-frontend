import { forwardRef, useState, useEffect, useReducer, useRef } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Check, ChevronLeft, Lock, Phone, Truck } from 'lucide-react';
import toast from 'react-hot-toast';

import { Button, Input, Skeleton } from '../components/ui/index.jsx';
import LoadFailed from '../components/ui/LoadFailed.jsx';
import SEO from '../components/SEO.jsx';
import { SummaryLoading } from '../components/cart/BagLoading.jsx';
import { useCartStore } from '../stores/cartStore.js';
import { useAuthStore } from '../stores/authStore.js';
import { authService, orderService, loyaltyService, addressService } from '../services/index.js';
import { useBagAndPrices } from '../hooks/useBagAndPrices.js';
import { useViewAs } from '../hooks/useViewAs.js';
import { Label } from '../components/ui/Instrument.jsx';
import { formatCurrency, cn, sanitizePhone } from '../utils/format.js';
import { imageUrl } from '../utils/image.js';
import { arrivalOfAll } from '../utils/arrival.js';
import { missingDetails, refusedDetails } from '../utils/checkoutDetails.js';
import { getErrorMessage, getServerMessage } from '../utils/errors.js';
import { closeAttempt, isSettled, keepAttempt, openAttempt, refused } from '../utils/orderAttempt.js';
import { creditAndPoints, forgetUnpaidOrder, rememberUnpaidOrder, savedAddressOf, unpaidOrderId } from '../utils/unpaidOrder.js';
import { fadeInUp } from '../lib/motion.js';
import { useFeature, useFreeDeliveryFrom, useSetting, useSettingsStore } from '../stores/settingsStore.js';
import { shippingFor, bundleDiscount, orderTotals, GHANA_REGIONS } from '../lib/pricing.js';
import { useWhatsApp } from '../lib/whatsapp.js';

const STEPS = ['Information', 'Shipping', 'Payment'];
const ADDRESS_FIELDS = ['firstName', 'lastName', 'address', 'apartment', 'city', 'state', 'zip', 'phone'];
const CANT_TELL = "We couldn't tell whether your order went through. Check your connection, then press the button again. You won't order twice.";
const CANT_CHECK = "We couldn't check this code.";

const thankYouPage = ({ id, payment_method }) => `/order-success?id=${id}${payment_method === 'cod' ? '&cod=1' : ''}`;

// For an order that's about to be placed (utils/orderAttempt.js). It can do
// without one, but not without a connection.
const newAttempt = () => orderService.newAttempt().then(keepAttempt, (err) => { if (!err.response) throw err; });

// The page's shape while the bag and the prices are on their way.
function CheckoutLoading() {
  return (
    <div role="status" className="container-site py-8 md:py-12">
      <span className="sr-only">Loading your order</span>
      <Skeleton className="h-5 w-28" />
      <div className="mt-6 grid grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div>
          <Skeleton className="mb-10 h-7" />
          <div className="card space-y-5 p-6 md:p-8">
            <Skeleton className="h-7 w-32" />
            <Skeleton className="h-[52px]" />
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-[52px]" />
            <Skeleton className="h-[52px]" />
          </div>
        </div>
        <SummaryLoading />
      </div>
    </div>
  );
}

// py-4 makes it as high as the text fields next to it.
const RegionSelect = forwardRef(function RegionSelect({ value, error, ...rest }, ref) {
  return (
    <label className="block">
      <span className="sr-only">Region</span>
      <span className="relative block">
        <select
          ref={ref}
          value={value}
          autoComplete="address-level1"
          aria-invalid={error ? true : undefined}
          {...rest}
          className={cn('input w-full appearance-none py-4 pr-9', !value && 'text-muted', error && 'border-error')}
        >
          <option value="">Region</option>
          {GHANA_REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
          {value && !GHANA_REGIONS.includes(value) && <option value={value}>{value}</option>}
        </select>
        <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted">▾</span>
      </span>
      {error && <span className="mt-1 block text-small text-error">{error}</span>}
    </label>
  );
});

export default function Checkout() {
  const navigate = useNavigate();
  const { state, retry } = useBagAndPrices();
  const { cart, refresh: refreshCart } = useCartStore();
  const user      = useAuthStore((s) => s.user);
  const authLoading = useAuthStore((s) => s.loading);
  const refreshUser = useAuthStore((s) => s.refresh);
  const items     = cart?.items ?? [];
  const prefersReduced = useReducedMotion();
  const { isViewAs } = useViewAs();
  const codEnabled      = useFeature('cod');
  const paystackEnabled = useFeature('paystack');
  const loyaltyEnabled  = useFeature('loyalty');
  const settings   = useSettingsStore((s) => s.settings);
  const freeFrom   = useFreeDeliveryFrom();
  const taxPct     = Number(useSetting('tax_rate_percent', '12.5'));
  const whatsapp   = useWhatsApp('Hi UrbanPulse, I have a question before I place my order.');

  const [step, setStep]                 = useState(0);
  const [justCompleted, setJustCompleted] = useState(null);
  const prevStepRef = useRef(0);
  // What to say at the fields of the first step: { field: words }.
  const [missing, setMissing]           = useState({});
  // The field to put the customer in, as soon as it's on screen.
  const goTo = useRef(null);
  const addressTyped = useRef(false); // whether the customer has started on an address
  const [submitting, setSubmitting]     = useState(false);
  // Whether we know what came of their last try (see findLastTry): 'loading',
  // 'failed' or 'ready', like the bag and the prices.
  const [lastTry, setLastTry]           = useState(() => (openAttempt() ? 'loading' : 'ready'));
  const [wentThrough, setWentThrough]   = useState(null); // the order it placed
  const [looks, lookAgain]              = useReducer((n) => n + 1, 0);
  // The order they left at the payment page, and the credit and points they have
  // with it: only known when they come back (see lookAtLastOrder), or when the
  // API says there's less than this page counted on (see orderRefused).
  const [lastOrder, setLastOrder] = useState(null);
  const [available, setAvailable] = useState(null);
  // Whether they've been told that its payment may still be going through.
  const goOnAnyway = useRef(false);
  const [couponPreview, setCouponPreview] = useState(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError]   = useState('');
  const [applyCredit, setApplyCredit]   = useState(false);
  const [creditInput, setCreditInput]   = useState(0);
  const [loyalty, setLoyalty]           = useState(null);
  const [applyPoints, setApplyPoints]   = useState(false);
  const [pointsInput, setPointsInput]   = useState(0);
  const [savedAddresses, setSavedAddresses]   = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [form, setForm] = useState({
    email:         user?.email ?? '',
    firstName:     '',
    lastName:      '',
    address:       '',
    apartment:     '',
    city:          '',
    state:         '',
    zip:           '',
    country:       'Ghana',
    phone:         '',
    shipping:      'standard',
    coupon:        '',
    paymentMethod: 'mobile_money',
  });

  // Mirrors the server's math in orders.js exactly: tax on subtotal only, and a
  // free-shipping coupon flows through `discount` (which the server sets equal to
  // the shipping cost) · the shipping term itself is never zeroed, or the benefit
  // would be counted twice and the display would undershoot the stored total.
  const subtotal         = items.reduce((sum, i) => sum + Number(i.price) * i.quantity, 0);
  // Delivery and bundle rules come from lib/pricing.js, the mirror of the
  // server's utils/pricing.js, so the total shown is the total charged.
  const shippingCost     = shippingFor({ subtotal, method: form.shipping, region: form.state, settings });
  const standardFee      = shippingFor({ subtotal, method: 'standard', region: form.state, settings });
  const expressFee       = shippingFor({ subtotal, method: 'express', region: form.state, settings });
  const bundle           = bundleDiscount(items, settings);
  const discount         = couponPreview?.discount ?? 0;
  const availableCredit  = available?.credit ?? Number(user?.store_credit_ghs ?? 0);
  const redeemRate       = Number(loyalty?.redeem_rate_ghs ?? 0.1);
  const minRedeemPoints  = Number(loyalty?.min_redeem_points ?? 100);
  const pointsBalance    = available?.points ?? Number(loyalty?.balance ?? 0);
  // Tax, store credit, points and the total come from orderTotals, the same
  // function the server charges with (lib/pricing.js mirrors the backend's;
  // test/pricing-parity.test.js checks they match). Applied coupon → store
  // credit → points; fewer points than the minimum redeem nothing.
  const priced = (pointsRequested) => orderTotals({
    subtotal, shipping: shippingCost,
    bundleDiscount: bundle.discount, couponDiscount: discount, taxRatePercent: taxPct,
    creditRequested: applyCredit ? (creditInput || availableCredit) : 0,
    creditAvailable: availableCredit,
    pointsRequested, pointsBalance, minRedeemPoints, redeemRateGhs: redeemRate,
  });
  const maxEligiblePoints = priced(0).maxPoints;
  const totals = priced(loyaltyEnabled && applyPoints ? (pointsInput || maxEligiblePoints) : 0);
  const { tax, credit: creditUsed, points: pointsUsed, pointsGhs: pointsCediUsed, rounding, total } = totals;
  // Store credit, points or a discount can cover all of it. How they'd pay stays
  // chosen, for if they change their mind, but doesn't matter now.
  const nothingToPay = total === 0;
  const payingBy = nothingToPay ? null : form.paymentMethod;

  function setField(k, v) {
    if (ADDRESS_FIELDS.includes(k)) addressTyped.current = true;
    setForm((f) => ({ ...f, [k]: v }));
    // Either name will do, and what's said about them is at the first.
    setMissing((m) => ({ ...m, [k === 'lastName' ? 'firstName' : k]: '' }));
  }

  // Says at each field what's missing, and goes to the first of them.
  function askFor(found) {
    goTo.current = Object.keys(found)[0];
    setMissing(found);
    setStep(0);
  }

  // Whether the order could be delivered. If not, the customer is asked for the rest.
  function detailsGiven() {
    const found = missingDetails(form);
    const given = Object.keys(found).length === 0;
    if (!given) askFor(found);
    return given;
  }

  // For a field an order can't do without. It may only be on screen after the
  // step the customer comes from has faded out.
  const needed = (field) => ({
    'aria-required': true,
    error: missing[field],
    ref: (el) => {
      if (!el || goTo.current !== field) return;
      goTo.current = null;
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: 'center' }); // clear of the bars at the top and bottom
    },
  });

  function applySavedAddress(addr) {
    const [first, ...rest] = (addr.name || '').trim().split(' ');
    setForm((f) => ({
      ...f,
      firstName: first || '',
      lastName: rest.join(' '),
      address: addr.line1 || '',
      apartment: addr.line2 || '',
      city: addr.city || '',
      state: addr.state || '',
      zip: addr.zip || '',
      country: addr.country || 'Ghana',
      phone: addr.phone || '',
    }));
    setMissing({});
    setSelectedAddressId(addr.id);
  }

  function selectNewAddress() {
    setMissing({});
    setSelectedAddressId(null);
    setForm((f) => ({
      ...f,
      firstName: '', lastName: '', address: '', apartment: '',
      city: '', state: '', zip: '', country: 'Ghana', phone: '',
    }));
  }

  async function handleCouponBlur() {
    const code = form.coupon.trim();
    if (!code) { setCouponPreview(null); setCouponError(''); return; }
    setCouponLoading(true); setCouponError('');
    try {
      const result = await orderService.previewCoupon({ coupon_code: code, subtotal, shipping_method: form.shipping, region: form.state, replaces: unpaidOrderId() });
      setCouponPreview(result); setCouponError('');
    } catch (err) {
      setCouponPreview(null);
      setCouponError(getServerMessage(err, CANT_CHECK));
    } finally { setCouponLoading(false); }
  }

  useEffect(() => {
    if (!form.coupon) { setCouponPreview(null); setCouponError(''); }
  }, [form.coupon]);

  // Re-check an already-applied coupon whenever the subtotal changes (e.g. an item
  // is removed via the cart drawer while on this page) · the server enforces the
  // coupon's minimum order amount, so this just surfaces that rule earlier.
  useEffect(() => {
    if (form.coupon.trim() && couponPreview) handleCouponBlur();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);

  // Who's here is sometimes known only after the page has opened.
  useEffect(() => {
    if (user) setForm((f) => (f.email ? f : { ...f, email: user.email ?? '' }));
  }, [user]);

  useEffect(() => {
    if (user && loyaltyEnabled) loyaltyService.me().then(setLoyalty).catch(() => {});
  }, [user, loyaltyEnabled]);

  // The default address is filled in, unless the customer was faster: what they
  // typed is where the order should go.
  useEffect(() => {
    if (!user) return;
    addressService.list().then((list) => {
      setSavedAddresses(list);
      const def = list.find((a) => a.is_default) ?? list[0];
      if (def && !addressTyped.current) applySavedAddress(def);
    }).catch(() => {});
  }, [user]);

  // Coming back from the payment page. Some browsers load this page again: then
  // it's filled in from the order that wasn't paid. Others show it as it was
  // left, with the button still busy.
  useEffect(() => {
    if (authLoading) return undefined;
    let left = false;
    // They came here again without knowing whether their order went through. If it
    // did, a cash order has emptied the bag, whatever this page still has in it. An
    // online one waits for payment.
    async function findLastTry() {
      const attempt = openAttempt();
      if (!attempt) return;
      setLastTry('loading');
      try {
        const order = await orderService.attemptResult(attempt);
        if (left) return;
        if (order) closeAttempt();
        if (order && isSettled(order)) {
          forgetUnpaidOrder();
          setWentThrough(order);
          await refreshCart();
        } else if (order) rememberUnpaidOrder(order.id);
      } catch (err) {
        if (left) return;
        if (!err.response) { setLastTry('failed'); return; }
        if (err.response.status === 409) { // it's in an account they're not signed in to
          closeAttempt();
          toast(getServerMessage(err, CANT_TELL), { duration: 8000 });
        }
        // After anything else, pressing the button finds out.
      }
      setLastTry('ready');
    }
    async function lookAtLastOrder({ loaded }) {
      const id = unpaidOrderId();
      if (!id) return;
      const [order, me, points, addresses] = await Promise.all([
        orderService.get(id),
        ...(user ? [authService.me(), loyaltyService.me(), addressService.list()].map((asked) => asked.catch(() => null)) : []),
      ]);
      setLastOrder(order);
      if (me) setAvailable(creditAndPoints({ credit: me.user.store_credit_ghs, points: points?.balance }, order));
      if (order.status !== 'pending') { forgetUnpaidOrder(id); return; }
      if (!loaded) return;
      setForm((f) => (f.email && f.email !== user?.email ? f : { ...f, email: order.email }));
      if (addressTyped.current) return;
      addressTyped.current = true; // or their default address would be filled in over it
      applySavedAddress({ ...order.shipping_address, id: savedAddressOf(order, addresses ?? [])?.id ?? null });
    }
    const look = async (how) => {
      await findLastTry();
      await lookAtLastOrder(how).catch(() => {}); // then they fill it in themselves
    };
    const shownAgain = (e) => {
      if (!e.persisted) return;
      setSubmitting(false);
      refreshCart();
      look({ loaded: false });
    };
    look({ loaded: true });
    window.addEventListener('pageshow', shownAgain);
    return () => { left = true; window.removeEventListener('pageshow', shownAgain); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, looks]);

  useEffect(() => {
    if (step > prevStepRef.current) {
      setJustCompleted(prevStepRef.current);
      const t = setTimeout(() => setJustCompleted(null), 400);
      prevStepRef.current = step;
      return () => clearTimeout(t);
    }
    prevStepRef.current = step;
  }, [step]);

  useEffect(() => {
    const method = form.paymentMethod;
    if (!paystackEnabled && (method === 'mobile_money' || method === 'card')) {
      setForm((f) => ({ ...f, paymentMethod: codEnabled ? 'cod' : '' }));
    }
    if (!codEnabled && method === 'cod') {
      setForm((f) => ({ ...f, paymentMethod: paystackEnabled ? 'mobile_money' : '' }));
    }
  }, [paystackEnabled, codEnabled, form.paymentMethod]);

  async function placeOrder() {
    if (isViewAs) return toast.error('Checkout is disabled in view-as mode.');
    if (!detailsGiven()) return;
    setSubmitting(true);
    toast.dismiss(); // what was said about the last press
    const isCOD = form.paymentMethod === 'cod';

    // Step 1 · create the order, as it's on screen now. If the last one wasn't
    // paid, because the payment page didn't open or they came back from it, this
    // one takes its place.
    async function send() {
      const attempt = openAttempt() ?? await newAttempt();
      const placed = await orderService.create({
        email: form.email,
        shipping_address: {
          name:    `${form.firstName} ${form.lastName}`.trim(),
          line1:   form.address,
          line2:   form.apartment,
          city:    form.city,
          state:   form.state,
          zip:     form.zip,
          country: form.country,
          phone:   form.phone,
        },
        shipping_method:          form.shipping,
        coupon_code:              form.coupon.trim() || undefined,
        payment_method:           isCOD ? 'cod' : 'paystack',
        apply_store_credit_ghs:   creditUsed > 0 ? creditUsed : undefined,
        apply_loyalty_points:     pointsUsed > 0 ? pointsUsed : undefined,
        replaces:                 unpaidOrderId(),
        anyway:                   goOnAnyway.current || undefined,
        attempt_token:            attempt,
      });
      closeAttempt();
      return placed;
    }
    let order;
    try {
      order = await send();
      // The order they placed before, when no answer came. If it still waits for
      // payment, what's on screen now takes its place, as above.
      if (order.already_placed && !isSettled(order)) {
        rememberUnpaidOrder(order.id);
        order = await send();
      }
    } catch (err) {
      if (refused(err)) closeAttempt();
      orderRefused(err);
      setSubmitting(false);
      return;
    }
    goOnAnyway.current = false;
    if (isSettled(order)) {
      if (order.already_placed) toast.success("Your order had already gone through, so we didn't place another.", { duration: 8000 });
      if (user) refreshUser(); // their store credit: what this order took can't go to the next
      forgetUnpaidOrder();
      navigate(thankYouPage(order));
      return;
    }
    rememberUnpaidOrder(order.id);

    // Step 2 · open its payment page. If that fails, they can press the button
    // again, or change something first.
    try {
      const session = await orderService.checkout(order.id, form.paymentMethod);
      if (session?.url) { window.location.href = session.url; }
      else { navigate(`/order-success?id=${order.id}`); }
    } catch {
      toast.error("The payment page couldn't open, and you haven't been charged. Try again, or choose another way to pay.", { duration: 8000 });
      setSubmitting(false);
    }
  }

  function orderRefused(err) {
    const found = refusedDetails(err);
    if (Object.keys(found).length) { askFor(found); return; }
    // The API looked into the last order's payment first (see `replaces`), and
    // into the credit and points they have.
    const { paid, paying, credit, points } = err.response?.data?.details ?? {};
    const cantTell = Boolean(openAttempt());
    const reason = cantTell ? getServerMessage(err, CANT_TELL) : getErrorMessage(err, 'Could not place order');
    if (paid) {
      toast.success(reason, { duration: 8000 });
      navigate(`/order-success?id=${paid}`);
      return;
    }
    // Some were spent in another tab, say. The total goes by what's left now.
    if (credit !== undefined) {
      setAvailable({ credit, points });
      setCreditInput((typed) => Math.min(typed, credit));
      setPointsInput((typed) => Math.min(typed, points));
    }
    goOnAnyway.current = Boolean(paying);
    toast.error(reason, { duration: cantTell || err.response?.status === 409 ? 8000 : undefined });
    // It may be about something in the bag. If the order did go through, the bag
    // is empty by now, and this page would no longer have the button.
    if (err.response && !cantTell) refreshCart();
  }

  const page = arrivalOfAll(state, lastTry);
  if (page !== 'ready') {
    return (
      <>
        <SEO title="Checkout" />
        {page === 'failed'
          ? <LoadFailed page title="We couldn't load the checkout" onRetry={() => { retry(); lookAgain(); }} />
          : <CheckoutLoading />}
      </>
    );
  }

  if (items.length === 0) {
    // They paid, but came back here instead of to the thank-you page. Or their
    // order went through without their knowing: a cash order empties the bag.
    const placed = wentThrough ?? (lastOrder?.payment_status === 'paid' && lastOrder);
    if (placed) return <Navigate to={thankYouPage(placed)} replace />;
    return (
      <div className="container-site py-24 text-center">
        <h1 className="font-display text-h2 font-bold">Your cart is empty</h1>
        <Link to="/shop" className="mt-4 inline-block text-accent-text">Browse the shop</Link>
      </div>
    );
  }

  return (
    <>
      <SEO title="Checkout" />

      <div className="container-site py-8 md:py-12">
        <Link to="/cart" className="inline-flex items-center gap-1 text-sm text-muted hover:text-text">
          <ChevronLeft className="h-4 w-4" /> Back to cart
        </Link>

        {/* There are new things in the bag since. */}
        {wentThrough && (
          <p className="mt-6 rounded-lg border border-border p-4 text-sm">
            Your last order went through:{' '}
            <Link to={thankYouPage(wentThrough)} className="font-semibold text-accent-text">{wentThrough.order_number}</Link>.
            {' '}This is a new one.
          </p>
        )}

        <div className="mt-6 grid grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1fr)_400px]">
          <div>
            {/* Pill stepper */}
            {/* The numbered pills are wider than the labels they replaced,
                so below sm the step name drops and the index carries the
                progress. Keeping the words here overflowed a 375px phone. */}
            <ol className="mb-10 flex min-w-0 items-center">
              {STEPS.map((s, i) => (
                <li key={s} className={cn('flex items-center', i < STEPS.length - 1 && 'flex-1')}>
                  <motion.button
                    type="button"
                    onClick={() => i < step && setStep(i)}
                    disabled={i > step}
                    animate={justCompleted === i && !prefersReduced ? { scale: [1, 1.15, 1] } : { scale: 1 }}
                    transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    className={cn(
                      'label-mono inline-flex shrink-0 items-center gap-2 rounded-pill px-2.5 py-1.5 transition-all sm:px-3.5',
                      i <= step
                        ? '!text-on-accent bg-accent'
                        : 'cursor-default bg-highlight',
                      i < step && 'cursor-pointer hover:bg-accent-hover',
                    )}
                  >
                    {i < step ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <span className="tabular-nums opacity-70">{String(i + 1).padStart(2, '0')}</span>
                    )}
                    <span className="hidden sm:inline">{s}</span>
                    <span className="sr-only sm:hidden">{s}</span>
                  </motion.button>
                  {i < STEPS.length - 1 && (
                    <div className="relative mx-1.5 h-px min-w-[8px] flex-1 overflow-hidden bg-border sm:mx-2">
                      <motion.div
                        className="absolute inset-y-0 left-0 bg-accent"
                        initial={{ width: 0 }}
                        animate={{ width: i < step ? '100%' : '0%' }}
                        transition={prefersReduced ? { duration: 0 } : { duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                      />
                    </div>
                  )}
                </li>
              ))}
            </ol>

            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                variants={fadeInUp}
                initial="initial"
                animate="animate"
                exit={{ opacity: 0, y: -10 }}
                className="card p-6 md:p-8"
              >
                {/* ── Step 0: Information ── */}
                {step === 0 && (
                  <div className="space-y-5">
                    <h2 className="font-display text-h3 font-bold">Contact</h2>
                    <Input floating {...needed('email')} type="email" label="Email" value={form.email}
                      autoComplete="email" inputMode="email"
                      onChange={(e) => setField('email', e.target.value)} />
                    <h2 className="pt-2 font-display text-h3 font-bold">Shipping address</h2>
                    {user && savedAddresses.length > 0 && (
                      <div className="space-y-2">
                        {savedAddresses.map((a) => (
                          <label
                            key={a.id}
                            className={cn(
                              'flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm transition-colors',
                              selectedAddressId === a.id ? 'border-accent bg-accent/5' : 'border-border hover:border-text',
                            )}
                          >
                            <input type="radio" name="savedAddress" className="mt-1 accent-accent"
                              checked={selectedAddressId === a.id}
                              onChange={() => applySavedAddress(a)} />
                            <div>
                              <div className="font-medium">
                                {a.label || a.name}
                                {a.is_default && <span className="ml-2 text-xs font-semibold text-accent-text">Default</span>}
                              </div>
                              <div className="text-xs text-muted">
                                {a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city}
                              </div>
                            </div>
                          </label>
                        ))}
                        <label
                          className={cn(
                            'flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition-colors',
                            selectedAddressId === null ? 'border-accent bg-accent/5' : 'border-border hover:border-text',
                          )}
                        >
                          <input type="radio" name="savedAddress" className="accent-accent"
                            checked={selectedAddressId === null}
                            onChange={selectNewAddress} />
                          <span className="font-medium">Use a different address</span>
                        </label>
                      </div>
                    )}
                    {/* TODO: Future enhancement · integrate GhanaPostGPS digital address (GA-123-4567 format) lookup */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Input floating {...needed('firstName')} label="First name" value={form.firstName} autoComplete="given-name"
                        onChange={(e) => setField('firstName', e.target.value)} />
                      <Input floating label="Last name" value={form.lastName} autoComplete="family-name"
                        onChange={(e) => setField('lastName', e.target.value)} />
                    </div>
                    <Input floating {...needed('address')} label="Address" value={form.address} autoComplete="address-line1"
                      onChange={(e) => setField('address', e.target.value)} />
                    <Input floating label="Apartment, suite, etc. (optional)" value={form.apartment} autoComplete="address-line2"
                      onChange={(e) => setField('apartment', e.target.value)} />
                    <div className="grid gap-4 sm:grid-cols-3">
                      <Input floating {...needed('city')} label="City" value={form.city} autoComplete="address-level2" onChange={(e) => setField('city', e.target.value)} />
                      {/* Ghana's 16 regions (delivery can be priced by region), and the
                          GhanaPost GPS digital address couriers use, in place of the
                          US-style State and ZIP fields that were here. */}
                      <RegionSelect {...needed('state')} value={form.state} onChange={(e) => setField('state', e.target.value)} />
                      <Input floating label="GhanaPost GPS (optional)" value={form.zip} autoComplete="off" onChange={(e) => setField('zip', e.target.value.toUpperCase())} />
                    </div>
                    <Input floating {...needed('phone')} label="Phone" value={form.phone}
                      autoComplete="tel" inputMode="tel"
                      onChange={(e) => setField('phone', sanitizePhone(e.target.value))} />
                  </div>
                )}

                {/* ── Step 1: Shipping ── */}
                {step === 1 && (
                  <div className="space-y-4">
                    <h2 className="font-display text-h3 font-bold">Shipping method</h2>
                    {/* Estimates as published on the Shipping page (and repeated in
                        the order email), counted from dispatch. */}
                    {[
                      { id: 'standard', title: 'Standard', meta: 'Usually 5–7 business days after dispatch', cost: standardFee === 0 ? 'Free' : formatCurrency(standardFee) },
                      { id: 'express',  title: 'Express',  meta: 'Usually 2–3 business days after dispatch', cost: formatCurrency(expressFee) },
                    ].map((opt) => (
                      <label
                        key={opt.id}
                        className={cn(
                          'flex cursor-pointer items-center justify-between rounded-lg border p-4 transition-colors',
                          form.shipping === opt.id ? 'border-accent bg-accent/5' : 'border-border hover:border-text',
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <input type="radio" name="shipping" value={opt.id}
                            checked={form.shipping === opt.id}
                            onChange={() => setField('shipping', opt.id)}
                            className="accent-accent" />
                          <div>
                            <div className="font-medium">{opt.title}</div>
                            <div className="text-xs text-muted">{opt.meta}</div>
                          </div>
                        </div>
                        <div className="font-mono font-semibold">{opt.cost}</div>
                      </label>
                    ))}
                    <p className="text-xs text-muted">
                      Orders leave us within 1–2 business days of confirmed payment. Times are estimates, not guarantees.{' '}
                      <Link to="/shipping" className="underline underline-offset-2 hover:text-text">Shipping info</Link>
                    </p>
                  </div>
                )}

                {/* ── Step 2: Payment ── */}
                {step === 2 && (
                  <div className="space-y-5">
                    <h2 className="font-display text-h3 font-bold">Payment</h2>
                    <p className="eyebrow">{nothingToPay ? 'No payment needed' : 'Payment method'}</p>
                    {/* It fades where it is, so that nothing moves under the customer's
                        finger: what covers the order is chosen below it. */}
                    <fieldset disabled={nothingToPay} className={cn('min-w-0 space-y-3 transition-opacity duration-300', nothingToPay && 'pointer-events-none opacity-40')}>
                      {paystackEnabled && (
                        <>
                          {/* Mobile Money */}
                          <label className={cn(
                            'flex cursor-pointer items-start gap-4 rounded-xl border p-5 transition-colors',
                            payingBy === 'mobile_money' ? 'border-accent bg-accent/5' : 'border-border hover:border-text',
                          )}>
                            <input type="radio" name="paymentMethod" value="mobile_money"
                              checked={payingBy === 'mobile_money'}
                              onChange={() => setField('paymentMethod', 'mobile_money')}
                              className="accent-accent mt-0.5" />
                            <div className="flex-1">
                              <div className="font-semibold">Mobile Money</div>
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {['MTN', 'Vodafone', 'AirtelTigo'].map((n) => (
                                  <span key={n} className="rounded-full bg-border px-2 py-0.5 text-xs text-muted">{n}</span>
                                ))}
                              </div>
                              {form.paymentMethod === 'mobile_money' && (
                                <p className={cn('mt-2 text-xs text-muted', nothingToPay && 'invisible')}>
                                  You&rsquo;ll be redirected to Paystack to complete payment via mobile money, securely.
                                </p>
                              )}
                            </div>
                          </label>

                          {/* Card */}
                          <label className={cn(
                            'flex cursor-pointer items-start gap-4 rounded-xl border p-5 transition-colors',
                            payingBy === 'card' ? 'border-accent bg-accent/5' : 'border-border hover:border-text',
                          )}>
                            <input type="radio" name="paymentMethod" value="card"
                              checked={payingBy === 'card'}
                              onChange={() => setField('paymentMethod', 'card')}
                              className="accent-accent mt-0.5" />
                            <div className="flex-1">
                              <div className="font-semibold">Card / Bank transfer</div>
                              {form.paymentMethod === 'card' && (
                                <p className={cn('mt-2 text-xs text-muted', nothingToPay && 'invisible')}>
                                  You&rsquo;ll be redirected to Paystack to complete payment via card or bank transfer, securely.
                                </p>
                              )}
                            </div>
                          </label>
                        </>
                      )}

                      {codEnabled && (
                        /* Cash on Delivery */
                        <label className={cn(
                          'flex cursor-pointer items-start gap-4 rounded-xl border p-5 transition-colors',
                          payingBy === 'cod' ? 'border-accent bg-accent/5' : 'border-border hover:border-text',
                        )}>
                          <input type="radio" name="paymentMethod" value="cod"
                            checked={payingBy === 'cod'}
                            onChange={() => setField('paymentMethod', 'cod')}
                            className="accent-accent mt-0.5" />
                          <div className="flex-1">
                            <div className="font-semibold">Cash on Delivery</div>
                            <div className="text-xs text-muted mt-0.5">Pay when your order arrives</div>
                            {form.paymentMethod === 'cod' && (
                              <div className={cn('mt-3 rounded-lg border border-border bg-surface p-3 text-xs text-muted', nothingToPay && 'invisible')}>
                                We&rsquo;ll call or WhatsApp you on{' '}
                                <strong>{form.phone}</strong>{' '}
                                to confirm your order before dispatch.
                              </div>
                            )}
                          </div>
                        </label>
                      )}

                      {!paystackEnabled && !codEnabled && (
                        <div className="rounded-lg border border-border p-4 text-sm text-muted">
                          Online payments are currently unavailable. Please contact us to place an order.
                        </div>
                      )}
                    </fieldset>

                    {/* Store credit */}
                    {availableCredit > 0 && (
                      <div className="rounded-lg border border-border p-4">
                        <label className="flex cursor-pointer items-center justify-between gap-3">
                          <div>
                            <div className="text-sm font-medium">
                              Apply store credit. <span className="font-mono tabular-nums">{formatCurrency(availableCredit)}</span> available
                            </div>
                            {applyCredit && (
                              <div className="mt-2">
                                <input type="number" min={0.01} max={availableCredit} step={0.01}
                                  inputMode="decimal"
                                  value={creditInput || availableCredit}
                                  onChange={(e) => setCreditInput(Math.min(Math.max(0, Number(e.target.value)), availableCredit))}
                                  className="w-32 rounded-lg border border-border bg-bg px-3 py-1.5 text-sm font-mono"
                                />
                              </div>
                            )}
                          </div>
                          <input type="checkbox" checked={applyCredit}
                            onChange={(e) => setApplyCredit(e.target.checked)}
                            className="accent-accent h-4 w-4" />
                        </label>
                      </div>
                    )}

                    {/* Loyalty points */}
                    {loyaltyEnabled && loyalty && pointsBalance >= minRedeemPoints && (
                      <div className="rounded-lg border border-border p-4">
                        <label className="flex cursor-pointer items-center justify-between gap-3">
                          <div>
                            <div className="text-sm font-medium">
                              Redeem loyalty points. <span className="font-mono tabular-nums">{pointsBalance}</span> pts available
                            </div>
                            {applyPoints && (
                              <>
                                <div className="mt-2">
                                  <input type="number" min={minRedeemPoints} max={maxEligiblePoints} step={1}
                                    inputMode="numeric"
                                    value={pointsInput || maxEligiblePoints}
                                    onChange={(e) => setPointsInput(Math.min(Math.max(0, Math.floor(Number(e.target.value))), maxEligiblePoints))}
                                    className="w-32 rounded-lg border border-border bg-bg px-3 py-1.5 text-sm font-mono"
                                  />
                                </div>
                                <p className="mt-1.5 text-xs text-muted">
                                  {pointsUsed > 0
                                    ? <>Use {pointsUsed} points → {formatCurrency(pointsCediUsed)} off</>
                                    : <>Points are used {minRedeemPoints} or more at a time{maxEligiblePoints < minRedeemPoints ? `; this order can take ${maxEligiblePoints}` : ''}.</>}
                                </p>
                              </>
                            )}
                          </div>
                          <input type="checkbox" checked={applyPoints}
                            onChange={(e) => setApplyPoints(e.target.checked)}
                            className="accent-accent h-4 w-4" />
                        </label>
                      </div>
                    )}

                    {/* Promo code */}
                    <form onSubmit={(e) => { e.preventDefault(); handleCouponBlur(); }}>
                      <Input label="Promo code (optional)" placeholder="Enter a code"
                        value={form.coupon}
                        onChange={(e) => setField('coupon', e.target.value.toUpperCase())}
                        onBlur={handleCouponBlur} />
                      <div className="mt-1 min-h-[1.25rem] text-xs">
                        {couponLoading && <p className="text-muted">Checking…</p>}
                        {!couponLoading && couponError && (
                          <p className="text-error">
                            {couponError}
                            {couponError === CANT_CHECK && <button type="submit" className="ml-1 underline underline-offset-2">Try again</button>}
                          </p>
                        )}
                        {!couponLoading && couponPreview && (
                          <p className="text-sm font-medium text-success">✓ {couponPreview.label}</p>
                        )}
                      </div>
                    </form>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>

            {/* Navigation. On a phone the last button needs the whole width, so
                Back goes under it. */}
            <div className={cn('mt-6 flex justify-between gap-3', step === STEPS.length - 1 && 'flex-col-reverse sm:flex-row')}>
              {step > 0 ? (
                <Button variant="ghost" onClick={() => setStep((s) => s - 1)}>Back</Button>
              ) : <span />}

              {step < STEPS.length - 1 ? (
                <Button onClick={() => detailsGiven() && setStep((s) => s + 1)}>Continue</Button>
              ) : (
                <div className="flex flex-col items-stretch gap-3 sm:ml-auto sm:max-w-sm sm:flex-1">
                  {/* Trust row */}
                  <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-3 border-t border-border text-xs text-muted">
                    <span className="flex items-center gap-1.5">
                      <Lock size={11} /> Secure checkout
                    </span>
                    {freeFrom !== null && (
                      <span className="flex items-center gap-1.5">
                        <Truck size={11} /> Free shipping on {formatCurrency(freeFrom)}+
                      </span>
                    )}
                    {/* The real number from Admin → Settings; hidden until one is set
                        (this used to show a "+233 XX XXX XXXX" placeholder). */}
                    {whatsapp && (
                      <a href={whatsapp.href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 hover:text-text">
                        <Phone size={11} /> WhatsApp {whatsapp.number}
                      </a>
                    )}
                  </div>
                  {/* Always there, or a screen reader wouldn't say it when it's filled in. */}
                  <p role="status" className={cn('text-balance text-center text-sm', !nothingToPay && 'sr-only')}>
                    {nothingToPay && 'Nothing left to pay. Your order is confirmed as soon as you place it.'}
                  </p>
                  <Button size="lg" onClick={placeOrder} loading={submitting} className="w-full">
                    Place order · <span className="font-mono tabular-nums">{formatCurrency(total)}</span>
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Sticky order summary */}
          <aside className="xl:sticky xl:top-24 xl:self-start">
            <div className="rounded-xl border border-border bg-surface p-6">
              <h2 className="font-display text-lg font-semibold">Order summary</h2>
              <ul className="mt-5 space-y-4">
                {items.map((it) => (
                  <li key={it.id} className="flex gap-3">
                    <div className="relative shrink-0">
                      <img src={imageUrl(it.image, 120) ?? 'https://placehold.co/64'} alt=""
                        className="h-16 w-14 rounded-md object-cover" loading="lazy" />
                      <span className="absolute -right-2 -top-2 grid h-5 w-5 place-items-center rounded-full bg-text text-xs font-semibold text-bg">
                        {it.quantity}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1 text-sm">
                      <div className="truncate font-medium">{it.name}</div>
                      <div className="text-xs text-muted">
                        {[it.size, it.color].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                    <div className="text-sm font-mono font-semibold">
                      {formatCurrency(Number(it.price) * it.quantity)}
                    </div>
                  </li>
                ))}
              </ul>
              <dl className="mt-5 space-y-2 border-t border-border pt-4 text-sm">
                <div className="flex justify-between">
                  <dt><Label>Subtotal</Label></dt>
                  <dd className="font-mono tabular-nums">{formatCurrency(subtotal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt><Label>Shipping</Label></dt>
                  <dd>
                    {couponPreview?.type === 'free_shipping' ? (
                      <>
                        <span className="font-mono tabular-nums line-through text-muted">{formatCurrency(shippingCost)}</span>
                        <span className="ml-1 font-medium text-success">Free</span>
                      </>
                    ) : shippingCost === 0 ? 'Free' : <span className="font-mono tabular-nums">{formatCurrency(shippingCost)}</span>}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt><Label>VAT ({taxPct}%)</Label></dt>
                  <dd className="font-mono tabular-nums">{formatCurrency(tax)}</dd>
                </div>
                {bundle.discount > 0 && (
                  <div className="flex justify-between text-success">
                    <dt><Label>Bundle · {bundle.note}</Label></dt>
                    <dd className="font-mono font-medium tabular-nums">− {formatCurrency(bundle.discount)}</dd>
                  </div>
                )}
                {couponPreview && couponPreview.type !== 'free_shipping' && (
                  <div className="flex justify-between text-success">
                    <dt><Label>Discount</Label></dt>
                    <dd className="font-mono font-medium tabular-nums">− {formatCurrency(couponPreview.discount)}</dd>
                  </div>
                )}
                {creditUsed > 0 && (
                  <div className="flex justify-between text-success">
                    <dt><Label>Store credit</Label></dt>
                    <dd className="font-mono font-medium tabular-nums">− {formatCurrency(creditUsed)}</dd>
                  </div>
                )}
                {pointsCediUsed > 0 && (
                  <div className="flex justify-between text-success">
                    <dt><Label>Points redeemed</Label></dt>
                    <dd className="font-mono font-medium tabular-nums">− {formatCurrency(pointsCediUsed)}</dd>
                  </div>
                )}
                {rounding > 0 && (
                  <div className="flex justify-between text-success">
                    <dt><Label>Rounding</Label></dt>
                    <dd className="font-mono font-medium tabular-nums">− {formatCurrency(rounding)}</dd>
                  </div>
                )}
                <div className="flex justify-between border-t border-border pt-3 text-base">
                  <dt><Label className="!text-text">Total</Label></dt>
                  <dd className="font-mono text-lg font-bold tabular-nums">{formatCurrency(total)}</dd>
                </div>
              </dl>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
