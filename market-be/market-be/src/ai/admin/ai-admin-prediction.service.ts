/**
 * AI Admin Prediction Service
 * Full analytics engine + LM Studio AI analysis.
 *
 * Architecture:
 * 1. Compute all analytics from MongoDB (real data, no faking)
 * 2. Build structured JSON context
 * 3. Send to LM Studio for AI analysis + strategy
 * 4. Return structured prediction (always works, AI is optional)
 */

import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Product, ProductDocument } from '../../schemas/product.schema';
import { Order, OrderDocument } from '../../schemas/order.schema';
import { User, UserDocument } from '../../schemas/user.schema';
import { AIAdminService } from './ai-admin.service';
import { ForecastEngineService } from './forecast/forecast-engine.service';
import { isRevenueOrder } from '../../common/utils/order.utils';
import { LeanProductMap, createProductMap, safeGetProductInfo } from '../../common/utils/product.utils';

// ─── Interfaces ────────────────────────────────────────────────────────────────

export interface RevenueAnalytics {
  today: number;
  yesterday: number;
  weekCurrent: number;
  weekLast: number;
  monthCurrent: number;
  monthLast: number;
  growthWeekPct: number;
  growthMonthPct: number;
  trend7Days: Array<{ date: string; revenue: number; dayName: string }>;
  trend30Days: Array<{ date: string; revenue: number }>;
  avgDailyRevenue: number;
}

export interface OrderAnalytics {
  total: number;
  completed: number;
  cancelled: number;
  paid: number;
  pending: number;
  shipping: number;
  completionRate: number;
  avgOrderValue: number;
  ordersToday: number;
  ordersWeek: number;
}

export interface CategoryAnalytics {
  byRevenue: Array<{ category: string; revenue: number; orders: number; growthPct: number }>;
  byVolume: Array<{ category: string; sold: number; orders: number }>;
  fastestGrowing: { category: string; growthPct: number } | null;
  fastestDeclining: { category: string; declinePct: number } | null;
}

export interface ProductAnalytics {
  topSelling: Array<{ productId: string; name: string; category: string; sold: number; revenue: number }>;
  lowStock: Array<{ productId: string; name: string; category: string; stock: number }>;
  outOfStock: Array<{ productId: string; name: string; category: string }>;
  fastGrowing: Array<{ productId: string; name: string; category: string; growthPct: number }>;
}

export interface CustomerAnalytics {
  total: number;
  newThisWeek: number;
  newToday: number;
  avgOrderValue: number;
  peakHours: Array<{ hour: number; count: number }>;
  topReturning: Array<{ userId: string; orderCount: number; totalSpent: number }>;
}

export interface ForecastData {
  /** Smart forecast engine results */
  smartForecast: {
    predictedRevenue: { min: number; max: number; avg: number; confidenceBand: number };
    confidenceScore: number;
    revenueTrend: 'up' | 'down' | 'stable';
    /** WMA forecast for comparison */
    wmaForecast: number;
    /** EWMA forecast for comparison */
    ewmaForecast: number;
    /** Seasonality-adjusted value */
    seasonalityAdjusted: number;
    /** Final forecast after all layers */
    finalForecast: number;
    /** Range width as percentage */
    confidenceBand: number;
  };
  /** Anomalies detected */
  anomalies: Array<{ type: string; dayIndex: number; value: number; description: string; severity: string }>;
  /** Seasonality analysis */
  seasonality: {
    seasonalityScore: number;
    todayMultiplier: number;
    hasWeekendBoost: boolean;
    hasMondayDip: boolean;
    insights: string[];
  };
  /** Risk analysis */
  riskAnalysis: {
    inventoryRiskScore: number;
    businessRiskScore: number;
    totalRevenueAtRisk: number;
    alerts: Array<{ level: string; message: string; affectedProducts: number }>;
  };
  /** Forecast explainability */
  forecastExplanation: {
    summary: string;
    factors: Array<{ factor: string; impact: string; weight: string }>;
    warnings: string[];
    dataQuality: 'excellent' | 'good' | 'fair' | 'poor';
    daysUsed: number;
    algorithm: string;
  };
  /** Trend analysis — flattened + nested for backward compat */
  trendAnalysis: {
    combinedScore: number;
    weeklyDirection: string;
    weeklyClampedGrowthPct: number;
    weeklyStability: number;
    weekly: {
      direction: 'up' | 'down' | 'stable';
      clampedGrowthPct: number;
      stability: number;
      trendScore: number;
    };
    monthly: {
      direction: 'up' | 'down' | 'stable';
      clampedGrowthPct: number;
      stability: number;
      trendScore: number;
    };
    warnings: string[];
    insights: string[];
  };
  /** Legacy fields for backward compat */
  hotCategories: Array<{ category: string; reason: string; confidence: number }>;
  riskProducts: Array<{ productId: string; name: string; category: string; risk: string }>;
  recommendedActions: Array<{ priority: 'high' | 'medium' | 'low'; action: string; reason: string }>;
  trend7Days?: Array<{ date: string; revenue: number; dayName: string }>;
  topSelling?: Array<{ productId: string; name: string; category: string; sold: number; revenue: number }>;
  confidenceBand?: number;
}

export interface AIPredictionResult {
  forecast: ForecastData;
  businessInsights: Array<{ emoji: string; insight: string; category: 'revenue' | 'category' | 'product' | 'customer' | 'strategy' }>;
  promotionIdeas: Array<{ type: string; title: string; description: string; target: string }>;
  inventoryStrategy: Array<{ action: 'restock' | 'discount' | 'promote' | 'watch'; product: string; reason: string; urgency: 'now' | 'soon' | 'later' }>;
  marketingStrategy: string;
  rawAILog?: string;
}

