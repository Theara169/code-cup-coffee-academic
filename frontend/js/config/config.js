/**
 * Code Cup Coffee (Academic Edition) — Application Configuration
 */
import { DEFAULT_CLERK_PUBLISHABLE_KEY, STORAGE_KEYS } from '../core/constants.js';

export const CONFIG = {
  CLERK_PUBLISHABLE_KEY:
    window.__CLERK_PUBLISHABLE_KEY__ || DEFAULT_CLERK_PUBLISHABLE_KEY,
  CURRENCY: 'USD',
  STORAGE_KEYS,
};
