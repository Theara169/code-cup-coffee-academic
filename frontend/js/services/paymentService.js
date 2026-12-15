/**
 * Code Cup Coffee (Academic Edition) — Simulated Academic Payment Service
 * Generates a local simulated QR code SVG for visual demonstration.
 * No real payment transactions or external ABA PayWay API calls are made.
 */
import { ORDER_STATUS, PAYMENT_STATUS, STORAGE_KEYS } from '../core/constants.js';
import { storage } from '../core/storage.js';

const getOrders = () => {
  const orders = storage.get(STORAGE_KEYS.ORDERS, []);
  return Array.isArray(orders) ? orders : [];
};

const updateOrderPayment = (orderId, updater) => {
  const orders = getOrders();
  const idx = orders.findIndex((o) => o.id === orderId);
  if (idx === -1) throw new Error('Order not found');
  orders[idx] = {
    ...orders[idx],
    ...updater(orders[idx]),
    updated_at: new Date().toISOString(),
  };
  storage.set(STORAGE_KEYS.ORDERS, orders);
  return orders[idx];
};

const ABA_MERCHANT_ID = 'ec478986';

/**
 * Generates a realistic ABA Bank / KHQR-styled SVG card as a data URL
 * for academic checkout demonstration (no real payment is processed).
 */
const buildSimulatedQrDataUrl = (order) => {
  const orderNumber = String(order.order_number || '');
  const amount = Number(order.total_amount || 0).toFixed(2);
  const seedText = `${ABA_MERCHANT_ID}:${orderNumber}:${amount}`;

  const size = 25;
  const cell = 8;
  const qrSize = size * cell; // 200px exact integer
  const qrX = 52; // (304 - 200) / 2
  const qrY = 174;

  const isFinder = (r, c) =>
    (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

  const isCenterLogo = (r, c) => r >= 10 && r <= 14 && c >= 10 && c <= 14;

  const finderFilled = (r, c) => {
    const lr = r < 7 ? r : r - (size - 7);
    const lc = c < 7 ? c : c - (size - 7);
    return (
      lr === 0 || lr === 6 || lc === 0 || lc === 6 ||
      (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4)
    );
  };

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  let rects = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isCenterLogo(r, c)) continue;
      let filled = false;
      if (isFinder(r, c)) {
        filled = finderFilled(r, c);
      } else if (r === 6 || c === 6) {
        filled = (r + c) % 2 === 0;
      } else {
        hash ^= (r * 37 + c * 19) & 0xff;
        hash = Math.imul(hash, 16777619);
        filled = (hash >>> 31) === 1 || ((r + c) % 3 === 0 && (hash & 1) === 1);
      }
      if (filled) {
        rects += `<rect x="${qrX + c * cell}" y="${qrY + r * cell}" width="${cell}" height="${cell}" fill="#111827"/>`;
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 304 422" width="304" height="422">
    <rect width="304" height="422" rx="16" fill="#ffffff"/>
    <path d="M0 16 Q0 0 16 0 L288 0 Q304 0 304 16 L304 54 L0 54 Z" fill="#E1232E"/>
    <polygon points="278,54 304,54 304,80" fill="#E1232E"/>
    <text x="152" y="35" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="21" font-weight="800" letter-spacing="2.5" fill="#ffffff">KHQR</text>
    <text x="24" y="84" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="700" fill="#111827">Code Cup Coffee</text>
    <text x="24" y="102" font-family="system-ui, -apple-system, sans-serif" font-size="11" fill="#6b7280">ABA Merchant ID: ${ABA_MERCHANT_ID}</text>
    <text x="24" y="134" font-family="system-ui, -apple-system, sans-serif" font-size="26" font-weight="800" fill="#111827">$${amount} <tspan font-size="13" font-weight="700" fill="#4b5563">USD</tspan></text>
    <text x="24" y="152" font-family="monospace" font-size="10.5" fill="#6b7280">Ref: ${orderNumber}</text>
    <line x1="20" y1="163" x2="284" y2="163" stroke="#e5e7eb" stroke-width="1.5" stroke-dasharray="5,5"/>
    <g shape-rendering="crispEdges">${rects}</g>
    <circle cx="152" cy="${qrY + qrSize / 2}" r="18" fill="#ffffff"/>
    <circle cx="152" cy="${qrY + qrSize / 2}" r="14" fill="#111827"/>
    <text x="152" y="${qrY + qrSize / 2 + 5}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="15" font-weight="800" fill="#ffffff">$</text>
    <rect x="20" y="386" width="264" height="22" rx="6" fill="#fef3c7"/>
    <text x="152" y="401" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="9.5" font-weight="700" letter-spacing="0.3" fill="#92400e">SIMULATED ACADEMIC QR - NO REAL CHARGE</text>
  </svg>`;

  return `data:image/svg+xml;base64,${btoa(svg)}`;
};

const formatPaymentState = (order) => {
  const paymentStatus = order.payment_status || PAYMENT_STATUS.UNPAID;
  const isPending = paymentStatus === PAYMENT_STATUS.PENDING;
  return {
    orderId: order.id,
    orderNumber: order.order_number,
    transactionId: order.transaction_id || `SIM-${order.order_number}`,
    currency: order.currency || 'USD',
    amount: Number(order.total_amount || 0),
    paymentStatus,
    qrImage: isPending ? buildSimulatedQrDataUrl(order) : null,
    sandbox: true,
    simulated: true,
    canStart: [PAYMENT_STATUS.UNPAID, PAYMENT_STATUS.FAILED, PAYMENT_STATUS.CANCELLED].includes(paymentStatus),
    canClose: isPending,
  };
};

export const paymentService = {
  async generateQR(orderId) {
    const order = updateOrderPayment(orderId, (current) => ({
      payment_status: PAYMENT_STATUS.PENDING,
      transaction_id: current.transaction_id || `SIM-${current.order_number}`,
    }));
    return formatPaymentState(order);
  },

  async getStatus(orderId) {
    const order = getOrders().find((o) => o.id === orderId);
    if (!order) throw new Error('Order not found');
    return formatPaymentState(order);
  },

  async cancel(orderId) {
    const order = updateOrderPayment(orderId, () => ({
      payment_status: PAYMENT_STATUS.CANCELLED,
      status: ORDER_STATUS.CANCELLED,
    }));
    return formatPaymentState(order);
  },

  async verifyDemo(orderId) {
    const order = updateOrderPayment(orderId, () => ({
      payment_status: PAYMENT_STATUS.SUCCESS,
      status: ORDER_STATUS.CONFIRMED,
    }));
    return formatPaymentState(order);
  },
};
