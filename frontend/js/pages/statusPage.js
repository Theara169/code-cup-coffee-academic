import { safePreviousPage, STOREFRONT_HOME } from '../config/navigation.js';

let navigating = false;
document.querySelector('[data-go-back]')?.addEventListener('click', async event => {
  if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  if (navigating) return;
  navigating = true;
  const navigation = window.navigation;
  const current = new URL(window.location.href);
  const previousEntry = navigation?.canGoBack && navigation.entries()[navigation.currentEntry.index - 1];
  const previous = safePreviousPage(previousEntry?.url || (window.history.length > 1 && document.referrer), current);
  if (previous) {
    try {
      const response = await fetch(previous.href, {
        method: 'HEAD', cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(2000),
      });
      if (response.ok && response.headers.get('Content-Type')?.includes('text/html')) {
        if (previousEntry?.url) window.history.back();
        else window.location.replace(previous.href);
        return;
      }
    } catch {
      // The storefront is the fallback if the previous page cannot be reached.
    }
  }
  window.location.replace(STOREFRONT_HOME);
});
