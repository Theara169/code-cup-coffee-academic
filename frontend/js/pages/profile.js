/**
 * Code Cup Coffee — Customer Profile Page Controller (Vanilla JS)
 */
import { $, escapeHtml, showToast } from '../utils/dom.js';
import { loginUrl, PAGES } from '../config/navigation.js';
import { authService } from '../services/authService.js';
import { renderNavbar } from '../components/navbar.js';
import { renderFooter } from '../components/footer.js';
import { openCartDrawer } from '../components/cartDrawer.js';
import { isValidPhone, isNotEmpty } from '../utils/validation.js';

export const initProfilePage = async () => {
  // 1. Mount Navbar & Footer
  const navbarMount = $('#navbar-mount');
  if (navbarMount) {
    renderNavbar(navbarMount, {
      activeTab: 'profile',
      onOpenCart: openCartDrawer,
    });
  }

  const footerMount = $('#footer-mount');
  if (footerMount) {
    renderFooter(footerMount);
  }

  // 2. Initialize Clerk SDK
  await authService.init().catch((err) => {
    console.warn('[Profile] Auth init warning:', err.message);
  });

  // 3. Render Profile or listen for changes
  authService.subscribe((user) => {
    renderProfileView(user);
  });
};

const renderProfileView = (user) => {
  const mount = $('#profile-content-mount');
  if (!mount) return;

  if (!user) {
    window.location.replace(loginUrl(PAGES.profile));
    return;
  }
  renderAuthenticated(mount, user);
};

const renderAuthenticated = (container, user) => {
  const name = user.name || 'Coffee customer';
  container.innerHTML = `<div class="brand-fields">
    <section class="brand-panel profile-identity">
      ${user.imageUrl ? `<img src="${escapeHtml(user.imageUrl)}" alt="" class="profile-avatar">`
        : `<span class="profile-avatar" aria-hidden="true">${escapeHtml(name[0].toUpperCase())}</span>`}
      <div><h1 class="customer-title">${escapeHtml(name)}</h1><p>${escapeHtml(user.email)}</p></div>
      <button class="btn btn-secondary" type="button" id="clerk-account-settings-btn">Account security</button>
    </section>
    <section class="brand-panel brand-fields">
      <h2>Pickup details</h2>
      <form class="brand-fields" id="profile-edit-form">
        <label class="form-label" for="profile-name">Full name</label>
        <input type="text" id="profile-name" class="form-input" maxlength="100" autocomplete="name" required value="${escapeHtml(user.name || "")}">
        <label class="form-label" for="profile-phone">Phone number (optional)</label>
        <input type="tel" id="profile-phone" class="form-input" maxlength="24" autocomplete="tel" value="${escapeHtml(user.phoneNumber || "")}">
        <p id="profile-feedback" class="brand-feedback" data-error="true" role="status"></p>
        <div><button type="submit" class="btn btn-primary" id="save-profile-btn">Save details</button></div>
      </form>
    </section>
    <div class="brand-panel brand-actions">
      <a href="./orders.html" class="btn btn-secondary">View orders</a>
      <button type="button" class="btn btn-secondary" id="profile-signout-btn">Sign out</button>
    </div>
  </div>`;
  $('#clerk-account-settings-btn', container).addEventListener('click', () => authService.openUserProfile());
  $('#profile-signout-btn', container).addEventListener('click', () => authService.signOut());
  $('#profile-edit-form', container).addEventListener('submit', async event => {
    event.preventDefault();
    const fullName = $('#profile-name', container).value.trim();
    const phoneNumber = $('#profile-phone', container).value.trim();
    const feedback = $('#profile-feedback', container);
    const button = $('#save-profile-btn', container);
    if (button.disabled) return;
    feedback.textContent = !isNotEmpty(fullName) ? 'Enter your name.'
      : phoneNumber && !isValidPhone(phoneNumber) ? 'Enter a valid pickup phone number.' : '';
    if (feedback.textContent) return;
    button.disabled = true;
    button.textContent = 'Saving…';
    try {
      await authService.getToken();
      await authService.updateProfile({ fullName, phoneNumber });
      showToast('Pickup details saved');
    } catch (error) {
      feedback.textContent = error.message || 'Could not save your details.';
    } finally {
      button.disabled = false;
      button.textContent = 'Save details';
    }
  });
};

// Auto-boot on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initProfilePage);
} else {
  initProfilePage();
}
