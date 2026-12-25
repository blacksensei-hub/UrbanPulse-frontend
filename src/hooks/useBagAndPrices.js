import { useCartStore } from '../stores/cartStore.js';
import { useSettingsStore } from '../stores/settingsStore.js';
import { arrival, arrivalOfAll } from '../utils/arrival.js';

// The bag page and the checkout add up the bag with the store's own delivery
// prices, VAT and bundles. App.jsx asks for both when the site opens. This says
// whether they're here: without either of them the total would be made up.
export function useBagAndPrices() {
  const bag = useCartStore(arrival);
  const prices = useSettingsStore(arrival);
  return {
    state: arrivalOfAll(bag, prices),
    retry: () => {
      if (bag === 'failed') useCartStore.getState().refresh();
      if (prices === 'failed') useSettingsStore.getState().load();
    },
  };
}
