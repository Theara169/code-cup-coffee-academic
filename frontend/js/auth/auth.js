/**
 * Code Cup Coffee — High-Level Authentication & RBAC Helper (Vanilla JS)
 * Conforms to changearchitecture.md Phase 3 specifications.
 */
import { authService } from '../services/authService.js';
import { loginUrl, STOREFRONT_HOME } from '../config/navigation.js';
import { mountAdminShell } from '../components/adminShell.js';
import { showToast } from '../utils/dom.js';

/**
 * Initializes the authentication lifecycle
 */
export const initAuth = async () => {
  return await authService.init();
};

/**
 * Returns current authenticated user profile or null
 */
export const getUser = () => {
  return authService.getCurrentUser();
};

/**
 * Returns current session Bearer token or null
 */
export const getToken = async () => {
  return await authService.getToken();
};

/**
 * Checks whether a user is currently signed in
 */
export const isAuthenticated = () => {
  return authService.isAuthenticated();
};

/**
 * Checks whether the current user holds the 'admin' role via Clerk metadata.
 * Note: Frontend-only role checks cannot protect against client-side tampering
 * without a trusted backend server.
 */
export const isAdmin = async () => {
  const user = authService.getCurrentUser();
  if (!user) return false;

  try {
    const isClerkAdmin = await authService.checkAdmin();
    return isClerkAdmin === true;
  } catch {
    return false;
  }
};

/**
 * Route guard: requires user to be signed in.
 * If not signed in, prompts Clerk sign-in and optionally redirects.
 */
export const requireAuth = async () => {
  await authService.init();
  if (authService.isAuthenticated()) return true;
  window.location.replace(loginUrl(window.location.pathname));
  return false;
};

export const requireAdmin = async () => {
  const layout = document.querySelector('.admin-layout');
  if (layout) layout.style.display = 'none';
  if (!await requireAuth()) return false;
  if (await isAdmin()) {
    if (layout) layout.style.display = '';
    mountAdminShell(layout, authService.getCurrentUser(), () => authService.signOut());
    return true;
  }

  const notice = document.createElement('main');
  notice.className = 'container';
  notice.innerHTML = `<h1>Access restricted</h1>
    <p>This page is only available to authorized administrators.</p>
    <a class="btn btn-primary" href="${STOREFRONT_HOME}">Back to Home</a>`;
  document.body.append(notice);
  return false;
};

/**
 * Triggers Clerk login modal
 */
export const login = () => {
  authService.openSignIn();
};

/**
 * Triggers Clerk registration modal
 */
export const register = () => {
  authService.openSignUp();
};

/**
 * Signs out current user and clears session tokens
 */
export const logout = async () => {
  await authService.signOut();
  showToast('Signed out successfully');
};
