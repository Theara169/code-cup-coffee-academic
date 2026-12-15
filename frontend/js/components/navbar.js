/**
 * Code Cup Coffee — Floating Capsule Navbar Component (Vanilla JS)
 * Implements the bespoke floating island / capsule aesthetic from the design reference:
 * - Rounded porcelain ivory capsule pill with subtle golden glow
 * - Coffee cup & saucer brand logo with "Code Cup Coffee"
 * - Active "Menu" pill with home icon, plus About, Shop, Contact links
 * - Integrated Search, Theme Switcher, Clerk Auth, and live Shopping Cart
 */
import { createElement, $, escapeHtml } from '../utils/dom.js';
import { cartService } from '../services/cartService.js';
import { authService } from '../services/authService.js';
import { consumeAuthAction } from '../auth/customerAuth.js';
import { customerSupportChat } from '../chat/customerChat.js';
import { themeService } from '../services/themeService.js';
import { BRAND_LOGO_URL, PAGES, STOREFRONT_HOME } from '../config/navigation.js';

export const renderNavbar = (container, { activeTab = 'menu', onOpenCart, onSignIn = () => authService.openSignIn() } = {}) => {
  if (!container) return;

  const isSubpage = window.location.pathname.includes('/pages/');
  const homeUrl = STOREFRONT_HOME;
  const { menu: menuUrl, orders: ordersUrl, profile: profileUrl } = PAGES;

  const isMenuActive = activeTab === 'menu' || (!isSubpage && activeTab === 'home');
  const isTracking = activeTab === 'tracking';
  const isAboutActive = activeTab === 'about';

  const html = `
    <nav class="capsule-navbar" aria-label="Main Navigation">
      <!-- 1. Left: Brand Logo & Title -->
      <a href="${homeUrl}" class="capsule-brand" aria-label="Code Cup Coffee Home">
        <img class="brand-logo" src="${BRAND_LOGO_URL}" width="36" height="36" alt="">

        <div class="capsule-brand-names">
          <span class="capsule-brand-title">Code Cup</span>
          <span class="capsule-brand-subtitle">Coffee</span>
        </div>
      </a>

      <!-- Vertical Divider -->
      <div class="capsule-divider hide-mobile"></div>

      <!-- 2. Middle: Navigation Links -->
      <div class="capsule-nav-links" id="store-navigation">
        <!-- Active Menu Button with Home Icon -->
        <a href="${menuUrl}" class="capsule-nav-item ${isMenuActive ? 'active-pill' : ''}" ${activeTab === 'menu' ? 'aria-current="page"' : ''}>
          <svg class="capsule-home-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>
          </svg>
          <span>Menu</span>
        </a>

        <!-- About Link -->
        <a href="${homeUrl}#coffee-story" class="capsule-nav-item ${isAboutActive ? 'active-pill' : ''}" id="capsule-link-about">
          <span>About</span>
        </a>

        <!-- Shop Link -->
        <a href="${ordersUrl}" class="capsule-nav-item ${isTracking ? 'active-pill' : ''}" ${isTracking ? 'aria-current="page"' : ''}>
          <span>Orders</span>
        </a>

        <!-- Contact Link -->
        <a href="${homeUrl}#contact" class="capsule-nav-item" id="capsule-link-contact">
          <span>Contact</span>
        </a>
      </div>

      <!-- 3. Right: Search, Divider, Sign In, Cart -->
      <div class="capsule-actions">
        <button type="button" class="store-nav-toggle" aria-label="Open navigation" aria-expanded="false" aria-controls="store-navigation">
          <span aria-hidden="true">☰</span>
        </button>
        <!-- Vertical Divider -->
        <div class="capsule-divider hide-mobile"></div>

        <!-- Search Icon Button -->
        <button type="button" class="capsule-icon-btn" id="capsule-search-btn" aria-label="Search drinks and pastries" title="Search menu">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
        </button>

        <!-- Subtle Theme Toggle (Sun/Moon) -->
        <button type="button" class="capsule-icon-btn theme-toggle-btn" id="capsule-theme-btn" aria-label="Toggle Dark / Light Theme" title="Toggle Theme">
          <!-- Populated by themeService -->
        </button>

        <!-- Vertical Divider -->
        <div class="capsule-divider hide-mobile"></div>

        <!-- Clerk Authentication Container -->
        <div id="capsule-auth-container">
          <button type="button" id="capsule-signin-btn" class="capsule-signin-pill" aria-label="Sign in">
            <svg class="capsule-user-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
            </svg>
            <span>Sign In</span>
          </button>
        </div>

        <!-- Shopping Cart Icon with Amber Pill Badge -->
        <button type="button" class="capsule-cart-btn" id="capsule-cart-btn" aria-label="Open Shopping Cart">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="9" cy="21" r="1"></circle>
            <circle cx="20" cy="21" r="1"></circle>
            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
          </svg>
          <span class="capsule-cart-badge" id="capsule-cart-count">0</span>
        </button>
      </div>
    </nav>
  `;

  container.innerHTML = html;
  const nav = $('.capsule-navbar', container);
  const toggle = $('.store-nav-toggle', container);
  const setNavOpen = open => {
    nav.toggleAttribute('data-nav-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  };
  toggle.addEventListener('click', () => setNavOpen(!nav.hasAttribute('data-nav-open')));
  nav.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !nav.hasAttribute('data-nav-open')) return;
    setNavOpen(false);
    toggle.focus();
  });
  $('#store-navigation', container).addEventListener('click', event => {
    if (event.target.closest('a')) setNavOpen(false);
  });

  // Setup Cart count subscription
  const countEl = $('#capsule-cart-count', container);
  cartService.subscribe(({ count }) => {
    if (countEl) countEl.textContent = count;
  });

  // Cart click
  $('#capsule-cart-btn', container)?.addEventListener('click', () => {
    if (onOpenCart) onOpenCart();
  });

  // Setup Theme Switcher
  try {
    themeService.init();
    $('#capsule-theme-btn', container)?.addEventListener('click', () => {
      themeService.toggleTheme();
    });
  } catch (err) {
    console.warn('[Theme] Init notice:', err);
  }

  // Setup Search Button click -> Jump to Menu Search
  $('#capsule-search-btn', container)?.addEventListener('click', () => {
    const searchInput = $('#search-input');
    if (searchInput) {
      searchInput.focus();
      searchInput.scrollIntoView({ block: 'center' });
    } else {
      window.location.href = menuUrl;
    }
  });

  // Setup Contact click -> Open Human Support Chat
  $('#capsule-link-contact', container)?.addEventListener('click', (e) => {
    e.preventDefault();
    try {
      customerSupportChat.open();
    } catch (err) {
      console.warn('[Chat] Open notice:', err);
    }
  });

  // Setup Dynamic Auth state rendering
  setupAuthUI(container, { profileUrl, ordersUrl, onSignIn });

  customerSupportChat.init();
  if (consumeAuthAction('support')) customerSupportChat.open();

};