// ─── Helper interfaces ───────────────────────────────────────────────────────

interface LeanOrder {
  _id: any;
  userId: any;
  items: Array<{ productId: any; quantity: number; total: number; price: number }>;
  subtotal: number;
  total: number;
  status: string;
  payment?: { status?: string };
  createdAt: Date;
  updatedAt: Date;
}

interface LeanProduct {
  _id: any;
  name: string;
  category: string;
  stock: number;
  price: number;
  updatedAt: Date;
}

interface LeanUser {
  _id: any;
  name: string;
  email: string;
  createdAt: Date;
}

// ─── Prediction Service ───────────────────────────────────────────────────────

@Injectable()
export class AIAdminPredictionService {
  private readonly logger = new Logger(AIAdminPredictionService.name);

  constructor(
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private readonly aiService: AIAdminService,
    private readonly forecastEngine: ForecastEngineService,
  ) {}

  // ─── Main entry point ──────────────────────────────────────────────────────

  async getPrediction(): Promise<AIPredictionResult> {
    const now = new Date();

    // 1. Fetch all raw data
    const [recentOrders, products, users] = await Promise.all([
      this.orderModel.find({ createdAt: { $gte: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) } }).lean<LeanOrder[]>(),
      this.productModel.find().lean<LeanProduct[]>(),
      this.userModel.find({ role: 'user' }).lean<LeanUser[]>(),
    ]);

    this.logger.log(`[PREDICTION] Raw data: orders=${recentOrders.length}, products=${products.length}, users=${users.length}`);

    // 2. Compute all analytics sections
    const revenue = this.computeRevenueAnalytics(recentOrders, now);
    const orders = this.computeOrderAnalytics(recentOrders, now);
    const categories = this.computeCategoryAnalytics(recentOrders, products, now);
    const products_ = this.computeProductAnalytics(recentOrders, products, now);
    const customers = this.computeCustomerAnalytics(recentOrders, users, now);

    // 3. Run Smart Forecast Engine
    const smartForecast = this.forecastEngine.runForecast(revenue, orders, products_);

    // 4. Build ForecastData for API response
    const forecast = this.buildForecastData(smartForecast, categories, products_, revenue);

    // 5. Get AI analysis with new context
    const context = this.buildContext(revenue, orders, categories, products_, customers, forecast);
    let aiResult = this.buildFallbackResult(forecast, categories, products_, orders);
    let rawAILog = '';

    try {
      const aiResponse = await this.aiService.generateSalesPrediction(context);
      rawAILog = typeof aiResponse === 'string' ? aiResponse : JSON.stringify(aiResponse);
      aiResult = this.parseAIResponse(aiResponse, forecast, categories, products_);
      this.logger.log(`[PREDICTION] AI analysis generated successfully`);
    } catch (err) {
      this.logger.warn(`[PREDICTION] AI analysis failed (non-fatal): ${err instanceof Error ? err.message : String(err)}`);
    }

    const result: AIPredictionResult = {
      forecast,
      businessInsights: aiResult.businessInsights,
      promotionIdeas: aiResult.promotionIdeas,
      inventoryStrategy: aiResult.inventoryStrategy,
      marketingStrategy: aiResult.marketingStrategy,
      rawAILog,
    };

    // ─── DEBUG: Log full response ─────────────────────────────────────────────
    this.logger.log(`[PREDICTION] FULL RESPONSE:\n${JSON.stringify({
      forecast: {
        smartForecast: result.forecast.smartForecast,
        anomalies: result.forecast.anomalies,
        seasonality: result.forecast.seasonality,
        riskAnalysis: result.forecast.riskAnalysis,
        forecastExplanation: result.forecast.forecastExplanation,
        trendAnalysis: result.forecast.trendAnalysis,
      },
      businessInsights: result.businessInsights,
    }, null, 2)}`);

