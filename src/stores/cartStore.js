import { create } from 'zustand';
import { cartService } from '../services/index.js';
import { cartState } from './cartState.js';

export const useCartStore = create(cartState(cartService));
