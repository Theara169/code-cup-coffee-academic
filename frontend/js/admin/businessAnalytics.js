import { $, escapeHtml, formatUSD } from '../utils/dom.js';
import { reportService } from '../services/reportService.js';
import { bucketLabel, drawTrend, periodLabel } from './businessTrend.js';

const amounts = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const costs = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 4,
});
const unavailable = '—';
const money = value => value === null ? unavailable : formatUSD(value);
const count = value => value === null ? unavailable : amounts.format(value);
const percent = value => value === null ? unavailable : value + '%';
const series = [
  { key: 'revenue', label: 'Revenue', color: '--analytics-revenue', dash: [] },
  { key: 'cost', label: 'Product cost', color: '--analytics-cost', dash: [5, 4] },
  { key: 'profit', label: 'Gross profit', color: '--analytics-profit', dash: [2, 3] },
];
let analytics;
let request = 0;
let loadingAnalytics = false;
let searchTimer;
let redrawFrame;

const kpi = (label, value, note = '', featured = false) => `
  <div class="analytics-kpi${featured ? ' analytics-kpi-featured' : ''}">
    <span>${label}</span><strong>${value}</strong>${note ? `<small>${note}</small>` : ''}
  </div>`;

const redrawTrend = () => {
  if (!analytics || !analytics.current.orders) return;
  const chartSeries = analytics.trend.some(p => p.orders && p.cost !== null) ? series : series.slice(0, 1);
  drawTrend($('#analytics-trend'), analytics.trend, chartSeries, analytics.grain);
};

const scheduleTrend = () => {
  cancelAnimationFrame(redrawFrame);
  redrawFrame = requestAnimationFrame(redrawTrend);
};

const orderProducts = (products, selection) => {
  const [key, direction] = selection.split('-');
  return [...products].sort((a, b) => {
    const av = a[key];
    const bv = b[key];
    if (av === null || bv === null) return Number(av === null) - Number(bv === null) || a.name.localeCompare(b.name);
    return (direction === 'ascending' ? av - bv : bv - av) || a.name.localeCompare(b.name);
  });
};

const renderProductTable = () => {
  const products = orderProducts(analytics.products, $('#analytics-sort').value);
  $('#analytics-products-empty').hidden = products.length > 0;
  $('#analytics-product-values').closest('.analytics-table-scroll').hidden = !products.length;
  $('#analytics-product-values').innerHTML = products.map(product => `
    <tr>
      <th scope="row">${escapeHtml(product.name)}<small>${escapeHtml(product.category || '')}</small></th>
      <td>${count(product.units)}</td><td>${money(product.selling_price)}</td>
      <td>${product.unit_cost === null ? unavailable : costs.format(product.unit_cost)}</td>
      <td>${money(product.revenue)}</td><td>${product.units ? money(product.cost) : unavailable}</td>
      <td>${product.units ? money(product.profit) : unavailable}</td><td>${percent(product.margin)}</td>
      <td><span class="analytics-status ${product.profit < 0 ? 'analytics-loss' : ''}">${product.status}</span></td>
    </tr>`).join('');
};

const renderRanking = () => {
  const selection = $('#analytics-ranking').value;
  const key = selection.split('-')[0];
  const rows = orderProducts(analytics.products, selection)
    .filter(item => item[key] !== null && (item.units || selection === 'units-ascending'))
    .slice(0, 8);
  const target = $('#analytics-ranking-values');
  if (!rows.length) {
    target.innerHTML = `<p class="analytics-empty">${key === 'profit' && analytics.current.missing_cost_orders
      ? 'No products in this selection have complete recorded costs.' : 'No products to rank for this selection.'}</p>`;
    return;
  }
  const max = Math.max(1, ...rows.map(row => Math.abs(row[key])));
  const diverging = rows.some(row => row[key] < 0) && rows.some(row => row[key] > 0);
  target.innerHTML = `<ul class="analytics-ranking${diverging ? ' analytics-ranked-diverging' : ''}">${rows.map(row => {
    const value = row[key];
    const width = Math.abs(value) / max * (diverging ? 50 : 100);
    const start = !diverging ? 0 : value < 0 ? 50 - width : 50;
    return `<li><span>${escapeHtml(row.name)}</span>
      <span class="analytics-bar-track" aria-hidden="true">
        <span class="analytics-bar${value < 0 ? ' analytics-bar-loss' : ''}" style="left:${start}%;width:${width}%"></span>
      </span><strong>${key === 'units' ? count(value) : money(value)}</strong></li>`;
  }).join('')}</ul>`;
};