    return result;
  }

  /**
   * Build ForecastData from SmartForecast result.
   */
  private buildForecastData(
    smart: ReturnType<ForecastEngineService['runForecast']>,
    categories: CategoryAnalytics,
    products: ProductAnalytics,
    revenue: RevenueAnalytics,
  ): ForecastData {
    // SmartForecast has properties directly (not nested under smartForecast)
    const sf = smart;

    // Hot categories from categories analytics
    const hotCategories = categories.byRevenue
      .filter((c) => !!c.category && c.category.trim() !== '')
      .slice(0, 3)
      .map((c) => ({
        category: c.category,
        reason: c.growthPct > 0 ? `Tăng ${c.growthPct}% so tuần trước` : `Top doanh thu với ${(c.revenue / revenue.weekCurrent * 100).toFixed(0)}% tổng doanh thu`,
        confidence: Math.min(90, 50 + c.growthPct * 2),
      }));

    // Risk products from risk analysis
    const riskProducts = [
      ...products.outOfStock.slice(0, 3).map((p) => ({
        productId: p.productId, name: p.name, category: p.category, risk: 'Hết hàng',
      })),
      ...products.lowStock.slice(0, 3).map((p) => ({
        productId: p.productId, name: p.name, category: p.category, risk: `Chỉ còn ${p.stock} cái`,
      })),
    ];

    // Recommended actions from risk + trend
    const recommendedActions = this.buildRecommendedActions(sf, categories, products);

    return {
      smartForecast: {
        predictedRevenue: sf.predictedRevenue,
        confidenceScore: sf.confidenceScore,
        revenueTrend: sf.revenueTrend,
        wmaForecast: sf.wmaForecast,
        ewmaForecast: sf.ewmaForecast,
        seasonalityAdjusted: sf.seasonalityAdjusted,
        finalForecast: sf.finalForecast,
        confidenceBand: sf.predictedRevenue.confidenceBand,
      },
      anomalies: sf.anomalies.map(a => ({
        type: a.type,
        dayIndex: a.dayIndex,
        value: a.value,
        description: a.description,
        severity: a.severity,
      })),
      seasonality: {
        seasonalityScore: sf.seasonality.seasonalityScore,
        todayMultiplier: sf.seasonality.todayMultiplier,
        hasWeekendBoost: sf.seasonality.hasWeekendBoost,
        hasMondayDip: sf.seasonality.hasMondayDip,
        insights: sf.seasonality.insights,
      },
      riskAnalysis: {
        inventoryRiskScore: sf.riskAnalysis.inventoryRiskScore,
        businessRiskScore: sf.riskAnalysis.businessRiskScore,
        totalRevenueAtRisk: sf.riskAnalysis.totalRevenueAtRisk,
        alerts: sf.riskAnalysis.alerts.map(a => ({
          level: a.level,
          message: a.message,
          affectedProducts: a.affectedProducts,
        })),
      },
      forecastExplanation: sf.explanation,
      trendAnalysis: {
        combinedScore: sf.trendAnalysis.combinedScore,
        weeklyDirection: sf.trendAnalysis.weekly.direction,
        weeklyClampedGrowthPct: sf.trendAnalysis.weekly.clampedGrowthPct,
        weeklyStability: sf.trendAnalysis.weekly.stability,
        weekly: sf.trendAnalysis.weekly,
        monthly: sf.trendAnalysis.monthly,
        warnings: sf.trendAnalysis.warnings,
        insights: sf.trendAnalysis.insights,
      },
      hotCategories,
      riskProducts,
      recommendedActions,
      trend7Days: revenue.trend7Days,
      topSelling: products.topSelling.slice(0, 5),
      confidenceBand: sf.predictedRevenue.confidenceBand,
    };
  }

  /**
   * Build recommended actions from smart forecast results.
   */
  private buildRecommendedActions(
    sf: ReturnType<ForecastEngineService['runForecast']>,
    categories: CategoryAnalytics,
    products: ProductAnalytics,
  ): Array<{ priority: 'high' | 'medium' | 'low'; action: string; reason: string }> {
    const actions: Array<{ priority: 'high' | 'medium' | 'low'; action: string; reason: string }> = [];

    // From trend
    if (sf.trendAnalysis.weekly.direction === 'up') {
      actions.push({
        priority: 'high',
        action: 'Tăng inventory cho các sản phẩm bán chạy',
        reason: `Doanh thu tăng ${sf.trendAnalysis.weekly.clampedGrowthPct}% — cần chuẩn bị đủ hàng`,
      });
    } else if (sf.trendAnalysis.weekly.direction === 'down') {
      actions.push({
        priority: 'high',
        action: 'Chạy chương trình khuyến mãi để kích cầu',
        reason: `Doanh thu giảm ${Math.abs(sf.trendAnalysis.weekly.clampedGrowthPct)}% — cần hành động`,
      });
    }

    // From risk alerts
    for (const alert of sf.riskAnalysis.alerts) {
      if (alert.level === 'critical') {
        actions.push({
          priority: 'high',
          action: alert.message.split('—')[0].trim(),
          reason: alert.message,
        });
      }
    }

    // From seasonality
    if (sf.seasonality.hasWeekendBoost) {
      actions.push({
        priority: 'medium',
        action: 'Tăng marketing cuối tuần',
        reason: 'Cuối tuần doanh thu cao hơn — tận dụng peak days',
      });
    }

    // From category
    if (categories.fastestDeclining) {
      actions.push({
        priority: 'medium',
        action: `Xem xét khuyến mãi cho danh mục ${categories.fastestDeclining.category}`,
        reason: `Danh mục giảm ${categories.fastestDeclining.declinePct}%`,
      });
    }

    // From anomaly
    if (sf.anomalies.some(a => a.type === 'spike')) {
      actions.push({
        priority: 'medium',
        action: 'Phân tích spike để lặp lại thành công',
        reason: 'Phát hiện spike bất thường — tìm hiểu nguyên nhân để áp dụng lại',
      });
    }

    // Generic
    if (actions.length === 0) {
      actions.push({
        priority: 'low',
        action: 'Tối ưu giờ cao điểm',
        reason: 'Tập trung marketing vào giờ có nhiều đơn hàng nhất',
      });
    }

    return actions.slice(0, 5);
  }

  // ─── Revenue Analytics ─────────────────────────────────────────────────────

  private computeRevenueAnalytics(orders: LeanOrder[], now: Date): RevenueAnalytics {
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const startOfWeek = this.getStartOfWeek(now);
    const startOfLastWeek = new Date(startOfWeek.getTime() - 7 * 24 * 60 * 60 * 1000);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const revenueOrders = orders.filter((o) => isRevenueOrder(o));

    const today = revenueOrders.filter((o) => new Date(o.createdAt) >= startOfToday).reduce((s, o) => s + (o.total || 0), 0);
    const yesterday = revenueOrders.filter((o) => {
      const t = new Date(o.createdAt);
      return t >= startOfYesterday && t < startOfToday;
    }).reduce((s, o) => s + (o.total || 0), 0);

    // Last month revenue (orders from previous month, within the 30-day window)
    const monthRevenueOrders = revenueOrders.filter((o) => new Date(o.createdAt) < startOfMonth);
    const monthCurrent = revenueOrders.filter((o) => new Date(o.createdAt) >= startOfMonth).reduce((s, o) => s + (o.total || 0), 0);
    const monthLast = monthRevenueOrders.reduce((s, o) => s + (o.total || 0), 0);

    const weekCurrent = revenueOrders.filter((o) => new Date(o.createdAt) >= startOfWeek).reduce((s, o) => s + (o.total || 0), 0);
    const weekLast = revenueOrders.filter((o) => {
      const t = new Date(o.createdAt);
      return t >= startOfLastWeek && t < startOfWeek;
    }).reduce((s, o) => s + (o.total || 0), 0);

    const growthWeekPct = weekLast > 0 ? Math.round(((weekCurrent - weekLast) / weekLast) * 100) : 0;
    const growthMonthPct = monthLast > 0 ? Math.round(((monthCurrent - monthLast) / monthLast) * 100) : 0;

    // Trend 7 days
    const trend7Days: Array<{ date: string; revenue: number; dayName: string }> = [];
    const dayNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      const dayEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
      const rev = revenueOrders.filter((o) => {
        const t = new Date(o.createdAt);
        return t >= dayStart && t < dayEnd;
      }).reduce((s, o) => s + (o.total || 0), 0);
      trend7Days.push({ date: `${d.getDate()}/${d.getMonth() + 1}`, revenue: rev, dayName: dayNames[d.getDay()] });
    }

    // Trend 30 days
    const trend30Days: Array<{ date: string; revenue: number }> = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      const dayEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
      const rev = revenueOrders.filter((o) => {
        const t = new Date(o.createdAt);
        return t >= dayStart && t < dayEnd;
      }).reduce((s, o) => s + (o.total || 0), 0);
      trend30Days.push({ date: `${d.getDate()}/${d.getMonth() + 1}`, revenue: rev });
    }

    const avgDailyRevenue = revenueOrders.length > 0 ? Math.round(monthCurrent / 30) : 0;

    this.logger.log(`[REVENUE] today=${today}, week=${weekCurrent}, month=${monthCurrent}, growthWeek=${growthWeekPct}%, growthMonth=${growthMonthPct}%`);

    return {
      today, yesterday, weekCurrent, weekLast, monthCurrent, monthLast,
      growthWeekPct, growthMonthPct,
      trend7Days, trend30Days, avgDailyRevenue,
    };
  }

  // ─── Order Analytics ─────────────────────────────────────────────────────

  private computeOrderAnalytics(recentOrders: LeanOrder[], now: Date): OrderAnalytics {
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = this.getStartOfWeek(now);

    const revenueOrders = recentOrders.filter((o) => isRevenueOrder(o));
    const todayOrders = revenueOrders.filter((o) => new Date(o.createdAt) >= startOfToday).length;
    const weekOrders = revenueOrders.filter((o) => new Date(o.createdAt) >= startOfWeek).length;

    const statusCounts: Record<string, number> = {};
    for (const o of recentOrders) {
      statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
    }

    const completed = statusCounts['completed'] || 0;
    const cancelled = statusCounts['cancelled'] || 0;
    const paid = statusCounts['paid'] || 0;
    const pending = statusCounts['pending'] || 0;
    const shipping = statusCounts['shipping'] || 0;
    const total = recentOrders.length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    const avgOrderValue = weekOrders > 0 ? Math.round(revenueOrders.filter((o) => new Date(o.createdAt) >= startOfWeek).reduce((s, o) => s + (o.total || 0), 0) / weekOrders) : 0;

    this.logger.log(`[ORDERS] total=${total}, completed=${completed}, cancelled=${cancelled}, weekOrders=${weekOrders}`);

    return { total, completed, cancelled, paid, pending, shipping, completionRate, avgOrderValue, ordersToday: todayOrders, ordersWeek: weekOrders };
  }

  // ─── Category Analytics ───────────────────────────────────────────────────

  private computeCategoryAnalytics(orders: LeanOrder[], products: LeanProduct[], now: Date): CategoryAnalytics {
    const startOfWeek = this.getStartOfWeek(now);
    const startOfLastWeek = new Date(startOfWeek.getTime() - 7 * 24 * 60 * 60 * 1000);

    // Build product map for safe lookups
    const productMap = createProductMap(products as LeanProductMap[]);

    // Revenue orders by week
    const weekOrders = orders.filter((o) => isRevenueOrder(o) && new Date(o.createdAt) >= startOfWeek);
    const lastWeekOrders = orders.filter((o) => isRevenueOrder(o) && new Date(o.createdAt) >= startOfLastWeek && new Date(o.createdAt) < startOfWeek);

    const catRevenue: Record<string, number> = {};
    const catOrders: Record<string, number> = {};
    const catVolume: Record<string, number> = {};
    const lastCatRevenue: Record<string, number> = {};

    for (const o of weekOrders) {
      for (const item of o.items || []) {
        const { _id: pid, category } = safeGetProductInfo(item, productMap);
        if (!pid) continue;
        catRevenue[category] = (catRevenue[category] || 0) + (item.total || 0);
        catOrders[category] = (catOrders[category] || 0) + 1;
        catVolume[category] = (catVolume[category] || 0) + (item.quantity || 0);
      }
    }

    for (const o of lastWeekOrders) {
      for (const item of o.items || []) {
        const { _id: pid, category } = safeGetProductInfo(item, productMap);
        if (!pid) continue;
        lastCatRevenue[category] = (lastCatRevenue[category] || 0) + (item.total || 0);
      }
    }

    const byRevenue = Object.entries(catRevenue)
      .map(([category, revenue]) => {
        const lastRev = lastCatRevenue[category] || 0;
        const growthPct = lastRev > 0 ? Math.round(((revenue - lastRev) / lastRev) * 100) : 0;
        return { category, revenue, orders: catOrders[category] || 0, growthPct };
      })
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);

    this.logger.log(`[CATEGORIES] byRevenue:\n${JSON.stringify(byRevenue, null, 2)}`);

    const byVolume = Object.entries(catVolume)
      .map(([category, sold]) => ({ category, sold, orders: catOrders[category] || 0 }))
      .sort((a, b) => b.sold - a.sold)
      .slice(0, 5);

    const growing = byRevenue.filter((c) => c.growthPct > 0).sort((a, b) => b.growthPct - a.growthPct);
    const declining = byRevenue.filter((c) => c.growthPct < 0).sort((a, b) => a.growthPct - b.growthPct);

    this.logger.log(`[CATEGORIES] top=${byRevenue.slice(0, 3).map((c) => `${c.category}(${c.revenue})`).join(', ')}`);

    return {
      byRevenue,
      byVolume,
      fastestGrowing: growing[0] ? { category: growing[0].category, growthPct: growing[0].growthPct } : null,
      fastestDeclining: declining[0] ? { category: declining[0].category, declinePct: Math.abs(declining[0].growthPct) } : null,
    };
  }

  // ─── Product Analytics ─────────────────────────────────────────────────────

  private computeProductAnalytics(orders: LeanOrder[], products: LeanProduct[], now: Date): ProductAnalytics {
    const startOfWeek = this.getStartOfWeek(now);
    const startOfLastWeek = new Date(startOfWeek.getTime() - 7 * 24 * 60 * 60 * 1000);

    // Build product map with normalized string keys — no more ObjectId mismatch
    const productMap = createProductMap(products as LeanProductMap[]);
    this.logger.log(`[PRODUCTS] productMap size=${productMap.size}, keys=${Array.from(productMap.keys()).slice(0, 3).join(',')}`);

    const weekOrders = orders.filter((o) => isRevenueOrder(o) && new Date(o.createdAt) >= startOfWeek);
    const lastWeekOrders = orders.filter((o) => isRevenueOrder(o) && new Date(o.createdAt) >= startOfLastWeek && new Date(o.createdAt) < startOfWeek);

    const productSold: Record<string, { name: string; category: string; sold: number; revenue: number }> = {};
    const lastProductSold: Record<string, number> = {};

    for (const o of weekOrders) {
      for (const item of o.items || []) {
        const { _id, name, category } = safeGetProductInfo(item, productMap);
        if (!_id) continue;
        if (!productSold[_id]) productSold[_id] = { name, category, sold: 0, revenue: 0 };
        productSold[_id].sold += item.quantity || 0;
        productSold[_id].revenue += item.total || 0;
      }
    }

    for (const o of lastWeekOrders) {
      for (const item of o.items || []) {
        const { _id } = safeGetProductInfo(item, productMap);
        if (!_id) continue;
        lastProductSold[_id] = (lastProductSold[_id] || 0) + (item.quantity || 0);
      }
    }

    const topSelling = Object.entries(productSold)
      .map(([pid, data]) => {
        // name from aggregation OR productMap fallback
        const finalName = data.name || productMap.get(pid)?.name || '';
        if (!finalName) {
          this.logger.warn(`[PRODUCTS] UNKNOWN_PRODUCT pid=${pid} — no name found in populate or productMap`);
        }
        return {
          productId: pid,
          name: finalName || 'Sản phẩm đã xóa',
          category: data.category || productMap.get(pid)?.category || '',
          sold: data.sold,
          revenue: data.revenue,
        };
      })
      .filter((p) => p.sold > 0)
      .sort((a, b) => b.sold - a.sold)
      .slice(0, 10);

    const fastGrowing = Object.entries(productSold)
      .map(([pid, data]) => {
        const finalName = data.name || productMap.get(pid)?.name || '';
        if (!finalName) return null;
        const lastSold = lastProductSold[pid] || 0;
        const growthPct = lastSold > 0 ? Math.round(((data.sold - lastSold) / lastSold) * 100) : (data.sold > 0 ? 100 : 0);
        return {
          productId: pid,
          name: finalName,
          category: data.category || productMap.get(pid)?.category || '',
          growthPct,
        };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null && p.growthPct > 20)
      .sort((a, b) => b.growthPct - a.growthPct)
      .slice(0, 5);

    const lowStock = products
      .filter((p) => p.stock > 0 && p.stock < 5)
      .map((p) => ({ productId: p._id.toString(), name: p.name, category: p.category, stock: p.stock }));

    const outOfStock = products
      .filter((p) => p.stock <= 0)
      .map((p) => ({ productId: p._id.toString(), name: p.name, category: p.category }));

    this.logger.log(`[PRODUCTS] topSelling:\n${JSON.stringify(topSelling.slice(0, 5), null, 2)}`);
    this.logger.log(`[PRODUCTS] lowStock=${lowStock.length}, outOfStock=${outOfStock.length}`);

    return { topSelling, lowStock, outOfStock, fastGrowing };
  }

  // ─── Customer Analytics ───────────────────────────────────────────────────

  private computeCustomerAnalytics(orders: LeanOrder[], users: LeanUser[], now: Date): CustomerAnalytics {
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const startOfWeek = this.getStartOfWeek(now);

    const revenueOrders = orders.filter((o) => isRevenueOrder(o));
    const weekRevenueOrders = revenueOrders.filter((o) => new Date(o.createdAt) >= startOfWeek);

    const newToday = users.filter((u) => u.createdAt && new Date(u.createdAt) >= startOfToday).length;
    const newThisWeek = users.filter((u) => u.createdAt && new Date(u.createdAt) >= startOfWeek).length;

    // Peak hours
    const hourCounts: Record<number, number> = {};
    for (const o of revenueOrders) {
      const hour = new Date(o.createdAt).getHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    }
    const peakHours = Object.entries(hourCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([h, c]) => ({ hour: parseInt(h), count: c }));

    // Returning customers
    const userOrderCount: Record<string, number> = {};
    const userSpent: Record<string, number> = {};
    for (const o of revenueOrders) {
      const uid = o.userId?._id?.toString() || o.userId?.toString();
      if (!uid) continue;
      userOrderCount[uid] = (userOrderCount[uid] || 0) + 1;
      userSpent[uid] = (userSpent[uid] || 0) + (o.total || 0);
    }
    const topReturning = Object.entries(userOrderCount)
      .filter(([, count]) => count >= 2)
      .map(([uid, count]) => ({ userId: uid, orderCount: count, totalSpent: userSpent[uid] || 0 }))
      .sort((a, b) => b.orderCount - a.orderCount)
      .slice(0, 5);

    const totalRevenue = weekRevenueOrders.reduce((s, o) => s + (o.total || 0), 0);
    const avgOrderValue = weekRevenueOrders.length > 0 ? Math.round(totalRevenue / weekRevenueOrders.length) : 0;

    this.logger.log(`[CUSTOMERS] total=${users.length}, newThisWeek=${newThisWeek}, peakHour=${peakHours[0]?.hour}:00`);

    return {
      total: users.length,
      newThisWeek,
      newToday,
      avgOrderValue,
      peakHours,
      topReturning,
    };
  }

  // ─── Build context for AI ─────────────────────────────────────────────────

  private buildContext(
    revenue: RevenueAnalytics,
    orders: OrderAnalytics,
    categories: CategoryAnalytics,
    products: ProductAnalytics,
    customers: CustomerAnalytics,
    forecast: ForecastData,
  ): string {
    const sf = forecast.smartForecast;
    const peakHourLabels = customers.peakHours.slice(0, 3).map((h) => `${h.hour}:00 (${h.count} đơn)`).join(', ');
    const hotCatLabels = forecast.hotCategories.map((c) => `${c.category} (tin cậy: ${c.confidence}%)`).join(', ');
    const riskLabels = forecast.riskProducts.map((p) => `${p.name} - ${p.risk}`).join(', ');

    return `
=== BÁO CÁO KINH DOANH TUẦN NÀY ===

[DOANH THU]
- Hôm nay: ${revenue.today.toLocaleString('vi-VN')}đ
- Tuần này: ${revenue.weekCurrent.toLocaleString('vi-VN')}đ
- Tuần trước: ${revenue.weekLast.toLocaleString('vi-VN')}đ
- Tăng trưởng tuần: ${revenue.growthWeekPct}%
- Tháng này: ${revenue.monthCurrent.toLocaleString('vi-VN')}đ
- Trung bình/ngày: ${revenue.avgDailyRevenue.toLocaleString('vi-VN')}đ
- Xu hướng: ${sf.revenueTrend === 'up' ? '📈 TĂNG' : sf.revenueTrend === 'down' ? '📉 GIẢM' : '➡️ ỔN ĐỊNH'}

[SMART FORECAST]
- WMA forecast: ${sf.wmaForecast.toLocaleString('vi-VN')}đ
- EWMA forecast: ${sf.ewmaForecast.toLocaleString('vi-VN')}đ
- Seasonality adjusted: ${sf.seasonalityAdjusted.toLocaleString('vi-VN')}đ
- Final forecast: ${sf.finalForecast.toLocaleString('vi-VN')}đ
- Confidence: ${sf.confidenceScore}%
- Trend direction: ${forecast.trendAnalysis.weeklyDirection}
- Growth (clamped): ${forecast.trendAnalysis.weeklyClampedGrowthPct}%

[ĐƠN HÀNG]
- Tổng đơn: ${orders.total} | Hoàn thành: ${orders.completed} | Hủy: ${orders.cancelled}
- Đơn tuần này: ${orders.ordersWeek} | Đơn hôm nay: ${orders.ordersToday}
- Giá trị TB: ${orders.avgOrderValue.toLocaleString('vi-VN')}đ

[DANH MỤC TOP]
${categories.byRevenue.slice(0, 5).map((c, i) => `${i + 1}. ${c.category} - ${c.revenue.toLocaleString('vi-VN')}đ (${c.orders} đơn) ${c.growthPct > 0 ? '+' : ''}${c.growthPct}%`).join('\n')}

[TĂNG TRƯỞNG]
- Tăng mạnh nhất: ${categories.fastestGrowing ? `${categories.fastestGrowing.category} (+${categories.fastestGrowing.growthPct}%)` : 'chưa có dữ liệu'}
- Giảm mạnh nhất: ${categories.fastestDeclining ? `${categories.fastestDeclining.category} (-${categories.fastestDeclining.declinePct}%)` : 'chưa có dữ liệu'}

[SẢN PHẨM BÁN CHẠY]
${products.topSelling.slice(0, 5).map((p, i) => `${i + 1}. ${p.name} - Bán: ${p.sold} cái - DT: ${p.revenue.toLocaleString('vi-VN')}đ`).join('\n')}

[CẢNH BÁO KHO]
${products.outOfStock.length > 0 ? `HẾT HÀNG: ${products.outOfStock.map((p) => p.name).join(', ')}` : 'Không có sản phẩm hết hàng'}
${products.lowStock.length > 0 ? `SẮP HẾT: ${products.lowStock.map((p) => `${p.name} (${p.stock})`).join(', ')}` : ''}

[KHÁCH HÀNG]
- Tổng: ${customers.total} | Mới tuần này: ${customers.newThisWeek}
- Giờ cao điểm: ${peakHourLabels || 'chưa có dữ liệu'}
- Giá trị TB: ${customers.avgOrderValue.toLocaleString('vi-VN')}đ

[DỰ ĐOÁN TUẦN SAU]
- Doanh thu dự kiến: ${sf.predictedRevenue.min.toLocaleString('vi-VN')}đ - ${sf.predictedRevenue.max.toLocaleString('vi-VN')}đ
- Độ tin cậy: ${sf.confidenceScore}%
- Data quality: ${forecast.forecastExplanation.dataQuality}
- Danh mục hot: ${hotCatLabels || 'chưa có dữ liệu'}
${forecast.riskAnalysis.alerts.length > 0 ? `\n[CẢNH BÁO RỦI RO]\n${forecast.riskAnalysis.alerts.map(a => `- [${a.level.toUpperCase()}] ${a.message}`).join('\n')}` : ''}

Hãy phân tích dữ liệu trên và đưa ra:
1. 3-5 insight kinh doanh cụ thể
2. Chiến lược khuyến mãi phù hợp
3. Chiến lược quản lý kho hàng
4. Chiến lược marketing cho tuần tới
5. Các cảnh báo rủi ro cần chú ý
`.trim();
  }

  // ─── Parse AI Response ────────────────────────────────────────────────────

  private parseAIResponse(
    response: any,
    forecast: ForecastData,
    categories: CategoryAnalytics,
    products: ProductAnalytics,
  ): Omit<AIPredictionResult, 'forecast' | 'rawAILog'> {
    const text = typeof response === 'string' ? response : JSON.stringify(response);

    const insights: AIPredictionResult['businessInsights'] = [];
    const promotions: AIPredictionResult['promotionIdeas'] = [];
    const inventory: AIPredictionResult['inventoryStrategy'] = [];

    // Parse insights from AI text
    const lines = text.split('\n').filter((l: string) => l.trim());
    let insightCategory: AIPredictionResult['businessInsights'][0]['category'] = 'revenue';

    for (const line of lines) {
      const content = line.replace(/^[^\w\s][\s]*/, '').trim();
      if (!content) continue;

      if (line.match(/^💡/)) insights.push({ emoji: '💡', insight: content, category: 'revenue' });
      else if (line.match(/^📈/)) { insights.push({ emoji: '📈', insight: content, category: 'revenue' }); insightCategory = 'category'; }
      else if (line.match(/^🛒/)) { insights.push({ emoji: '🛒', insight: content, category: 'product' }); insightCategory = 'product'; }
      else if (line.match(/^🎯/)) { insights.push({ emoji: '🎯', insight: content, category: 'strategy' }); insightCategory = 'strategy'; }
      else if (line.match(/^🔥/)) insights.push({ emoji: '🔥', insight: content, category: 'category' });
      else if (line.match(/^⚡/)) insights.push({ emoji: '⚡', insight: content, category: 'customer' });
      else if (line.match(/^🎁/) || line.match(/^💰/) || line.match(/^🏷️/)) {
        const promoMatch = content.match(/^(combo|voucher|flash.?sale|khuyến\.mãi)/i);
        if (promoMatch) promotions.push({ type: promoMatch[1], title: content.slice(0, 60), description: content, target: 'all' });
      } else if (line.match(/^📦/) || line.match(/^⚠️/)) {
        if (content.match(/nhập|thêm/i)) {
          inventory.push({ action: 'restock', product: content.slice(0, 40), reason: content, urgency: 'now' });
        } else if (content.match(/giảm giá|km/i)) {
          inventory.push({ action: 'discount', product: content.slice(0, 40), reason: content, urgency: 'soon' });
        }
      }

      // Fallback: add remaining lines as insights
      if (!line.match(/^[💡📈🛒🎯🔥⚡🎁💰🏷️📦⚠️]/) && content.length > 10 && insights.length < 10) {
        insights.push({ emoji: '💡', insight: content, category: insightCategory });
      }
    }

    // Add default insights if AI returned nothing useful
    if (insights.length === 0) {
      const trend = forecast.smartForecast.revenueTrend;
      if (trend === 'up') {
        insights.push({ emoji: '📈', insight: `Doanh thu tuần này tăng — dự đoán tuần sau: ${forecast.smartForecast.predictedRevenue.min.toLocaleString('vi-VN')}đ - ${forecast.smartForecast.predictedRevenue.max.toLocaleString('vi-VN')}đ. Nên duy trì đà tăng trưởng.`, category: 'revenue' });
      }
      if (products.outOfStock.length > 0) {
        insights.push({ emoji: '⚠️', insight: `${products.outOfStock.length} sản phẩm đang hết hàng — cần nhập gấp`, category: 'product' });
      }
      if (categories.fastestGrowing) {
        insights.push({ emoji: '🔥', insight: `Danh mục ${categories.fastestGrowing.category} tăng mạnh nhất tuần này — nên đẩy mạnh`, category: 'category' });
      }
    }

    // Default promotions if none
    if (promotions.length === 0) {
      promotions.push(
        { type: 'flash_sale', title: 'Flash Sale cuối tuần', description: 'Giảm 10-20% vào cuối tuần để tăng doanh thu', target: 'all' },
        { type: 'combo', title: 'Combo bữa ăn', description: 'Gói rau + thịt + gia vị để khuyến khích mua nhiều', target: 'meal_shoppers' },
        { type: 'voucher', title: 'Voucher cho khách quay lại', description: 'Giảm 5% cho đơn thứ 2 trở lên', target: 'returning_customers' },
      );
    }

    // Default inventory strategy
    for (const p of products.outOfStock.slice(0, 3)) {
      inventory.push({ action: 'restock', product: p.name, reason: 'Hết hàng', urgency: 'now' });
    }
    for (const p of products.lowStock.slice(0, 3)) {
      inventory.push({ action: 'restock', product: p.name, reason: `Sắp hết (${p.stock} cái)`, urgency: 'soon' });
    }

    return {
      businessInsights: insights.slice(0, 8),
      promotionIdeas: promotions.slice(0, 4),
      inventoryStrategy: inventory.slice(0, 8),
      marketingStrategy: forecast.smartForecast.revenueTrend === 'up'
        ? 'Tập trung vào giữ chân khách hiện tại, tăng AOV bằng combo deals'
        : forecast.smartForecast.revenueTrend === 'down'
        ? 'Chạy flash sale, tăng marketing, khuyến khích khách hàng mới'
        : 'Duy trì chất lượng dịch vụ, tối ưu sản phẩm bán chạy',
    };
  }

  // ─── Fallback result ─────────────────────────────────────────────────────

  private buildFallbackResult(
    forecast: ForecastData,
    categories: CategoryAnalytics,
    products: ProductAnalytics,
    orders: OrderAnalytics,
  ): Omit<AIPredictionResult, 'forecast' | 'rawAILog'> {
    const insights: AIPredictionResult['businessInsights'] = [];
    const sf = forecast.smartForecast;
    const trend = sf.revenueTrend;

    insights.push({
      emoji: trend === 'up' ? '📈' : trend === 'down' ? '📉' : '➡️',
      insight: trend === 'up'
        ? `Doanh thu tuần này ổn định. Dự đoán tuần sau: ${sf.predictedRevenue.min.toLocaleString('vi-VN')}đ - ${sf.predictedRevenue.max.toLocaleString('vi-VN')}đ.`
        : trend === 'down'
        ? `Doanh thu đang giảm. Cần hành động ngay: chạy khuyến mãi, tăng marketing.`
        : `Doanh thu ổn định. Duy trì và tối ưu chiến lược hiện tại.`,
      category: 'revenue',
    });

    if (categories.byRevenue[0]) {
      insights.push({
        emoji: '🔥',
        insight: `Danh mục "${categories.byRevenue[0].category}" dẫn đầu doanh thu với ${categories.byRevenue[0].revenue.toLocaleString('vi-VN')}đ.`,
        category: 'category',
      });
    }

    if (products.outOfStock.length > 0) {
      insights.push({
        emoji: '⚠️',
        insight: `${products.outOfStock.length} sản phẩm đang hết hàng: ${products.outOfStock.slice(0, 3).map((p) => p.name).join(', ')}.`,
        category: 'product',
      });
    }

    if (products.lowStock.length > 0) {
      insights.push({
        emoji: '📦',
        insight: `${products.lowStock.length} sản phẩm sắp hết. Cần nhập thêm: ${products.lowStock.slice(0, 3).map((p) => p.name).join(', ')}.`,
        category: 'product',
      });
    }

    if (categories.fastestGrowing) {
      insights.push({
        emoji: '📊',
        insight: `Danh mục "${categories.fastestGrowing.category}" tăng ${categories.fastestGrowing.growthPct}% — cơ hội vàng để đẩy mạnh.`,
        category: 'category',
      });
    }

    const inventory: AIPredictionResult['inventoryStrategy'] = [];
    for (const p of products.outOfStock.slice(0, 5)) {
      inventory.push({ action: 'restock', product: p.name, reason: 'Hết hàng', urgency: 'now' });
    }
    for (const p of products.lowStock.slice(0, 5)) {
      inventory.push({ action: 'restock', product: p.name, reason: `Còn ${p.stock} cái`, urgency: 'soon' });
    }

    return {
      businessInsights: insights,
      promotionIdeas: [
        { type: 'flash_sale', title: 'Flash Sale cuối tuần', description: 'Giảm 10-20% vào cuối tuần', target: 'all' },
        { type: 'combo', title: 'Combo bữa ăn', description: 'Gói rau + thịt + gia vị', target: 'meal_shoppers' },
      ],
      inventoryStrategy: inventory,
      marketingStrategy: trend === 'up'
        ? 'Tập trung giữ chân khách, tăng AOV bằng combo'
        : trend === 'down'
        ? 'Chạy khuyến mãi, tăng quảng cáo, thu hút khách mới'
        : 'Duy trì chất lượng, tối ưu sản phẩm bán chạy',
    };
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────

  private getStartOfWeek(date: Date): Date {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(d.getFullYear(), d.getMonth(), diff, 0, 0, 0, 0);
  }
}
