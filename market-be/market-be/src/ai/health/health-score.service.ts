/**
 * Health Score Service
 * AI-powered business health scoring with multi-dimensional analysis.
 *
 * Features:
 * - Composite health score (0-100) from revenue, orders, inventory, customers
 * - Trend direction and momentum analysis
 * - Risk identification and recommendations
 */

import { Injectable, Logger } from '@nestjs/common';
import type {
  RevenueAnalytics,
  OrderAnalytics,
  ProductAnalytics,
  CustomerAnalytics,
} from '../admin/ai-admin-prediction.service';

// ─── Interface ─────────────────────────────────────────────────────────────────

export interface HealthScore {
  overallScore: number; // 0-100
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  trend: 'improving' | 'stable' | 'declining';
  momentum: number; // -100 to +100

  revenueHealth: DimensionHealth;
  orderHealth: DimensionHealth;
  inventoryHealth: DimensionHealth;
  customerHealth: DimensionHealth;

  criticalIssues: HealthIssue[];
  warnings: HealthIssue[];
  recommendations: HealthRecommendation[];

  lastUpdated: Date;
}

export interface DimensionHealth {
  score: number; // 0-100
  weight: number; // contribution to overall
  status: 'healthy' | 'warning' | 'critical';
  metrics: Record<string, number>;
  trend: 'up' | 'down' | 'stable';
}

export interface HealthIssue {
  severity: 'critical' | 'warning';
  dimension: 'revenue' | 'orders' | 'inventory' | 'customers';
  title: string;
  description: string;
  impactScore: number; // how much it affects the overall score
}

export interface HealthRecommendation {
  priority: 'critical' | 'high' | 'medium' | 'low';
  dimension: 'revenue' | 'orders' | 'inventory' | 'customers';
  action: string;
  reason: string;
  expectedImpact: string;
}

// ─── Service ───────────────────────────────────────────────────────────────────

@Injectable()
export class HealthScoreService {
  private readonly logger = new Logger(HealthScoreService.name);

  /**
   * Compute overall business health score from all analytics dimensions.
   */
  computeHealthScore(
    revenue: RevenueAnalytics,
    orders: OrderAnalytics,
    products: ProductAnalytics,
    customers: CustomerAnalytics,
  ): HealthScore {
    const now = new Date();

    // Compute dimension scores
    const revenueHealth = this.computeRevenueHealth(revenue);
    const orderHealth = this.computeOrderHealth(orders);
    const inventoryHealth = this.computeInventoryHealth(products);
    const customerHealth = this.computeCustomerHealth(customers, orders);

    // Weights for overall score
    const weights = {
      revenue: 0.35,
      orders: 0.25,
      inventory: 0.20,
      customers: 0.20,
    };

    const overallScore = Math.round(
      revenueHealth.score * weights.revenue +
        orderHealth.score * weights.orders +
        inventoryHealth.score * weights.inventory +
        customerHealth.score * weights.customers,
    );

    // Trend direction
    const trend = this.determineTrend(revenueHealth.trend, orderHealth.trend, inventoryHealth.trend, customerHealth.trend);
    const momentum = this.computeMomentum(revenue, orders, products, customers);

    // Collect issues and recommendations
    const { criticalIssues, warnings } = this.collectIssues(
      revenueHealth,
      orderHealth,
      inventoryHealth,
      customerHealth,
    );
    const recommendations = this.generateRecommendations(
      criticalIssues,
      warnings,
      revenueHealth,
      orderHealth,
      inventoryHealth,
      customerHealth,
    );

    // Determine grade
    const grade = this.scoreToGrade(overallScore);

    this.logger.log(
      `[HEALTH] Overall=${overallScore} (${grade}), Trend=${trend}, Momentum=${momentum}, ` +
        `Revenue=${revenueHealth.score}, Orders=${orderHealth.score}, ` +
        `Inventory=${inventoryHealth.score}, Customers=${customerHealth.score}`,
    );

    return {
      overallScore,
      grade,
      trend,
      momentum,
      revenueHealth,
      orderHealth,
      inventoryHealth,
      customerHealth,
      criticalIssues,
      warnings,
      recommendations,
      lastUpdated: now,
    };
  }

