/**
 * Code Cup Coffee (Academic Edition) — Clerk Authentication Service (Vanilla JS)
 * Implements Clerk JS browser SDK wrapper (v6 Latest with Official UI Bundle)
 * and local profile persistence in LocalStorage.
 *
 * SECURITY NOTE (Academic Edition):
 * Without a trusted backend server, administrative authorization cannot be
 * fully protected against a malicious user inspecting or modifying client-side code.
 * Role checks here rely on Clerk's authenticated user session and `publicMetadata.role`.
 */
import { CONFIG } from '../config/config.js';
import { STORAGE_KEYS } from '../core/constants.js';
import { storage } from '../core/storage.js';

let clerkInstance = null;
let currentUser = null;
let initPromise = null;
let sessionChangeVersion = 0;
let handledSessionId = null;
const authListeners = new Set();

// Clean up legacy token/user keys from earlier full-stack versions.
for (const key of [STORAGE_KEYS.TOKEN, STORAGE_KEYS.USER]) {
  storage.remove(key);
}

const ADMIN_EMAILS = new Set(['keotheara290@gmail.com']);

const isClerkAdminUser = (clerkUser) => {
  if (!clerkUser) return false;
  if (clerkUser.publicMetadata?.role === 'admin') return true;
  if (
    Array.isArray(clerkUser.organizationMemberships) &&
    clerkUser.organizationMemberships.some((m) => m.role === 'org:admin')
  ) {
    return true;
  }
  const primaryEmail = (clerkUser.primaryEmailAddress?.emailAddress || '').trim().toLowerCase();
  if (primaryEmail && ADMIN_EMAILS.has(primaryEmail)) return true;
  if (
    Array.isArray(clerkUser.emailAddresses) &&
    clerkUser.emailAddresses.some((e) => ADMIN_EMAILS.has((e.emailAddress || '').trim().toLowerCase()))
  ) {
    return true;
  }
  return false;
};

