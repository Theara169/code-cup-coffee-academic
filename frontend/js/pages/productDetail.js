import { $, escapeHtml, formatUSD } from '../utils/dom.js';
import { consumeAuthAction } from '../auth/customerAuth.js';
import { authService } from '../services/authService.js';
import { productService } from '../services/productService.js';
import { renderNavbar } from '../components/navbar.js';
import { renderFooter } from '../components/footer.js';
import { openCartDrawer } from '../components/cartDrawer.js';
import { bindProductPurchase } from '../components/productCard.js';
import { bindProductImage } from '../components/productImage.js';
import { PAGES, STOREFRONT_HOME } from '../config/navigation.js';

export const initProductDetailPage = async () => {
  const navbarMount = $('#navbar-mount');
  if (navbarMount) {
    renderNavbar(navbarMount, {
      onOpenCart: openCartDrawer,
    });
  }

  const footerMount = $('#footer-mount');
  if (footerMount) {
    renderFooter(footerMount);
  }

  authService.init().catch(() => null);

  const mount = $('#product-detail-mount');
  if (!mount) return;
  const id = new URLSearchParams(window.location.search).get('id');
  try {
    const product = id ? await productService.getProductById(id) : null;
    if (product) {
      if (product.isAvailable === false || !product.variants.some(variant => variant.is_available)) {
        renderDetailMessage(mount, 'Product unavailable', 'This item is currently unavailable. Browse the menu for other options.');
        return;
      }
      renderProductDetail(mount, product);
      return;
    }
    renderDetailMessage(mount, 'Product not found', 'This item may have been removed from the menu.');
  } catch {
    renderDetailMessage(mount, 'Product temporarily unavailable', 'We could not load this product. Please try again.');
  }
};

const backLink = `<a href="${PAGES.menu}">Back to Menu</a>`;

const renderDetailMessage = (mount, title, message) => {
  mount.innerHTML = `<section class="catalog-state"><h1>${title}</h1><p role="status">${message}</p>
    ${backLink} · <a href="${STOREFRONT_HOME}">Back to Home</a></section>`;
};

const renderProductDetail = (mount, product) => {
  mount.innerHTML = `
    <div class="product-detail-grid">
      <div class="product-card">
        <div class="card-media">
          <img class="card-image" alt="${escapeHtml(product.name)}">
          ${product.badge ? `<span class="card-badge">${escapeHtml(product.badge)}</span>` : ''}
        </div>
      </div>
      <div class="product-detail-info">
        ${backLink}
        ${product.categoryName ? `<p class="card-category">${escapeHtml(product.categoryName)}</p>` : ''}
        <h1>${escapeHtml(product.name)}</h1>
        <p>${escapeHtml(product.tagline)}</p>
        <p class="card-price">${formatUSD(product.basePrice)}</p>
        <button type="button" class="btn-card-add">Order now</button>
        <p class="card-feedback" role="status"></p>
      </div>
    </div>
  `;
  const image = mount.querySelector('img');
  bindProductImage(image, product.fallbackImageUrl);
  image.src = product.imageUrl;
  const orderButton = mount.querySelector('.btn-card-add');
  if (orderButton) {
    bindProductPurchase(product, orderButton, mount.querySelector('.card-feedback'), true);
    if (consumeAuthAction('order')) orderButton.click();
  }
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initProductDetailPage);
} else {
  initProductDetailPage();
}