  // ─── Revenue Health ─────────────────────────────────────────────────────────

  private computeRevenueHealth(revenue: RevenueAnalytics): DimensionHealth {
    const metrics: Record<string, number> = {};
    let score = 0;

    // Growth score (40% of revenue health)
    const growthPct = revenue.growthWeekPct;
    if (growthPct >= 20) metrics.growthScore = 100;
    else if (growthPct >= 10) metrics.growthScore = 80;
    else if (growthPct >= 0) metrics.growthScore = 60;
    else if (growthPct >= -10) metrics.growthScore = 40;
    else if (growthPct >= -30) metrics.growthScore = 20;
    else metrics.growthScore = 5;

    score += metrics.growthScore * 0.4;

    // Revenue level score (30% of revenue health)
    const avgDaily = revenue.avgDailyRevenue;
    if (avgDaily >= 10_000_000) metrics.revenueLevelScore = 100;
    else if (avgDaily >= 5_000_000) metrics.revenueLevelScore = 80;
    else if (avgDaily >= 2_000_000) metrics.revenueLevelScore = 60;
    else if (avgDaily >= 500_000) metrics.revenueLevelScore = 40;
    else metrics.revenueLevelScore = 20;

    score += metrics.revenueLevelScore * 0.3;

    // Stability score (30% of revenue health) — based on trend30Days variance
    const trend = revenue.trend30Days;
    if (trend.length >= 7) {
      const revenues = trend.map(d => d.revenue);
      const mean = revenues.reduce((a, b) => a + b, 0) / revenues.length;
      const variance = revenues.reduce((s, r) => s + Math.pow(r - mean, 2), 0) / revenues.length;
      const cv = mean > 0 ? Math.sqrt(variance) / mean : 1; // coefficient of variation
      if (cv < 0.2) metrics.stabilityScore = 100;
      else if (cv < 0.35) metrics.stabilityScore = 80;
      else if (cv < 0.5) metrics.stabilityScore = 60;
      else if (cv < 0.75) metrics.stabilityScore = 40;
      else metrics.stabilityScore = 20;
    } else {
      metrics.stabilityScore = 50;
    }

    score += metrics.stabilityScore * 0.3;

    // Trend
    const trendDirection: 'up' | 'down' | 'stable' =
      growthPct > 5 ? 'up' : growthPct < -5 ? 'down' : 'stable';

    // Status
    const status = score >= 70 ? 'healthy' : score >= 40 ? 'warning' : 'critical';

    return {
      score: Math.round(score),
      weight: 0.35,
      status,
      metrics,
      trend: trendDirection,
    };
  }

  // ─── Order Health ───────────────────────────────────────────────────────────

  private computeOrderHealth(orders: OrderAnalytics): DimensionHealth {
    const metrics: Record<string, number> = {};
    let score = 0;

    // Completion rate (40% of order health)
    const completionRate = orders.completionRate;
    metrics.completionRateScore = Math.round(completionRate);
    score += completionRate * 0.4;

    // Cancellation penalty (30% of order health)
    const cancelRate = orders.total > 0 ? (orders.cancelled / orders.total) * 100 : 0;
    if (cancelRate < 5) metrics.cancellationScore = 100;
    else if (cancelRate < 10) metrics.cancellationScore = 80;
    else if (cancelRate < 20) metrics.cancellationScore = 60;
    else if (cancelRate < 30) metrics.cancellationScore = 40;
    else metrics.cancellationScore = 10;

    score += metrics.cancellationScore * 0.3;

    // AOV score (30% of order health)
    const aov = orders.avgOrderValue;
    if (aov >= 500_000) metrics.aovScore = 100;
    else if (aov >= 300_000) metrics.aovScore = 80;
    else if (aov >= 150_000) metrics.aovScore = 60;
    else if (aov >= 80_000) metrics.aovScore = 40;
    else metrics.aovScore = 20;

    score += metrics.aovScore * 0.3;

    // Trend: based on week vs last week orders
    const orderTrend: 'up' | 'down' | 'stable' =
      orders.ordersWeek > orders.ordersToday * 5 ? 'up' :
      orders.ordersWeek < orders.ordersToday * 2 ? 'down' : 'stable';

    const status = score >= 70 ? 'healthy' : score >= 40 ? 'warning' : 'critical';

    return {
      score: Math.round(score),
      weight: 0.25,
      status,
      metrics,
      trend: orderTrend,
    };
  }

