/**
 * AI Admin Analytics Service
 * Collects and transforms business data for AI consumption.
 * Reuses the same aggregation logic as the dashboard.
 */

import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Product, ProductDocument } from '../../schemas/product.schema';
import { Order, OrderDocument } from '../../schemas/order.schema';
import { User, UserDocument } from '../../schemas/user.schema';
import { isRevenueOrder } from '../../common/utils/order.utils';
import { LeanProductMap, createProductMap, safeGetProductInfo, getProductName } from '../../common/utils/product.utils';

// ─── Lean document interfaces (plain objects, no Mongoose wrappers) ───────────────

interface LeanOrder {
  _id: any;
  items: Array<{ productId: any; quantity: number; total: number }>;
  total: number;
  status: string;
  payment?: { status?: string };
  createdAt: Date;
}

interface LeanProduct {
  _id: any;
  name: string;
  category: string;
  stock: number;
  updatedAt: Date;
}

interface LeanUser {
  _id: any;
  createdAt: Date;
}

// ─── Response interfaces ────────────────────────────────────────────────────────

export interface IAnalyticsSummary {
  todayRevenue: number;
  weekRevenue: number;
  monthRevenue: number;
  todayOrders: number;
  weekOrders: number;
  totalUsers: number;
  totalProducts: number;
  avgOrderValue: number;
  topCategories: Array<{
    category: string;
    revenue: number;
    growth: number;
    growthWeek: number;
    growthToday: number;
  }>;
  revenueByDay: Array<{ date: string; revenue: number }>;
  // Debug fields
  _debug?: {
    totalOrdersFound: number;
    revenueOrderCount: number;
    orderStatuses: string[];
    productCount: number;
    userCount: number;
  };
}

export interface IInventorySummary {
  totalProducts: number;
  outOfStock: number;
  lowStock: number;
  outOfStockProducts: Array<{ _id: string; name: string; category: string; stock: number }>;
  lowStockProducts: Array<{ _id: string; name: string; category: string; stock: number }>;
  slowMoving: Array<{ _id: string; name: string; category: string; stock: number; lastUpdated: Date; daysInStock: number }>;
  topProducts: Array<{ _id: string; name: string; category: string; stock: number }>;
}

export interface ICustomerSummary {
  totalCustomers: number;
  newCustomersToday: number;
  topProducts: Array<{ name: string; sold: number; revenue: number }>;
  peakHours: number[];
  avgOrderValue: number;
  ordersByCategory: Record<string, number>;
}

@Injectable()
export class AIAdminAnalyticsService {
  private readonly logger = new Logger(AIAdminAnalyticsService.name);

  constructor(
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
  ) {}

  /**
   * Get the start of the current week (Monday).
   */
  private getStartOfWeek(date: Date): Date {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(d.getFullYear(), d.getMonth(), diff, 0, 0, 0, 0);
  }

  // ─── Analytics Summary ──────────────────────────────────────────────────────

  async getAnalyticsSummary(): Promise<IAnalyticsSummary> {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const startOfWeek = this.getStartOfWeek(now);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    // Fetch ALL orders in the month (same as dashboard - no status filter)
    const [allMonthOrders, products, users] = await Promise.all([
      this.orderModel.find({ createdAt: { $gte: startOfMonth } }).lean<LeanOrder[]>(),
      this.productModel.find().lean<LeanProduct[]>(),
      this.userModel.find({ role: 'user' }).lean<LeanUser[]>(),
    ]);

    // Debug: log what we found
    const statusCounts: Record<string, number> = {};
    for (const o of allMonthOrders) {
      statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
    }
    this.logger.log(`[ANALYTICS] Total orders in month: ${allMonthOrders.length}`);
    this.logger.log(`[ANALYTICS] Order statuses: ${JSON.stringify(statusCounts)}`);
    this.logger.log(`[ANALYTICS] Products: ${products.length}, Users: ${users.length}`);

    // Filter revenue orders (same as dashboard: completed OR paid/shipping OR sepay paid)
    const revenueOrders = allMonthOrders.filter((o) => isRevenueOrder(o));
    this.logger.log(`[ANALYTICS] Revenue orders: ${revenueOrders.length}`);

    // Revenue by time periods
    const todayRevenue = revenueOrders
      .filter((o) => o.createdAt >= startOfToday)
      .reduce((sum, o) => sum + (o.total || 0), 0);

    const weekRevenue = revenueOrders
      .filter((o) => o.createdAt >= startOfWeek)
      .reduce((sum, o) => sum + (o.total || 0), 0);

    const monthRevenue = revenueOrders.reduce((sum, o) => sum + (o.total || 0), 0);

    const todayOrders = revenueOrders.filter((o) => o.createdAt >= startOfToday).length;
    const weekOrders = revenueOrders.filter((o) => o.createdAt >= startOfWeek).length;

    this.logger.log(`[ANALYTICS] Revenue - today: ${todayRevenue}, week: ${weekRevenue}, month: ${monthRevenue}`);

    // Revenue by day (last 7 days) - same as dashboard
    const revenueByDay: Array<{ date: string; revenue: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
      const dayEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0);
      const dayRevenue = revenueOrders
        .filter((o) => o.createdAt >= dayStart && o.createdAt < dayEnd)
        .reduce((sum, o) => sum + (o.total || 0), 0);
      revenueByDay.push({
        date: `${d.getDate()}/${d.getMonth() + 1}`,
        revenue: dayRevenue,
      });
    }
    this.logger.log(`[ANALYTICS] Revenue by day: ${JSON.stringify(revenueByDay)}`);

