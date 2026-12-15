/**
 * Code Cup Coffee (Academic Edition) — Core Helpers
 */

/**
 * Generates a UUID v4-like identifier.
 * @returns {string}
 */
export const generateId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

/**
 * Generates an order number matching ^CCC-[0-9]{8}-[A-Z0-9]{1,12}$.
 * @param {Date} [date=new Date()]
 * @returns {string}
 */
export const generateOrderNumber = (date = new Date()) => {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const suffix = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `CCC-${yyyy}${mm}${dd}-${suffix}`;
};

/**
 * Converts a string into a URL-friendly slug.
 * @param {string} text
 * @returns {string}
 */
export const slugify = (text) =>
  String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `item-${Date.now()}`;

/**
 * Rounds a numeric amount to 2 decimal places.
 * @param {number|string} value
 * @returns {number}
 */
export const roundCurrency = (value) => Number((Number(value) || 0).toFixed(2));

/**
 * Returns a safe deep clone of JSON-serializable data.
 * @template T
 * @param {T} value
 * @returns {T}
 */
export const deepClone = (value) => JSON.parse(JSON.stringify(value));
