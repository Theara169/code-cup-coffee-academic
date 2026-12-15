/**
 * Code Cup Coffee (Academic Edition) — Product Catalog Service (LocalStorage)
 */
import { STORAGE_KEYS } from '../core/constants.js';
import { generateId, roundCurrency, slugify } from '../core/helpers.js';
import { storage } from '../core/storage.js';

const localImage = (name) => new URL(`../../assets/images/${name}.jpg`, import.meta.url).href;

const resolveProductImage = (slug, category) => {
  const names = ['spanish-latte', 'matcha-latte', 'cold-brew', 'cappuccino', 'flat-white', 'mocha', 'macchiato', 'croissant'];
  const match = names.find((name) => slug.includes(name));
  return localImage(match || (category === 'Bakery' ? 'croissant' : 'iced-latte'));
};

const normalizeProduct = (p, categories = []) => {
  const cat = categories.find((c) => c.id === p.category_id) || {};
  const slug = p.slug || slugify(p.name);
  const categorySlug = p.category_slug || cat.slug || '';
  const categoryName = p.category_name || cat.name || '';
  const category = categorySlug.includes('bakery')
    ? 'Bakery'
    : categorySlug.startsWith('cold')
    ? 'Cold coffee'
    : categorySlug.startsWith('espresso') || categorySlug === 'signature-lattes'
    ? 'Espresso'
    : categoryName;

  const fallbackImageUrl = resolveProductImage(slug, category);
  return {
    id: p.id,
    name: p.name,
    slug,
    categoryId: p.category_id,
    tagline: p.description || '',
    basePrice: Number(p.base_price),
    category,
    categoryName: categoryName || category,
    imageUrl: p.image_url || fallbackImageUrl,
    sourceImageUrl: p.image_url || '',
    fallbackImageUrl,
    isAvailable: p.is_available !== false,
    badge: p.is_featured ? 'Featured' : null,
    hasTempChoice: category !== 'Bakery' && category !== 'Cold coffee',
    variants: Array.isArray(p.variants) ? p.variants : [],
    customizations: Array.isArray(p.customizations) ? p.customizations : [],
  };
};

const getStoredProducts = () => {
  const list = storage.get(STORAGE_KEYS.PRODUCTS, []);
  return Array.isArray(list) ? list : [];
};

const getStoredCategories = () => {
  const list = storage.get(STORAGE_KEYS.CATEGORIES, []);
  return Array.isArray(list) ? list : [];
};

export const productService = {
  async getProducts({ available = true } = {}) {
    const rawProducts = getStoredProducts();
    const categories = getStoredCategories();
    return rawProducts
      .filter((p) => (available ? p.is_available !== false : p.is_available === false))
      .map((p) => normalizeProduct(p, categories));
  },

  async getAllProducts() {
    const rawProducts = getStoredProducts();
    const categories = getStoredCategories();
    return rawProducts.map((p) => normalizeProduct(p, categories));
  },

  async getProductById(id) {
    const rawProducts = getStoredProducts();
    const categories = getStoredCategories();
    const match = rawProducts.find((p) => p.id === id || p.slug === id);
    return match ? normalizeProduct(match, categories) : null;
  },

  async createProduct(data) {
    const rawProducts = getStoredProducts();
    const categories = getStoredCategories();
    const category = categories.find((c) => c.id === data.categoryId) || categories[0] || {};
    const productId = generateId();
    const basePrice = roundCurrency(data.basePrice);
    const isBakery = (category.slug || '').includes('bakery');

    const newProduct = {
      id: productId,
      category_id: category.id || data.categoryId,
      category_name: category.name || '',
      category_slug: category.slug || '',
      name: String(data.name || '').trim(),
      slug: `${slugify(data.name)}-${productId.slice(0, 6)}`,
      description: String(data.description || '').trim(),
      image_url: String(data.imageUrl || '').trim(),
      base_price: basePrice,
      is_featured: Boolean(data.isFeatured),
      is_available: data.isAvailable !== false,
      variants: [
        {
          id: generateId(),
          product_id: productId,
          name: isBakery ? `Standard ${data.name}` : `Medium ${data.name}`,
          size: isBakery ? 'Standard' : 'Medium',
          temperature: isBakery ? 'N/A' : 'Hot',
          price_adjustment: 0,
          sku: `CCC-${productId.slice(0, 6).toUpperCase()}`,
          is_available: true,
        },
      ],
      customizations: [],
    };

    rawProducts.unshift(newProduct);
    storage.set(STORAGE_KEYS.PRODUCTS, rawProducts);
    return normalizeProduct(newProduct, categories);
  },

  async updateProduct(id, data) {
    const rawProducts = storage.get(STORAGE_KEYS.PRODUCTS, []);
    const categories = storage.get(STORAGE_KEYS.CATEGORIES, []);
    const idx = rawProducts.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Product not found');

    const current = rawProducts[idx];
    const nextCategory = data.categoryId
      ? categories.find((c) => c.id === data.categoryId)
      : null;

    rawProducts[idx] = {
      ...current,
      name: data.name !== undefined ? String(data.name).trim() : current.name,
      description: data.description !== undefined ? String(data.description).trim() : current.description,
      base_price: data.basePrice !== undefined ? roundCurrency(data.basePrice) : current.base_price,
      image_url: data.imageUrl !== undefined ? String(data.imageUrl).trim() : current.image_url,
      is_featured: data.isFeatured !== undefined ? Boolean(data.isFeatured) : current.is_featured,
      is_available: data.isAvailable !== undefined ? Boolean(data.isAvailable) : current.is_available,
      category_id: nextCategory ? nextCategory.id : current.category_id,
      category_name: nextCategory ? nextCategory.name : current.category_name,
      category_slug: nextCategory ? nextCategory.slug : current.category_slug,
    };

    storage.set(STORAGE_KEYS.PRODUCTS, rawProducts);
    return normalizeProduct(rawProducts[idx], categories);
  },

  async deleteProduct(id) {
    const rawProducts = storage.get(STORAGE_KEYS.PRODUCTS, []);
    const next = rawProducts.filter((p) => p.id !== id);
    storage.set(STORAGE_KEYS.PRODUCTS, next);
    return { deleted: true, id };
  },

  async archiveProduct(id) {
    return this.updateProduct(id, { isAvailable: false });
  },

  async addVariant(id, data) {
    const rawProducts = storage.get(STORAGE_KEYS.PRODUCTS, []);
    const idx = rawProducts.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Product not found');

    const variant = {
      id: generateId(),
      product_id: id,
      name: String(data.name || `${data.size || 'Medium'} ${data.temperature || ''}`).trim(),
      size: data.size || 'Medium',
      temperature: data.temperature || 'Hot',
      price_adjustment: roundCurrency(data.priceAdjustment ?? data.price_adjustment ?? 0),
      sku: data.sku || `VAR-${generateId().slice(0, 6).toUpperCase()}`,
      is_available: data.isAvailable !== false,
    };

    rawProducts[idx].variants = [...(rawProducts[idx].variants || []), variant];
    storage.set(STORAGE_KEYS.PRODUCTS, rawProducts);
    return variant;
  },

  async getCategories() {
    const categories = storage.get(STORAGE_KEYS.CATEGORIES, []);
    return categories.filter((c) => c.is_active !== false);
  },
};
