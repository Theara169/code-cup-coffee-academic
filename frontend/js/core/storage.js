/**
 * Code Cup Coffee (Academic Edition) — Centralized LocalStorage Service
 * Handles safe JSON serialization, schema initialization/migration,
 * default seeding, and cross-tab synchronization via the `storage` event.
 */
import { SCHEMA_VERSION, STORAGE_KEYS } from './constants.js';
import { deepClone } from './helpers.js';
import { DEFAULT_CATEGORIES, DEFAULT_INGREDIENTS, DEFAULT_PRODUCTS } from './seedData.js';

const LOCAL_EVENT_NAME = 'ccc:storage-updated';
let initialized = false;

const safeParse = (raw, fallback) => {
  if (raw === null || raw === undefined) return deepClone(fallback);
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? deepClone(fallback);
  } catch {
    return deepClone(fallback);
  }
};

export const storage = {
  /**
   * Initializes LocalStorage schema and seeds default data when missing.
   */
  ensureInitialized() {
    if (initialized) return;
    initialized = true;

    try {
      const currentVersion = Number(localStorage.getItem(STORAGE_KEYS.SCHEMA_VERSION) || 0);
      if (currentVersion < SCHEMA_VERSION) {
        localStorage.setItem(STORAGE_KEYS.SCHEMA_VERSION, String(SCHEMA_VERSION));
      }

      if (!localStorage.getItem(STORAGE_KEYS.CATEGORIES)) {
        localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(DEFAULT_CATEGORIES));
      }
      if (!localStorage.getItem(STORAGE_KEYS.PRODUCTS)) {
        localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(DEFAULT_PRODUCTS));
      }
      if (!localStorage.getItem(STORAGE_KEYS.INGREDIENTS)) {
        localStorage.setItem(STORAGE_KEYS.INGREDIENTS, JSON.stringify(DEFAULT_INGREDIENTS));
      }
      if (!localStorage.getItem(STORAGE_KEYS.ORDERS)) {
        localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify([]));
      }
      if (!localStorage.getItem(STORAGE_KEYS.PROFILES)) {
        localStorage.setItem(STORAGE_KEYS.PROFILES, JSON.stringify({}));
      }
    } catch (err) {
      console.warn('[Storage] Initialization error:', err.message);
    }
  },

  /**
   * Reads and parses a JSON value from LocalStorage safely.
   * @template T
   * @param {string} key
   * @param {T} fallback
   * @returns {T}
   */
  get(key, fallback = null) {
    this.ensureInitialized();
    try {
      const raw = localStorage.getItem(key);
      return safeParse(raw, fallback);
    } catch {
      return deepClone(fallback);
    }
  },

  /**
   * Serializes and writes a value to LocalStorage and notifies in-tab listeners.
   * @param {string} key
   * @param {any} value
   */
  set(key, value) {
    this.ensureInitialized();
    try {
      localStorage.setItem(key, JSON.stringify(value));
      window.dispatchEvent(new CustomEvent(LOCAL_EVENT_NAME, { detail: { key } }));
    } catch (err) {
      console.error(`[Storage] Failed to write key "${key}":`, err.message);
      throw new Error('Could not save to LocalStorage (storage may be full or blocked). Try a smaller photo or a photo URL.');
    }
  },

  /**
   * Removes a key from LocalStorage.
   * @param {string} key
   */
  remove(key) {
    try {
      localStorage.removeItem(key);
      window.dispatchEvent(new CustomEvent(LOCAL_EVENT_NAME, { detail: { key } }));
    } catch {
      // Ignore storage errors
    }
  },

  /**
   * Subscribes to changes on specific storage keys across tabs (`storage` event)
   * and within the same tab (`ccc:storage-updated`).
   * @param {string|string[]} keys
   * @param {(key: string) => void} callback
   * @returns {() => void} Unsubscribe function
   */
  subscribe(keys, callback) {
    const keySet = new Set(Array.isArray(keys) ? keys : [keys]);

    const handleCrossTab = (event) => {
      if (event.key === null || keySet.has(event.key)) {
        callback(event.key);
      }
    };

    const handleSameTab = (event) => {
      if (keySet.has(event.detail?.key)) {
        callback(event.detail.key);
      }
    };

    window.addEventListener('storage', handleCrossTab);
    window.addEventListener(LOCAL_EVENT_NAME, handleSameTab);

    return () => {
      window.removeEventListener('storage', handleCrossTab);
      window.removeEventListener(LOCAL_EVENT_NAME, handleSameTab);
    };
  },
};
