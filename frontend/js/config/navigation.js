export const STOREFRONT_HOME = '/';
export const BRAND_LOGO_URL = 'https://res.cloudinary.com/t6wyjwqt/image/upload/v1795715198/727928072_27863637476587619_6952398209945480110_n.jpg';
export const PAGES = {
  menu: '/pages/products.html',
  orders: '/pages/orders.html',
  profile: '/pages/profile.html',
  login: '/pages/auth.html',
};

const adminPages = new Set([
  '/pages/admin/dashboard.html',
  '/pages/admin/products.html',
  '/pages/admin/orders.html',
  '/pages/admin/inventory.html',
]);

const browsingPages = new Set([
  STOREFRONT_HOME, '/index.html', PAGES.menu, PAGES.orders, PAGES.profile,
  '/pages/cart.html', '/pages/checkout.html', '/pages/product-detail.html', ...adminPages,
]);

export const isAdminDestination = value => adminPages.has(value);
const detailPage = '/pages/product-detail.html';
const checkoutPage = '/pages/checkout.html';
const orderId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const orderNumber = /^CCC-[0-9]{8}-[A-Z0-9]{1,12}$/i;

export const safeReturnTo = value => {
  if (typeof value !== 'string') return null;
  const [path, query, extra] = value.split('?');
  if (extra !== undefined) return null;
  if (query === undefined) {
    return [STOREFRONT_HOME, PAGES.profile, PAGES.orders, checkoutPage].includes(path) ||
      isAdminDestination(path) ? path : null;
  }

  const entries = [...new URLSearchParams(query)];
  if (entries.length !== 1) return null;
  const [[key, id]] = entries;
  const known = (path === detailPage && key === 'id' && /^[\w-]{1,240}$/.test(id)) ||
    ([checkoutPage, PAGES.orders].includes(path) && key === 'orderId' && orderId.test(id)) ||
    (path === PAGES.orders && key === 'orderNumber' && orderNumber.test(id));
  return known ? `${path}?${new URLSearchParams({ [key]: id })}` : null;
};

export const authFlow = (destination, flow) => {
  if (destination === STOREFRONT_HOME && flow === 'support') return flow;
  if (destination?.startsWith(detailPage + '?') && flow === 'order') return flow;
  return null;
};

export const loginUrl = (destination, flow) => {
  const safe = safeReturnTo(destination);
  if (!safe) return PAGES.login;
  const params = new URLSearchParams({ returnTo: safe });
  const action = authFlow(safe, flow);
  if (action) params.set('flow', action);
  return `${PAGES.login}?${params}`;
};

export const safePreviousPage = (value, current) => {
  if (!value) return null;
  try {
    const previous = new URL(value);
    if (!['http:', 'https:'].includes(previous.protocol) || previous.username || previous.password ||
        previous.origin !== current.origin || !browsingPages.has(previous.pathname) ||
        (previous.pathname === current.pathname && previous.search === current.search)) return null;
    return previous;
  } catch {
    return null;
  }
};
