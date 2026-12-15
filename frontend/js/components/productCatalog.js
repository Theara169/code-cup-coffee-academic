import { $, createElement, escapeHtml } from '../utils/dom.js';
import { productService } from '../services/productService.js';
import { cartService } from '../services/cartService.js';
import { createProductCard, updateCardQuantity } from './productCard.js';

export const loadProductCatalog = async (grid, onLoad, retry = false) => {
  if (!grid) return;
  grid.setAttribute('aria-busy', 'true');
  grid.innerHTML = `
    <p class="catalog-announcement" role="status" tabindex="-1">Loading the menu…</p>
    ${Array.from({ length: 4 }, () => `
      <div class="product-card product-skeleton" aria-hidden="true">
        <div class="card-media"></div>
        <div class="card-body"><span></span><span></span><span></span></div>
      </div>
    `).join('')}
  `;
  if (retry) grid.querySelector('.catalog-announcement').focus();

  let products;
  try {
    products = await productService.getProducts();
  } catch {
    grid.innerHTML = `
      <div class="catalog-state">
        <p role="status">We couldn’t load the menu. Please try again.</p>
        <button type="button" class="btn btn-secondary">Retry</button>
      </div>
    `;
    const button = grid.querySelector('button');
    button.addEventListener('click', () => loadProductCatalog(grid, onLoad, true));
    if (retry) button.focus();
    return;
  } finally {
    grid.removeAttribute('aria-busy');
  }
  onLoad(products);
  if (retry) grid.querySelector('a, [role="status"]')?.focus();
};

export const renderProductCatalog = (grid, products, hasProducts) => {
  if (!grid || grid.hasAttribute('aria-busy') || grid.querySelector('.catalog-state button')) return;
  if (products.length) {
    grid.replaceChildren(...products.map(createProductCard));
    return;
  }
  const message = hasProducts ? 'No products match your filters. Try a different search or category.'
    : 'The menu is empty right now. Please check back soon.';
  const state = createElement('p', { className: 'catalog-state', text: message });
  state.setAttribute('role', 'status');
  state.tabIndex = -1;
  grid.replaceChildren(state);
};

export const updateCatalogQuantities = (grid, items) => {
  grid?.querySelectorAll('.product-card[data-product-id]').forEach((card) => {
    updateCardQuantity(card, items.find((item) => item.productId === card.dataset.productId));
  });
};

const vibePatterns = {
  energy: /cold brew|flat white|americano|espresso|ristretto/i,
  calm: /matcha|cappuccino|latte/i,
  sweet: /spanish|caramel|mocha|macchiato|chocolate/i,
  bakery: /croissant|bakery/i,
};

export const mountStoreCatalog = () => {
  const grid = $('#products-grid');
  const featuredGrid = $('#featured-products');
  const categoryList = $('#category-pills-container');
  const search = $('#search-input');
  const clear = $('#search-clear-btn');
  const sort = $('#sort-select');
  const featuredOnly = $('#filter-popular');
  const coldOnly = $('#filter-cold');
  let products = [];
  let category = new URLSearchParams(window.location.search).get('category') || 'All';
  let vibe = 'all';

  const render = () => {
    const query = search.value.toLowerCase().trim();
    clear.hidden = !search.value;
    const results = products.filter(product => {
      const content = [product.name, product.tagline, product.category, product.categoryName].join(' ');
      return (category === 'All' || [product.category, product.categoryName].includes(category)) &&
        content.toLowerCase().includes(query) &&
        (featuredOnly.getAttribute('aria-pressed') !== 'true' || product.badge === 'Featured') &&
        (coldOnly.getAttribute('aria-pressed') !== 'true' || product.category === 'Cold coffee') &&
        (!vibePatterns[vibe] || vibePatterns[vibe].test(content));
    });
    if (sort.value === 'price_asc') results.sort((a, b) => a.basePrice - b.basePrice);
    else if (sort.value === 'price_desc') results.sort((a, b) => b.basePrice - a.basePrice);
    else results.sort((a, b) => Number(b.badge === 'Featured') - Number(a.badge === 'Featured'));
    renderProductCatalog(grid, results, products.length > 0);
  };

  const select = (list, button) => {
    list.querySelectorAll('button').forEach(item => {
      item.classList.toggle('active', item === button);
      item.setAttribute('aria-pressed', String(item === button));
    });
  };
  categoryList.addEventListener('click', event => {
    const button = event.target.closest('[data-category]');
    if (!button) return;
    category = button.dataset.category;
    select(categoryList, button);
    render();
  });
  const vibes = $('#vibe-chips');
  vibes?.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.vibe === 'all')));
  vibes?.addEventListener('click', event => {
    const button = event.target.closest('[data-vibe]');
    if (!button) return;
    vibe = button.dataset.vibe;
    select(vibes, button);
    render();
  });
  for (const button of [featuredOnly, coldOnly]) {
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      const active = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(active));
      button.classList.toggle('btn-primary', active);
      render();
    });
  }
  search.addEventListener('input', render);
  clear.addEventListener('click', () => {
    search.value = '';
    search.focus();
    render();
  });
  sort.addEventListener('change', render);
  cartService.subscribe(({ items }) => {
    updateCatalogQuantities(grid, items);
    updateCatalogQuantities(featuredGrid, items);
  });

  return loadProductCatalog(grid, catalog => {
    products = catalog;
    const categories = new Set(['All', ...products.map(product => product.category).filter(Boolean)]);
    if (!categories.has(category) && !products.some(product => product.categoryName === category)) category = 'All';
    categoryList.innerHTML = [...categories].map(name =>
      `<button type="button" class="cat-pill${name === category ? ' active' : ''}" aria-pressed="${name === category}" data-category="${escapeHtml(name)}">${escapeHtml(name)}</button>`
    ).join('');
    if (featuredGrid) {
      const featured = products.filter(product => product.badge === 'Featured' && product.isAvailable !== false).slice(0, 3);
      $('#featured-menu').hidden = !featured.length;
      featuredGrid.replaceChildren(...featured.map(createProductCard));
    }
    render();
  });
};
