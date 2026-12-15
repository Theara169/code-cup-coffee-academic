/**
 * Code Cup Coffee — Live Order Tracking Page Controller (Vanilla JS)
 */
import { $, escapeHtml, showToast, formatOrderStatus } from '../utils/dom.js';
import { currencyLabel } from '../utils/formatters.js';
import { requireCustomer } from '../auth/customerAuth.js';
import { authService } from '../services/authService.js';
import { orderService } from '../services/orderService.js';
import { STORAGE_KEYS } from '../core/constants.js';
import { storage } from '../core/storage.js';
import { renderNavbar } from '../components/navbar.js';
import { renderFooter } from '../components/footer.js';
import { openCartDrawer } from '../components/cartDrawer.js';

const STEPS = ['PAID', 'CONFIRMED', 'PREPARING', 'READY', 'COMPLETED'];
const STATUS_MESSAGES = {
  PENDING_PAYMENT: 'Complete payment to send your order to the kitchen.',
  PAID: 'Your payment is confirmed and your order is in the kitchen queue.',
  CONFIRMED: 'The kitchen has accepted your order.',
  PREPARING: 'The barista is preparing your order.',
  READY: 'Pick up your order at the CADT Innovation Center counter. Have your order number ready.',
  COMPLETED: 'Your order has been picked up.',
  CANCELLED: 'Your order was cancelled.',
};

let currentOrder = null;
let trackingPollInterval = null;

export const initOrdersPage = async () => {
  const navbarMount = $('#navbar-mount');
  if (navbarMount) {
    renderNavbar(navbarMount, {
      activeTab: 'tracking',
      onOpenCart: openCartDrawer,
    });
  }

  const footerMount = $('#footer-mount');
  if (footerMount) {
    renderFooter(footerMount);
  }

  if (!await requireCustomer(undefined, undefined, { replace: true })) return;

  const identity = authService.getCurrentUser()?.clerkId;
  authService.subscribe(user => {
    if (user?.clerkId === identity) return;
    clearInterval(trackingPollInterval);
    $('#orders-mount')?.replaceChildren();
    window.location.reload();
  });

  const urlParams = new URLSearchParams(window.location.search);
  const paramNum = urlParams.get('orderNumber') || urlParams.get('orderId');

  if (paramNum) await loadActiveOrder(paramNum);
  else await loadOrderHistory();

  // Sync order status updates from Admin tab via browser storage events
  storage.subscribe(STORAGE_KEYS.ORDERS, () => {
    if (currentOrder) refreshOrderStatus();
    else loadOrderHistory();
  });

  // Periodic local refresh as backup
  if (!trackingPollInterval) {
    trackingPollInterval = setInterval(async () => {
      if (currentOrder && currentOrder.status !== 'COMPLETED' && currentOrder.status !== 'CANCELLED') {
        await refreshOrderStatus();
      }
    }, 4000);
  }
};

const loadOrderHistory = async () => {
  const mount = $('#orders-mount');
  mount.innerHTML = '<p class="brand-panel" role="status">Loading orders…</p>';
  try {
    const orders = await orderService.getUserOrders();
    mount.innerHTML = orders.length ? `<section class="brand-panel order-history" aria-label="Recent orders">${orders.map(order => {
      const status = formatOrderStatus(order.status);
      const date = new Date(order.created_at);
      return `<a href="./orders.html?orderId=${encodeURIComponent(order.id)}">
        <span><strong>${escapeHtml(order.order_number)}</strong><br><small>${escapeHtml(date.toLocaleDateString())}</small></span>
        <span class="badge ${status.className}">${escapeHtml(status.label)}</span>
        <strong>${escapeHtml(currencyLabel(order.total_amount, order.currency))}</strong></a>`;
    }).join('')}</section>` : `<section class="brand-panel brand-empty"><h2>No orders yet</h2>
      <p>Orders placed from this account will appear here.</p>
      <a class="btn btn-primary" href="./products.html">Browse menu</a></section>`;
  } catch {
    mount.innerHTML = '<section class="brand-panel brand-empty"><h2>Orders are unavailable</h2><p>Try again to reload your order history.</p><button class="btn btn-secondary" type="button">Retry</button></section>';
    $('button', mount).addEventListener('click', loadOrderHistory);
  }
};

const loadActiveOrder = async (orderIdentifier) => {
  const mount = $('#orders-mount');
  if (!mount) return;

  mount.innerHTML = '<p class="brand-panel" role="status">Loading order details&hellip;</p>';

  try {
    currentOrder = await orderService.getOrder(orderIdentifier);
  } catch (err) {
    console.warn('[OrdersPage] Error loading order from server:', err.message);
  }

  if (!currentOrder) {
    mount.innerHTML = `<section class="brand-panel brand-empty">
      <h2>Order unavailable</h2>
      <p>Use the account you checked out with to view your order.</p>
      <a class="btn btn-secondary" href="./orders.html">Back to order history</a>
    </section>`;
    return;
  }

  renderTrackingView();
};

const refreshOrderStatus = async (manual = false) => {
  if (!currentOrder) return;
  const previousOrder = currentOrder;
  try {
    const fresh = await orderService.getOrder(previousOrder.order_number || previousOrder.id);
    if (currentOrder === previousOrder && fresh?.status && fresh.status !== previousOrder.status) {
      currentOrder = fresh;
      renderTrackingView();
      showToast('Order updated to ' + formatOrderStatus(fresh.status).label + '.', 'success');
    } else if (manual) {
      showToast('Order status is up to date.');
    }
  } catch {
    if (manual) showToast('Could not refresh order status. Please try again.', 'error');
  }
};

