/**
 * Code Cup Coffee — Cart Slide-Over Drawer (Vanilla JS)
 * Fully compliant with size.md Section 8:
 * - Product image & name
 * - Selected size, milk, sugar, ice, shots breakdown
 * - Stepper (+/-), unit price, item subtotal
 * - Remove item & Edit customization
 */
import { $, createElement, escapeHtml, formatUSD, showToast } from '../utils/dom.js';
import { cartService } from '../services/cartService.js';
import { productService } from '../services/productService.js';
import { openDrinkCustomizerModal } from './modal.js';

let drawerOverlay = null;
let returnFocus;

export const initCartDrawer = () => {
  if (drawerOverlay) return drawerOverlay;

  drawerOverlay = createElement('div', {
    className: 'cart-drawer-overlay',
    html: `
      <div class="cart-drawer" id="cart-drawer-panel" role="dialog" aria-modal="true" aria-labelledby="cart-title">
        <!-- Header -->
        <div class="cart-drawer-header">
          <h2 id="cart-title">
            Your cart <span id="cart-drawer-count" style="font-size:0.75rem;font-weight:400;color:var(--color-espresso-muted);">(0 items)</span>
          </h2>
          <button type="button" id="cart-close-btn" class="btn-icon" aria-label="Close cart">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>

        <!-- Body -->
        <div class="cart-drawer-body" id="cart-items-container">
          <!-- Injected dynamically -->
        </div>

        <!-- Footer -->
        <div class="cart-drawer-footer" id="cart-drawer-footer">
          <div style="display:flex;align-items:center;justify-content:space-between;font-weight:700;">
            <span>Subtotal</span>
            <span id="cart-drawer-subtotal" style="font-family:var(--font-mono);">$0.00 USD</span>
          </div>
          <p style="font-size:0.6875rem;color:var(--color-espresso-muted);">
            Review the final amount before paying.
          </p>
          <div id="cart-checkout-action">
            <!-- Sign In button or Checkout button -->
          </div>
        </div>
      </div>
    `,
  });
  drawerOverlay.inert = true;

  drawerOverlay.addEventListener('click', (e) => {
    if (e.target === drawerOverlay) {
      closeCartDrawer();
    }
  });

  $('#cart-close-btn', drawerOverlay)?.addEventListener('click', closeCartDrawer);
  drawerOverlay.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeCartDrawer();
    if (event.key !== 'Tab') return;
    const controls = [...drawerOverlay.querySelectorAll('button:not(:disabled), [href]')].filter(el => el.offsetWidth > 0);
    const first = controls[0];
    const last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  });

  document.body.appendChild(drawerOverlay);

  // Subscribe to cart updates
  cartService.subscribe(renderCartContents);

  // Subscribe to auth updates for the checkout button

  return drawerOverlay;
};

export const openCartDrawer = () => {
  initCartDrawer();
  if (drawerOverlay.classList.contains('active')) return;
  returnFocus = document.activeElement;
  drawerOverlay.inert = false;
  drawerOverlay.classList.add('active');
  document.body.style.overflow = 'hidden';
  $('#cart-close-btn', drawerOverlay).focus();
};

export const closeCartDrawer = () => {
  if (!drawerOverlay) return;
  drawerOverlay.classList.remove('active');
  drawerOverlay.inert = true;
  document.body.style.overflow = '';
  if (returnFocus?.isConnected) returnFocus.focus();
};

