/**
 * Code Cup Coffee — DOM Manipulation & Utility Helpers
 */
export { formatUSD, formatOrderStatus } from './formatters.js';

/**
 * Quick query selector helper
 * @param {string} selector
 * @param {Element|Document} context
 * @returns {Element|null}
 */
export const $ = (selector, context = document) => context.querySelector(selector);

/**
 * Quick query selector all helper
 * @param {string} selector
 * @param {Element|Document} context
 * @returns {Element[]}
 */
export const $$ = (selector, context = document) => Array.from(context.querySelectorAll(selector));

/**
 * Creates an HTML element with classes, attributes, and text
 * @param {string} tag
 * @param {Object} options
 * @returns {HTMLElement}
 */
export const createElement = (tag, { className, attributes = {}, text, html, children = [] } = {}) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  
  Object.entries(attributes).forEach(([k, v]) => {
    if (v !== undefined && v !== null) {
      el.setAttribute(k, String(v));
    }
  });

  if (text !== undefined) el.textContent = text;
  if (html !== undefined) el.innerHTML = html;

  children.forEach((child) => {
    if (child instanceof Node) {
      el.appendChild(child);
    } else if (typeof child === 'string') {
      el.appendChild(document.createTextNode(child));
    }
  });

  return el;
};

/**
 * Escapes unsafe HTML characters to prevent XSS attacks
 * @param {string} str
 * @returns {string}
 */
export const escapeHtml = (str) => {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

/**
 * Displays a lightweight toast notification
 * @param {string} message
 * @param {'success'|'error'|'info'} type
 * @param {number} durationMs
 */
export const showToast = (message, type = 'success', durationMs = 2500) => {
  let container = $('.toast-container');
  if (!container) {
    container = createElement('div', { className: 'toast-container' });
    document.body.appendChild(container);
  }

  const toast = createElement('div', {
    className: `toast toast-${type}`,
    attributes: { role: type === 'error' ? 'alert' : 'status' },
    html: `<span aria-hidden="true">${type === 'success' ? '✓' : type === 'error' ? '!' : 'i'}</span> <span>${escapeHtml(message)}</span>`,
  });

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-10px)';
    toast.style.transition = 'all 0.3s ease-out';
    setTimeout(() => toast.remove(), 300);
  }, durationMs);
};
