/**
 * Code Cup Coffee — Admin Dashboard Controller (Vanilla JS)
 */
import { $, escapeHtml, showToast, formatUSD, formatOrderStatus } from '../utils/dom.js';
import { requireAdmin } from '../auth/auth.js';
import { orderService } from '../services/orderService.js';
import { STORAGE_KEYS } from '../core/constants.js';
import { storage } from '../core/storage.js';
import { initBusinessAnalytics, loadBusinessAnalytics } from '../admin/businessAnalytics.js';

let dashboardPollInterval = null;
let refreshTimer;
let loadingRecentOrders = false;
let recentOrdersLoaded = false;
let orderSearch = '';

export const initAdminDashboard = async () => {
  // 1. Authoritative RBAC check
  const isAuthorized = await requireAdmin();
  if (!isAuthorized) return;

  // 2. Setup Top Bar User Profile

  $('#admin-dashboard-refresh')?.addEventListener('click', refreshDashboard);
  $('#recent-orders-search').addEventListener('submit', event => {
    event.preventDefault();
    orderSearch = event.currentTarget.elements.orderNumber.value.trim();
    loadRecentOrders();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshDashboard();
  });
  if (!dashboardPollInterval) dashboardPollInterval = setInterval(() => {
    if (!document.hidden) refreshDashboard();
  }, 10000);
  setupRealtimeOrderUpdates();
  await Promise.all([loadRecentOrders(), initBusinessAnalytics()]);
};

const refreshDashboard = () => {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    loadRecentOrders();
    loadBusinessAnalytics({ showLoading: false, skipIfLoading: true });
  }, 150);
};

const setupRealtimeOrderUpdates = () => {
  storage.subscribe([STORAGE_KEYS.ORDERS, STORAGE_KEYS.PRODUCTS, STORAGE_KEYS.INGREDIENTS], () => {
    refreshDashboard();
  });
};

const loadRecentOrders = async () => {
  if (loadingRecentOrders) return;
  loadingRecentOrders = true;
  const search = orderSearch;
  const notice = $('#recent-orders-feedback');
  try {
    const orders = await orderService.getAllOrders('ALL', search);
    if (search !== orderSearch) return;
    renderRecentOrders(orders);
    recentOrdersLoaded = true;
    notice.textContent = '';
  } catch (error) {
    if (search !== orderSearch) return;
    if (!recentOrdersLoaded) {
      $('#recent-orders-tbody').innerHTML = '<tr><td colspan="5">Recent orders are unavailable.</td></tr>';
    }
    notice.textContent = error.status === 401 || error.status === 403
      ? 'Sign in again to refresh recent orders.'
      : 'Recent orders could not be refreshed. Try again.';
  } finally {
    loadingRecentOrders = false;
    if (search !== orderSearch) loadRecentOrders();
  }
};

const renderRecentOrders = (orders) => {
  const tbody = $('#recent-orders-tbody');
  if (!tbody) return;

  if (!orders || orders.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:2rem;">${orderSearch ? 'No orders match that order number.' : 'No orders recorded yet.'}</td></tr>`;
    return;
  }

  tbody.innerHTML = orders.slice(0, 10).map((ord) => {
    const { className: badgeClass, label: statusLabel } = formatOrderStatus(ord.status);

    const itemsSummary = (ord.items || [])
      .map((i) => `${i.quantity}x ${i.name || i.product_name || 'Drink'}`)
      .join(', ') || 'Specialty Drink';

    const customerDisplay = ord.pickup_name || ord.customer_name || 'Coffee Customer';
    const contactDisplay = ord.customer_email || ord.pickup_phone || '';

    return `
      <tr>
        <td style="font-family:var(--font-mono);font-weight:700;">${escapeHtml(ord.order_number || ord.id)}</td>
        <td>
          <div style="font-weight:600;">${escapeHtml(customerDisplay)}</div>
          <div style="font-size:0.6875rem;color:var(--color-espresso-light);">${escapeHtml(contactDisplay)}</div>
        </td>
        <td style="max-width:14rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${escapeHtml(itemsSummary)}">
          ${escapeHtml(itemsSummary)}
        </td>
        <td style="font-family:var(--font-mono);font-weight:700;">${formatUSD(ord.total_amount || 0)}</td>
        <td><span class="badge ${badgeClass}">${escapeHtml(statusLabel)}</span></td>
      </tr>
    `;
  }).join('');
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAdminDashboard);
} else {
  initAdminDashboard();
}
