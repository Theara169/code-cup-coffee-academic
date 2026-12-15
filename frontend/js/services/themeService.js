/**
 * Code Cup Coffee — Theme Service
 * Manages Light Mode and Dark Mode toggling, system preferences, and persistent storage.
 */

const STORAGE_KEY = 'ccc_theme';

class ThemeService {
  constructor() {
    this.theme = this.getInitialTheme();
    this.listeners = [];
  }

  getInitialTheme() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'light' || stored === 'dark') {
        return stored;
      }
    } catch (e) {
      // localStorage may fail in private browsing mode
    }

    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }

  init() {
    this.applyTheme(this.theme);

    // Watch for OS theme changes if user hasn't set an explicit preference
    try {
      if (typeof window !== 'undefined' && window.matchMedia) {
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
          if (!localStorage.getItem(STORAGE_KEY)) {
            this.setTheme(e.matches ? 'dark' : 'light', false);
          }
        });
      }
    } catch (e) {}

    this.updateAllToggleButtons();
  }

  getTheme() {
    return this.theme;
  }

  isDark() {
    return this.theme === 'dark';
  }

  setTheme(newTheme, persist = true) {
    if (newTheme !== 'light' && newTheme !== 'dark') return;
    this.theme = newTheme;

    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, newTheme);
      } catch (e) {}
    }

    this.applyTheme(newTheme);
    this.notifyListeners(newTheme);
    this.updateAllToggleButtons();
  }

  toggleTheme() {
    const nextTheme = this.theme === 'dark' ? 'light' : 'dark';
    this.setTheme(nextTheme, true);
    return nextTheme;
  }

  applyTheme(theme) {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    // Dispatch custom event for vanilla and iframe components
    try {
      window.dispatchEvent(new CustomEvent('ccc-theme-changed', { detail: { theme } }));
    } catch (e) {}
  }

  subscribe(listener) {
    if (typeof listener === 'function') {
      this.listeners.push(listener);
      listener(this.theme);
      return () => {
        this.listeners = this.listeners.filter((l) => l !== listener);
      };
    }
    return () => {};
  }

  notifyListeners(theme) {
    this.listeners.forEach((fn) => {
      try {
        fn(theme);
      } catch (e) {
        console.error('[ThemeService] Listener error:', e);
      }
    });
  }

  updateAllToggleButtons() {
    if (typeof document === 'undefined') return;
    const buttons = document.querySelectorAll('.theme-toggle-btn');
    buttons.forEach((btn) => {
      const isDark = this.isDark();
      btn.setAttribute('aria-label', isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode');
      btn.setAttribute('title', isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode');
      btn.innerHTML = isDark
        ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E5B282" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
             <circle cx="12" cy="12" r="5"></circle>
             <line x1="12" y1="1" x2="12" y2="3"></line>
             <line x1="12" y1="21" x2="12" y2="23"></line>
             <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
             <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
             <line x1="1" y1="12" x2="3" y2="12"></line>
             <line x1="21" y1="12" x2="23" y2="12"></line>
             <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
             <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
           </svg>`
        : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#22391D" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
             <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
           </svg>`;
    });
  }
}

export const themeService = new ThemeService();
