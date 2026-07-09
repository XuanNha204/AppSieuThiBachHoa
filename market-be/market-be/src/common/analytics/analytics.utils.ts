/**
 * Shared Analytics Utilities
 *
 * SINGLE SOURCE OF TRUTH cho tất cả revenue/order metrics trong hệ thống.
 * Dùng chung cho:
 *   - Dashboard (backend aggregation)
 *   - AI Analytics
 *   - AI Chatbot
 *   - AI Autonomous
 *   - Forecast
 *
 * NẾU THAY ĐỔI LOGIC Ở ĐÂY → TẤT CẢ NƠI KHÁC TỰ ĐỘNG UPDATE.
 * KHÔNG DUPLICATE logic này ở bất kỳ đâu khác.
 */

import { Types } from 'mongoose';
import { isRevenueOrder as orderUtilsIsRevenue } from '../utils/order.utils';
import { LeanProductMap, createProductMap, safeGetProductInfo } from '../utils/product.utils';

/** Lean order interface - plain object, no Mongoose wrapper */
export interface LeanOrder {
  _id: Types.ObjectId | string;
  items: Array<{ productId: any; quantity: number; total: number }>;
  total: number;
  status: string;
  payment?: { status?: string } | null;
  createdAt: Date;
}

/** Revenue metrics result */
export interface RevenueMetrics {
  todayRevenue: number;
  weekRevenue: number;
  monthRevenue: number;
  todayOrders: number;
  weekOrders: number;
  monthOrders: number;
}

/** Order metrics result */
export interface OrderMetrics {
  total: number;
  pending: number;
  paid: number;
  shipping: number;
  completed: number;
  cancelled: number;
}

/** Revenue + order combined summary */
export interface DashboardSummary {
  revenue: RevenueMetrics;
  orders: OrderMetrics;
  totalUsers: number;
  totalProducts: number;
  lowStockCount: number;
  outOfStockCount: number;
  topProducts: Array<{ _id: string; name: string; sold: number; revenue: number }>;
  revenueByDay: Array<{ date: string; dayLabel: string; revenue: number }>;
  recentOrders: LeanOrder[];
}

/** Product lean interface */
export interface LeanProduct {
  _id: Types.ObjectId | string;
  name: string;
  category?: string;
  stock: number;
}

// ─── Time helpers ──────────────────────────────────────────────────────────────

/** Start of today (00:00:00) */
export function getStartOfToday(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

/** Start of current week (Monday 00:00:00) */
export function getStartOfWeek(date: Date = new Date()): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.getFullYear(), d.getMonth(), diff, 0, 0, 0, 0);
}

/** Start of current month */
export function getStartOfMonth(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0);
}

/** Short Vietnamese weekday label */
export function getDayLabel(date: Date): string {
  const labels = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  return labels[date.getDay()];
}

// ─── Core revenue/order filters ───────────────────────────────────────────────

/**
 * Returns true if the order should be counted as revenue.
 * Delegates to the canonical isRevenueOrder in order.utils.ts.
 * USE THIS FUNCTION - DO NOT duplicate the logic inline.
 */
export function isRevenueOrder(
  order: Pick<LeanOrder, 'status' | 'payment'>,
): boolean {
  return orderUtilsIsRevenue(order as any);
}

/**
 * Returns the count of revenue-generating orders in a list.
 */
export function countRevenueOrders(orders: LeanOrder[]): number {
  return orders.filter((o) => isRevenueOrder(o)).length;
}

// ─── Revenue calculation ──────────────────────────────────────────────────────

/**
 * Calculate revenue metrics for given orders.
 * Uses isRevenueOrder() for filtering - THE ONLY source of truth.
 */
export function calculateRevenueMetrics(
  allOrders: LeanOrder[],
  now: Date = new Date(),
): RevenueMetrics {
  const startOfToday = getStartOfToday(now);
  const startOfWeek = getStartOfWeek(now);
  const startOfMonth = getStartOfMonth(now);

  const revenueOrders = allOrders.filter((o) => isRevenueOrder(o));

  const todayRevenue = revenueOrders
    .filter((o) => o.createdAt >= startOfToday)
    .reduce((sum, o) => sum + (o.total || 0), 0);

  const weekRevenue = revenueOrders
    .filter((o) => o.createdAt >= startOfWeek)
    .reduce((sum, o) => sum + (o.total || 0), 0);

  const monthRevenue = revenueOrders.reduce((sum, o) => sum + (o.total || 0), 0);

  const todayOrders = revenueOrders.filter((o) => o.createdAt >= startOfToday).length;
  const weekOrders = revenueOrders.filter((o) => o.createdAt >= startOfWeek).length;
  const monthOrders = revenueOrders.length;

  return { todayRevenue, weekRevenue, monthRevenue, todayOrders, weekOrders, monthOrders };
}

