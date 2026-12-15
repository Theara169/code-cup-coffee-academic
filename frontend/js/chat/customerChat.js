/**
 * Code Cup Coffee (Academic Edition) — Support Chat Stub
 * Real-time Socket.IO / MongoDB chat has been removed for this frontend-only edition.
 * Keeps the `customerSupportChat` interface so navbar/footer imports remain intact
 * without injecting any chat widget into the DOM.
 */
import { showToast } from '../utils/dom.js';

class CustomerSupportChat {
  init() {
    // Chat widget disabled in Academic Edition (no DOM injected).
  }

  open() {
    showToast('Live support chat is disabled in this Academic Edition.', 'info');
  }
}

export const customerSupportChat = new CustomerSupportChat();
