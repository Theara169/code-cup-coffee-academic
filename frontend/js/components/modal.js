/**
 * Code Cup Coffee — Modal System (Vanilla JS)
 */
import { createElement, $, escapeHtml } from '../utils/dom.js';
import { bindProductImage } from './productImage.js';

let modalOverlay = null;
let returnFocus = null;

export const initModal = () => {
  if (modalOverlay) return modalOverlay;

  modalOverlay = createElement('div', {
    className: 'modal-overlay',
    html: `
      <div class="modal-card" id="modal-container" role="dialog" aria-modal="true">
        <!-- Injected dynamically -->
      </div>
    `,
  });

  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) {
      closeModal();
    }
  });

  modalOverlay.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeModal();
    if (event.key !== 'Tab') return;

    const controls = [...modalOverlay.querySelectorAll(
      'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href]'
    )];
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

  document.body.appendChild(modalOverlay);
  return modalOverlay;
};

export const openModal = (contentHtml) => {
  const overlay = initModal();
  const card = $('#modal-container', overlay);
  returnFocus = document.activeElement;
  if (card) {
    card.innerHTML = contentHtml;
    card.removeAttribute('aria-labelledby');
    card.setAttribute('aria-label', card.querySelector('h2, h3')?.textContent || 'Dialog');
  }
  overlay.classList.add('active');
  document.body.style.overflow = 'hidden';
  card?.querySelector('button, input, a[href]')?.focus();
};

export const closeModal = () => {
  if (!modalOverlay) return;
  modalOverlay.classList.remove('active');
  document.body.style.overflow = '';
  returnFocus?.focus();
  returnFocus = null;
};

/**
 * Drink Customization Modal
 * Implements full size.md specification:
 * - Interactive Size Selection Cards (Small 250ml, Medium 350ml +$0.50, Large 450ml +$1.00)
 * - Full Customization: Sugar (0%, 25%, 50%, 75%, 100%), Ice (No, Less, Normal, Extra), Milk (Regular, Oat, Soy, Almond)
 * - Extra Shots (+0.75) and Bakery handling
 * - Reliable price calculation: Total = (Base + Size + Customization) * Quantity
 * - Pre-fillable for editing existing cart items
 */
