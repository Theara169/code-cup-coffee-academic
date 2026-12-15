/**
 * Code Cup Coffee — Admin Inventory & Stock Management Controller (Vanilla JS)
 */
import { $, createElement, escapeHtml, showToast, formatUSD } from '../utils/dom.js';
import { requireAdmin } from '../auth/auth.js';
import { inventoryService } from '../services/inventoryService.js';
import { authService } from '../services/authService.js';

let ingredients = [];

export const initAdminInventory = async () => {
  const isAuthorized = await requireAdmin();
  if (!isAuthorized) return;

  setupEvents();
  await loadInventoryData();
};

const setupEvents = () => {
  $('#btn-add-ingredient')?.addEventListener('click', () => {
    openAddIngredientModal();
  });
};

const loadInventoryData = async () => {
  try {
    await authService.getToken();
    ingredients = await inventoryService.getIngredients();
    renderAlertBanner();
    renderInventoryTable();
  } catch (err) {
    const mount = $('#low-stock-banner-mount');
    mount.innerHTML = '<div class="brand-panel brand-actions"><p>Could not load inventory.</p><button class="btn btn-secondary" type="button">Retry</button></div>';
    $('button', mount).addEventListener('click', loadInventoryData);
  }
};

const renderAlertBanner = () => {
  const bannerMount = $('#low-stock-banner-mount');
  if (!bannerMount) return;

  const lowStock = ingredients.filter(i => i.is_low_stock || Number(i.current_stock) < Number(i.minimum_threshold));
  if (!ingredients.length) {
    bannerMount.innerHTML = '<p class="brand-panel">Add an ingredient to start tracking stock.</p>';
    return;
  }

  if (lowStock.length === 0) {
    bannerMount.innerHTML = `
      <div class="alert-box" style="background-color:#ECFDF5;border:1px solid #10B981;color:#065F46;">
        <div style="display:flex;align-items:center;gap:0.75rem;">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
          <div>
            <strong>Stock levels are above their alert thresholds.</strong>
          </div>
        </div>
      </div>
    `;
    return;
  }

  const itemsText = lowStock.map((i) => {
    const deficit = (i.minimum_threshold - i.current_stock).toFixed(1);
    return `${i.name} (Deficit: ${deficit} ${i.unit})`;
  }).join(', ');

  bannerMount.innerHTML = `
    <div class="alert-box alert-box-warning">
      <div style="display:flex;align-items:center;gap:0.75rem;">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
        <div>
          <strong>${lowStock.length} Low Stock Alert(s) Detected:</strong> ${escapeHtml(itemsText)}. Please restock below.
        </div>
      </div>
    </div>
  `;
};

