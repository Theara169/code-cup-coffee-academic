/**
 * Code Cup Coffee (Academic Edition) — Order Management Service (LocalStorage)
 */
import { ACTIVE_ORDER_STATUSES, ORDER_STATUS, PAYMENT_STATUS, STORAGE_KEYS } from '../core/constants.js';
import { generateId, generateOrderNumber, roundCurrency } from '../core/helpers.js';
import { storage } from '../core/storage.js';
import { authService } from './authService.js';

const getStoredOrders = () => {
  const orders = storage.get(STORAGE_KEYS.ORDERS, []);
  return Array.isArray(orders) ? orders : [];
};

const saveOrders = (orders) => {
  storage.set(STORAGE_KEYS.ORDERS, orders);
};

const resolveOrderItems = (items = []) => {
  const products = storage.get(STORAGE_KEYS.PRODUCTS, []);
  return items.map((item) => {
    const product = products.find(
      (p) =>
        p.id === item.productId ||
        (Array.isArray(p.variants) && p.variants.some((v) => v.id === item.variantId))
    );
    if (!product || product.is_available === false) {
      const err = new Error('Selected product is unavailable');
      err.status = 400;
      throw err;
    }

    const variant =
      (product.variants || []).find((v) => v.id === item.variantId) ||
      (product.variants || []).find((v) => v.is_available !== false);

    if (!variant || variant.is_available === false) {
      const err = new Error('Selected variant is unavailable');
      err.status = 400;
      throw err;
    }

    const quantity = Number(item.quantity || 1);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      const err = new Error('Invalid item quantity');
      err.status = 400;
      throw err;
    }

    let customizationCost = 0;
    const selectedCustomizations = Array.isArray(item.selectedCustomizations)
      ? item.selectedCustomizations
      : [];

    for (const sel of selectedCustomizations) {
      for (const group of product.customizations || []) {
        const opt = (group.options || []).find((o) => o.name === sel.optionName);
        if (opt) customizationCost += Number(opt.price || 0);
      }
    }

    const unitPrice = roundCurrency(
      Number(product.base_price) + Number(variant.price_adjustment || 0) + customizationCost
    );
    const subtotal = roundCurrency(unitPrice * quantity);

    return {
      productId: product.id,
      variantId: variant.id,
      name: product.name,
      variantName: variant.name,
      size: variant.size,
      temperature: variant.temperature,
      quantity,
      unitPrice,
      subtotal,
      selectedCustomizations,
    };
  });
};

export const orderService = {
  /**
   * Creates a new order in LocalStorage associated with the signed-in Clerk user.
   */
  async createOrder({ notes = 'Placed via Web Storefront', items = [], orderSource = 'WEB', customerName, customerPhone } = {}) {
    const user = authService.getCurrentUser();
    if (!user?.clerkId) {
      const err = new Error('Authentication required');
      err.status = 401;
      throw err;
    }

    const resolvedItems = resolveOrderItems(items);
    if (!resolvedItems.length) {
      const err = new Error('Cart is empty');
      err.status = 400;
      throw err;
    }

    const subtotal = roundCurrency(resolvedItems.reduce((sum, i) => sum + i.subtotal, 0));
    const now = new Date().toISOString();

    const order = {
      id: generateId(),
      order_number: generateOrderNumber(),
      clerk_user_id: user.clerkId,
      customer_name: customerName || user.name || 'Coffee Lover',
      customer_email: user.email || '',
      customer_phone: customerPhone || user.phoneNumber || '',
      status: ORDER_STATUS.PENDING_PAYMENT,
      payment_status: PAYMENT_STATUS.UNPAID,
      currency: 'USD',
      subtotal,
      discount_amount: 0,
      tax_amount: 0,
      delivery_fee: 0,
      total_amount: subtotal,
      notes,
      order_source: orderSource,
      items: resolvedItems,
      created_at: now,
      updated_at: now,
    };

    const orders = getStoredOrders();
    orders.unshift(order);
    saveOrders(orders);

    return { data: order };
  },

  async getOrder(orderIdentifier) {
    const orders = getStoredOrders();
    const order = orders.find(
      (o) => o.id === orderIdentifier || o.order_number === orderIdentifier
    );
    if (!order) {
      const err = new Error('Order not found');
      err.status = 404;
      throw err;
    }
    return order;
  },

  async getUserOrders() {
    const user = authService.getCurrentUser();
    if (!user?.clerkId) return [];
    const orders = getStoredOrders();
    return orders
      .filter((o) => o.clerk_user_id === user.clerkId)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, 25);
  },

  async getAllOrders(filter = 'ALL', orderNumber = '') {
    let orders = getStoredOrders();
    if (filter === 'ACTIVE') {
      orders = orders.filter((o) => ACTIVE_ORDER_STATUSES.has(o.status));
    } else if (filter && filter !== 'ALL') {
      orders = orders.filter((o) => o.status === filter);
    }

    if (orderNumber) {
      const q = orderNumber.trim().toLowerCase();
      orders = orders.filter((o) => (o.order_number || '').toLowerCase().includes(q));
    }

    return orders.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  },

  async updateStatus(orderId, status) {
    const orders = getStoredOrders();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) throw new Error('Order not found');

    orders[idx] = {
      ...orders[idx],
      status,
      updated_at: new Date().toISOString(),
    };
    saveOrders(orders);
    return orders[idx];
  },

  async cancelOrder(orderId) {
    const orders = getStoredOrders();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) throw new Error('Order not found');

    orders[idx] = {
      ...orders[idx],
      status: ORDER_STATUS.CANCELLED,
      payment_status:
        orders[idx].payment_status === PAYMENT_STATUS.SUCCESS
          ? PAYMENT_STATUS.SUCCESS
          : PAYMENT_STATUS.CANCELLED,
      updated_at: new Date().toISOString(),
    };
    saveOrders(orders);
    return orders[idx];
  },
};
