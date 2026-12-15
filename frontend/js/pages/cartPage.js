/**
 * Code Cup Coffee — Cart Page Controller (Vanilla JS)
 * Implements size.md Section 8:
 * - Product image & name
 * - Selected size, milk, sugar, ice, extra shots breakdown
 * - Stepper, unit price, item subtotal
 * - Remove item & in-place Edit customization
 */
import { $, escapeHtml, showToast } from '../utils/dom.js';
import { authService } from '../services/authService.js';
import { cartService } from '../services/cartService.js';
import { productService } from '../services/productService.js';
import { renderNavbar } from '../components/navbar.js';
import { renderFooter } from '../components/footer.js';
import { openCartDrawer } from '../components/cartDrawer.js';
import { openDrinkCustomizerModal } from '../components/modal.js';
import { confirmAction } from '../components/confirmAction.js';

export const initCartPage = () => {
  const navbarMount = $('#navbar-mount');
  if (navbarMount) {
    renderNavbar(navbarMount, {
      activeTab: 'cart',
      onOpenCart: openCartDrawer,
    });
  }

  const footerMount = $('#footer-mount');
  if (footerMount) {
    renderFooter(footerMount);
  }

  authService.init().catch(() => null);

  // Subscribe cart changes
  cartService.subscribe(renderCartPage);

};

