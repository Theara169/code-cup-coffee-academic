/**
 * Code Cup Coffee — Live Kitchen Display System (KDS) Controller (Vanilla JS)
 */
import { $, escapeHtml, showToast, formatOrderStatus } from '../utils/dom.js';
import { currencyLabel } from '../utils/formatters.js';
import { confirmAction } from '../components/confirmAction.js';
import { requireAdmin } from '../auth/auth.js';
import { orderService } from '../services/orderService.js';
import { STORAGE_KEYS } from '../core/constants.js';
import { storage } from '../core/storage.js';

let orders = [];
let activeOrders = [];
let activeFilter = 'ACTIVE';
let orderRequest = 0;
let orderNumber = '';
const updatingOrders = new Set();

export const initAdminOrders = async () => {
  const isAuthorized = await requireAdmin();
  if (!isAuthorized) return;

  setupFilterButtons();
  setupCompleteAllAction();
  const search = $('#kds-order-search');
  search.addEventListener('submit', event => {
    event.preventDefault();
    orderNumber = search.elements.orderNumber.value.trim();
    if (orderNumber) selectFilter('ALL');
    loadOrders();
  });
  search.addEventListener('reset', () => {
    orderNumber = '';
    selectFilter('ACTIVE');
    loadOrders();
  });
  await loadOrders();

  // Sync order queue across tabs via browser storage events
  setupKdsSocket();

  // Periodic local refresh as backup
  setInterval(loadOrders, 10000);
};

const setupKdsSocket = () => {
  storage.subscribe(STORAGE_KEYS.ORDERS, () => {
    loadOrders();
  });
};

const selectFilter = filter => {
  activeFilter = filter;
  $('#kds-filter-tabs').querySelectorAll('button').forEach(button => {
    const active = button.dataset.status === filter;
    button.classList.toggle('btn-primary', active);
    button.classList.toggle('btn-secondary', !active);
    button.setAttribute('aria-pressed', String(active));
  });
};

const setupFilterButtons = () => {
  const container = $('#kds-filter-tabs');
  if (!container) return;

  selectFilter(activeFilter);
  container.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectFilter(btn.dataset.status);
      orders = [];
      $('#kds-cards-grid').textContent = 'Loading orders…';
      loadOrders();
    });
  });

  $('#btn-refresh-kds')?.addEventListener('click', async () => {
    showToast('Refreshing kitchen queue...', 'info');
    await loadOrders();
  });
};

const setupCompleteAllAction = () => {
  $('#btn-complete-all')?.addEventListener('click', async event => {
    const button = event.currentTarget;
    if (activeOrders.length === 0) {
      showToast('No active orders in kitchen queue', 'info');
      return;
    }

    const batch = activeOrders.filter(order => !updatingOrders.has(order.id));
    if (!batch.length) return;
    if (!await confirmAction({ title: 'Complete queued orders?', message: `Mark the ${batch.length} loaded orders as completed.`, action: 'Complete orders' })) return;
    button.disabled = true;
    batch.forEach(order => setOrderUpdating(order.id, true));
    try {
      const saved = await Promise.allSettled(batch.map(order => orderService.updateStatus(order.id, 'COMPLETED')));
      const failed = saved.filter(result => result.status === 'rejected').length;
      showToast(failed ? `${failed} orders could not be completed.` : 'Orders marked complete', failed ? 'error' : 'success');
      await loadOrders();
    } catch (err) {
      showToast(`Could not complete orders: ${err.message}`, 'error');
      await loadOrders();
    } finally {
      batch.forEach(order => setOrderUpdating(order.id, false));
      button.disabled = false;
      if (document.activeElement === document.body) button.focus();
    }
  });
};

const loadOrders = async () => {
  const request = ++orderRequest;
  const filter = activeFilter;
  const search = orderNumber;
  try {
    const queue = orderService.getAllOrders('ACTIVE');
    const [active, result] = await Promise.all([queue, filter === 'ACTIVE' && !search ? queue : orderService.getAllOrders(filter, search)]);
    if (request !== orderRequest) return;
    activeOrders = active;
    orders = result;
    renderKdsGrid();
    updateLiveMetrics();
  } catch (err) {
    if (request !== orderRequest) return;
    $('#active-ticket-count').textContent = 'Orders could not be refreshed. Try Refresh Queue.';
    if (!orders.length) $('#kds-cards-grid').textContent = 'Orders are unavailable.';
  }
};

