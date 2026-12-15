/**
 * Code Cup Coffee — Dedicated Authentication Page Controller (Vanilla JS)
 * Conforms to changearchitecture.md Phase 3 specifications.
 */
import { $, escapeHtml } from '../utils/dom.js';
import { authFlow, isAdminDestination, loginUrl, PAGES, safeReturnTo, STOREFRONT_HOME } from '../config/navigation.js';
import { rememberAuthAction } from '../auth/customerAuth.js';
import { authService } from '../services/authService.js';
import { renderNavbar } from '../components/navbar.js';
import { renderFooter } from '../components/footer.js';
import { openCartDrawer } from '../components/cartDrawer.js';

const params = new URLSearchParams(window.location.search);
const returnTo = params.getAll('returnTo').length === 1 ? safeReturnTo(params.get('returnTo')) : null;
const adminSignIn = isAdminDestination(returnTo);
const flow = params.getAll('flow').length === 1 ? authFlow(returnTo, params.get('flow')) : null;
const orderSignIn = flow === 'order' || returnTo?.split('?')[0] === '/pages/checkout.html';
const signInReturn = loginUrl(returnTo, flow);
const modalOptions = {
  forceRedirectUrl: signInReturn,
  signInForceRedirectUrl: signInReturn,
  ...(adminSignIn ? {
    withSignUp: false,
    transferable: false,
    appearance: { elements: { footerAction: { display: 'none' } } },
  } : {
    signUpForceRedirectUrl: signInReturn,
  }),
};

let checkingReturn = false;
const continueToPage = async user => {
  if (!user || !returnTo || checkingReturn) return;
  checkingReturn = true;
  const feedback = $('#auth-return-status');
  feedback.textContent = 'Checking access to your requested page…';
  try {
    if (adminSignIn && !await authService.checkAdmin()) {
      feedback.textContent = 'This account cannot access that page.';
      return;
    }
    if (!adminSignIn && returnTo !== PAGES.profile) {
      if (flow) rememberAuthAction(returnTo, flow);
      window.location.replace(returnTo);
      return;
    }
    await authService.getToken();
    // Check the same browser session the document navigation will use, without following login redirects.
    const response = await fetch(returnTo, {
      method: 'HEAD', cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(6000),
    });
    if (response.ok && response.headers.get('Content-Type')?.includes('text/html')) {
      window.location.replace(returnTo);
      return;
    }
    feedback.textContent = 'Your session could not open that page. Sign out and sign in again, or return home.';
  } catch {
    feedback.textContent = 'The requested page could not be opened. You can return home and try again.';
  } finally {
    checkingReturn = false;
  }
};

export const initAuthPage = async () => {
  if (adminSignIn) {
    document.title = 'Admin Sign In — Code Cup Coffee';
    $('#auth-heading').textContent = 'Admin sign in';
    $('#auth-description').textContent = 'Sign in with your administrator account.';
  } else if (orderSignIn) {
    $('#auth-heading').textContent = 'Continue with your order';
    $('#auth-description').textContent = 'Please sign in or create an account to continue with your order.';
  } else if (flow === 'support') {
    $('#auth-heading').textContent = 'Contact customer support';
    $('#auth-description').textContent = 'Sign in or create an account to open your support chat.';
  } else if (returnTo?.split('?')[0] === PAGES.orders) {
    $('#auth-description').textContent = 'Sign in or create an account to view your orders.';
  }

  // 1. Mount Navbar & Footer
  const navbarMount = $('#navbar-mount');
  if (navbarMount) {
    renderNavbar(navbarMount, {
      activeTab: 'profile',
      onOpenCart: openCartDrawer,
      onSignIn: () => authService.openSignIn(modalOptions),
    });
  }

  const footerMount = $('#footer-mount');
  if (footerMount) {
    renderFooter(footerMount);
  }

  // 2. Initialize Clerk SDK
  const clerk = await authService.init();
  const feedback = $('#auth-return-status');
  if (!clerk) feedback.textContent = 'Sign-in is temporarily unavailable. Please try again.';

  authService.subscribe((user) => {
    renderAuthView(user);
    if (user) continueToPage(user);
  });
};