const renderCartPage = ({ items, count, subtotal }) => {
  const container = $('#cart-page-mount');
  if (!container) return;

  if (items.length === 0) {
    container.innerHTML = `
      <div class="brand-panel brand-empty">
        <h2>Your cart is empty</h2>
        <p>Add a drink or pastry from the menu to get started.</p>
        <a href="./products.html" class="btn btn-primary">Browse menu</a>
      </div>
    `;
    return;
  }


  container.innerHTML = `
    <div class="cart-page-grid" id="cart-grid">
      <!-- Left: Item List -->
      <div style="display:flex;flex-direction:column;gap:1rem;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span style="font-size:0.875rem;font-weight:700;color:var(--color-espresso-muted);">${count} items in order</span>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-clear-cart" style="color:#DC2626;">
            Clear Cart
          </button>
        </div>

        <div style="display:flex;flex-direction:column;gap:0.85rem;">
          ${items.map((item) => {
            const opts = item.options || {};
            const sizeLabel = opts.size;

            return `
              <div style="display:flex;flex-direction:column;gap:0.75rem;padding:1.15rem;background:var(--color-card-bg);border-radius:var(--radius-xl);border:1px solid var(--color-border);box-shadow:var(--shadow-2xs);">
                <!-- Top Row: Thumbnail, Name, Unit Price, Subtotal, Delete -->
                <div class="cart-item-top">
                  <div style="display:flex;align-items:flex-start;gap:1rem;flex:1;">
                    <div style="width:4.25rem;height:4.25rem;border-radius:var(--radius-lg);overflow:hidden;background:var(--color-cream);flex-shrink:0;">
                      <img src="${escapeHtml(item.imageUrl || '/assets/images/iced-latte.jpg')}" alt="" style="width:100%;height:100%;object-fit:cover;">
                    </div>

                    <div style="flex:1;">
                      <h3 class="cart-item-name" style="font-size:1.05rem;font-weight:700;">${escapeHtml(item.name)}</h3>
                      <p style="font-size:0.8rem;color:var(--color-espresso-muted);margin:0.25rem 0 0 0;">
                        Unit Price: <strong>$${item.unitPrice.toFixed(2)} USD</strong>
                      </p>
                    </div>
                  </div>

                  <div style="display:flex;align-items:center;gap:1rem;">
                    <span style="font-family:var(--font-mono);font-size:1.15rem;font-weight:700;color:var(--color-forest-text);">$${item.subtotal.toFixed(2)}</span>
                    <button type="button" class="btn-icon" data-cart-remove="${item.variantKey || item.id}" aria-label="Remove ${escapeHtml(item.name)}">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                  </div>
                </div>

                <!-- Customization Badges (size.md Section 8) -->
                <div class="cart-item-tags">
                  ${sizeLabel ? `<span class="cart-custom-chip">📏 ${escapeHtml(sizeLabel)}</span>` : ''}
                  ${opts.temperature ? `<span class="cart-custom-chip">${opts.temperature === 'Hot' ? '☕ Hot' : '❄️ Iced'}</span>` : ''}
                  ${opts.milk ? `<span class="cart-custom-chip">🥛 ${escapeHtml(opts.milk)}</span>` : ''}
                  ${opts.sweetness ? `<span class="cart-custom-chip">🍬 ${escapeHtml(opts.sweetness)}</span>` : ''}
                  ${opts.iceLevel && opts.temperature !== 'Hot' ? `<span class="cart-custom-chip">🧊 ${escapeHtml(opts.iceLevel)}</span>` : ''}
                  ${opts.extraShots > 0 ? `<span class="cart-custom-chip">⚡ +${opts.extraShots} Shot${opts.extraShots > 1 ? 's' : ''}</span>` : ''}
                  ${opts.bakeryWarm ? `<span class="cart-custom-chip">${escapeHtml(opts.bakeryWarm)}</span>` : ''}
                </div>

                <!-- Bottom Row: Stepper & Edit Customization Button -->
                <div style="display:flex;align-items:center;justify-content:space-between;padding-top:0.65rem;border-top:1px dashed var(--color-border);margin-top:0.25rem;">
                  <!-- Quantity Stepper -->
                  <div class="stepper">
                    <button type="button" class="stepper-btn" data-cart-dec="${item.variantKey || item.id}" aria-label="Decrease ${escapeHtml(item.name)} quantity">−</button>
                    <span class="stepper-count">${item.quantity}</span>
                    <button type="button" class="stepper-btn" data-cart-inc="${item.variantKey || item.id}" aria-label="Increase ${escapeHtml(item.name)} quantity">+</button>
                  </div>

                  <!-- Edit Customization Trigger (size.md Section 8) -->
                  <button type="button" class="cart-edit-btn" data-cart-edit="${item.variantKey || item.id}" title="Edit drink size and options">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                    <span>Edit Customization</span>
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Right: Order Authoritative Breakdown -->
      <div class="brand-panel cart-order-summary brand-fields">
        <h3 style="font-size:1.125rem;font-weight:700;border-bottom:1px solid var(--color-border);padding-bottom:0.75rem;color:var(--color-espresso);">
          Order Summary
        </h3>

        <div style="display:flex;flex-direction:column;gap:0.5rem;font-size:0.875rem;">
          <div style="display:flex;justify-content:space-between;">
            <span style="color:var(--color-espresso-muted);">Items Subtotal</span>
            <span style="font-family:var(--font-mono);font-weight:600;color:var(--color-espresso);">$${subtotal.toFixed(2)} USD</span>
          </div>
          <div style="display:flex;justify-content:space-between;padding-top:0.75rem;border-top:1px solid var(--color-border);font-size:1.125rem;font-weight:700;">
            <span style="color:var(--color-espresso);">Estimated Total</span>
            <span style="font-family:var(--font-mono);color:var(--color-forest-text);">$${subtotal.toFixed(2)} USD</span>
          </div>
        </div>

        <p style="font-size:0.6875rem;color:var(--color-espresso-muted);line-height:1.4;">
          You’ll see the final amount before paying.
        </p>

        <a href="./checkout.html" class="btn btn-primary">Continue to checkout</a>

        <a href="./products.html" class="btn btn-secondary" style="justify-content:center;padding:0.625rem;">
          ← Add More Drinks
        </a>
      </div>
    </div>
  `;

  bindCartEvents(container);
};

const bindCartEvents = (container) => {
  $('#btn-clear-cart', container)?.addEventListener('click', async () => {
    if (await confirmAction({ title: 'Clear your cart?', message: 'All items will be removed from this cart.', action: 'Clear cart' })) {
      cartService.clearCart();
    }
  });

  container.querySelectorAll('[data-cart-inc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cartService.updateQuantity(btn.dataset.cartInc, 1);
    });
  });

  container.querySelectorAll('[data-cart-dec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cartService.updateQuantity(btn.dataset.cartDec, -1);
    });
  });

  container.querySelectorAll('[data-cart-remove]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cartService.removeItem(btn.dataset.cartRemove);
    });
  });

  // Bind in-place Edit Customization (size.md Section 8)
  container.querySelectorAll('[data-cart-edit]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const variantKey = btn.dataset.cartEdit;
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

};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCartPage);
} else {
  initCartPage();
}
