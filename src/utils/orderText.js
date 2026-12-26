// How an order's stored values read in the admin.
import { formatCurrency } from './format.js';

const PAYMENT_LABELS = {
  cod: 'Cash on delivery',
  paystack: 'Paystack',
  manual_cash: 'Cash',
  manual_momo: 'Mobile money',
};

export const paymentLabel = (method) => PAYMENT_LABELS[method] ?? method ?? '—';

// Store credit, points or a discount can cover a whole order.
const nothingToPay = ({ total }) => Number(total) === 0;

// How an order is paid: "Paystack".
export const paidBy = (order) => (nothingToPay(order) ? 'Nothing to pay' : paymentLabel(order.payment_method));

// How far a payment got: "paid". A refund that waits is on the Today page.
const PAYMENT_STATES = { refunding: 'refund being sent', refund_failed: 'refund waiting' };
export const paymentState = (status) => PAYMENT_STATES[status] ?? status;

// Both: "Paystack · paid". With nothing to pay, that it's paid goes without saying.
export const paymentOf = (order) => (nothingToPay(order) && order.payment_status === 'paid'
  ? paidBy(order)
  : `${paidBy(order)} · ${paymentState(order.payment_status)}`);

// The delivery address fields an admin fills in, named as checkout stores them.
export const ADDRESS_FIELDS = [
  ['name', 'Name'],
  ['line1', 'Address'],
  ['line2', 'Apartment, suite, etc. (optional)'],
  ['city', 'City'],
  ['state', 'Region'],
  ['zip', 'GhanaPost GPS (optional)'],
  ['phone', 'Phone'],
];

// An order's address under checkout's names. Orders an admin edited before
// these pages used them can also hold a street and region under the old names,
// typed in later than the ones from checkout, so those win.
export function readAddress(stored) {
  let address = stored;
  if (typeof stored === 'string') {
    try { address = JSON.parse(stored); } catch { address = null; }
  }
  const { address_line1: line1, region: state, ...rest } = address ?? {};
  return { ...rest, ...(line1 ? { line1 } : {}), ...(state ? { state } : {}) };
}

const EDIT_LABELS = {
  status: 'Status',
  shipping_address: 'Address',
  admin_notes: 'Internal note',
  items: 'Item',
  total: 'Total',
  refund: 'Refund',
  manual_refund: 'Manual refund',
  return_refund: 'Refund of a return',
  refunding: 'Refund being sent',
  refund_failed: 'Refund waiting',
};

// Older rows know an item only by its id.
const itemName = ({ item, added, removed, id }) =>
  item ?? (added ? `Variant ${added}` : `Item ${removed ?? id}`);

function editValue(field, value) {
  if (value == null || value === '') return '—';
  if (field === 'total') return formatCurrency(value);
  if (field === 'shipping_address') {
    const address = readAddress(value);
    return ADDRESS_FIELDS.map(([key]) => address[key]).filter(Boolean).join(', ') || '—';
  }
  if (typeof value !== 'object') return String(value);
  if (value.qty != null) return `${itemName(value)} × ${value.qty}`;
  // What an order without money was paid with, when it's refunded.
  const back = [
    value.credit > 0 && `${formatCurrency(value.credit)} of store credit`,
    value.points > 0 && `${value.points} ${value.points === 1 ? 'point' : 'points'}`,
  ].filter(Boolean);
  if (back.length) return back.join(' and ');
  return value.amount == null ? '—' : formatCurrency(value.amount);
}

// One row of an order's edit history, in words.
export function describeEdit({ field, before_value: before, after_value: after }) {
  const label = EDIT_LABELS[field] ?? field;
  // Notes are only ever added to, so show the new one, not all of them twice.
  if (field === 'admin_notes') {
    return { label, before: '—', after: String(after ?? '').slice(String(before ?? '').length).trim() || '—' };
  }
  return { label, before: editValue(field, before), after: editValue(field, after) };
}
