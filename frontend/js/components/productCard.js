import { createElement, escapeHtml, formatUSD, showToast } from '../utils/dom.js';
import { requireCustomer } from '../auth/customerAuth.js';
import { cartService } from '../services/cartService.js';
import { productService } from '../services/productService.js';
import { openDrinkCustomizerModal } from './modal.js';
import { bindProductImage } from './productImage.js';

export const createProductCard = (product) => {
  const card = createElement('article', { className: 'product-card' });
  card.dataset.productId = product.id;
  const detailUrl = `/pages/product-detail.html?id=${encodeURIComponent(product.id)}`;
  const name = escapeHtml(product.name);
  const available = product.isAvailable !== false;

  card.innerHTML = `
    <div class="card-media">
      <a href="${detailUrl}" class="card-image-link" aria-label="View details for ${name}">
        <img class="card-image" alt="" loading="lazy" decoding="async">
      </a>
      ${product.badge ? `<span class="card-badge">${escapeHtml(product.badge)}</span>` : ''}
    </div>
    <div class="card-body">
      ${product.category ? `<p class="card-category">${escapeHtml(product.categoryName || product.category)}</p>` : ''}
      <h3 class="card-title"><a href="${detailUrl}">${name}</a></h3>
      ${product.tagline ? `<p class="card-description">${escapeHtml(product.tagline)}</p>` : ''}
      <div class="card-price-row">
        <span class="card-price">${formatUSD(product.basePrice)}</span>
        ${product.isAvailable === true ? '<span class="card-availability">Available</span>' : ''}
      </div>
      <button type="button" class="btn-card-add" ${available ? '' : 'disabled'}>
        ${available ? 'Order now' : 'Unavailable'}
      </button>
      <div class="card-status-row">
        <div class="card-stepper stepper" hidden>
          <button class="stepper-btn" type="button" data-change="-1">&#8722;</button>
          <span class="stepper-count"></span>
          <button class="stepper-btn" type="button" data-change="1">+</button>
        </div>
        <p class="card-feedback" role="status"></p>
      </div>
    </div>
  `;

  const image = card.querySelector('img');
  bindProductImage(image, product.fallbackImageUrl);
  image.src = product.imageUrl;

  const stepper = card.querySelector('.card-stepper');
  stepper.addEventListener('click', (event) => {
    const control = event.target.closest('[data-change]');
    const item = cartService.getItem(product.id);
    if (!control || !item || !available) return;
    cartService.updateQuantity(item.variantKey || item.id, Number(control.dataset.change));
    if (stepper.hidden) card.querySelector('.btn-card-add').focus();
  });
  updateCardQuantity(card, cartService.getItem(product.id));
  bindProductPurchase(product, card.querySelector('.btn-card-add'), card.querySelector('.card-feedback'));
  return card;
};

export const updateCardQuantity = (card, item) => {
  const stepper = card.querySelector('.card-stepper');
  stepper.hidden = !item || card.querySelector('.btn-card-add').disabled;
  if (stepper.hidden) return;
  stepper.querySelector('.stepper-count').textContent = item.quantity;
  stepper.querySelector('[data-change="-1"]').setAttribute('aria-label', `Decrease ${item.name} quantity`);
  stepper.querySelector('[data-change="1"]').setAttribute('aria-label', `Increase ${item.name} quantity`);
};

export const bindProductPurchase = (product, button, feedback, hasDetails = false) => {
  const available = product.isAvailable !== false;
  let pending = false;
  button.addEventListener('click', async () => {
    if (pending || !available) return;
    pending = true;
    button.setAttribute('aria-disabled', 'true');
    button.textContent = 'Loading options…';
    feedback.textContent = '';
    try {
      const destination = `/pages/product-detail.html?id=${encodeURIComponent(product.id)}`;
      if (!await requireCustomer(destination, 'order')) return;
      const details = hasDetails ? product : await productService.getProductById(product.id);
      if (!button.isConnected) return;
      if (!details || details.isAvailable === false || !details.variants.some((variant) => variant.is_available)) {
        button.disabled = true;
        const stepper = button.parentElement.querySelector('.card-stepper');
        if (stepper) stepper.hidden = true;
        button.textContent = 'Unavailable';
        button.closest('.product-card')?.querySelector('.card-availability')?.remove();
        feedback.textContent = 'Currently unavailable to order.';
        return;
      }

      openDrinkCustomizerModal(details, async ({ options, unitPrice, quantity, variant, customizationTotal }) => {
        await cartService.addItem({
          id: details.id,
          variantId: variant.id,
          customizationTotal,
          name: `${details.name} (${options.size})`,
          unitPrice,
          quantity,
          imageUrl: details.imageUrl,
          options,
        });
        feedback.textContent = `${quantity} added to cart.`;
        showToast(`Added ${quantity} × ${details.name} to cart`);
      });
    } catch {
      feedback.textContent = 'Could not load options. Please try again.';
    } finally {
      pending = false;
      button.removeAttribute('aria-disabled');
      if (!button.disabled) button.textContent = 'Order now';
    }
  });
};
