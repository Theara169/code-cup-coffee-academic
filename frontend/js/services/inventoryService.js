/**
 * Code Cup Coffee (Academic Edition) — Inventory Management Service (LocalStorage)
 */
import { STORAGE_KEYS } from '../core/constants.js';
import { generateId } from '../core/helpers.js';
import { storage } from '../core/storage.js';

const getStoredIngredients = () => {
  const items = storage.get(STORAGE_KEYS.INGREDIENTS, []);
  return Array.isArray(items) ? items : [];
};

export const inventoryService = {
  async getIngredients() {
    return getStoredIngredients();
  },

  async getLowStock() {
    return getStoredIngredients()
      .filter((item) => Number(item.current_stock) <= Number(item.minimum_threshold))
      .map((item) => ({
        ...item,
        deficit: Math.max(0, Number(item.minimum_threshold) - Number(item.current_stock)),
      }));
  },

  async restock(id, quantityAdded) {
    const items = getStoredIngredients();
    const idx = items.findIndex((i) => i.id === id);
    if (idx === -1) throw new Error('Ingredient not found');

    const added = Number(quantityAdded);
    if (!Number.isFinite(added) || added <= 0) {
      throw new Error('Restock quantity must be positive');
    }

    items[idx] = {
      ...items[idx],
      current_stock: Number(items[idx].current_stock) + added,
    };
    storage.set(STORAGE_KEYS.INGREDIENTS, items);
    return items[idx];
  },

  async createIngredient(data) {
    const items = getStoredIngredients();
    const created = {
      id: generateId(),
      name: String(data.name || '').trim(),
      unit: String(data.unit || 'g').trim(),
      current_stock: Number(data.currentStock ?? 0),
      minimum_threshold: Number(data.minimumThreshold ?? 0),
      cost_per_unit: Number(data.costPerUnit ?? 0),
    };
    items.push(created);
    storage.set(STORAGE_KEYS.INGREDIENTS, items);
    return created;
  },
};
