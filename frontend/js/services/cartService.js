/**
 * Code Cup Coffee (Academic Edition) — Shopping Cart Service
 * Uses centralized storage service and syncs across browser tabs.
 */
import { STORAGE_KEYS } from '../core/constants.js';
import { roundCurrency } from '../core/helpers.js';
import { storage } from '../core/storage.js';

let cartItems = storage.get(STORAGE_KEYS.CART, []);
if (!Array.isArray(cartItems)) cartItems = [];
const subscribers = new Set();

const generateVariantKey = (id, options = {}, variantId) => {
  const size = options.size || 'Medium';
  const temp = options.temperature || 'Def';
  const milk = options.milk || 'Reg';
  const sugar = options.sweetness || '100';
  const ice = options.iceLevel || 'Norm';
  const warm = options.bakeryWarm || 'Def';
  const shots = options.extraShots || 0;
  return `${variantId || id}__sz_${size}__tmp_${temp}__mlk_${milk}__sgr_${sugar}__ice_${ice}__wrm_${warm}__sht_${shots}`.replace(/\s+/g, '_');
};

const saveCart = () => {
  storage.set(STORAGE_KEYS.CART, cartItems);
};

export const cartService = {
  getItems() {
    return [...cartItems];
  },

  getItem(variantKey) {
    return cartItems.find((i) => i.variantKey === variantKey || i.id === variantKey || i.productId === variantKey);
  },

  getItemCount() {
    return cartItems.reduce((acc, item) => acc + (item.quantity || 1), 0);
  },

  getSubtotal() {
    const total = cartItems.reduce((acc, item) => acc + item.unitPrice * (item.quantity || 1), 0);
    return roundCurrency(total);
  },

  async addItem({ id, variantId, customizationTotal, name, unitPrice, quantity = 1, imageUrl, options = {} }) {
    const variantKey = generateVariantKey(id, options, variantId);
    const existing = cartItems.find((i) => i.variantKey === variantKey || i.id === variantKey);

    if (existing) {
      existing.quantity += quantity;
      existing.unitPrice = unitPrice;
      existing.customizationTotal = customizationTotal;
      existing.subtotal = roundCurrency(existing.quantity * existing.unitPrice);
    } else {
      cartItems.push({
        id: variantKey,
        variantKey,
        productId: id,
        variantId,
        customizationTotal,
        name,
        unitPrice,
        quantity,
        subtotal: roundCurrency(unitPrice * quantity),
        imageUrl,
        options,
      });
    }

    saveCart();
    this.notify();
  },

  updateItem(oldVariantKey, { id, variantId, customizationTotal, name, unitPrice, quantity = 1, imageUrl, options = {} }) {
    const newVariantKey = generateVariantKey(id, options, variantId);
    const existingIndex = cartItems.findIndex((i) => i.variantKey === oldVariantKey || i.id === oldVariantKey);

    if (existingIndex !== -1) {
      const collisionIndex = cartItems.findIndex(
        (i, idx) => idx !== existingIndex && (i.variantKey === newVariantKey || i.id === newVariantKey)
      );

      if (collisionIndex !== -1) {
        cartItems[collisionIndex].quantity += quantity;
        cartItems[collisionIndex].subtotal = roundCurrency(
          cartItems[collisionIndex].quantity * cartItems[collisionIndex].unitPrice
        );
        cartItems.splice(existingIndex, 1);
      } else {
        cartItems[existingIndex] = {
          ...cartItems[existingIndex],
          id: newVariantKey,
          variantKey: newVariantKey,
          productId: id,
          variantId,
          customizationTotal,
          name,
          unitPrice,
          quantity,
          subtotal: roundCurrency(unitPrice * quantity),
          imageUrl: imageUrl || cartItems[existingIndex].imageUrl,
          options,
        };
      }

      saveCart();
      this.notify();
    }
  },

  updateQuantity(variantKey, delta) {
    cartItems = cartItems
      .map((item) => {
        if (item.variantKey === variantKey || item.id === variantKey || item.productId === variantKey) {
          const nextQty = item.quantity + delta;
          return {
            ...item,
            quantity: nextQty,
            subtotal: roundCurrency(nextQty * item.unitPrice),
          };
        }
        return item;
      })
      .filter((item) => item.quantity > 0);

    saveCart();
    this.notify();
  },

  removeItem(variantKey) {
    cartItems = cartItems.filter(
      (item) => item.variantKey !== variantKey && item.id !== variantKey && item.productId !== variantKey
    );
    saveCart();
    this.notify();
  },

  clearCart() {
    cartItems = [];
    saveCart();
    this.notify();
  },

  subscribe(callback) {
    subscribers.add(callback);
    callback({
      items: this.getItems(),
      count: this.getItemCount(),
      subtotal: this.getSubtotal(),
    });
    return () => subscribers.delete(callback);
  },

  notify() {
    const payload = {
      items: this.getItems(),
      count: this.getItemCount(),
      subtotal: this.getSubtotal(),
    };
    subscribers.forEach((fn) => fn(payload));
  },
};

storage.subscribe(STORAGE_KEYS.CART, () => {
  const next = storage.get(STORAGE_KEYS.CART, []);
  cartItems = Array.isArray(next) ? next : [];
  cartService.notify();
});
