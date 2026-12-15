import { $ } from '../utils/dom.js';
import { authService } from '../services/authService.js';
import { renderNavbar } from '../components/navbar.js';
import { renderFooter } from '../components/footer.js';
import { mountStoreCatalog } from '../components/productCatalog.js';
import { openCartDrawer } from '../components/cartDrawer.js';
import { STORAGE_KEYS } from '../core/constants.js';
import { storage } from '../core/storage.js';

export const initProductsPage = () => {
  renderNavbar($('#navbar-mount'), { activeTab: 'menu', onOpenCart: openCartDrawer });
  renderFooter($('#footer-mount'));
  authService.init().catch(() => null);
  storage.subscribe(STORAGE_KEYS.PRODUCTS, () => {
    mountStoreCatalog();
  });
  return mountStoreCatalog();
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initProductsPage);
else initProductsPage();
