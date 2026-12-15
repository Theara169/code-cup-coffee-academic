/**
 * Code Cup Coffee (Academic Edition) — Core Constants
 * Centralizes LocalStorage keys, schema version, order statuses, and Clerk config.
 */

export const SCHEMA_VERSION = 1;

export const STORAGE_KEYS = {
  SCHEMA_VERSION: 'ccc_schema_version',
  PRODUCTS: 'ccc_products',
  CATEGORIES: 'ccc_categories',
  ORDERS: 'ccc_orders',
  CART: 'ccc_cart_items_v2',
  INGREDIENTS: 'ccc_ingredients',
  PROFILES: 'ccc_profiles',
  SETTINGS: 'ccc_settings',
  FAVORITES: 'ccc_favorites_v1',
  TOKEN: 'ccc_jwt_token',
  USER: 'ccc_user_profile',
};

export const ORDER_STATUS = {
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  PAID: 'PAID',
  CONFIRMED: 'CONFIRMED',
  PREPARING: 'PREPARING',
  READY: 'READY',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
};

export const ACTIVE_ORDER_STATUSES = new Set([
  ORDER_STATUS.PAID,
  ORDER_STATUS.CONFIRMED,
  ORDER_STATUS.PREPARING,
  ORDER_STATUS.READY,
]);

export const PAYMENT_STATUS = {
  UNPAID: 'UNPAID',
  PENDING: 'PENDING',
  SUCCESS: 'SUCCESS',
  CANCELLED: 'CANCELLED',
  FAILED: 'FAILED',
};

// Publishable Clerk key from .env (safe for frontend use; secret keys are never stored here).
export const DEFAULT_CLERK_PUBLISHABLE_KEY =
  'pk_test_ZW5nYWdpbmctZGFuZS00NTguY2xlcmsuYWNjb3VudHMuZGV2JA';
