import { $, escapeHtml } from '../utils/dom.js';
import { currencyLabel } from '../utils/formatters.js';
import { paymentService } from '../services/paymentService.js';
import { orderService } from '../services/orderService.js';
import { STOREFRONT_HOME } from '../config/navigation.js';
import { confirmAction } from '../components/confirmAction.js';

export const renderOrderSummary = (order, items) => {
  const currency = order.currency || 'USD';
  const money = value => escapeHtml(currencyLabel(value, currency));
  const lines = items.map(item => {
    const description = item.size && item.variantName?.toLowerCase().includes(item.size.toLowerCase())
      ? item.variantName : [item.size, item.variantName].filter(Boolean).join(' · ');
    return `<li>
      <div><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(description)}</small>
        <small>${item.quantity} × ${money(item.unitPrice)}</small></div>
      <strong>${money(item.subtotal ?? item.unitPrice * item.quantity)}</strong>
    </li>`;
  }).join('');
  return `<section class="checkout-panel checkout-summary">
    <h2>Order summary</h2>
    ${order.order_number ? `<p class="checkout-order-ref">${escapeHtml(order.order_number)}</p>` : ''}
    <ul class="checkout-items">${lines}</ul>
    <dl>
      <div><dt>Subtotal</dt><dd>${money(order.subtotal)}</dd></div>
      ${Number(order.discount_amount) ? `<div><dt>Discount</dt><dd>−${money(order.discount_amount)}</dd></div>` : ''}
      ${Number(order.tax_amount) ? `<div><dt>Tax</dt><dd>${money(order.tax_amount)}</dd></div>` : ''}
      ${Number(order.delivery_fee) ? `<div><dt>Delivery</dt><dd>${money(order.delivery_fee)}</dd></div>` : ''}
      <div class="checkout-total"><dt>${order.order_number ? 'Amount payable' : 'Estimated total'}</dt>
        <dd>${money(order.total_amount)}</dd></div>
    </dl>
  </section>`;
};

const descriptions = {
  UNPAID: ['Ready to pay', 'This is a simulated academic checkout. No real bank or card transaction will be processed.'],
  PENDING: ['Waiting for confirmation', 'Click Confirm simulated payment below to complete your order for this academic demonstration.'],
  PROCESSING: ['Processing simulated payment', 'Updating your local order status.'],
  SUCCESS: ['Simulated payment confirmed', 'Your simulated academic payment is complete. You can track your order from the order details page.'],
  FAILED: ['Simulated payment failed', 'You can try confirming the simulated payment again.'],
  EXPIRED: ['Session expired', 'Start a new simulated payment attempt below.'],
  CANCELLED: ['Payment cancelled', 'This simulated payment attempt was cancelled. Check your order details for the current order status.'],
  REVIEW: ['Payment status check', 'Review your order details below.'],
  REFUNDED: ['Payment refunded', 'Check your order details for the current order status.'],
};