export const openDrinkCustomizerModal = (product, onConfirm, initialOptions = null, editMode = false) => {
  const overlay = initModal();
  const card = $('#modal-container', overlay);
  if (!card) return;

  const isBakery = product.category === 'Bakery';
  const variants = product.variants?.filter((variant) => variant.is_available) || [];
  let selectedVariant = variants.find((variant) => variant.id === initialOptions?.variantId)
    || variants.find((variant) => variant.size === initialOptions?.size && variant.temperature === initialOptions?.temperature)
    || variants[0];
  const canSubmit = product.isAvailable !== false && (!product.variants?.length || variants.length > 0);
  let submitting = false;
  card.removeAttribute('aria-label');
  card.setAttribute('aria-labelledby', 'customizer-title');

  // Configured sizes matching size.md
  const SIZES = [
    { key: 'Small', label: 'Small', volume: '250ml', icon: '☕', addPrice: 0.00 },
    { key: 'Medium', label: 'Medium', volume: '350ml', icon: '☕', addPrice: 0.50 },
    { key: 'Large', label: 'Large', volume: '450ml', icon: '☕', addPrice: 1.00 },
  ];

  // Configured sugar options matching size.md
  const SUGAR_OPTIONS = [
    { key: 'No Sugar', label: 'No Sugar', pct: '0%', price: 0.00 },
    { key: '25% Sugar', label: '25%', pct: 'Low', price: 0.00 },
    { key: '50% Sugar', label: '50%', pct: 'Half', price: 0.00 },
    { key: '75% Sugar', label: '75%', pct: 'Less', price: 0.00 },
    { key: '100% Sugar', label: '100%', pct: 'Normal', price: 0.00 },
  ];

  // Configured ice options matching size.md
  const ICE_OPTIONS = [
    { key: 'No Ice', label: 'No Ice', icon: '🚫' },
    { key: 'Less Ice', label: 'Less Ice', icon: '🧊' },
    { key: 'Normal Ice', label: 'Normal Ice', icon: '🧊🧊' },
    { key: 'Extra Ice', label: 'Extra Ice', icon: '❄️' },
  ];

  // Configured milk options matching size.md
  const MILK_OPTIONS = [
    { key: 'Regular Milk', label: 'Regular Milk', price: 0.00 },
    { key: 'Oat Milk', label: 'Oat Milk', price: 0.50 },
    { key: 'Soy Milk', label: 'Soy Milk', price: 0.50 },
    { key: 'Almond Milk', label: 'Almond Milk', price: 0.50 },
  ];

  // Bakery warming options
  const BAKERY_WARM_OPTIONS = [
    { key: 'Warm & Toasted', label: '🔥 Warm & Toasted', price: 0.00 },
    { key: 'Room Temperature', label: '🥖 Room Temp', price: 0.00 },
  ];

  // Selected State (prefilled if editing)
  let selectedSize = initialOptions?.size || 'Medium';
  let selectedTemp = initialOptions?.temperature || (product.category === 'Cold coffee' ? 'Iced' : 'Hot');
  let selectedMilk = initialOptions?.milk || 'Regular Milk';
  let selectedSugar = initialOptions?.sweetness || '100% Sugar';
  let selectedIce = initialOptions?.iceLevel || 'Normal Ice';
  let selectedBakeryWarm = initialOptions?.bakeryWarm || 'Warm & Toasted';
  let extraShots = typeof initialOptions?.extraShots === 'number' ? initialOptions.extraShots : 0;
  let quantity = typeof initialOptions?.quantity === 'number' && initialOptions.quantity > 0 ? initialOptions.quantity : 1;

  const calculateUnitPrice = () => {
    let price = Number(product.basePrice || 0);

    if (selectedVariant) price += Number(selectedVariant.price_adjustment);

    if (!isBakery) {
      if (!selectedVariant) price += SIZES.find((s) => s.key === selectedSize)?.addPrice || 0;

      const milkObj = MILK_OPTIONS.find((m) => m.key === selectedMilk);
      if (milkObj) price += milkObj.price;

      price += (extraShots * 0.75);
    }

    return Number(price.toFixed(2));
  };

  const updateView = () => {
    const focusedControl = card.contains(document.activeElement)
      ? document.activeElement : null;
    const focusAttribute = focusedControl && [...focusedControl.attributes].find(({ name }) => name === 'id' || name.startsWith('data-'));
    const scrollTop = card.querySelector('.customizer-body')?.scrollTop || 0;
    if (selectedVariant) {
      selectedSize = selectedVariant.size;
      selectedTemp = selectedVariant.temperature;
    }
    const unitPrice = calculateUnitPrice();
    const totalPrice = Number((unitPrice * quantity).toFixed(2));

    card.innerHTML = `
      <!-- Top Image & Close Header -->
      <div class="customizer-header-banner">
        <img alt="" class="customizer-header-img">
        <div class="customizer-header-overlay">
          <div class="customizer-header-top">
            ${product.badge ? `<span class="badge badge-forest">${escapeHtml(product.badge)}</span>` : '<span></span>'}
            <button type="button" id="modal-close-btn" class="customizer-header-close-btn" aria-label="Close customizer">✕</button>
          </div>
          <div class="customizer-header-info">
            <h2 class="customizer-header-title" id="customizer-title">${escapeHtml(product.name)}</h2>
            <p class="customizer-header-notes">${escapeHtml(product.notes || product.tagline || 'Specialty handcrafted item')}</p>
          </div>
        </div>
      </div>

      <!-- Scrollable Customization Body -->
      <div class="customizer-body">
        ${variants.length ? `
          <div class="form-group">
            <label class="form-label" for="customizer-variant">${isBakery ? 'Option' : 'Size and temperature'}</label>
            <select class="form-input" id="customizer-variant">
              ${variants.map((variant) => `
                <option value="${escapeHtml(variant.id)}" ${variant === selectedVariant ? 'selected' : ''}>
                  ${escapeHtml(variant.name)}
                </option>`).join('')}
            </select>
          </div>
        ` : ''}
        ${!isBakery ? `
          <!-- Temperature Selection (Hot / Iced) if applicable -->
          ${!selectedVariant && product.hasTempChoice ? `
            <div class="customizer-section">
              <div class="customizer-section-title">
                <span>1. Choose Temperature</span>
                <span class="section-choice-badge">✓ Selected: ${selectedTemp === 'Hot' ? '☕ Hot' : '❄️ Iced'}</span>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;">
                <button type="button" class="custom-pill-btn ${selectedTemp === 'Hot' ? 'active' : ''}" id="temp-hot">
                  <span>☕ Hot ${selectedTemp === 'Hot' ? '<span class="choose-check-badge">✓</span>' : ''}</span>
                </button>
                <button type="button" class="custom-pill-btn ${selectedTemp === 'Iced' ? 'active' : ''}" id="temp-iced">
                  <span>❄️ Iced ${selectedTemp === 'Iced' ? '<span class="choose-check-badge">✓</span>' : ''}</span>
                </button>
              </div>
            </div>
          ` : ''}

          ${!selectedVariant ? `
          <div class="customizer-section">
            <div class="customizer-section-title">
              <span>2. Coffee Size Selection</span>
              <span class="section-choice-badge">✓ Selected: ${selectedSize}</span>
            </div>
            <div class="size-card-group">
              ${SIZES.map((s) => `
                <button type="button" class="size-card ${selectedSize === s.key ? 'active' : ''}" data-size="${s.key}">
                  <span class="size-card-icon">${s.icon}</span>
                  <span class="size-card-name">${s.label} ${selectedSize === s.key ? '<span class="choose-check-badge">✓</span>' : ''}</span>
                  <span class="size-card-volume">${s.volume}</span>
                  <span class="size-card-price-pill">${s.addPrice > 0 ? `+$${s.addPrice.toFixed(2)}` : 'Base'}</span>
                </button>
              `).join('')}
            </div>
          </div>

          ` : ''}

          <!-- Milk Options (Section 4 of size.md) -->
          <div class="customizer-section">
            <div class="customizer-section-title">
              <span>3. Milk Options</span>
              <span class="section-choice-badge">✓ Selected: ${selectedMilk}</span>
            </div>
            <div class="custom-pill-grid">
              ${MILK_OPTIONS.map((m) => `
                <button type="button" class="custom-pill-btn ${selectedMilk === m.key ? 'active' : ''}" data-milk="${m.key}">
                  <span>${m.label} ${selectedMilk === m.key ? '<span class="choose-check-badge">✓</span>' : ''}</span>
                  <span class="custom-pill-delta">${m.price > 0 ? `+$${m.price.toFixed(2)}` : 'Included'}</span>
                </button>
              `).join('')}
            </div>
          </div>

          <!-- Sugar Level (Section 4 of size.md) -->
          <div class="customizer-section">
            <div class="customizer-section-title">
              <span>4. Sugar Level</span>
              <span class="section-choice-badge">✓ Selected: ${selectedSugar}</span>
            </div>
            <div class="custom-pill-grid" style="grid-template-columns:repeat(5, 1fr);">
              ${SUGAR_OPTIONS.map((s) => `
                <button type="button" class="custom-pill-btn ${selectedSugar === s.key ? 'active' : ''}" data-sugar="${s.key}">
                  <span>${s.label} ${selectedSugar === s.key ? '<span class="choose-check-badge">✓</span>' : ''}</span>
                  <span class="custom-pill-delta">${s.pct}</span>
                </button>
              `).join('')}
            </div>
          </div>

          <!-- Ice Level (Section 4 of size.md) - Only shown if Iced -->
          ${selectedTemp === 'Iced' ? `
            <div class="customizer-section">
              <div class="customizer-section-title">
                <span>5. Ice Level</span>
                <span class="section-choice-badge">✓ Selected: ${selectedIce}</span>
              </div>
              <div class="custom-pill-grid" style="grid-template-columns:repeat(4, 1fr);">
                ${ICE_OPTIONS.map((i) => `
                  <button type="button" class="custom-pill-btn ${selectedIce === i.key ? 'active' : ''}" data-ice="${i.key}">
                    <span>${i.label} ${selectedIce === i.key ? '<span class="choose-check-badge">✓</span>' : ''}</span>
                    <span class="custom-pill-delta">${i.icon}</span>
                  </button>
                `).join('')}
              </div>
            </div>
          ` : ''}

          <!-- Extra Espresso Shots -->
          <div class="customizer-section">
            <div class="shots-row">
              <div>
                <h4 style="font-size:0.8125rem;font-weight:700;margin:0;color:var(--color-espresso);">Extra Espresso Shots</h4>
                <p style="font-size:0.7rem;color:var(--color-espresso-muted);margin:0.15rem 0 0 0;">+$0.75 per single-origin Arabica shot</p>
              </div>
              <div style="display:flex;align-items:center;gap:0.5rem;">
                <button type="button" class="btn btn-secondary btn-sm" id="shot-dec" ${extraShots === 0 ? 'disabled' : ''} style="width:28px;height:28px;padding:0;font-weight:700;">-</button>
                <span style="font-size:0.875rem;font-weight:700;min-width:1.5rem;text-align:center;">${extraShots}</span>
                <button type="button" class="btn btn-secondary btn-sm" id="shot-inc" ${extraShots >= 3 ? 'disabled' : ''} style="width:28px;height:28px;padding:0;font-weight:700;">+</button>
              </div>
            </div>
          </div>
        ` : `
          <!-- Bakery Pastry Customization -->
          <div class="customizer-section">
            <div class="customizer-section-title">
              <span>Pastry Preparation</span>
              <span class="section-choice-badge">✓ Selected: ${selectedBakeryWarm}</span>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;">
              ${BAKERY_WARM_OPTIONS.map((w) => `
                <button type="button" class="custom-pill-btn ${selectedBakeryWarm === w.key ? 'active' : ''}" data-bakery-warm="${w.key}">
                  <span>${w.label} ${selectedBakeryWarm === w.key ? '<span class="choose-check-badge">✓</span>' : ''}</span>
                  <span class="custom-pill-delta">Fresh Daily</span>
                </button>
              `).join('')}
            </div>
          </div>
        `}
      </div>

      <p class="customizer-feedback" role="status">${canSubmit ? '' : 'Currently unavailable to order.'}</p>

      <!-- Sticky Modal Footer with Quantity & Price Formula -->
      <div class="customizer-footer">
        <!-- Quantity Selector (Section 5 of size.md) -->
        <div class="customizer-qty-stepper">
          <button type="button" class="customizer-qty-btn" id="qty-dec" ${quantity <= 1 ? 'disabled' : ''} aria-label="Decrease quantity">-</button>
          <span class="customizer-qty-val" id="qty-display">${quantity}</span>
          <button type="button" class="customizer-qty-btn" id="qty-inc" aria-label="Increase quantity">+</button>
        </div>

        <!-- Add to Cart / Update Button with Total Price (Section 6 & 7) -->
        <button type="button" class="customizer-submit-btn" id="btn-modal-submit" ${canSubmit ? '' : 'disabled'}>
          <span>${editMode ? '✓ Update Order Item' : '🛒 Add to Cart'}</span>
          <span style="font-family:var(--font-mono);font-size:0.95rem;">$${totalPrice.toFixed(2)} USD</span>
        </button>
      </div>
    `;

    const image = card.querySelector('.customizer-header-img');
    bindProductImage(image, product.fallbackImageUrl);
    if (product.imageUrl) image.src = product.imageUrl;
    else image.hidden = true;

    bindCustomizerEvents();
    card.querySelector('.customizer-body').scrollTop = scrollTop;
    if (focusAttribute) {
      card.querySelector(`[${focusAttribute.name}="${CSS.escape(focusAttribute.value)}"]`)?.focus({ preventScroll: true });
    }
  };

  const bindCustomizerEvents = () => {
    $('#modal-close-btn', card)?.addEventListener('click', closeModal);

    $('#customizer-variant', card)?.addEventListener('change', (event) => {
      selectedVariant = variants.find((variant) => variant.id === event.target.value);
      updateView();
    });

    // Temperature
    $('#temp-hot', card)?.addEventListener('click', () => { selectedTemp = 'Hot'; updateView(); });
    $('#temp-iced', card)?.addEventListener('click', () => { selectedTemp = 'Iced'; updateView(); });

    // Sizes
    card.querySelectorAll('[data-size]').forEach((el) => {
      el.addEventListener('click', () => {
        selectedSize = el.dataset.size;
        updateView();
      });
    });

    // Milk
    card.querySelectorAll('[data-milk]').forEach((el) => {
      el.addEventListener('click', () => {
        selectedMilk = el.dataset.milk;
        updateView();
      });
    });

    // Sugar
    card.querySelectorAll('[data-sugar]').forEach((el) => {
      el.addEventListener('click', () => {
        selectedSugar = el.dataset.sugar;
        updateView();
      });
    });

    // Ice
    card.querySelectorAll('[data-ice]').forEach((el) => {
      el.addEventListener('click', () => {
        selectedIce = el.dataset.ice;
        updateView();
      });
    });

    // Bakery Warming
    card.querySelectorAll('[data-bakery-warm]').forEach((el) => {
      el.addEventListener('click', () => {
        selectedBakeryWarm = el.dataset.bakeryWarm;
        updateView();
      });
    });

    // Shots
    $('#shot-inc', card)?.addEventListener('click', () => {
      if (extraShots < 3) { extraShots++; updateView(); }
    });
    $('#shot-dec', card)?.addEventListener('click', () => {
      if (extraShots > 0) { extraShots--; updateView(); }
    });

    // Quantity
    $('#qty-inc', card)?.addEventListener('click', () => {
      quantity++;
      updateView();
    });
    $('#qty-dec', card)?.addEventListener('click', () => {
      if (quantity > 1) {
        quantity--;
        updateView();
      }
    });

    // Submit / Add to Cart
    $('#btn-modal-submit', card)?.addEventListener('click', async (event) => {
      if (submitting || !canSubmit) return;
      const button = event.currentTarget;
      const feedback = card.querySelector('.customizer-feedback');
      submitting = true;
      button.disabled = true;
      feedback.textContent = editMode ? 'Updating cart...' : 'Adding to cart...';
      const unitPrice = calculateUnitPrice();
      const options = isBakery ? {
        size: 'Standard',
        bakeryWarm: selectedBakeryWarm,
      } : {
        size: selectedSize,
        temperature: selectedTemp,
        milk: selectedMilk,
        sweetness: selectedSugar,
        iceLevel: selectedTemp === 'Iced' ? selectedIce : 'No Ice',
        extraShots,
      };

      try {
        await onConfirm?.({
          product,
          options,
          unitPrice,
          quantity,
          variant: selectedVariant,
          customizationTotal: selectedVariant
            ? Number((unitPrice - product.basePrice - Number(selectedVariant.price_adjustment)).toFixed(2))
            : 0,
          isEdit: editMode,
          oldVariantKey: initialOptions?.variantKey,
        });
        if (card.contains(button)) closeModal();
      } catch {
        if (card.contains(button)) {
          feedback.textContent = 'Could not update your cart. Please try again.';
          button.disabled = false;
          button.focus();
        }
      } finally {
        submitting = false;
      }
    });
  };

  returnFocus = document.activeElement;
  updateView();
  overlay.classList.add('active');
  document.body.style.overflow = 'hidden';
  card.querySelector('#modal-close-btn')?.focus();
};
