import { $, escapeHtml } from '../utils/dom.js';
import { themeService } from '../services/themeService.js';
import { STOREFRONT_HOME } from '../config/navigation.js';

export const mountAdminShell = (layout, user, signOut) => {
  if (!layout || layout.hasAttribute('data-shell-ready')) return;
  layout.setAttribute('data-shell-ready', '');
  const header = $('.admin-site-header', layout);
  const nav = $('.admin-nav', header);
  const brand = $('.admin-brand-wrapper', header);
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'admin-nav-toggle';
  toggle.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
    <path class="admin-nav-icon-menu" d="M4 6h16M4 12h16M4 18h16" />
    <path class="admin-nav-icon-close" d="m6 6 12 12M18 6 6 18" />
  </svg>`;
  toggle.setAttribute('aria-controls', nav.id);
  brand.append(toggle);
  const setOpen = open => {
    header.toggleAttribute('data-nav-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close admin navigation' : 'Open admin navigation');
  };
  setOpen(false);
  toggle.addEventListener('click', () => setOpen(!header.hasAttribute('data-nav-open')));
  header.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !header.hasAttribute('data-nav-open')) return;
    setOpen(false);
    toggle.focus();
  });
  nav.addEventListener('click', event => { if (event.target.closest('a')) setOpen(false); });

  const mount = $('#admin-user-profile', layout);
  if (!mount) return;
  const name = user?.fullName || user?.name || 'Administrator';
  mount.innerHTML = `<div class="admin-user-pill">
    <span class="admin-profile-avatar" aria-hidden="true">${escapeHtml(name[0].toUpperCase())}</span>
    <div><div class="admin-profile-name">${escapeHtml(name)}</div><div class="admin-profile-text">Administrator</div></div>
    <button type="button" class="theme-toggle-btn admin-profile-action" aria-label="Switch theme"></button>
    <button type="button" class="admin-profile-action" data-admin-signout>Sign out</button>
  </div>`;
  themeService.init();
  $('.theme-toggle-btn', mount).addEventListener('click', () => themeService.toggleTheme());
  const logoutButton = $('[data-admin-signout]', mount);
  logoutButton.addEventListener('click', async () => {
    logoutButton.disabled = true;
    await signOut();
    window.location.assign(STOREFRONT_HOME);
  });
};