  // ─── Inventory Health ───────────────────────────────────────────────────────

  private computeInventoryHealth(products: ProductAnalytics): DimensionHealth {
    const metrics: Record<string, number> = {};
    let score = 0;

    // Out-of-stock penalty (50% of inventory health)
    const oosCount = products.outOfStock.length;
    if (oosCount === 0) metrics.oosScore = 100;
    else if (oosCount <= 2) metrics.oosScore = 70;
    else if (oosCount <= 5) metrics.oosScore = 40;
    else metrics.oosScore = 10;

    score += metrics.oosScore * 0.5;

    // Low-stock ratio (50% of inventory health)
    const totalProducts = products.topSelling.length + products.lowStock.length + products.outOfStock.length;
    const lowStockRatio = totalProducts > 0 ? products.lowStock.length / totalProducts : 0;
    if (lowStockRatio < 0.1) metrics.lowStockScore = 100;
    else if (lowStockRatio < 0.2) metrics.lowStockScore = 80;
    else if (lowStockRatio < 0.35) metrics.lowStockScore = 60;
    else if (lowStockRatio < 0.5) metrics.lowStockScore = 40;
    else metrics.lowStockScore = 20;

    score += metrics.lowStockScore * 0.5;

    const trend: 'up' | 'down' | 'stable' = oosCount === 0 && products.lowStock.length < 3 ? 'stable' : 'down';
    const status = score >= 70 ? 'healthy' : score >= 40 ? 'warning' : 'critical';

    return {
      score: Math.round(score),
      weight: 0.20,
      status,
      metrics,
      trend,
    };
  }

  // ─── Customer Health ────────────────────────────────────────────────────────

  private computeCustomerHealth(customers: CustomerAnalytics, _orders: OrderAnalytics): DimensionHealth {
    const metrics: Record<string, number> = {};
    let score = 0;

    // Customer retention score (50% of customer health)
    const returningCount = customers.topReturning.length;
    const newThisWeek = customers.newThisWeek;
    if (customers.total === 0) {
      metrics.retentionScore = 50;
    } else {
      const retentionRatio = returningCount / customers.total;
      if (retentionRatio >= 0.3) metrics.retentionScore = 100;
      else if (retentionRatio >= 0.2) metrics.retentionScore = 80;
      else if (retentionRatio >= 0.1) metrics.retentionScore = 60;
      else if (retentionRatio >= 0.05) metrics.retentionScore = 40;
      else metrics.retentionScore = 20;
    }

    score += metrics.retentionScore * 0.5;

    // Acquisition score (30% of customer health)
    if (newThisWeek >= 10) metrics.acquisitionScore = 100;
    else if (newThisWeek >= 5) metrics.acquisitionScore = 80;
    else if (newThisWeek >= 2) metrics.acquisitionScore = 60;
    else if (newThisWeek >= 1) metrics.acquisitionScore = 40;
    else metrics.acquisitionScore = 20;

    score += metrics.acquisitionScore * 0.3;

    // Engagement score (20% of customer health) — based on peak hours presence
    const peakEngagement = customers.peakHours.length > 0 ? 1 : 0;
    metrics.engagementScore = peakEngagement * 100;
    score += metrics.engagementScore * 0.2;

    const trend: 'up' | 'down' | 'stable' = newThisWeek >= 3 ? 'up' : newThisWeek === 0 ? 'down' : 'stable';
    const status = score >= 70 ? 'healthy' : score >= 40 ? 'warning' : 'critical';

    return {
      score: Math.round(score),
      weight: 0.20,
      status,
      metrics,
      trend,
    };
  }

  // ─── Trend & Momentum ───────────────────────────────────────────────────────