const renderAuthView = (user) => {
  const mount = $('#auth-state-mount');
  if (!mount) return;

  if (user) {
    // Authenticated state
    const initial = (user.name || 'C').charAt(0).toUpperCase();
    mount.innerHTML = `
      <div style="text-align:center;padding:1.5rem 0;">
        <div style="width:4.5rem;height:4.5rem;border-radius:50%;overflow:hidden;margin:0 auto 1rem;border:2px solid var(--color-forest);box-shadow:0 4px 12px rgba(34, 57, 29, 0.15);">
          ${user.imageUrl ? `
            <img src="${escapeHtml(user.imageUrl)}" alt="${escapeHtml(user.name)}" style="width:100%;height:100%;object-fit:cover;">
          ` : `
            <div style="width:100%;height:100%;background:var(--color-forest);color:#FFFFFF;display:flex;align-items:center;justify-content:center;font-size:1.75rem;font-weight:700;">
                ${escapeHtml(initial)}
            </div>
          `}
        </div>

        <h3 style="font-family:var(--font-serif);font-size:1.5rem;color:var(--color-espresso);margin:0 0 0.25rem 0;">
          Signed In as ${escapeHtml(user.name)}
        </h3>
        <p style="font-size:0.875rem;color:var(--color-espresso-light);margin:0 0 1.5rem 0;">
          ${escapeHtml(user.email)} • <span style="font-weight:600;color:var(--color-forest);text-transform:capitalize;">${escapeHtml(user.role || 'Customer')}</span>
        </p>

        <div style="display:flex;gap:0.75rem;justify-content:center;flex-wrap:wrap;">
          <a href="${PAGES.profile}" class="btn btn-primary" style="padding:0.6rem 1.5rem;">
            Go to My Profile
          </a>
          <a href="${STOREFRONT_HOME}" class="btn btn-secondary">
            Back to Home
          </a>
          <button type="button" class="btn btn-outline" id="auth-signout-btn" style="color:#DC2626;border-color:#DC2626;">
            Sign Out
          </button>
        </div>
      </div>
    `;

    $('#auth-signout-btn', mount)?.addEventListener('click', async () => {
      await authService.signOut();
    });
  } else {
    mount.innerHTML = `
      ${adminSignIn ? '' : `<div class="auth-tabs" style="display:flex;justify-content:center;gap:0.5rem;margin-bottom:2rem;">
        <button type="button" class="btn btn-primary btn-sm auth-tab-btn active" id="tab-signin" style="min-width:8rem;">
          Sign In
        </button>
        <button type="button" class="btn btn-secondary btn-sm auth-tab-btn" id="tab-signup" style="min-width:8rem;">
          Create Account
        </button>
      </div>`}

      <!-- Tab Content: Sign In -->
      <div id="content-signin" class="auth-tab-pane" style="text-align:center;">
        ${adminSignIn ? '' : `<p style="font-size:0.875rem;color:var(--color-espresso-muted);margin-bottom:1.5rem;">
          Sign in to manage your profile and view your pickup orders.
        </p>`}
        <button type="button" class="btn btn-primary" id="btn-trigger-signin" style="padding:0.75rem 2.25rem;font-size:0.9375rem;">
          <span>Sign in</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>
        </button>
      </div>

      ${adminSignIn ? '' : `<div id="content-signup" class="auth-tab-pane" style="display:none;text-align:center;">
        <p style="font-size:0.875rem;color:var(--color-espresso-muted);margin-bottom:1.5rem;">
          Create an account to keep your pickup details and orders in one place.
        </p>
        <button type="button" class="btn btn-primary" id="btn-trigger-signup" style="padding:0.75rem 2.25rem;font-size:0.9375rem;">
          <span>Create account</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>
        </button>
      </div>`}
      ${adminSignIn ? '' : `<p class="auth-continue"><a href="${PAGES.menu}">Continue browsing</a></p>`}
    `;

    const tabSignIn = $('#tab-signin', mount);
    const tabSignUp = $('#tab-signup', mount);
    const contentSignIn = $('#content-signin', mount);
    const contentSignUp = $('#content-signup', mount);

    tabSignIn?.addEventListener('click', () => {
      tabSignIn.classList.add('btn-primary');
      tabSignIn.classList.remove('btn-secondary');
      tabSignUp.classList.add('btn-secondary');
      tabSignUp.classList.remove('btn-primary');
      contentSignIn.style.display = 'block';
      contentSignUp.style.display = 'none';
    });

    tabSignUp?.addEventListener('click', () => {
      tabSignUp.classList.add('btn-primary');
      tabSignUp.classList.remove('btn-secondary');
      tabSignIn.classList.add('btn-secondary');
      tabSignIn.classList.remove('btn-primary');
      contentSignUp.style.display = 'block';
      contentSignIn.style.display = 'none';
    });

    const bindAuth = (selector, open) => {
      const button = $(selector, mount);
      button?.addEventListener('click', async () => {
        const feedback = $('#auth-return-status');
        button.disabled = true;
        feedback.textContent = 'Opening secure sign-in?';
        const opened = await open.call(authService, modalOptions);
        if (!authService.isAuthenticated()) {
          feedback.textContent = opened ? '' : 'Sign-in could not be opened. Please try again.';
        }
        button.disabled = false;
      });
    };
    bindAuth('#btn-trigger-signin', authService.openSignIn);
    bindAuth('#btn-trigger-signup', authService.openSignUp);
  }
};

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAuthPage);
} else {
  initAuthPage();
}
