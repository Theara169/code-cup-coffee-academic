import { $, escapeHtml } from '../utils/dom.js';
import { BRAND_LOGO_URL, PAGES, STOREFRONT_HOME } from '../config/navigation.js';
import { customerSupportChat } from '../chat/customerChat.js';
import { closeModal, openModal } from './modal.js';

const policies = {
  privacy: ['Privacy policy', 'At Code Cup Coffee, we respect your privacy. Customer authentication is securely managed via Clerk Auth. We never sell your personal information or payment details. ABA PayWay and Bakong transactions are end-to-end encrypted under National Bank of Cambodia KHQR standards.'],
  terms: ['Terms of service', 'Welcome to Code Cup Coffee. By ordering via our web platform, you agree to our pickup policy, fair use guidelines, and sandbox payment terms for capstone demonstration purposes.'],
  cookies: ['Cookies policy', 'We use lightweight local storage strictly for your current theme preferences (Dark / Light mode) and temporary shopping cart contents. No intrusive third-party ad trackers are used.'],
};

export const renderFooter = container => {
  if (!container) return;
  container.innerHTML = `<div class="site-footer-wrapper">
    <div class="container footer-main-container">
      <div class="footer-grid-layout">
        <div class="footer-col-brand" id="about">
          <a class="footer-brand-title" href="${STOREFRONT_HOME}">
            <img class="brand-logo" src="${BRAND_LOGO_URL}" width="32" height="32" alt="">
            Code Cup Coffee
          </a>
          <p class="footer-brand-tagline-sub">Espresso, iced coffee, and pastries for pickup.</p>
        </div>
        <nav aria-label="Footer navigation">
          <h2 class="footer-col-header">Explore</h2>
          <ul class="footer-links-list">
            <li><a class="footer-nav-link" href="${PAGES.menu}">Menu</a></li>
            <li><a class="footer-nav-link" href="${PAGES.orders}">Your orders</a></li>
            <li><a class="footer-nav-link" href="/#coffee-story">About the coffee bar</a></li>
          </ul>
        </nav>
        <section class="footer-contact-block" id="contact" aria-labelledby="footer-contact-title">
          <h2 class="footer-col-header" id="footer-contact-title">Pickup & contact</h2>
          <p class="footer-contact-row">2nd Bridge Prek Leap, National Road Number 6, Phnom Penh 12252</p>
          <a class="footer-nav-link" href="tel:+85585556558">085 556 558</a>
          <a class="footer-nav-link" href="mailto:pantastic168@gmail.com">pantastic168@gmail.com</a>
          <button type="button" class="footer-link-button" data-support-chat>Open support chat</button>
        </section>
      </div>
      <div class="footer-bottom-bar">
        <p class="footer-bottom-left">© ${new Date().getFullYear()} Code Cup Coffee</p>
        <div class="footer-bottom-center">
          ${Object.entries(policies).map(([key, [title]]) =>
            `<button type="button" class="footer-legal-link footer-link-button" data-policy="${key}">${title}</button>`).join('')}
        </div>
        <div class="footer-bottom-right"><span class="footer-payment-label">Payment</span><span class="pay-badge pay-badge-khqr">ABA PayWay KHQR</span></div>
      </div>
    </div>
  </div>`;

  $('[data-support-chat]', container).addEventListener('click', () => customerSupportChat.open());
  container.addEventListener('click', event => {
    const policy = policies[event.target.closest('[data-policy]')?.dataset.policy];
    if (!policy) return;
    openModal(`<section class="brand-panel brand-fields"><h2>${escapeHtml(policy[0])}</h2><p>${escapeHtml(policy[1])}</p>
      <div><button type="button" class="btn btn-primary" id="close-footer-policy">Close</button></div></section>`);
    $('#close-footer-policy')?.addEventListener('click', closeModal);
  });
  if (['#about', '#contact'].includes(window.location.hash)) $(window.location.hash, container)?.scrollIntoView();
};