  private determineTrend(
    r: 'up' | 'down' | 'stable',
    o: 'up' | 'down' | 'stable',
    i: 'up' | 'down' | 'stable',
    c: 'up' | 'down' | 'stable',
  ): 'improving' | 'stable' | 'declining' {
    const trends = [r, o, i, c];
    const ups = trends.filter(t => t === 'up').length;
    const downs = trends.filter(t => t === 'down').length;
    if (ups >= 3) return 'improving';
    if (downs >= 3) return 'declining';
    if (ups >= 2) return 'improving';
    if (downs >= 2) return 'declining';
    return 'stable';
  }

  private computeMomentum(
    revenue: RevenueAnalytics,
    orders: OrderAnalytics,
    products: ProductAnalytics,
    customers: CustomerAnalytics,
  ): number {
    let momentum = 0;

    // Revenue momentum (40%)
    momentum += revenue.growthWeekPct * 0.4;

    // Order momentum (30%)
    const orderGrowth = revenue.weekCurrent > 0
      ? ((orders.ordersWeek - orders.ordersToday) / Math.max(orders.ordersToday, 1)) * 100
      : 0;
    momentum += orderGrowth * 0.3;

    // Inventory momentum (15%) — lower stock = worse momentum
    const inventoryScore = products.outOfStock.length === 0 ? 10 : -products.outOfStock.length * 5;
    momentum += inventoryScore * 0.15;

    // Customer momentum (15%) — new customers = positive momentum
    momentum += Math.min(20, customers.newThisWeek * 2) * 0.15;

    return Math.max(-100, Math.min(100, Math.round(momentum)));
  }

  // ─── Issues & Recommendations ────────────────────────────────────────────────

  private collectIssues(
    r: DimensionHealth,
    o: DimensionHealth,
    i: DimensionHealth,
    c: DimensionHealth,
  ): { criticalIssues: HealthIssue[]; warnings: HealthIssue[] } {
    const criticalIssues: HealthIssue[] = [];
    const warnings: HealthIssue[] = [];

    // Revenue issues
    if (r.status === 'critical') {
      criticalIssues.push({
        severity: 'critical',
        dimension: 'revenue',
        title: 'Doanh thu ở mức nguy hiểm',
        description: `Điểm sức khỏe doanh thu: ${r.score}/100. Cần hành động khẩn cấp.`,
        impactScore: 40,
      });
    } else if (r.status === 'warning') {
      warnings.push({
        severity: 'warning',
        dimension: 'revenue',
        title: 'Doanh thu suy giảm',
        description: `Điểm sức khỏe doanh thu: ${r.score}/100. Cần theo dõi sát.`,
        impactScore: 20,
      });
    }

    // Order issues
    if (o.metrics.cancellationScore && o.metrics.cancellationScore < 40) {
      criticalIssues.push({
        severity: 'critical',
        dimension: 'orders',
        title: 'Tỷ lệ hủy đơn cao bất thường',
        description: `Tỷ lệ hủy đơn cao ảnh hưởng nghiêm trọng đến doanh thu.`,
        impactScore: 30,
      });
    }

    // Inventory issues
    if (i.metrics.oosScore !== undefined && i.metrics.oosScore < 50) {
      criticalIssues.push({
        severity: 'critical',
        dimension: 'inventory',
        title: 'Sản phẩm đang hết hàng',
        description: 'Sản phẩm hết hàng trực tiếp ảnh hưởng đến doanh thu.',
        impactScore: 35,
      });
    }

    // Customer issues
    if (c.metrics.retentionScore !== undefined && c.metrics.retentionScore < 40) {
      warnings.push({
        severity: 'warning',
        dimension: 'customers',
        title: 'Tỷ lệ khách quay lại thấp',
        description: 'Cần cải thiện chiến lược giữ chân khách hàng.',
        impactScore: 15,
      });
    }

    return { criticalIssues, warnings };
  }

