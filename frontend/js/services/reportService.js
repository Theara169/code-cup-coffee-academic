/**
 * Code Cup Coffee (Academic Edition) — Admin Analytics & Reporting Service
 * Calculates all dashboard metrics dynamically from LocalStorage data.
 */
import { ACTIVE_ORDER_STATUSES, ORDER_STATUS, STORAGE_KEYS } from '../core/constants.js';
import { roundCurrency } from '../core/helpers.js';
import { storage } from '../core/storage.js';

export const reportService = {
  /**
   * Computes operational dashboard overview metrics from LocalStorage orders & inventory.
   */
  async getDashboard() {
    const orders = storage.get(STORAGE_KEYS.ORDERS, []);
    const ingredients = storage.get(STORAGE_KEYS.INGREDIENTS, []);

    const validOrders = orders.filter((o) => o.status !== ORDER_STATUS.CANCELLED);
    const paidOrCompleted = validOrders.filter((o) => o.status !== ORDER_STATUS.PENDING_PAYMENT);

    const totalRevenueUSD = roundCurrency(
      paidOrCompleted.reduce((sum, o) => sum + Number(o.total_amount || 0), 0)
    );
    const totalOrders = orders.length;
    const averageOrderValueUSD = paidOrCompleted.length
      ? roundCurrency(totalRevenueUSD / paidOrCompleted.length)
      : 0;

    const activePrepOrders = orders.filter((o) => ACTIVE_ORDER_STATUSES.has(o.status)).length;
    const pendingPaymentOrders = orders.filter(
      (o) => o.status === ORDER_STATUS.PENDING_PAYMENT
    ).length;
    const completedOrders = orders.filter((o) => o.status === ORDER_STATUS.COMPLETED).length;
    const uniqueCustomers = new Set(orders.map((o) => o.clerk_user_id).filter(Boolean)).size;
    const lowStockAlerts = ingredients.filter(
      (i) => Number(i.current_stock) <= Number(i.minimum_threshold)
    ).length;

    return {
      overview: {
        totalRevenueUSD,
        averageOrderValueUSD,
        totalOrders,
        activePrepOrders,
        pendingPaymentOrders,
        completedOrders,
        registeredCustomers: uniqueCustomers,
        lowStockAlerts,
        aiAssistedChats: 0,
      },
      systemHealth: 'LOCAL_STORAGE_MODE',
      updatedAt: new Date().toISOString(),
    };
  },

  async getAiReports() {
    return [];
  },

  async getAiSummary() {
    return {
      metrics: {
        totalCustomerInquiries: 0,
        aiAssistedOrders: 0,
        conversionRatePercent: 0,
        failedToolOperationsCount: 0,
      },
      productsRequested: [],
      orderCreationResults: [],
    };
  },

  /**
   * Computes full business analytics from LocalStorage orders, products, and ingredients.
   */
  async getBusinessAnalytics({ range = '30d', comparison = 'previous', search = '', category = '' } = {}) {
    const orders = storage.get(STORAGE_KEYS.ORDERS, []);
    const products = storage.get(STORAGE_KEYS.PRODUCTS, []);
    const categories = storage.get(STORAGE_KEYS.CATEGORIES, []);
    const ingredients = storage.get(STORAGE_KEYS.INGREDIENTS, []);

    const days = range === 'today' ? 1 : range === '7d' ? 7 : range === '90d' ? 90 : 30;
    const now = new Date();
    const endCurrent = new Date(now);
    const startCurrent = new Date(now);
    startCurrent.setDate(startCurrent.getDate() - (days - 1));
    startCurrent.setHours(0, 0, 0, 0);

    const endPrevious = new Date(startCurrent.getTime() - 1);
    const startPrevious = new Date(endPrevious);
    startPrevious.setDate(startPrevious.getDate() - (days - 1));
    startPrevious.setHours(0, 0, 0, 0);

    const isPaidOrder = (o) =>
      o.status !== ORDER_STATUS.CANCELLED && o.status !== ORDER_STATUS.PENDING_PAYMENT;

    const searchLower = search.trim().toLowerCase();
    const productMap = new Map(products.map((p) => [p.id, p]));

    const summarizePeriod = (start, end) => {
      const periodOrders = orders.filter((o) => {
        if (!isPaidOrder(o)) return false;
        const d = new Date(o.created_at);
        return d >= start && d <= end;
      });

      let revenue = 0;
      let units = 0;
      let matchedOrders = 0;

      for (const ord of periodOrders) {
        let orderHasMatch = false;
        for (const item of ord.items || []) {
          const prod = productMap.get(item.productId);
          if (category && prod?.category_id !== category) continue;
          if (searchLower && !(item.name || prod?.name || '').toLowerCase().includes(searchLower)) continue;
          orderHasMatch = true;
          units += Number(item.quantity || 1);
          revenue += Number(item.subtotal ?? item.unitPrice * (item.quantity || 1));
        }
        if (orderHasMatch) matchedOrders++;
      }

      revenue = roundCurrency(revenue);
      return {
        revenue,
        cost: null,
        profit: null,
        margin: null,
        orders: matchedOrders,
        units,
        averageOrderValue: matchedOrders ? roundCurrency(revenue / matchedOrders) : 0,
        missing_cost_orders: matchedOrders,
      };
    };

    const current = summarizePeriod(startCurrent, endCurrent);
    const previous = summarizePeriod(startPrevious, endPrevious);

    const computeChange = (currVal, prevVal) => {
      if (currVal === null || prevVal === null) return { direction: 'Unavailable', percent: null };
      if (prevVal === 0) return { direction: currVal > 0 ? 'Up' : 'Flat', percent: null };
      const pct = Math.round(((currVal - prevVal) / prevVal) * 100);
      return { direction: pct > 0 ? 'Up' : pct < 0 ? 'Down' : 'Flat', percent: pct };
    };

    const grain = days <= 1 ? 'hour' : 'day';
    const trendMap = new Map();
    for (const ord of orders) {
      if (!isPaidOrder(ord)) continue;
      const d = new Date(ord.created_at);
      if (d < startCurrent || d > endCurrent) continue;
      const bucket = grain === 'hour' ? d.toISOString().slice(0, 13) + ':00:00Z' : d.toISOString().slice(0, 10);
      const entry = trendMap.get(bucket) || { bucket, revenue: 0, cost: null, profit: null, orders: 0 };
      entry.revenue = roundCurrency(entry.revenue + Number(ord.total_amount || 0));
      entry.orders += 1;
      trendMap.set(bucket, entry);
    }

    const productStats = products
      .filter((p) => (!category || p.category_id === category) && (!searchLower || p.name.toLowerCase().includes(searchLower)))
      .map((p) => {
        let units = 0;
        let revenue = 0;
        for (const ord of orders) {
          if (!isPaidOrder(ord)) continue;
          const d = new Date(ord.created_at);
          if (d < startCurrent || d > endCurrent) continue;
          for (const item of ord.items || []) {
            if (item.productId === p.id) {
              units += Number(item.quantity || 1);
              revenue += Number(item.subtotal ?? item.unitPrice * (item.quantity || 1));
            }
          }
        }
        return {
          id: p.id,
          name: p.name,
          category: p.category_name || '',
          units,
          selling_price: Number(p.base_price),
          unit_cost: null,
          revenue: roundCurrency(revenue),
          cost: null,
          profit: null,
          margin: null,
          status: units > 0 ? 'Active sales' : 'No sales',
        };
      });

    return {
      current,
      previous,
      changes: {
        revenue: computeChange(current.revenue, previous.revenue),
        profit: computeChange(current.profit, previous.profit),
        orders: computeChange(current.orders, previous.orders),
        units: computeChange(current.units, previous.units),
        averageOrderValue: computeChange(current.averageOrderValue, previous.averageOrderValue),
      },
      periods: {
        comparison,
        current: { start: startCurrent.toISOString(), end: endCurrent.toISOString() },
        previous: { start: startPrevious.toISOString(), end: endPrevious.toISOString() },
      },
      operations: {
        activeOrders: orders.filter((o) => ACTIVE_ORDER_STATUSES.has(o.status)).length,
        lowStock: ingredients.filter((i) => Number(i.current_stock) <= Number(i.minimum_threshold)).length,
        aiInquiries: 0,
        aiOrders: 0,
        failedTools: 0,
      },
      categories: categories.filter((c) => c.is_active !== false),
      grain,
      trend: Array.from(trendMap.values()).sort((a, b) => a.bucket.localeCompare(b.bucket)),
      products: productStats,
    };
  },
};
