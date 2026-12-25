// The bag: what's in it, whether it has arrived, and the panel that shows it.
// Apart from cartStore.js so the tests can give it a service of their own.
export const cartState = (service) => (set, get) => {
  // Every answer is the whole bag, and answers can overtake each other: when
  // something is added while the bag is still loading, the bag that was asked
  // for first can arrive last, without it. So a bag that was asked for earlier
  // than the newest one shown is left alone.
  let asked = 0;
  let newest = 0;
  const show = (turn, cart, rest) => {
    newest = Math.max(newest, turn);
    set({ cart, loaded: true, failed: false, ...rest });
  };

  return {
    cart: { items: [], subtotal: 0, id: null },
    // Until it's loaded, the empty cart above says nothing (utils/arrival.js).
    loaded: false,
    failed: false,
    drawerOpen: false,
    bouncing: false,

    openDrawer: () => set({ drawerOpen: true }),
    closeDrawer: () => set({ drawerOpen: false }),
    toggleDrawer: () => set((s) => ({ drawerOpen: !s.drawerOpen })),

    refresh: async () => {
      const turn = ++asked;
      set({ failed: false });
      try {
        const cart = await service.get();
        if (turn > newest) show(turn, cart);
      } catch {
        set({ failed: true }); // a bag that was already here stays
      }
    },

    add: async (variant_id, quantity = 1) => {
      const turn = ++asked;
      const cart = await service.add(variant_id, quantity);
      show(turn, cart, { drawerOpen: true, bouncing: true });
      setTimeout(() => set({ bouncing: false }), 600);
    },

    update: async (id, quantity) => {
      const turn = ++asked;
      show(turn, await service.update(id, quantity));
    },

    remove: async (id) => {
      const turn = ++asked;
      show(turn, await service.remove(id));
    },

    itemCount: () => get().cart.items.reduce((n, it) => n + it.quantity, 0),
  };
};