const updateLiveMetrics = () => {
  const readyCount = activeOrders.filter((o) => o.status === 'READY').length;

  const countPill = $('#active-ticket-count');
  if (countPill) {
    countPill.textContent = `${activeOrders.length - readyCount} In Kitchen Queue • ${readyCount} Ready at Counter`;
  }
};

const renderKdsGrid = () => {
  const grid = $('#kds-cards-grid');
  if (!grid) return;
  const focusedAction = document.activeElement?.closest('.kds-action-btn');

  const filtered = orders.filter((o) => {
    if (activeFilter === 'ACTIVE') {
      return o.status === 'PAID' || o.status === 'CONFIRMED' || o.status === 'PREPARING' || o.status === 'READY';
    }
    if (activeFilter === 'ALL') return true;
    return o.status === activeFilter;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1 / -1; background:var(--color-card-bg); border: 1px dashed var(--color-border); border-radius: var(--radius-xl); padding: 4rem 1rem; text-align: center;">
        <h3>${orderNumber ? 'No orders match that number' : 'No orders in this view'}</h3>
        <p>${orderNumber ? 'Try another number or choose a different order status.' : 'New orders will appear here automatically.'}</p>
      </div>
    `;
    if (focusedAction) $('#btn-refresh-kds')?.focus();
    return;
  }

  grid.innerHTML = filtered.map((ord) => {
    const elapsedMinutes = Math.max(1, Math.round((Date.now() - new Date(ord.created_at).getTime()) / 60000));
    const { className: badgeClass, label: orderStatus } = formatOrderStatus(ord.status);
    const money = amount => escapeHtml(currencyLabel(amount, ord.currency || 'USD'));

    const items = ord.items || [];

    return `
      <div class="kds-card" data-order-id="${ord.id}">
        <!-- Header -->
        <div class="kds-card-header">
          <div>
            <div class="kds-order-num">${escapeHtml(ord.order_number || ord.id)}</div>
            <div style="font-size:0.6875rem;color:var(--color-espresso-light);">Placed ${elapsedMinutes}m ago</div>
          </div>
          <span class="badge ${badgeClass}">${escapeHtml(orderStatus)}</span>
        </div>

        <!-- Body -->
        <div class="kds-card-body">
          <div class="kds-customer-info">
            <strong>Customer:</strong> ${escapeHtml(ord.pickup_name || ord.customer_name || 'Coffee Customer')}
            ${ord.customer_email ? `(${escapeHtml(ord.customer_email)})` : (ord.pickup_phone ? `(${escapeHtml(ord.pickup_phone)})` : '')}
          </div>
          <div class="brand-actions"><strong>Order total ${money(ord.total_amount)}</strong></div>

          <div style="display:flex;flex-direction:column;gap:0.4rem;margin:0.5rem 0;">
            ${items.map((i) => {
              const drinkName = i.name || i.product_name || 'Specialty Coffee';
              const variant = i.size && !i.variantName?.toLowerCase().includes(i.size.toLowerCase())
                ? [i.size, i.variantName].filter(Boolean).join(' / ') : i.variantName;
              const customText = Array.isArray(i.selectedCustomizations) && i.selectedCustomizations.length > 0
                ? `<div style="font-size:0.6875rem;color:var(--color-forest);margin-top:0.125rem;">+ ${i.selectedCustomizations.map((c) => escapeHtml(c.optionName || c.name || c)).join(', ')}</div>`
                : '';

              return `
                <div class="kds-item-row" style="align-items:flex-start;">
                  <span style="font-weight:700;color:var(--color-forest);">${i.quantity}x</span>
                  <div style="flex:1;margin-left:0.5rem;">
                    <span style="font-weight:600;">${escapeHtml(drinkName)}${variant ? ` (${escapeHtml(variant)})` : ''}</span>
                    ${customText}
                  </div>
                  <span style="font-family:var(--font-mono);">${money(i.subtotal ?? (i.unitPrice || 0) * i.quantity)}</span>
                </div>
              `;
            }).join('')}
          </div>

          ${ord.preparation_notes ? `
            <div class="kds-notes">
              <strong>Notes:</strong> ${escapeHtml(ord.preparation_notes)}
            </div>
          ` : ''}
        </div>

        <!-- Action Buttons -->
        <div class="kds-card-footer" style="display:flex;gap:0.5rem;flex-wrap:wrap;">
          ${renderKdsActionButtons(ord)}
        </div>
      </div>
    `;
  }).join('');

  // Bind State Transition Actions
  grid.querySelectorAll('.kds-action-btn').forEach((btn) => {
    btn.disabled = updatingOrders.has(btn.dataset.orderId);
    btn.addEventListener('click', async () => {
      const orderId = btn.dataset.orderId;
      const nextStatus = btn.dataset.nextStatus;
      if (updatingOrders.has(orderId)) return;
      if (nextStatus === 'CANCELLED' && !await confirmAction({ title: 'Cancel this order?', message: 'The order will leave the kitchen queue.', action: 'Cancel order' })) return;
      const restoreFocus = document.activeElement === btn || document.activeElement === document.body;
      setOrderUpdating(orderId, true);

      try {
        await orderService.updateStatus(orderId, nextStatus);
        showToast(`Order status updated to ${formatOrderStatus(nextStatus).label}.`, 'success');
        await loadOrders();
      } catch (err) {
        showToast(`Failed to update status: ${err.message}`, 'error');
        await loadOrders();
      } finally {
        setOrderUpdating(orderId, false);
        if (restoreFocus && document.activeElement === document.body) {
          const action = grid.querySelector(`.kds-action-btn[data-order-id="${CSS.escape(orderId)}"]`);
          (action || $('#btn-refresh-kds'))?.focus();
        }
      }
    });
  });
  if (focusedAction) {
    const actions = [...grid.querySelectorAll('.kds-action-btn:not(:disabled)')];
    const matching = actions.find(button => button.dataset.orderId === focusedAction.dataset.orderId &&
      button.dataset.nextStatus === focusedAction.dataset.nextStatus);
    (matching || $('#btn-refresh-kds'))?.focus();
  }
};

const setOrderUpdating = (orderId, updating) => {
  if (updating) updatingOrders.add(orderId);
  else updatingOrders.delete(orderId);
  document.querySelectorAll('.kds-action-btn').forEach(button => {
    if (button.dataset.orderId === orderId) button.disabled = updating;
  });
};

const renderKdsActionButtons = (ord) => {
  if (ord.status === 'PENDING_PAYMENT') {
    return 'Awaiting payment';
  }
  if (ord.status === 'CANCELLED') return 'Order cancelled';
  if (ord.status === 'PAID' || ord.status === 'CONFIRMED') {
    return `
      <button type="button" class="btn btn-primary btn-sm kds-action-btn" data-order-id="${ord.id}" data-next-status="PREPARING" style="flex:1;justify-content:center;">
        Start Brewing ☕
      </button>
      <button type="button" class="btn btn-sm kds-action-btn" data-order-id="${ord.id}" data-next-status="COMPLETED" style="background:#16A34A;border:none;color:white;padding:0.4rem 0.65rem;border-radius:var(--radius-lg);font-weight:600;">
        Complete Order ✓
      </button>
      <button type="button" class="btn btn-secondary btn-sm kds-action-btn" data-order-id="${ord.id}" data-next-status="CANCELLED" style="color:#DC2626;">
        Cancel
      </button>
    `;
  }

  if (ord.status === 'PREPARING') {
    return `
      <button type="button" class="btn btn-primary btn-sm kds-action-btn" data-order-id="${ord.id}" data-next-status="READY" style="flex:1;justify-content:center;background:#059669;border-color:#059669;">
        Mark Ready 🔔
      </button>
      <button type="button" class="btn btn-sm kds-action-btn" data-order-id="${ord.id}" data-next-status="COMPLETED" style="background:#16A34A;border:none;color:white;padding:0.4rem 0.65rem;border-radius:var(--radius-lg);font-weight:600;">
        Complete Order ✓
      </button>
    `;
  }

  if (ord.status === 'READY') {
    return `
      <button type="button" class="btn btn-primary btn-sm kds-action-btn" data-order-id="${ord.id}" data-next-status="COMPLETED" style="flex:1;justify-content:center;background:#16A34A;border-color:#16A34A;">
        Complete Order ✓
      </button>
    `;
  }

  return `
    <span style="font-size:0.75rem;color:var(--color-forest);font-weight:700;padding:0.35rem 0;">✓ Order Completed</span>
  `;
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAdminOrders);
} else {
  initAdminOrders();
}