export const resumePayment = async (mount, id) => {
  let order;
  let payment;
  let displayedImage;
  let imageFailed = false;
  let pending = false;
  let timer;
  let leaving = false;
  const orderLink = './orders.html?orderId=' + encodeURIComponent(id);
  const controls = () => ({
    notice: $('#checkout-payment-notice', mount),
    panel: $('#checkout-payment-panel', mount),
    demo: $('#checkout-demo-qr', mount),
  });
  window.addEventListener('pagehide', () => {
    leaving = true;
    clearTimeout(timer);
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      leaving = false;
      refresh();
    }
  });

  const showMessage = message => { controls().notice.textContent = message; };
  const hideDemo = () => {
    const { demo, panel } = controls();
    demo.hidden = true;
    panel.hidden = false;
  };
  const poll = () => {
    clearTimeout(timer);
    if (leaving || !['PENDING', 'PROCESSING', 'EXPIRED'].includes(payment?.paymentStatus)) return;
    timer = setTimeout(() => {
      if (document.hidden) poll();
      else refresh();
    }, 5500);
  };

  const render = () => {
    const { paymentStatus, orderNumber, currency, amount } = payment;
    const [heading, description] = descriptions[paymentStatus] || descriptions.REVIEW;
    const caption = paymentStatus === 'SUCCESS'
      ? 'Your simulated academic payment is complete. No real money was charged. You can track your order from the order details page.'
      : description;
    const amountText = escapeHtml(currencyLabel(amount, currency));
    const qr = Boolean(displayedImage);
    const badge = paymentStatus === 'SUCCESS' ? 'checkout-confirmed' : '';
    const waiting = ['PENDING', 'PROCESSING'].includes(paymentStatus);
    const canSimulatePay = paymentStatus === 'PENDING';
    controls().panel.innerHTML = `
      <div class="checkout-payment-brand"><span>Code Cup Coffee</span><span>Simulated Academic QR</span></div>
      <div class="checkout-status-badges">
        <p class="checkout-sandbox">Simulated payment</p>
        <p class="checkout-payment-status ${badge}" role="status" tabindex="-1">${waiting ? '<span class="checkout-status-dot" aria-hidden="true"></span>' : ''}${heading}</p>
      </div>
      <p class="checkout-payable">${amountText}</p>
      <p class="checkout-order-ref">Order ${escapeHtml(orderNumber)}</p>
      <p class="checkout-payment-caption">${caption}</p>
      ${qr ? `<div class="checkout-qr"></div>
        <ol class="checkout-instructions">
          <li>This QR code is generated locally for academic demonstration only.</li>
          <li>Verify your order number (${escapeHtml(orderNumber)}) and total (${amountText}).</li>
          <li>Click <strong>Confirm simulated payment</strong> below to complete your order.</li>
        </ol>` : ''}
      <div class="checkout-actions">
        ${payment.canStart ? `<button type="button" class="checkout-primary" data-payment-action="start">Generate payment QR</button>` : ''}
        ${canSimulatePay ? `<button type="button" class="checkout-primary" data-payment-action="verify-demo">Confirm simulated payment</button>` : ''}
        ${payment.canClose ? `<button type="button" class="btn btn-secondary" data-payment-action="cancel">Cancel payment attempt</button>` : ''}
        <a class="btn btn-secondary" href="${orderLink}">View order details</a>
        ${paymentStatus === 'SUCCESS' ? '<a class="checkout-primary" href="./products.html">Continue shopping</a>' : ''}
      </div>
      <div class="checkout-copy">
        <button type="button" data-payment-action="copy-order">Copy order number</button>
        <button type="button" data-payment-action="copy-amount">Copy amount</button>
      </div>
    `;
    if (qr) $('.checkout-qr', controls().panel).append(displayedImage);
  };

  const decodeImage = async (source, alt = 'Simulated payment QR code') => {
    if (typeof source !== 'string' || !/^data:image\/(png|svg\+xml);base64,[A-Za-z0-9+/]+=*$/.test(source)) {
      throw new Error('Missing or invalid QR image');
    }
    const image = new Image();
    image.alt = alt;
    image.width = 252;
    image.height = 252;
    image.src = source;
    if (typeof image.decode === 'function') {
      await image.decode().catch(() => {});
    }
    return image;
  };

  const apply = async (data, requestedImage) => {
    const current = payment;
    const previousImage = displayedImage;
    const previouslyFailed = imageFailed;
    if (data.paymentStatus !== 'PENDING' || data.transactionId !== current?.transactionId) {
      displayedImage = null;
      imageFailed = false;
    }
    if (data.paymentStatus === 'PENDING' && (data.qrImage || requestedImage)) {
      try {
        displayedImage = await decodeImage(data.qrImage);
      } catch {
        displayedImage = null;
        try {
          if (requestedImage !== 'fallback') {
            data = await paymentService.getStatus(id, 'fallback');
            if (data.paymentStatus === 'PENDING') displayedImage = await decodeImage(data.qrImage);
          }
        } catch {
          // Keep the latest status and show the image retry control.
        }
      }
      imageFailed = data.paymentStatus === 'PENDING' && !displayedImage;
    }
    if (leaving) return;
    payment = data;
    if (!data.canStart) hideDemo();
    if (!current || previousImage !== displayedImage || previouslyFailed !== imageFailed ||
        current.transactionId !== data.transactionId || current.paymentStatus !== data.paymentStatus ||
        current.canStart !== data.canStart || current.canClose !== data.canClose) render();
    showMessage(data.verificationUnavailable ? 'PayWay verification is temporarily unavailable. Keep this order open and check again.' : '');
  };

  const run = async (action, busyMessage, requestedImage, recoverStatus = false) => {
    if (leaving || pending || !order) return;
    pending = true;
    if (recoverStatus) hideDemo();
    if (busyMessage) showMessage(busyMessage);
    const { panel } = controls();
    const buttons = [...panel.querySelectorAll('button')];
    buttons.forEach(button => { button.disabled = true; });
    try {
      const data = await action();
      if (!leaving) await apply(data, requestedImage);
    } catch (error) {
      if (recoverStatus && !leaving) {
        const status = await paymentService.getStatus(id, 'image').catch(() => null);
        if (status && !leaving) await apply(status, 'image');
      }
      if (!leaving) {
        const code = error.data?.errors?.code;
        if (code === 'PAYWAY_API_LIFETIME_ENDED') {
          const demoImage = payment?.canStart && error.data.errors.demoQrImage
            ? await decodeImage(error.data.errors.demoQrImage, 'Checkout demo QR code').catch(() => null)
            : null;
          if (leaving) return;
          if (demoImage) {
            const { demo, panel } = controls();
            $('.checkout-qr', demo).replaceChildren(demoImage);
            demo.hidden = false;
            panel.hidden = true;
            showMessage('');
          } else {
            showMessage('PayWay access has expired. Your order is saved. Contact Code Cup Coffee support to arrange payment.');
          }
        } else if (code === 'PAYWAY_QR_TIMEOUT') {
          showMessage('PayWay took too long to respond. Check the payment status before requesting another QR code.');
        } else if (code === 'PAYWAY_INVALID_QR_RESPONSE') {
          showMessage('PayWay did not send usable QR data. Check the payment status before requesting another QR code.');
        } else if (!payment) showMessage('Payment status is unavailable. Check your connection and try again.');
        else if (!recoverStatus || !displayedImage) showMessage('We could not complete that payment action. Check the status before trying again.');
      }
    } finally {
      pending = false;
      buttons.forEach(button => { button.disabled = false; });
      poll();
    }
  };

  const refresh = (qr = undefined) => {
    const image = qr || (!displayedImage && !imageFailed ? 'image' : undefined);
    return run(() => paymentService.getStatus(id, image), undefined, image);
  };

  mount.innerHTML = '<p class="checkout-panel" role="status">Loading order and payment status…</p>';
  try {
    order = await orderService.getOrder(id);
    if (!order?.id) throw new Error('Order unavailable');
  } catch {
    mount.innerHTML = `<section class="checkout-panel"><h2>Order unavailable</h2>
      <p>Open this order from the account you used to check out.</p>
      <div class="checkout-actions"><a class="checkout-primary" href="${STOREFRONT_HOME}">Back to Home</a>
        <a class="btn btn-secondary" href="./orders.html">View your orders</a></div></section>`;
    return;
  }
  mount.innerHTML = `<div class="checkout-progress"><span>1. Review order</span><strong>2. Pay securely</strong></div>
    <div class="checkout-grid">${renderOrderSummary(order, order.items || [])}
      <div class="checkout-panel checkout-payment">
        <div id="checkout-payment-notice" class="checkout-notice" role="status"></div>
        <section id="checkout-demo-qr" aria-label="Sandbox payment" hidden>
          <h2 class="checkout-sandbox">Sandbox payment</h2>
          <div class="checkout-qr"></div>
          <p class="checkout-payment-caption">Confirm below to complete the sandbox payment. No bank charge will be made.</p>
          <button class="checkout-primary" type="button" data-payment-action="verify-demo">Confirm payment</button>
        </section>
        <div id="checkout-payment-panel"><h2>ABA PayWay · KHQR</h2>
          <button class="btn btn-secondary" type="button" data-payment-action="refresh">Check payment status</button></div>
      </div>
    </div>`;
  mount.addEventListener('click', async event => {
    const button = event.target.closest('[data-payment-action]');
    const action = button?.dataset.paymentAction;
    if (action === 'start') {
      await run(() => paymentService.generateQR(id), 'Generating your payment QR code…', 'image', true);
    } else if (action === 'verify-demo') {
      if (pending) return;
      pending = true;
      button.disabled = true;
      showMessage('Confirming simulated payment…');
      try {
        const result = await paymentService.verifyDemo(id);
        if (result?.paymentStatus !== 'SUCCESS') throw new Error('Payment was not confirmed');
        if (leaving) return;
        await apply(result);
        if (!leaving) $('.checkout-payment-status', controls().panel)?.focus();
      } catch {
        if (!leaving) showMessage('Could not confirm the simulated payment. Try again.');
      } finally {
        pending = false;
        button.disabled = false;
        poll();
      }
    } else if (action === 'refresh') {
      await refresh();
    } else if (action === 'image') {
      await refresh('image');
    } else if (action === 'cancel') {
      if (await confirmAction({ title: 'Close this payment attempt?', message: 'You can request a new QR for the same order.', action: 'Close payment attempt' })) {
        await run(() => paymentService.cancel(id), 'Checking and closing this payment attempt…');
      }
    } else if (action === 'copy-order' || action === 'copy-amount') {
      const value = action === 'copy-order' ? order.order_number : currencyLabel(order.total_amount, order.currency);
      try {
        await navigator.clipboard.writeText(value);
        showMessage(action === 'copy-order' ? 'Order number copied.' : 'Payment amount copied.');
      } catch {
        showMessage('Clipboard access is unavailable. You can select and copy the displayed value.');
      }
    }
  });
  await refresh('image');
};