// ─── Order status metrics ────────────────────────────────────────────────────

/**
 * Calculate order counts by status.
 * Counts ALL orders (not just revenue) - used for status distribution.
 */
export function calculateOrderMetrics(allOrders: LeanOrder[]): OrderMetrics {
  const counts: OrderMetrics = {
    total: allOrders.length,
    pending: 0,
    paid: 0,
    shipping: 0,
    completed: 0,
    cancelled: 0,
  };
  for (const o of allOrders) {
    switch (o.status) {
      case 'pending': counts.pending++; break;
      case 'paid': counts.paid++; break;
      case 'shipping': counts.shipping++; break;
      case 'completed': counts.completed++; break;
      case 'cancelled': counts.cancelled++; break;
      default: break;
    }
  }
  return counts;
}

// ─── Revenue by day ──────────────────────────────────────────────────────────

/**
 * Calculate revenue for the last N days (default 7).
 * Revenue is filtered by isRevenueOrder() - only counts completed/paid/shipping orders.
 */
export function calculateRevenueByDay(
  allOrders: LeanOrder[],
  days: number = 7,
  now: Date = new Date(),
): Array<{ date: string; dayLabel: string; revenue: number }> {
  const result: Array<{ date: string; dayLabel: string; revenue: number }> = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
    const dayEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0);
    const dayRevenue = allOrders
      .filter(
        (o) =>
          isRevenueOrder(o) &&
          o.createdAt >= dayStart &&
          o.createdAt < dayEnd,
      )
      .reduce((sum, o) => sum + (o.total || 0), 0);
    result.push({
      date: `${d.getDate()}/${d.getMonth() + 1}`,
      dayLabel: getDayLabel(d),
      revenue: dayRevenue,
    });
  }
  return result;
}

// ─── Top products ────────────────────────────────────────────────────────────

/**
 * Calculate top selling products by quantity sold + revenue.
 *
 * FIX: Uses createProductMap() for O(1) lookup instead of O(n) find().
 * FIX: getProductName() handles all productId formats (ObjectId, string, populated).
 * DEBUG: Logs [PRODUCT_RESOLVE][analytics] for every Unknown product.
 */
export function calculateTopProducts(
  allOrders: LeanOrder[],
  products: LeanProduct[],
  limit: number = 5,
): Array<{ _id: string; name: string; sold: number; revenue: number }> {
  // Build product map with normalized string keys
  const productMap = createProductMap(products as LeanProductMap[]);

  console.log(
    `[PRODUCT_MAP][analytics] Built map with ${productMap.size} products. ` +
    `Sample keys: ${Array.from(productMap.keys()).slice(0, 3).join(', ')}`,
  );

  const productStats: Record<
    string,
    { _id: string; name: string; sold: number; revenue: number }
  > = {};

  for (const order of allOrders) {
    if (!isRevenueOrder(order)) continue;
    for (const item of order.items || []) {
      const { _id, name } = safeGetProductInfo(item, productMap);
      if (!_id) continue;

      if (!productStats[_id]) {
        productStats[_id] = {
          _id,
          name,
          sold: 0,
          revenue: 0,
        };
      }
      productStats[_id].sold += item.quantity || 0;
      productStats[_id].revenue += item.total || 0;
    }
  }

  // Log Unknown products for debugging
  const unknown = Object.values(productStats).filter((p) => p.name === 'Sản phẩm đã xóa');
  if (unknown.length > 0) {
    console.warn(
      `[PRODUCT_RESOLVE][analytics] ${unknown.length} Unknown products: ` +
      unknown.map((p) => `pid=${p._id}`).join(', '),
    );
  }

  const result = Object.values(productStats)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit);

  console.log(
    `[PRODUCT_RESOLVE][analytics] Top ${result.length}: ` +
    result.map((p) => `${p.name}(${p.sold})`).join(', '),
  );

  return result;
}