  private generateRecommendations(
    criticalIssues: HealthIssue[],
    warnings: HealthIssue[],
    r: DimensionHealth,
    o: DimensionHealth,
    i: DimensionHealth,
    c: DimensionHealth,
  ): HealthRecommendation[] {
    const recommendations: HealthRecommendation[] = [];

    // From critical issues
    for (const issue of criticalIssues) {
      recommendations.push({
        priority: 'critical',
        dimension: issue.dimension,
        action: this.getActionForDimension(issue.dimension, 'critical'),
        reason: issue.description,
        expectedImpact: `Cải thiện điểm sức khỏe ${issue.dimension} lên 20-40 điểm`,
      });
    }

    // From dimension health
    if (r.status === 'warning' || r.trend === 'down') {
      recommendations.push({
        priority: 'high',
        dimension: 'revenue',
        action: 'Chạy chương trình khuyến mãi hoặc flash sale để kích cầu',
        reason: `Doanh thu tuần này ${r.trend === 'down' ? 'đang giảm' : 'ở mức thấp'}`,
        expectedImpact: 'Tăng doanh thu 10-30%',
      });
    }

    if (i.status !== 'healthy') {
      recommendations.push({
        priority: i.status === 'critical' ? 'critical' : 'high',
        dimension: 'inventory',
        action: 'Nhập hàng ngay cho các sản phẩm hết hàng và sắp hết',
        reason: `${i.metrics.oosScore !== undefined && i.metrics.oosScore < 50 ? 'Có sản phẩm đang hết hàng' : 'Tồn kho thấp'}`,
        expectedImpact: 'Ngăn chặn mất doanh thu từ sản phẩm hết hàng',
      });
    }

    if (c.metrics.retentionScore !== undefined && c.metrics.retentionScore < 70) {
      recommendations.push({
        priority: 'medium',
        dimension: 'customers',
        action: 'Triển khai chiến dịch win-back cho khách hàng cũ',
        reason: 'Tỷ lệ khách quay lại chưa cao',
        expectedImpact: 'Tăng tỷ lệ giữ chân khách 5-15%',
      });
    }

    if (o.metrics.completionRateScore !== undefined && o.metrics.completionRateScore < 70) {
      recommendations.push({
        priority: 'high',
        dimension: 'orders',
        action: 'Phân tích và giảm tỷ lệ hủy đơn — cải thiện mô tả sản phẩm và giao hàng',
        reason: `Tỷ lệ hoàn thành đơn hàng chỉ ${o.metrics.completionRateScore}%`,
        expectedImpact: 'Tăng tỷ lệ hoàn thành lên 80%+',
      });
    }

    // If everything is healthy
    if (recommendations.length === 0) {
      recommendations.push({
        priority: 'low',
        dimension: 'revenue',
        action: 'Duy trì hiệu suất hiện tại và tối ưu hóa chi phí vận hành',
        reason: 'Tất cả các chỉ số đều ở mức tốt',
        expectedImpact: 'Ổn định tăng trưởng',
      });
    }

    return recommendations.slice(0, 8);
  }

  private getActionForDimension(dimension: string, severity: string): string {
    const actions: Record<string, Record<string, string>> = {
      revenue: { critical: 'Chạy khuyến mãi khẩn cấp, giảm giá 15-30%', high: 'Phân tích nguyên nhân, chạy flash sale', medium: 'Tăng marketing, cải thiện sản phẩm', low: 'Duy trì chiến lược hiện tại' },
      orders: { critical: 'Giảm tỷ lệ hủy đơn — cải thiện mô tả và giao hàng', high: 'Phân tích feedback khách, cải thiện trải nghiệm', medium: 'Tối ưu checkout, giảm friction', low: 'Duy trì chất lượng dịch vụ' },
      inventory: { critical: 'Nhập hàng ngay lập tức cho các sản phẩm hết hàng', high: 'Lên kế hoạch restock sớm', medium: 'Cân đối tồn kho', low: 'Duy trì mức tồn kho an toàn' },
      customers: { critical: 'Chiến dịch win-back khẩn cấp với ưu đãi lớn', high: 'Gửi voucher cá nhân hóa, email re-engagement', medium: 'Cải thiện chất lượng dịch vụ', low: 'Duy trì engagement với khách hiện tại' },
    };
    return actions[dimension]?.[severity] ?? 'Theo dõi và đánh giá';
  }

  private scoreToGrade(score: number): 'A' | 'B' | 'C' | 'D' | 'F' {
    if (score >= 85) return 'A';
    if (score >= 70) return 'B';
    if (score >= 50) return 'C';
    if (score >= 30) return 'D';
    return 'F';
  }
}