    // Build product map for efficient lookup — avoid O(n) find() per item
    const productMap = createProductMap(products as LeanProductMap[]);
    this.logger.log(`[ANALYTICS] productMap size=${productMap.size}`);

    // ─── Category analytics ─────────────────────────────────────────────────────
    // Computes revenue for 3 periods: today, this week, this month
    // growthPct compares each period against the equivalent previous period.

    const getPeriodRevenue = (
      orders: typeof revenueOrders,
      periodStart: Date,
      periodEnd: Date,
    ): Record<string, number> => {
      const result: Record<string, number> = {};
      const filtered = orders.filter((o) => o.createdAt >= periodStart && o.createdAt < periodEnd);
      for (const order of filtered) {
        for (const item of order.items || []) {
          const { category } = safeGetProductInfo(item, productMap);
          const cat = category || 'unknown';
          result[cat] = (result[cat] || 0) + (item.total || 0);
        }
      }
      return result;
    };

    // Today vs yesterday
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
    const todayRevenueByCat = getPeriodRevenue(revenueOrders, todayStart, now);
    const yesterdayRevenueByCat = getPeriodRevenue(revenueOrders, yesterdayStart, todayStart);

    // This week vs last week
    const thisWeekRevenueByCat = getPeriodRevenue(revenueOrders, startOfWeek, now);
    const lastWeekStart = new Date(startOfWeek.getTime() - 7 * 24 * 60 * 60 * 1000);
    const lastWeekRevenueByCat = getPeriodRevenue(revenueOrders, lastWeekStart, startOfWeek);

    // This month vs last month
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = thisMonthStart;
    const thisMonthRevenueByCat = getPeriodRevenue(revenueOrders, thisMonthStart, now);
    const lastMonthRevenueByCat = getPeriodRevenue(revenueOrders, lastMonthStart, lastMonthEnd);

    // Merge all periods to get the full set of category keys
    const allCategoryKeys = new Set([
      ...Object.keys(todayRevenueByCat),
      ...Object.keys(yesterdayRevenueByCat),
      ...Object.keys(thisWeekRevenueByCat),
      ...Object.keys(lastWeekRevenueByCat),
      ...Object.keys(thisMonthRevenueByCat),
      ...Object.keys(lastMonthRevenueByCat),
    ]);

    this.logger.log(
      `[CATEGORY_ANALYTICS] today=${JSON.stringify(todayRevenueByCat)} ` +
      `yesterday=${JSON.stringify(yesterdayRevenueByCat)} ` +
      `thisWeek=${JSON.stringify(thisWeekRevenueByCat)} ` +
      `lastWeek=${JSON.stringify(lastWeekRevenueByCat)}`,
    );
    this.logger.log(
      `[CATEGORY_ANALYTICS] thisMonth=${JSON.stringify(thisMonthRevenueByCat)} ` +
      `lastMonth=${JSON.stringify(lastMonthRevenueByCat)}`,
    );

    // Build topCategories using month revenue as primary, with all 3 growth rates
    const topCategories = Array.from(allCategoryKeys)
      .map((category) => {
        const monthRev = thisMonthRevenueByCat[category] || 0;
        const lastMonthRev = lastMonthRevenueByCat[category] || 0;
        const weekRev = thisWeekRevenueByCat[category] || 0;
        const lastWeekRev = lastWeekRevenueByCat[category] || 0;
        const todayRev = todayRevenueByCat[category] || 0;
        const yesterdayRev = yesterdayRevenueByCat[category] || 0;

        // Use Math.max(prev, 1) to avoid division by zero
        const calcGrowth = (current: number, previous: number) => {
          if (previous > 0) return Math.round(((current - previous) / previous) * 100);
          if (current > 0) return 100; // new category — first appearance
          return 0;
        };

        return {
          category,
          revenue: monthRev,
          growth: calcGrowth(monthRev, lastMonthRev),
          growthWeek: calcGrowth(weekRev, lastWeekRev),
          growthToday: calcGrowth(todayRev, yesterdayRev),
        };
      })
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    this.logger.log(
      `[CATEGORY_GROWTH] topCategories:\n` +
      topCategories.map((c) =>
        `  ${c.category}: revenue=${c.revenue} growth=${c.growth}% ` +
        `(week=${c.growthWeek}% today=${c.growthToday}%)`,
      ).join('\n'),
    );

