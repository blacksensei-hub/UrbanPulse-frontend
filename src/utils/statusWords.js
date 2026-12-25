// What a customer reads for each order status, wherever one shows: their
// orders, the thank-you page and order tracking.
const STATUS_WORDS = {
  pending: 'Waiting for payment',
  awaiting_confirmation: "We've got your order",
  paid: 'Confirmed',
  processing: 'Being prepared',
  shipped: 'On its way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

export const statusWords = (status) => STATUS_WORDS[status] ?? 'In progress';
