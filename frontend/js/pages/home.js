import { $, escapeHtml } from '../utils/dom.js';
import { authService } from '../services/authService.js';
import { renderNavbar } from '../components/navbar.js';
import { renderFooter } from '../components/footer.js';
import { mountStoreCatalog } from '../components/productCatalog.js';
import { openCartDrawer } from '../components/cartDrawer.js';
import { STORAGE_KEYS } from '../core/constants.js';
import { storage } from '../core/storage.js';

export const initHomePage = () => {
  renderNavbar($('#navbar-mount'), { activeTab: 'home', onOpenCart: openCartDrawer });
  renderFooter($('#footer-mount'));
  authService.init().catch(() => null);
  authService.subscribe(user => {
    const mount = $('#user-lounge-mount');
    mount.innerHTML = user ? `<div class="brand-panel">
      <div><h2>Welcome back, ${escapeHtml(user.name?.split(' ')[0] || 'coffee lover')}</h2><p>Find your orders and account details.</p></div>
      <div class="brand-actions"><a class="btn btn-secondary" href="/pages/orders.html">Your orders</a>
        <a class="btn btn-secondary" href="/pages/profile.html">Your account</a></div></div>` : "";
  });
  storage.subscribe(STORAGE_KEYS.PRODUCTS, () => {
    mountStoreCatalog();
  });
  return mountStoreCatalog();
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initHomePage);
else initHomePage();