const renderCartContents = ({ items, count, subtotal }) => {
  if (!drawerOverlay) return;

  const countEl = $('#cart-drawer-count', drawerOverlay);
  if (countEl) countEl.textContent = `(${count} items)`;

  const subtotalEl = $('#cart-drawer-subtotal', drawerOverlay);
  if (subtotalEl) subtotalEl.textContent = `$${subtotal.toFixed(2)} USD`;

  const container = $('#cart-items-container', drawerOverlay);
  if (!container) return;

  if (items.length === 0) {
    container.innerHTML = `
      <div style="text-align:center;padding:3rem 1rem;color:var(--color-espresso-muted);">
        <p style="font-weight:600;font-size:0.875rem;">Your cart is currently empty.</p>
        <p style="font-size:0.75rem;margin-top:0.25rem;">Browse our specialty coffee menu and customize your favorite brew!</p>
      </div>
    `;
    renderCheckoutAction();
    return;
  }

  container.innerHTML = items.map((item) => {
    const opts = item.options || {};
    const sizeLabel = opts.size ? `${opts.size}${opts.size === 'Small' ? ' (250ml)' : opts.size === 'Medium' ? ' (350ml)' : opts.size === 'Large' ? ' (450ml)' : ''}` : '';

    return `
      <div style="display:flex;flex-direction:column;gap:0.5rem;padding:0.85rem;background:var(--color-card-bg);border-radius:var(--radius-xl, 14px);border:1px solid var(--color-border);box-shadow:0 1px 3px rgba(0,0,0,0.04);">
        <!-- Top row: Image, Name, Subtotal & Remove -->
        <div style="display:flex;align-items:flex-start;gap:0.75rem;">
          <div style="width:3.25rem;height:3.25rem;border-radius:var(--radius-lg, 10px);overflow:hidden;background:var(--color-cream);flex-shrink:0;">
            <img src="${escapeHtml(item.imageUrl || '/assets/images/iced-latte.jpg')}" alt="" style="width:100%;height:100%;object-fit:cover;">
          </div>

          <div style="flex:1;min-width:0;">
            <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:0.5rem;">
              <h4 style="font-weight:700;font-size:0.875rem;line-height:1.25;color:var(--color-espresso);margin:0;">${escapeHtml(item.name)}</h4>
              <button type="button" class="btn-icon" data-remove="${item.variantKey || item.id}" style="color:var(--color-espresso-light);padding:0.2rem;" aria-label="Remove item" title="Remove item">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
              </button>
            </div>
            
            <p style="font-size:0.75rem;color:var(--color-espresso-muted);margin:0.15rem 0 0 0;">
              Unit Price: <strong>$${item.unitPrice.toFixed(2)} USD</strong>
            </p>
          </div>
        </div>

        <!-- Customization Chips (size.md Section 8) -->
        <div class="cart-item-tags">
          ${sizeLabel ? `<span class="cart-custom-chip">📏 ${escapeHtml(sizeLabel)}</span>` : ''}
          ${opts.temperature ? `<span class="cart-custom-chip">${opts.temperature === 'Hot' ? '☕ Hot' : '❄️ Iced'}</span>` : ''}
          ${opts.milk ? `<span class="cart-custom-chip">🥛 ${escapeHtml(opts.milk)}</span>` : ''}
          ${opts.sweetness ? `<span class="cart-custom-chip">🍬 ${escapeHtml(opts.sweetness)}</span>` : ''}
          ${opts.iceLevel && opts.temperature !== 'Hot' ? `<span class="cart-custom-chip">🧊 ${escapeHtml(opts.iceLevel)}</span>` : ''}
          ${opts.extraShots > 0 ? `<span class="cart-custom-chip">⚡ +${opts.extraShots} Shot${opts.extraShots > 1 ? 's' : ''}</span>` : ''}
          ${opts.bakeryWarm ? `<span class="cart-custom-chip">${escapeHtml(opts.bakeryWarm)}</span>` : ''}
        </div>

        <!-- Bottom row: Quantity Stepper & Edit Customization Button -->
        <div style="display:flex;align-items:center;justify-content:space-between;padding-top:0.4rem;border-top:1px dashed var(--color-border);margin-top:0.25rem;">
          <div style="display:flex;align-items:center;gap:0.5rem;">
            <!-- Stepper -->
            <div class="stepper" style="padding:0.1rem 0.25rem;">
              <button type="button" class="stepper-btn" data-dec="${item.variantKey || item.id}" style="width:1.35rem;height:1.35rem;" aria-label="Decrease quantity">-</button>
              <span class="stepper-count" style="font-size:0.75rem;">${item.quantity}</span>
              <button type="button" class="stepper-btn" data-inc="${item.variantKey || item.id}" style="width:1.35rem;height:1.35rem;" aria-label="Increase quantity">+</button>
            </div>

            <!-- Edit Customization Trigger (size.md Section 8) -->
            <button type="button" class="cart-edit-btn" data-edit="${item.variantKey || item.id}" title="Edit size and customizations">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
              <span>Edit</span>
            </button>
          </div>

          <div style="text-align:right;">
            <span style="font-family:var(--font-mono);font-size:0.875rem;font-weight:700;color:var(--color-forest);">$${item.subtotal.toFixed(2)}</span>
          </div>
        </div>
      </div>
    `;
  }).join('');

  // Bind Stepper events (+ / -)
  container.querySelectorAll('[data-inc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cartService.updateQuantity(btn.dataset.inc, 1);
    });
  });

  container.querySelectorAll('[data-dec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cartService.updateQuantity(btn.dataset.dec, -1);
    });
  });

  // Bind remove events
  container.querySelectorAll('[data-remove]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cartService.removeItem(btn.dataset.remove);
    });
  });

  // Bind edit events (size.md Section 8)
  container.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const variantKey = btn.dataset.edit;
      const item = cartService.getItem(variantKey);
      if (!item) return;

      const product = await productService.getProductById(item.productId).catch(() => null) || {
        id: item.productId,
        name: item.name.split(' (')[0],
        basePrice: item.unitPrice,
        imageUrl: item.imageUrl,
        category: item.options?.bakeryWarm ? 'Bakery' : 'Espresso',
      };

      if (item.variantId && !product.variants?.some((variant) => variant.is_available)) {
        showToast('This product is currently unavailable to edit.', 'error');
        return;
      }

      openDrinkCustomizerModal(
        product,
        (updated) => {
          cartService.updateItem(variantKey, {
            id: product.id,
            variantId: updated.variant?.id,
            customizationTotal: updated.customizationTotal,
            name: `${product.name} (${updated.options.size || 'Standard'})`,
            unitPrice: updated.unitPrice,
            quantity: updated.quantity,
            imageUrl: product.imageUrl,
            options: updated.options,
          });
          showToast(`✓ Updated ${product.name} customization`);
        },
        {
          ...item.options,
          variantId: item.variantId,
          quantity: item.quantity,
          variantKey,
        },
        true // editMode = true
      );
    });
  });

  renderCheckoutAction();
};

const renderCheckoutAction = () => {
  if (!drawerOverlay) return;
  const actionContainer = $('#cart-checkout-action', drawerOverlay);
  if (!actionContainer) return;

  const count = cartService.getItemCount();
  if (count === 0) {
    actionContainer.innerHTML = '';
    return;
  }

  actionContainer.innerHTML = `<div class="brand-fields">
    <a href="/pages/checkout.html" class="btn btn-primary">Continue to checkout</a>
    <a href="/pages/cart.html" class="btn btn-secondary">Review cart</a>
  </div>`;
};