const setupAuthUI = (container, { profileUrl, ordersUrl, onSignIn }) => {
  const authWrapper = $('#capsule-auth-container', container);
  if (!authWrapper) return;

  const renderState = (user) => {
    if (user) {
      const initial = (user.name || 'C').charAt(0).toUpperCase();

      authWrapper.innerHTML = `
        <div class="user-menu-wrapper" style="position:relative;">
          <button type="button" class="capsule-user-pill-btn" id="user-menu-trigger" aria-haspopup="true" aria-expanded="false">
            ${user.imageUrl ? `
              <img src="${escapeHtml(user.imageUrl)}" alt="${escapeHtml(user.name)}" class="capsule-user-avatar">
            ` : `
              <div class="capsule-user-initial">
                ${escapeHtml(initial)}
              </div>
            `}
            <span class="capsule-user-name">
              ${escapeHtml(user.name.split(' ')[0] || user.name)}
            </span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="6 9 12 15 18 9"></polyline>
            </svg>
          </button>

          <!-- Dropdown Menu -->
          <div id="user-dropdown-menu" class="capsule-dropdown-menu">
            <div class="capsule-dropdown-header">
              <div class="capsule-dropdown-name">${escapeHtml(user.name)}</div>
              <div class="capsule-dropdown-email">${escapeHtml(user.email)}</div>
              <div style="margin-top:0.35rem;">
                <span class="badge badge-forest" style="font-size:0.625rem;padding:0.1rem 0.45rem;">
                  Customer
                </span>
              </div>
            </div>

            <a href="${profileUrl}" class="capsule-dropdown-item">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
              <span>My Account</span>
            </a>

            <a href="${ordersUrl}" class="capsule-dropdown-item">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>
              <span>Track Orders</span>
            </a>

            <div style="border-top:1px solid var(--color-border);margin-top:0.375rem;padding-top:0.375rem;">
              <button type="button" id="navbar-signout-btn" class="capsule-dropdown-item" style="color:#DC2626;width:100%;text-align:left;background:none;border:none;cursor:pointer;">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      `;

      // Setup dropdown toggle & outside click listener
      const trigger = $('#user-menu-trigger', authWrapper);
      const menu = $('#user-dropdown-menu', authWrapper);

      const closeMenu = () => {
        if (menu) menu.style.display = 'none';
        trigger?.setAttribute('aria-expanded', 'false');
      };

      trigger?.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = menu.style.display === 'block';
        menu.style.display = isOpen ? 'none' : 'block';
        trigger.setAttribute('aria-expanded', isOpen ? 'false' : 'true');
      });

      document.addEventListener('click', (e) => {
        if (!authWrapper.contains(e.target)) {
          closeMenu();
        }
      });

      // Sign out
      $('#navbar-signout-btn', authWrapper)?.addEventListener('click', async () => {
        await authService.signOut();
      });
    } else {
      authWrapper.innerHTML = `
        <button type="button" id="capsule-signin-btn" class="capsule-signin-pill" aria-label="Sign in">
          <svg class="capsule-user-icon" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
          </svg>
          <span>Sign In</span>
        </button>
      `;

      $('#capsule-signin-btn', authWrapper)?.addEventListener('click', (e) => {
        e.preventDefault();
        onSignIn();
      });
    }
  };

  authService.subscribe(renderState);
};