const render = data => {
  analytics = data;
  const { current, previous, changes, periods, operations } = data;
  const status = !current.orders ? 'No sales' : current.profit === null ? 'Unavailable'
    : current.profit > 0 ? 'Profitable' : current.profit < 0 ? 'Gross loss' : 'Breaking even';
  $('#analytics-kpis').innerHTML = [
    kpi('Revenue', money(current.revenue), 'Confirmed paid sales', true),
    kpi('Product cost', current.orders ? money(current.cost) : unavailable, 'Cost of goods sold'),
    kpi('Gross profit', current.orders ? money(current.profit) : unavailable),
    kpi('Profit margin', percent(current.margin)),
    kpi('Paid orders', count(current.orders)),
    kpi('Average order value', money(current.averageOrderValue)),
    kpi('Business performance', status, 'Based on gross profit'),
  ].join('');

  const note = $('#analytics-cost-note');
  const notes = [];
  if (current.missing_cost_orders) {
    const orders = current.missing_cost_orders === 1 ? 'paid order is' : 'paid orders are';
    notes.push(`Profit analytics are unavailable where product cost at time of sale is missing. ${count(current.missing_cost_orders)} ${orders} missing recorded costs in this period.`);
  }
  if (current.revenue === null) notes.push('Some paid totals could not be allocated to individual products.');
  note.hidden = !notes.length;
  note.textContent = notes.join(' ');

  $('#analytics-trend-period').textContent = `${periodLabel(periods.current)} · Phnom Penh · USD`;
  $('#analytics-comparison-period').textContent = `${periodLabel(periods.current)} vs. ${periodLabel(periods.previous)}`;
  $('#analytics-comparison-values').innerHTML = [
    ['revenue', 'Revenue', money], ['profit', 'Gross profit', money], ['orders', 'Paid orders', count],
    ['units', 'Units sold', count], ['averageOrderValue', 'Average order value', money],
  ].map(([key, label, format]) => {
    const { direction, percent: delta } = changes[key];
    const difference = delta === null ? (direction === 'Unavailable' ? 'Unavailable' : `${direction} · No prior baseline`)
      : `${direction} · ${delta > 0 ? '+' : ''}${delta}%`;
    return kpi(label, format(current[key]), `Previous: ${format(previous[key])}<br>${difference}`);
  }).join('');

  $('#analytics-operations').innerHTML = [
    kpi('Active kitchen orders', count(operations.activeOrders)),
    kpi('Low stock alerts', count(operations.lowStock)),
    kpi('AI inquiries', count(operations.aiInquiries)),
    kpi('AI-linked orders', count(operations.aiOrders)),
    kpi('AI tool failures', count(operations.failedTools)),
  ].join('');

  const selectedCategory = $('#analytics-category').value;
  $('#analytics-category').innerHTML = '<option value="">All categories</option>' +
    data.categories.map(category => `<option value="${escapeHtml(category.id)}">${escapeHtml(category.name)}</option>`).join('');
  $('#analytics-category').value = selectedCategory;
  const hasCostSeries = data.trend.some(point => point.orders && point.cost !== null);
  $('#analytics-legend').innerHTML = series.map(({ key, label, color }) => `
    <li style="--series-color:var(${color})"><span aria-hidden="true"></span>
    ${label}${key !== 'revenue' && !hasCostSeries ? ' · unavailable' : ''}</li>`).join('');
  $('#analytics-trend-empty').hidden = current.orders > 0;
  $('#analytics-chart').hidden = !current.orders;
  $('#analytics-chart-data').hidden = !current.orders;
  $('#analytics-trend-values').innerHTML = data.trend.map(point => `<tr><th scope="row">${bucketLabel(point.bucket, data.grain)}</th>
    <td>${money(point.revenue)}</td><td>${money(point.cost)}</td><td>${money(point.profit)}</td></tr>`).join('');
  renderProductTable();
  renderRanking();
  scheduleTrend();
};

export const loadBusinessAnalytics = async ({ showLoading = true, skipIfLoading = false } = {}) => {
  if (skipIfLoading && loadingAnalytics) return;
  loadingAnalytics = true;
  const version = ++request;
  const results = $('#analytics-results');
  const details = $('#analytics-details');
  const feedback = $('#analytics-feedback');
  const retry = $('#analytics-retry');
  const range = $('#analytics-range').value;
  const comparison = $('#analytics-comparison').value;
  const search = $('#analytics-search').value.trim();
  const category = $('#analytics-category').value;
  if (showLoading) {
    results.setAttribute('aria-busy', 'true');
    feedback.textContent = 'Loading analytics…';
  }
  retry.hidden = true;
  try {
    const data = await reportService.getBusinessAnalytics({ range, comparison, search, category });
    if (version !== request) return;
    results.hidden = false;
    details.hidden = false;
    render(data);
    feedback.textContent = '';
  } catch (error) {
    if (version !== request) return;
    feedback.textContent = error.status === 400
      ? 'Choose a valid sales period or filter and try again.'
      : 'Business analytics could not be loaded. Try again.';
    if (!analytics || showLoading) {
      results.hidden = true;
      details.hidden = true;
    }
    if (!analytics) $('#analytics-operations').innerHTML = '<p class="analytics-empty">Store operations could not be loaded.</p>';
    retry.hidden = false;
  } finally {
    if (version === request) {
      loadingAnalytics = false;
      results.removeAttribute('aria-busy');
    }
  }
};

export const initBusinessAnalytics = () => {
  const refresh = () => {
    clearTimeout(searchTimer);
    loadBusinessAnalytics();
  };
  ['range', 'comparison', 'category'].forEach(field => {
    $('#analytics-' + field).addEventListener('change', refresh);
  });
  $('#analytics-search').addEventListener('input', () => {
    clearTimeout(searchTimer);
    request++;
    searchTimer = setTimeout(refresh, 250);
  });
  $('#analytics-retry').addEventListener('click', refresh);
  $('#analytics-sort').addEventListener('change', () => { if (analytics) renderProductTable(); });
  $('#analytics-ranking').addEventListener('change', () => { if (analytics) renderRanking(); });
  new ResizeObserver(scheduleTrend).observe($('#analytics-chart'));
  new MutationObserver(scheduleTrend).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return loadBusinessAnalytics();
};
