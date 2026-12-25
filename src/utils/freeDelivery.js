// The order value from which delivery is free, or null until the store's
// settings have arrived. Pages don't name an amount before that: they'd promise
// one and then another.
export const freeDeliveryFrom = ({ loaded, settings }) =>
  (loaded ? Number(settings.free_shipping_threshold_ghs ?? 1000) : null);