const renderInventoryTable = () => {
  const tbody = $('#inventory-table-tbody');
  if (!tbody) return;

  tbody.innerHTML = ingredients.map((item) => {
    const isLow = item.is_low_stock || Number(item.current_stock) < Number(item.minimum_threshold);
    const deficit = isLow ? (item.minimum_threshold - item.current_stock).toFixed(1) : 0;

    return `
      <tr data-id="${item.id}">
        <td>
          <div style="font-weight:700;color:var(--color-espresso);">${escapeHtml(item.name)}</div>
          <div style="font-size:0.6875rem;color:var(--color-espresso-light);">ID: #${item.id}</div>
        </td>
        <td style="font-family:var(--font-mono);font-weight:700;font-size:0.9375rem;color:${isLow ? '#DC2626' : 'var(--color-espresso)'};">
          ${item.current_stock} ${escapeHtml(item.unit)}
        </td>
        <td style="font-family:var(--font-mono);color:var(--color-espresso-light);">
          ${item.minimum_threshold} ${escapeHtml(item.unit)}
        </td>
        <td>
          ${isLow ? `
            <span class="badge badge-danger">Low Stock (${deficit} ${item.unit} deficit)</span>
          ` : `
            <span class="badge badge-success">Adequate Stock</span>
          `}
        </td>
        <td style="font-family:var(--font-mono);font-weight:600;">
          ${formatUSD(item.cost_per_unit || 0)} / ${escapeHtml(item.unit)}
        </td>
        <td>
          <div style="display:flex;align-items:center;gap:0.5rem;">
            <input type="number" class="form-input restock-input" min="0.01" step="0.01" aria-label="Restock quantity for ${escapeHtml(item.name)}"
              placeholder="Qty" style="width:5rem;">
            <button type="button" class="btn btn-primary btn-sm btn-restock-action" data-id="${item.id}">
              + Restock
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  // Bind Restock Action Buttons
  tbody.querySelectorAll('.btn-restock-action').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const row = btn.closest('tr');
      const input = row.querySelector('.restock-input');
      const qty = parseFloat(input.value);

      if (!qty || qty <= 0) {
        showToast('Please enter a valid positive quantity', 'error');
        return;
      }

      btn.disabled = true;
      btn.textContent = 'Saving...';

      try {
        await authService.getToken();
        await inventoryService.restock(btn.dataset.id, qty);
        showToast('Stock updated');
        await loadInventoryData();
      } catch (err) {
        showToast(err.message || 'Could not update stock.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Restock';
      }
    });
  });
};

const openAddIngredientModal = () => {
  const modalEl = createElement('dialog', { className: 'brand-dialog', attributes: { 'aria-label': 'Add ingredient' } });
  modalEl.innerHTML = `
    <div>
      <div style="padding:1.25rem 1.5rem;border-bottom:1px solid var(--color-border);display:flex;align-items:center;justify-content:space-between;">
        <h3 style="font-family:var(--font-serif);font-size:1.25rem;font-weight:700;color:var(--color-espresso);margin:0;">
          Add New Inventory Ingredient
        </h3>
        <button type="button" id="modal-close-btn" class="btn btn-secondary" aria-label="Close">×</button>
      </div>

      <form id="ingredient-form" style="padding:1.5rem;display:flex;flex-direction:column;gap:1.25rem;">
        <div>
          <label class="form-label" for="ing-name">Ingredient Name *</label>
          <input type="text" id="ing-name" class="form-input" required autofocus>
        </div>

        <div class="brand-fields-pair">
          <div>
            <label class="form-label" for="ing-unit">Unit of Measure *</label>
            <select id="ing-unit" class="form-input" required>
              <option value="liters">liters</option>
              <option value="kg">kg</option>
              <option value="cans">cans</option>
              <option value="bottles">bottles</option>
              <option value="units">units</option>
            </select>
          </div>

          <div>
            <label class="form-label" for="ing-cost">Cost per Unit ($ USD) *</label>
            <input type="number" id="ing-cost" class="form-input" step="0.01" min="0" required>
          </div>
        </div>

        <div class="brand-fields-pair">
          <div>
            <label class="form-label" for="ing-stock">Current Initial Stock *</label>
            <input type="number" id="ing-stock" class="form-input" step="0.01" min="0" required>
          </div>

          <div>
            <label class="form-label" for="ing-threshold">Low Stock Warning Threshold *</label>
            <input type="number" id="ing-threshold" class="form-input" step="0.01" min="0" required>
          </div>
        </div>

        <p class="brand-feedback" data-error="true" role="status" id="ingredient-feedback"></p>
        <div class="brand-actions">
          <button type="button" class="btn btn-secondary" id="cancel-btn">Cancel</button>
          <button type="submit" class="btn btn-primary" id="save-btn">Add Ingredient</button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(modalEl);
  modalEl.addEventListener('close', () => modalEl.remove(), { once: true });
  modalEl.showModal();

  const closeModal = () => modalEl.close();
  modalEl.querySelector('#modal-close-btn')?.addEventListener('click', closeModal);
  modalEl.querySelector('#cancel-btn')?.addEventListener('click', closeModal);

  modalEl.querySelector('#ingredient-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = modalEl.querySelector('#ing-name').value.trim();
    const unit = modalEl.querySelector('#ing-unit').value;
    const costPerUnit = parseFloat(modalEl.querySelector('#ing-cost').value);
    const currentStock = parseFloat(modalEl.querySelector('#ing-stock').value);
    const minimumThreshold = parseFloat(modalEl.querySelector('#ing-threshold').value);

    const payload = {
      name,
      unit,
      costPerUnit,
      currentStock,
      minimumThreshold,
    };

    const submit = $('#save-btn', modalEl);
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      await authService.getToken();
      await inventoryService.createIngredient(payload);
      showToast('Ingredient added');
      closeModal();
      await loadInventoryData();
    } catch (err) {
      $('#ingredient-feedback', modalEl).textContent = err.message || 'Could not add the ingredient.';
    } finally {
      submit.disabled = false;
    }
  });
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAdminInventory);
} else {
  initAdminInventory();
}