    return {
      todayRevenue,
      weekRevenue,
      monthRevenue,
      todayOrders,
      weekOrders,
      totalUsers: users.length,
      totalProducts: products.length,
      avgOrderValue: weekOrders > 0 ? Math.round(weekRevenue / weekOrders) : 0,
      topCategories,
      revenueByDay,
      _debug: {
        totalOrdersFound: allMonthOrders.length,
        revenueOrderCount: revenueOrders.length,
        orderStatuses: Object.entries(statusCounts).map(([s, c]) => `${s}=${c}`),
        productCount: products.length,
        userCount: users.length,
      },
    };
  }

  // ─── Inventory Summary ──────────────────────────────────────────────────────

  async getInventorySummary(): Promise<IInventorySummary> {
    const products = await this.productModel.find().sort({ updatedAt: 1 }).lean<LeanProduct[]>();
    const now = Date.now();
    const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

    this.logger.log(`[INVENTORY] Total products: ${products.length}`);
    const outOfStockProducts = products
      .filter((p) => p.stock <= 0)
      .map((p) => ({ _id: p._id.toString(), name: p.name, category: p.category, stock: p.stock }));

    const lowStockProducts = products
      .filter((p) => p.stock > 0 && p.stock < 5)
      .map((p) => ({ _id: p._id.toString(), name: p.name, category: p.category, stock: p.stock }));

    const slowMoving = products
      .filter((p) => p.stock > 0 && (!p.updatedAt || new Date(p.updatedAt).getTime() < thirtyDaysAgo.getTime()))
      .map((p) => {
        const lastUpdated = p.updatedAt ? new Date(p.updatedAt) : new Date();
        const daysInStock = Math.floor((now - lastUpdated.getTime()) / (1000 * 60 * 60 * 24));
        return {
          _id: p._id.toString(),
          name: p.name,
          category: p.category,
          stock: p.stock,
          lastUpdated,
          daysInStock,
        };
      })
      .slice(0, 10);

    const topProducts = products
      .filter((p) => p.stock > 0)
      .sort((a, b) => b.stock - a.stock)
      .slice(0, 10)
      .map((p) => ({ _id: p._id.toString(), name: p.name, category: p.category, stock: p.stock }));

    this.logger.log(`[INVENTORY] Out of stock: ${outOfStockProducts.length}, Low stock: ${lowStockProducts.length}`);

    return {
      totalProducts: products.length,
      outOfStock: outOfStockProducts.length,
      lowStock: lowStockProducts.length,
      outOfStockProducts,
      lowStockProducts,
      slowMoving,
      topProducts,
    };
  }

  // ─── Customer Summary ───────────────────────────────────────────────────────

  async getCustomerSummary(): Promise<ICustomerSummary> {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [recentAllOrders, users, products] = await Promise.all([
      this.orderModel.find({ createdAt: { $gte: weekAgo } }).lean<LeanOrder[]>(),
      this.userModel.find({ role: 'user' }).lean<LeanUser[]>(),
      this.productModel.find().lean<LeanProduct[]>(),
    ]);

    const recentOrders = recentAllOrders.filter((o) => isRevenueOrder(o));

    this.logger.log(`[CUSTOMERS] All orders (7d): ${recentAllOrders.length}, Revenue orders: ${recentOrders.length}`);

    // Build product map for efficient lookup
    const productMap = createProductMap(products as LeanProductMap[]);

    const newCustomersToday = users.filter((u) => {
      if (!u.createdAt) return false;
      const created = new Date(u.createdAt);
      return created.getTime() >= startOfToday.getTime();
    }).length;

    // Top products by quantity sold
    const productSold: Record<string, { name: string; sold: number; revenue: number }> = {};
    for (const order of recentOrders) {
      for (const item of order.items || []) {
        const { _id, name } = safeGetProductInfo(item, productMap);
        if (!_id) continue;
        if (!productSold[_id]) productSold[_id] = { name, sold: 0, revenue: 0 };
        productSold[_id].sold += item.quantity || 0;
        productSold[_id].revenue += item.total || 0;
      }
    }
    const topProducts = Object.values(productSold)
      .sort((a, b) => b.sold - a.sold)
      .slice(0, 5);

    // Peak hours
    const hourCounts: Record<number, number> = {};
    for (const order of recentOrders) {
      const hour = new Date(order.createdAt).getHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    }
    const peakHours = Object.entries(hourCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([h]) => parseInt(h));

    // Orders by category
    const ordersByCategory: Record<string, number> = {};
    for (const order of recentOrders) {
      for (const item of order.items || []) {
        const { category } = safeGetProductInfo(item, productMap);
        if (category && category !== 'unknown') {
          ordersByCategory[category] = (ordersByCategory[category] || 0) + (item.quantity || 0);
        }
      }
    }

    const totalRevenue = recentOrders.reduce((sum, o) => sum + (o.total || 0), 0);

    return {
      totalCustomers: users.length,
      newCustomersToday,
      topProducts,
      peakHours,
      avgOrderValue: recentOrders.length > 0 ? Math.round(totalRevenue / recentOrders.length) : 0,
      ordersByCategory,
    };
  }

  // ─── Data Context for Admin Chat ───────────────────────────────────────────

  async getDataContext(): Promise<string> {
    const [analytics, inventory, customers] = await Promise.all([
      this.getAnalyticsSummary(),
      this.getInventorySummary(),
      this.getCustomerSummary(),
    ]);

    // Get latest orders (last 24h) for real-time context
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const latestOrders = await this.orderModel
      .find({ createdAt: { $gte: oneDayAgo } })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate({ path: 'items.productId', select: 'name images category' })
      .lean<LeanOrder[]>();

    // Build productMap for fallback when populate misses (deleted product)
    const allProducts = await this.productModel.find().lean<LeanProduct[]>();
    const productMap = createProductMap(allProducts as LeanProductMap[]);

    const recentOrdersSummary = latestOrders.length > 0
      ? latestOrders.map(o => {
          const items = o.items.map(i => {
            const name = getProductName(i, productMap, this.logger, 'chatbot-recent-orders');
            return `${i.quantity}x ${name}`;
          }).join(', ');
          const status = o.status === 'pending' ? '⏳ Chờ thanh toán' :
                         o.status === 'paid' ? '✅ Đã thanh toán' :
                         o.status === 'shipping' ? '🚚 Đang giao' :
                         o.status === 'completed' ? '📦 Hoàn thành' :
                         '❌ Đã hủy';
          return `- ${status} | ${o.total.toLocaleString('vi-VN')}đ | ${items}`;
        }).join('\n')
      : 'Không có đơn hàng nào hôm nay';

    const peakHourLabels = customers.peakHours.map((h) => `${h}:00`).join(', ');

    return `
=== TỔNG QUAN CỬA HÀNG ===
|- Tổng sản phẩm: ${analytics.totalProducts}
|- Tổng khách hàng: ${analytics.totalUsers}
|- Khách hàng mới hôm nay: ${customers.newCustomersToday}
|- Đơn hàng hôm nay (hoàn thành): ${analytics.todayOrders}

=== DOANH THU ===
|- Doanh thu hôm nay: ${analytics.todayRevenue.toLocaleString('vi-VN')}đ
|- Doanh thu tuần này: ${analytics.weekRevenue.toLocaleString('vi-VN')}đ
|- Doanh thu tháng: ${analytics.monthRevenue.toLocaleString('vi-VN')}đ
|- Đơn hàng tuần này: ${analytics.weekOrders}
|- Giá trị đơn hàng TB: ${analytics.avgOrderValue.toLocaleString('vi-VN')}đ

=== ĐƠN HÀNG GẦN ĐÂY (24h) ===
${recentOrdersSummary}

=== KHO HÀNG ===
|- Hết hàng: ${inventory.outOfStock} sản phẩm
|- Sắp hết (< 5 cái): ${inventory.lowStock} sản phẩm
${inventory.outOfStockProducts.length > 0 ? `- Sản phẩm hết hàng: ${inventory.outOfStockProducts.map((p) => p.name).join(', ')}` : ''}
${inventory.lowStockProducts.length > 0 ? `- Sắp hết hàng: ${inventory.lowStockProducts.map((p) => `${p.name} (còn ${p.stock})`).join(', ')}` : ''}

=== TOP SẢN PHẨM BÁN CHẠY ===
${customers.topProducts.map((p, i) => `${i + 1}. ${p.name} - Đã bán: ${p.sold} cái - Doanh thu: ${p.revenue.toLocaleString('vi-VN')}đ`).join('\n')}

=== DANH MỤC HOT ===
${analytics.topCategories.map((c) => `- ${c.category}: ${c.revenue.toLocaleString('vi-VN')}đ (${c.growth >= 0 ? '+' : ''}${c.growth}%)`).join('\n')}

=== GIỜ CAO ĐIỂM ===
${peakHourLabels || 'chưa có dữ liệu'}
`;
  }
}