const renderTrackingView = () => {
  const mount = $('#orders-mount');
  if (!mount || !currentOrder) return;

  const order = currentOrder;
  const currentStep = STEPS.indexOf(order.status);
  const status = formatOrderStatus(order.status);
  const items = order.items || [];
  const number = order.order_number || order.id;
  const money = value => escapeHtml(currencyLabel(value, order.currency || 'USD'));
  const focusedId = mount.contains(document.activeElement) ? document.activeElement.id : '';
  const placed = new Date(order.created_at);

  mount.innerHTML = `
    <div class="brand-fields order-detail">
      <a href="./orders.html">Back to order history</a>
      <section class="brand-panel brand-fields" aria-labelledby="order-detail-heading">
        <div class="order-detail-header">
          <div>
            <h2 id="order-detail-heading">Order ${escapeHtml(number)}</h2>
            ${Number.isFinite(placed.getTime()) ? `<p><time datetime="${placed.toISOString()}">${escapeHtml(placed.toLocaleString())}</time></p>` : ''}
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-copy-order-num">Copy order number</button>
        </div>
        <div>
          <span class="badge ${status.className}">${escapeHtml(status.label)}</span>
          <p class="order-status-message">${STATUS_MESSAGES[order.status] || 'Check again for the latest order status.'}</p>
        </div>
        ${currentStep >= 0 ? `<ol class="order-timeline" aria-label="Order progress">
          ${STEPS.map((step, index) => `<li${index === currentStep ? ' aria-current="step"' : ''}>
            <span aria-hidden="true">${index < currentStep ? '&#10003;' : index + 1}</span>
            ${formatOrderStatus(step).label}
            ${index < currentStep ? '<span class="order-step-description"> (finished)</span>' : ''}
          </li>`).join('')}
        </ol>` : ''}
        <div class="brand-actions">
          ${order.status === 'PENDING_PAYMENT' ? `<a class="btn btn-primary" id="resume-order-payment"
            href="./checkout.html?orderId=${encodeURIComponent(order.id)}">Resume payment</a>` : ''}
          <button type="button" class="btn btn-secondary btn-sm" id="btn-manual-sync">Refresh status</button>
        </div>
      </section>

      <section class="brand-panel brand-fields" aria-labelledby="order-receipt-heading">
        <h2 id="order-receipt-heading">Order summary</h2>
        ${items.length ? `<ul class="order-receipt-items">
          ${items.map(item => {
            const variant = item.size && !item.variantName?.toLowerCase().includes(item.size.toLowerCase())
              ? [item.size, item.variantName].filter(Boolean).join(' / ') : item.variantName;
            const options = Array.isArray(item.selectedCustomizations) ? item.selectedCustomizations : [];
            return `<li>
              <div>
                <strong>${escapeHtml(item.name || item.product_name || 'Menu item')}</strong>
                ${variant ? `<p>${escapeHtml(variant)}</p>` : ''}
                ${options.length ? `<p>${options.map(option => escapeHtml(option.optionName || option.name || option)).join(' &middot; ')}</p>` : ''}
                <p>${escapeHtml(item.quantity)} &times; ${money(item.unitPrice ?? 0)}</p>
              </div>
              <strong>${money(item.subtotal ?? (item.unitPrice ?? 0) * item.quantity)}</strong>
            </li>`;
          }).join('')}
        </ul>` : '<p>Item details are unavailable for this order.</p>'}
        <dl class="order-receipt-totals">
          <div><dt>Subtotal</dt><dd>${money(order.subtotal ?? order.total_amount)}</dd></div>
          ${Number(order.discount_amount) ? `<div><dt>Discount</dt><dd>&minus;${money(order.discount_amount)}</dd></div>` : ''}
          ${Number(order.tax_amount) ? `<div><dt>Tax</dt><dd>${money(order.tax_amount)}</dd></div>` : ''}
          ${Number(order.delivery_fee) ? `<div><dt>Delivery</dt><dd>${money(order.delivery_fee)}</dd></div>` : ''}
          <div><dt>Order total</dt><dd>${money(order.total_amount)}</dd></div>
        </dl>
        ${order.preparation_notes ? `<p><strong>Preparation notes</strong><br>${escapeHtml(order.preparation_notes)}</p>` : ''}
      </section>
      <div class="brand-actions"><a href="./products.html" class="btn btn-primary">Browse menu</a></div>
    </div>
  `;
  if (focusedId) (document.getElementById(focusedId) || $('#btn-manual-sync', mount))?.focus();
  bindOrdersEvents();
};

const bindOrdersEvents = () => {
  $('#btn-copy-order-num')?.addEventListener('click', async () => {
    if (currentOrder) {
      try {
        await navigator.clipboard.writeText(currentOrder.order_number || currentOrder.id);
        showToast('Order number copied');
      } catch {
        showToast('Select the order number to copy it.', 'info');
      }
    }
  });

  $('#btn-manual-sync')?.addEventListener('click', async event => {
    const button = event.currentTarget;
    if (button.hasAttribute('aria-busy')) return;
    button.setAttribute('aria-busy', 'true');
    try {
      await refreshOrderStatus(true);
    } finally {
      button.removeAttribute('aria-busy');
    }
  });
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initOrdersPage);
} else {
  initOrdersPage();
}
