/**
 * Dashboard Service
 *
 * SINGLE BACKEND AGGREGATION LAYER cho admin dashboard.
 * Frontend KHÔNG tự aggregate - chỉ gọi endpoint này và render response.
 *
 * Revenue logic dùng isRevenueOrder() từ analytics.utils.ts
 * = đảm bảo sync với AI Analytics, Chatbot, Autonomous, Forecast.
 */

import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Order, OrderDocument } from '../../schemas/order.schema';
import { Product, ProductDocument } from '../../schemas/product.schema';
import { User, UserDocument } from '../../schemas/user.schema';
import {
  DashboardSummary,
  LeanOrder,
  LeanProduct,
  isRevenueOrder,
  calculateRevenueMetrics,
  calculateOrderMetrics,
  calculateRevenueByDay,
  calculateTopProducts,
  getStartOfMonth,
} from '../../common/analytics/analytics.utils';

@Injectable()
export class DashboardService {
  private readonly logger = new Logger(DashboardService.name);

  constructor(
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
  ) {}

  /**
   * GET /admin/dashboard-summary
   *
   * Returns full dashboard summary from real MongoDB data.
   * NO AI - NO LM Studio - NO prediction.
   */
  async getDashboardSummary(): Promise<DashboardSummary> {
    const now = new Date();
    const startOfMonth = getStartOfMonth(now);

    this.logger.debug(`[DASHBOARD_SUMMARY] Fetching at ${now.toISOString()}`);

    // Fetch all data in parallel
    const [allMonthOrders, products, users] = await Promise.all([
      this.orderModel.find({ createdAt: { $gte: startOfMonth } }).lean<LeanOrder[]>(),
      this.productModel.find().lean<LeanProduct[]>(),
      this.userModel.countDocuments({ role: 'user' }),
    ]);

    // ─── Debug logs ───────────────────────────────────────────────
    const statusCounts: Record<string, number> = {};
    for (const o of allMonthOrders) {
      statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
    }
    this.logger.log(
      `[DASHBOARD_AGGREGATE] orders=${allMonthOrders.length} status=${JSON.stringify(statusCounts)}`,
    );

    const revenueOrders = allMonthOrders.filter((o) => isRevenueOrder(o));
    this.logger.log(
      `[DASHBOARD_AGGREGATE] revenueOrders=${revenueOrders.length} ` +
        `statuses=[${[...new Set(revenueOrders.map((o) => o.status))].join(',')}]`,
    );

    // Revenue by period
    const revenueMetrics = calculateRevenueMetrics(allMonthOrders, now);
    this.logger.log(
      `[DASHBOARD_AGGREGATE] todayRevenue=${revenueMetrics.todayRevenue} ` +
        `weekRevenue=${revenueMetrics.weekRevenue} monthRevenue=${revenueMetrics.monthRevenue} ` +
        `todayOrders=${revenueMetrics.todayOrders} weekOrders=${revenueMetrics.weekOrders}`,
    );

    // Order status breakdown
    const orderMetrics = calculateOrderMetrics(allMonthOrders);
    this.logger.log(
      `[DASHBOARD_AGGREGATE] orders: pending=${orderMetrics.pending} paid=${orderMetrics.paid} ` +
        `shipping=${orderMetrics.shipping} completed=${orderMetrics.completed} cancelled=${orderMetrics.cancelled}`,
    );

    // Revenue by day (last 7 days)
    const revenueByDay = calculateRevenueByDay(allMonthOrders, 7, now);
    this.logger.log(
      `[DASHBOARD_AGGREGATE] 7-day: ${revenueByDay
        .map((d) => `${d.dayLabel}:${d.revenue}`)
        .join(' | ')}`,
    );

    // Top products — wrapped in try/catch so a single bad order item never crashes the dashboard
    let topProducts: Array<{ _id: string; name: string; sold: number; revenue: number }> = [];
    try {
      topProducts = calculateTopProducts(allMonthOrders, products, 5);
      this.logger.log(`[DASHBOARD_AGGREGATE] topProducts=${topProducts.map((p) => p.name).join(',')}`);
    } catch (err: any) {
      this.logger.error(`[FATAL_AGGREGATION_ERROR][TOP_SELLING] ${err?.message}\n${err?.stack}`);
      // Return empty topProducts rather than crashing the whole dashboard
      topProducts = [];
    }

    // Stock counts
    const lowStockCount = products.filter((p) => {
      const s = Number(p.stock ?? 0);
      return s > 0 && s <= 5;
    }).length;
    const outOfStockCount = products.filter((p) => Number(p.stock ?? 0) <= 0).length;
    this.logger.log(
      `[DASHBOARD_AGGREGATE] products: total=${products.length} ` +
        `lowStock=${lowStockCount} outOfStock=${outOfStockCount}`,
    );

    // Recent orders (last 10, newest first) — serialize to plain objects to guarantee
    // no raw ObjectId/Map/BigInt leak into the HTTP JSON response.
    const recentOrders = [...allMonthOrders]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 10)
      .map((o) => ({
        _id: String(o._id),
        status: o.status,
        total: Number(o.total ?? 0),
        payment: o.payment ?? null,
        createdAt: o.createdAt,
        items: (o.items ?? []).map((item) => ({
          productId: String(item.productId?._id ?? item.productId ?? ''),
          quantity: Number(item.quantity ?? 0),
          total: Number(item.total ?? 0),
        })),
      }));

    const result = {
      revenue: revenueMetrics,
      orders: orderMetrics,
      totalUsers: users,
      totalProducts: products.length,
      lowStockCount,
      outOfStockCount,
      topProducts,
      revenueByDay,
      recentOrders,
    };

    // Guard: ensure result is fully JSON-serializable before returning
    try {
      JSON.stringify(result);
      this.logger.debug(`[SERIALIZATION_CHECK][DASHBOARD_SUMMARY] OK — response serializable`);
    } catch (err: any) {
      this.logger.error(`[SERIALIZATION_CHECK][DASHBOARD_SUMMARY] FAIL: ${err?.message}`);
    }

    return result;
  }
}
