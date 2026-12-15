import { $, escapeHtml } from '../utils/dom.js';
import { requireCustomer } from '../auth/customerAuth.js';
import { authService } from '../services/authService.js';
import { renderNavbar } from '../components/navbar.js';
import { renderFooter } from '../components/footer.js';
import { openCartDrawer } from '../components/cartDrawer.js';
import { cartService } from '../services/cartService.js';
import { productService } from '../services/productService.js';
import { orderService } from '../services/orderService.js';
import { isValidPhone } from '../utils/validation.js';
import { renderOrderSummary, resumePayment } from './checkoutPayment.js';

const prepareOrderItems = async items => {
  const products = new Map(await Promise.all(
    [...new Set(items.map(item => item.productId))].map(async id => [id, await productService.getProductById(id)])
  ));
  return items.map(item => {
    const product = products.get(item.productId);
    const options = item.options || {};
    const variant = product?.variants.find(candidate => item.variantId ? candidate.id === item.variantId
      : candidate.size === (options.size || 'Standard') && candidate.temperature === (options.temperature || 'N/A'));
    if (!product || product.isAvailable === false || !variant?.is_available) return null;
    return {
      variantId: variant.id,
      quantity: item.quantity || 1,
      selectedCustomizations: Object.entries(options).map(([groupName, optionName]) => ({
        groupName, optionName: String(optionName),
      })),
    };
  });
};

const renderCheckout = mount => {
  const items = cartService.getItems();
  if (!items.length) {
    mount.innerHTML = `<section class="checkout-panel checkout-empty"><h2>Your cart is empty</h2>
      <p>Add a product to start checkout.</p><a class="checkout-primary" href="./products.html">Explore the menu</a></section>`;
    return;
  }
  const user = authService.getCurrentUser();
  const summary = items.map(item => ({ ...item, size: item.options?.size }));
  const subtotal = cartService.getSubtotal();
  mount.innerHTML = `
    <div class="checkout-progress"><strong>1. Review order</strong><span>2. Pay securely</span></div>
    <div class="checkout-grid">
      <form class="checkout-panel checkout-form" id="checkout-form">
        <h2>Pickup details</h2>
        <p>Pick up your order at the CADT Innovation Center coffee bar.</p>
        <label for="checkout-name">Name</label>
        <input class="form-input" id="checkout-name" required maxlength="100" autocomplete="name" value="${escapeHtml(user?.name || '')}">
        <label for="checkout-phone">Phone number</label>
        <input class="form-input" id="checkout-phone" type="tel" required maxlength="24" autocomplete="tel" value="${escapeHtml(user?.phoneNumber || '')}">
        <label for="checkout-notes">Pickup notes <span>(optional)</span></label>
        <textarea class="form-input" id="checkout-notes" rows="3" maxlength="250"></textarea>
        <p class="checkout-notice" id="checkout-error" role="status"></p>
        <button type="submit" class="checkout-primary" id="btn-submit-order">Review payment</button>
        <a class="checkout-back" href="./cart.html">Back to cart</a>
      </form>
      ${renderOrderSummary({ currency: 'USD', subtotal, total_amount: subtotal }, summary)}
    </div>`;
  const form = $('#checkout-form', mount);
  const submit = $('#btn-submit-order', mount);
  const feedback = $('#checkout-error', mount);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled || !authService.isAuthenticated()) {
      if (!submit.disabled) await requireCustomer();
      return;
    }
    const name = $('#checkout-name', mount).value.trim();
    const phone = $('#checkout-phone', mount).value.trim();
    const notes = $('#checkout-notes', mount).value.trim();
    if (!name || !isValidPhone(phone)) {
      feedback.textContent = 'Enter your name and a valid pickup phone number.';
      return;
    }
    submit.disabled = true;
    submit.textContent = 'Preparing your order…';
    feedback.textContent = '';
    try {
      const orderItems = await prepareOrderItems(cartService.getItems());
      if (!orderItems.length || orderItems.includes(null)) {
        feedback.textContent = 'A cart item is unavailable. Return to your cart to check your selection.';
        return;
      }
      const res = await orderService.createOrder({
        notes: `Customer: ${name} (${phone}) - Notes: ${notes || 'None'}`,
        customerName: name,
        customerPhone: phone,
        orderSource: 'WEB',
        items: orderItems,
      });
      const order = res.data;
      if (!order?.id) throw new Error('Order unavailable');
      const url = new URL(window.location.href);
      url.searchParams.set('orderId', order.id);
      history.replaceState(null, '', url);
      cartService.clearCart();
      await resumePayment(mount, order.id);
    } catch (error) {
      if (error.status === 401) {
        if (!await requireCustomer()) return;
        feedback.textContent = 'Your session could not be verified. Sign out and sign in again to continue.';
        return;
      }
      feedback.textContent = error.status === 400
        ? 'Check your cart for unavailable items or quantities over 99 per selection.'
        : 'We could not prepare your order. Check your connection and try again.';
    } finally {
      if (submit.isConnected) {
        submit.disabled = false;
        submit.textContent = 'Review payment';
      }
    }
  });
};

export const initCheckoutPage = async () => {
  const mount = $('#checkout-mount');
  if (!mount) return;
  renderNavbar($('#navbar-mount'), { activeTab: 'checkout', onOpenCart: openCartDrawer });
  renderFooter($('#footer-mount'));
  mount.innerHTML = '<p class="checkout-panel" role="status">Loading checkout…</p>';
  if (!await requireCustomer(undefined, undefined, { replace: true })) return;
  const identity = authService.getCurrentUser()?.clerkId;
  authService.subscribe(user => {
    if (user?.clerkId === identity) return;
    mount.replaceChildren();
    window.location.reload();
  });
  const orderId = new URLSearchParams(window.location.search).get('orderId');
  if (orderId) await resumePayment(mount, orderId);
  else renderCheckout(mount);
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initCheckoutPage);
else initCheckoutPage();