export const authService = {
  /**
   * Initializes the Clerk Vanilla JS Browser SDK (v6 Latest with UI Components).
   * @returns {Promise<any>}
   */
  async init() {
    if (initPromise) return initPromise;
    if (clerkInstance && clerkInstance.loaded) return clerkInstance;

    initPromise = (async () => {
      try {
        await this.ensureClerkScriptLoaded();

        if (window.Clerk) {
          let clerk = window.Clerk;
          if (typeof clerk === 'function') {
            clerk = new window.Clerk(CONFIG.CLERK_PUBLISHABLE_KEY);
            window.Clerk = clerk;
          }
          clerkInstance = clerk;

          if (!clerkInstance.loaded) {
            const loadOptions = {};
            if (window.__internal_ClerkUICtor) {
              loadOptions.ui = { ClerkUI: window.__internal_ClerkUICtor };
            }
            await clerkInstance.load(loadOptions);
          }

          await this.handleSessionChange();
          this.setupListeners();
          this.notifyListeners();
          return clerkInstance;
        }

        console.warn('[Auth] Clerk JS SDK unavailable');
        initPromise = null;
        return null;
      } catch (err) {
        console.warn('[Auth] Clerk initialization error:', err.message);
        initPromise = null;
        return null;
      }
    })();

    return initPromise;
  },

  /**
   * Dynamically loads Clerk SDK & UI Bundle (v6 Latest) from official jsDelivr CDN.
   */
  async ensureClerkScriptLoaded() {
    if (window.Clerk && window.__internal_ClerkUICtor) return window.Clerk;

    let coreScript = document.querySelector('script[src*="clerk.browser.js"]');
    if (!coreScript) {
      coreScript = document.createElement('script');
      coreScript.src = 'https://cdn.jsdelivr.net/npm/@clerk/clerk-js@latest/dist/clerk.browser.js';
      coreScript.async = true;
      coreScript.crossOrigin = 'anonymous';
      coreScript.setAttribute('data-clerk-publishable-key', CONFIG.CLERK_PUBLISHABLE_KEY);
      document.head.appendChild(coreScript);
    }

    let uiScript = document.querySelector('script[src*="ui.browser.js"]');
    if (!uiScript) {
      uiScript = document.createElement('script');
      uiScript.src = 'https://cdn.jsdelivr.net/npm/@clerk/ui@latest/dist/ui.browser.js';
      uiScript.async = true;
      uiScript.crossOrigin = 'anonymous';
      document.head.appendChild(uiScript);
    }

    const start = Date.now();
    while ((!window.Clerk || !window.__internal_ClerkUICtor) && Date.now() - start < 6000) {
      await new Promise((r) => setTimeout(r, 60));
    }

    return window.Clerk;
  },

  /**
   * Subscribes to Clerk auth lifecycle state transitions.
   */
  setupListeners() {
    if (!clerkInstance) return;

    clerkInstance.addListener(async () => {
      await this.handleSessionChange();
      this.notifyListeners();
    });
  },

  /**
   * Synchronizes session state and local user profile.
   */
  async handleSessionChange() {
    if (!clerkInstance) return;

    const session = clerkInstance.session;
    const u = clerkInstance.user;
    if (session && !u) return;
    if (handledSessionId === (session?.id || null)) return;
    handledSessionId = session?.id || null;
    const version = ++sessionChangeVersion;
    currentUser = null;
    this.notifyListeners();
    if (!session) return;

    const localProfiles = storage.get(STORAGE_KEYS.PROFILES, {});
    const savedProfile = localProfiles[u.id] || {};

    const profile = {
      id: u.id,
      clerkId: u.id,
      name: savedProfile.fullName || u.fullName || u.firstName || 'Coffee Lover',
      email: u.primaryEmailAddress?.emailAddress || '',
      phoneNumber: savedProfile.phoneNumber || u.primaryPhoneNumber?.phoneNumber || '',
      imageUrl: u.imageUrl,
      role: isClerkAdminUser(u) ? 'admin' : 'customer',
    };

    if (version === sessionChangeVersion) currentUser = profile;
  },

  async getToken() {
    const session = clerkInstance?.session;
    try {
      const token = await session?.getToken();
      return session?.id === clerkInstance?.session?.id ? token || null : null;
    } catch {
      return null;
    }
  },

  /**
   * Updates profile information locally in LocalStorage for the signed-in Clerk user.
   * @param {{ fullName?: string, phoneNumber?: string }} data
   * @returns {Promise<object>}
   */
  async updateProfile(data) {
    if (!currentUser?.clerkId) {
      throw new Error('Authentication required to update profile');
    }

    const profiles = storage.get(STORAGE_KEYS.PROFILES, {});
    const existing = profiles[currentUser.clerkId] || {};
    const updated = {
      ...existing,
      fullName: data.fullName !== undefined ? String(data.fullName).trim() : existing.fullName,
      phoneNumber: data.phoneNumber !== undefined ? String(data.phoneNumber).trim() : existing.phoneNumber,
      updatedAt: new Date().toISOString(),
    };

    profiles[currentUser.clerkId] = updated;
    storage.set(STORAGE_KEYS.PROFILES, profiles);

    currentUser = {
      ...currentUser,
      name: updated.fullName || currentUser.name,
      phoneNumber: updated.phoneNumber ?? currentUser.phoneNumber,
    };
    this.notifyListeners();

    return {
      full_name: currentUser.name,
      phone_number: currentUser.phoneNumber,
    };
  },

  /**
   * Checks whether the current Clerk user holds an admin role via Clerk metadata.
   * Note: Frontend-only admin checks are for academic demonstration only and cannot
   * replace server-side authorization in production.
   * @returns {Promise<boolean>}
   */
  async checkAdmin() {
    const u = clerkInstance?.user;
    if (!clerkInstance?.session || !u) return false;
    const isAdminUser = isClerkAdminUser(u);
    if (currentUser) {
      currentUser.role = isAdminUser ? 'admin' : 'customer';
      this.notifyListeners();
    }
    return isAdminUser;
  },

  async openSignIn(options) {
    const btn = document.getElementById('clerk-signin-btn');
    const originalText = btn ? btn.textContent : '';
    if (btn) btn.textContent = 'Opening...';
    try {
      if (!clerkInstance || !clerkInstance.loaded) {
        await this.init();
      }
      const clerk = clerkInstance || window.Clerk;
      if (clerk && typeof clerk.openSignIn === 'function') {
        await clerk.openSignIn(options);
        return true;
      }
      console.warn('[Auth] Clerk.openSignIn() unavailable');
    } catch (err) {
      console.error('[Auth] Failed to open Clerk sign-in:', err);
    } finally {
      if (btn) btn.textContent = originalText;
    }
  },

  async openSignUp(options) {
    try {
      if (!clerkInstance || !clerkInstance.loaded) {
        await this.init();
      }
      const clerk = clerkInstance || window.Clerk;
      if (clerk && typeof clerk.openSignUp === 'function') {
        await clerk.openSignUp(options);
        return true;
      }
      console.warn('[Auth] Clerk.openSignUp() unavailable');
    } catch (err) {
      console.error('[Auth] Failed to open Clerk sign-up:', err);
    }
  },

  async openUserProfile() {
    if (!clerkInstance) await this.init();
    if (clerkInstance) clerkInstance.openUserProfile();
    else if (window.Clerk) window.Clerk.openUserProfile();
  },

  async signOut() {
    if (!clerkInstance) await this.init();
    if (clerkInstance) await clerkInstance.signOut();
    else if (window.Clerk) await window.Clerk.signOut();
    currentUser = null;
    handledSessionId = null;
    sessionChangeVersion++;
    this.notifyListeners();
  },

  async mountUserButton(container) {
    if (!clerkInstance) await this.init();
    if (clerkInstance && container) clerkInstance.mountUserButton(container);
    else if (window.Clerk && container) window.Clerk.mountUserButton(container);
  },

  getUser() {
    return this.getCurrentUser();
  },

  getCurrentUser() {
    return currentUser;
  },

  isAuthenticated() {
    return Boolean(clerkInstance?.session);
  },

  subscribe(listener) {
    authListeners.add(listener);
    listener(currentUser);
    return () => authListeners.delete(listener);
  },

  notifyListeners() {
    authListeners.forEach((fn) => {
      try {
        fn(currentUser);
      } catch (e) {
        console.error('[Auth] Listener callback error:', e);
      }
    });
  },
};
