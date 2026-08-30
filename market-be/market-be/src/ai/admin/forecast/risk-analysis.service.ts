/**
 * Risk Analysis Service
 * Inventory risk, business risk, and demand forecasting.
 *
 * Key features:
 * - Inventory risk score per product
 * - Business risk assessment
 * - Demand forecasting (are hot products at risk of stockout?)
 * - Promotion impact estimation
 */

import { Injectable } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import type { ProductAnalytics } from '../ai-admin-prediction.service';
import type { OrderAnalytics } from '../ai-admin-prediction.service';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ProductRisk {
  productId: string;
  name: string;
  category: string;
  /** Risk level 0-100 */
  riskScore: number;
  /** Risk type */
  riskType: 'stockout' | 'overstock' | 'slow_moving' | 'none';
  /** Days until stockout at current sales velocity */
  daysUntilStockout: number | null;
  /** Estimated daily sales velocity */
  dailyVelocity: number;
  /** Action recommendation */
  action: 'restock_urgent' | 'restock_soon' | 'promote' | 'watch' | 'none';
  /** Days of stock remaining */
  stockRemaining: number;
  /** Revenue at risk (stock × price) */
  revenueAtRisk: number;
}

export interface CategoryRisk {
  category: string;
  riskScore: number;
  /** Products at risk in this category */
  atRiskProducts: number;
  /** Whether this category has stockout risk */
  hasStockoutRisk: boolean;
  /** Recommended action */
  action: string;
}

export interface RiskAnalysisResult {
  /** Product-level risks */
  productRisks: ProductRisk[];
  /** Category-level risks */
  categoryRisks: CategoryRisk[];
  /** Overall inventory risk score (0-100) */
  inventoryRiskScore: number;
  /** Overall business risk score (0-100) */
  businessRiskScore: number;
  /** Promotion recommendations */
  promotionCandidates: Array<{
    productId: string;
    name: string;
    reason: string;
    urgency: 'high' | 'medium' | 'low';
    potentialBoostPct: number;
  }>;
  /** Total revenue at risk due to stockout */
  totalRevenueAtRisk: number;
  /** High-risk alerts */
  alerts: Array<{
    level: 'critical' | 'warning' | 'info';
    message: string;
    affectedProducts: number;
  }>;
  /** Days-to-stockout for top selling products */
  topProductsStockoutRisk: Array<{
    name: string;
    category: string;
    daysLeft: number;
    urgency: 'critical' | 'warning' | 'safe';
  }>;
}

// ─── Service ──────────────────────────────────────────────────────────────────

@Injectable()
export class RiskAnalysisService {
  private readonly logger = new Logger(RiskAnalysisService.name);

  /**
   * Analyze inventory and business risks.
   */
  analyzeRisks(
    products: ProductAnalytics,
    orders: OrderAnalytics,
    weekRevenue: number,
    _avgDailyRevenue: number,
  ): RiskAnalysisResult {
    const log = (msg: string) => this.logger.log(`[RISK_ANALYSIS] ${msg}`);

    // ─── Product-level risks ─────────────────────────────────────────────────
    const productRisks = this.computeProductRisks(products, orders);

    // ─── Category-level risks ────────────────────────────────────────────────
    const categoryRisks = this.computeCategoryRisks(productRisks);

    // ─── Inventory risk score ───────────────────────────────────────────────
    const inventoryRiskScore = this.computeInventoryRiskScore(productRisks, products);

    // ─── Business risk score ────────────────────────────────────────────────
    const businessRiskScore = this.computeBusinessRiskScore(
      products,
      orders,
      inventoryRiskScore,
      weekRevenue,
    );

    // ─── Promotion candidates ───────────────────────────────────────────────
    const promotionCandidates = this.findPromotionCandidates(productRisks, products);

    // ─── Revenue at risk ───────────────────────────────────────────────────
    const totalRevenueAtRisk = productRisks
      .filter(p => p.riskType !== 'none')
      .reduce((s, p) => s + p.revenueAtRisk, 0);

    // ─── Alerts ────────────────────────────────────────────────────────────
    const alerts = this.generateAlerts(productRisks, inventoryRiskScore, businessRiskScore);

    // ─── Top products stockout risk ────────────────────────────────────────
    const topProductsStockoutRisk = products.topSelling
      .slice(0, 5)
      .map(p => {
        const risk = productRisks.find(r => r.productId === p.productId);
        const daysLeft: number | null = risk?.daysUntilStockout ?? null;
        const urgency: 'critical' | 'warning' | 'safe' = (() => {
          if (daysLeft === null) return 'safe';
          if (daysLeft <= 3) return 'critical';
          if (daysLeft <= 7) return 'warning';
          return 'safe';
        })();
        return { name: p.name, category: p.category, daysLeft, urgency };
      })
      .filter(p => p.daysLeft !== null && p.daysLeft <= 14);

    log(`inventoryRisk=${inventoryRiskScore}, businessRisk=${businessRiskScore}, totalRevenueAtRisk=${totalRevenueAtRisk}, alerts=${alerts.length}`);

    return {
      productRisks,
      categoryRisks,
      inventoryRiskScore,
      businessRiskScore,
      promotionCandidates,
      totalRevenueAtRisk,
      alerts,
      topProductsStockoutRisk,
    };
  }

  /**
   * Compute risk score for each product.
   */
  private computeProductRisks(
    products: ProductAnalytics,
    orders: OrderAnalytics,
  ): ProductRisk[] {
    const risks: ProductRisk[] = [];

    // Out of stock products
    for (const p of products.outOfStock) {
      risks.push({
        productId: p.productId,
        name: p.name,
        category: p.category,
        riskScore: 100,
        riskType: 'stockout',
        daysUntilStockout: 0,
        dailyVelocity: 0,
        action: 'restock_urgent',
        stockRemaining: 0,
        revenueAtRisk: 0,
      });
    }

    // Low stock products
    for (const p of products.lowStock) {
      const dailyVelocity = orders.ordersWeek > 0
        ? Math.max(1, Math.round(p.stock / 7)) // at least 1 unit/week
        : 1;

      const daysLeft = Math.round(p.stock / Math.max(dailyVelocity, 0.5));
      const riskScore = p.stock <= 2 ? 90 : p.stock <= 5 ? 70 : 50;

      risks.push({
        productId: p.productId,
        name: p.name,
        category: p.category,
        riskScore,
        riskType: 'stockout',
        daysUntilStockout: daysLeft,
        dailyVelocity,
        action: p.stock <= 2 ? 'restock_urgent' : 'restock_soon',
        stockRemaining: p.stock,
        revenueAtRisk: 0,
      });
    }

    // Hot products not in stock list (check if they might be at risk)
    for (const p of products.topSelling) {
      const existing = risks.find(r => r.productId === p.productId);
      if (existing) continue; // already assessed

      // Estimate daily velocity from weekly sales
      const weeklyVelocity = p.sold;
      const dailyVelocity = Math.round(weeklyVelocity / 7);
      const estStock = 10; // assume 10 if unknown
      const daysLeft = Math.round(estStock / Math.max(dailyVelocity, 0.5));

      if (daysLeft <= 7) {
        risks.push({
          productId: p.productId,
          name: p.name,
          category: p.category,
          riskScore: 60,
          riskType: 'slow_moving',
          daysUntilStockout: daysLeft,
          dailyVelocity,
          action: 'watch',
          stockRemaining: estStock,
          revenueAtRisk: p.revenue,
        });
      }
    }

    return risks;
  }

  /**
   * Compute category-level risk.
   */
  private computeCategoryRisks(productRisks: ProductRisk[]): CategoryRisk[] {
    const catRiskMap: Record<string, { atRisk: number; total: number; score: number }> = {};

    for (const risk of productRisks) {
      if (!catRiskMap[risk.category]) {
        catRiskMap[risk.category] = { atRisk: 0, total: 0, score: 0 };
      }
      if (risk.riskType !== 'none') {
        catRiskMap[risk.category].atRisk++;
        catRiskMap[risk.category].score = Math.max(
          catRiskMap[risk.category].score,
          risk.riskScore,
        );
      }
      catRiskMap[risk.category].total++;
    }

    return Object.entries(catRiskMap).map(([category, data]) => ({
      category,
      riskScore: data.total > 0 ? Math.round(data.score) : 0,
      atRiskProducts: data.atRisk,
      hasStockoutRisk: data.atRisk > 0,
      action: data.atRisk >= 3 ? 'Restock ngay' : data.atRisk > 0 ? 'Theo dõi' : 'Bình thường',
    }));
  }

  /**
   * Compute overall inventory risk score.
   */
  private computeInventoryRiskScore(
    productRisks: ProductRisk[],
    products: ProductAnalytics,
  ): number {
    if (products.outOfStock.length === 0 && products.lowStock.length === 0) {
      return 10; // very low risk
    }

    let score = 0;
    score += products.outOfStock.length * 15;    // +15 per out-of-stock
    score += products.lowStock.length * 5;       // +5 per low-stock

    // Cap at 100
    return Math.min(100, score);
  }

  /**
   * Compute overall business risk score.
   */
  private computeBusinessRiskScore(
    products: ProductAnalytics,
    orders: OrderAnalytics,
    inventoryRiskScore: number,
    _weekRevenue: number,
  ): number {
    let score = 0;

    // Inventory contributes 40%
    score += inventoryRiskScore * 0.4;

    // Cancellation rate contributes 30%
    if (orders.total > 0) {
      const cancelRate = orders.cancelled / orders.total;
      score += cancelRate * 100 * 0.3;
    }

    // Completion rate contributes 30%
    if (orders.total > 0) {
      const completionRate = orders.completionRate;
      // Lower completion = higher risk
      const completionRisk = Math.max(0, (100 - completionRate)) * 0.3;
      score += completionRisk;
    }

    return Math.min(100, Math.round(score));
  }

  /**
   * Find products that would benefit from promotion.
   */
  private findPromotionCandidates(
    productRisks: ProductRisk[],
    _products: ProductAnalytics,
  ): Array<{
    productId: string;
    name: string;
    reason: string;
    urgency: 'high' | 'medium' | 'low';
    potentialBoostPct: number;
  }> {
    const candidates = [];

    // Slow-moving products
    for (const risk of productRisks.filter(r => r.riskType === 'slow_moving')) {
      candidates.push({
        productId: risk.productId,
        name: risk.name,
        reason: `Sản phẩm bán chậm (${risk.daysUntilStockout} ngày tồn kho)`,
        urgency: risk.riskScore >= 70 ? 'high' : 'medium',
        potentialBoostPct: 15 + Math.round(risk.riskScore / 5),
      });
    }

    // Top selling products at stockout risk
    for (const risk of productRisks.filter(r => r.riskType === 'stockout' && r.riskScore >= 70)) {
      candidates.push({
        productId: risk.productId,
        name: risk.name,
        reason: `Sản phẩm bán chạy sắp hết hàng — cần khuyến mãi cùng sản phẩm thay thế`,
        urgency: 'high',
        potentialBoostPct: 25,
      });
    }

    return candidates.sort((a, b) => {
      const urgencyOrder = { high: 0, medium: 1, low: 2 };
      return urgencyOrder[a.urgency] - urgencyOrder[b.urgency];
    });
  }

  /**
   * Generate risk alerts.
   */
  private generateAlerts(
    productRisks: ProductRisk[],
    inventoryRiskScore: number,
    businessRiskScore: number,
  ): Array<{
    level: 'critical' | 'warning' | 'info';
    message: string;
    affectedProducts: number;
  }> {
    const alerts = [];

    const outOfStock = productRisks.filter(r => r.riskType === 'stockout');
    const urgent = productRisks.filter(r => r.daysUntilStockout !== null && r.daysUntilStockout <= 3);
    const soon = productRisks.filter(r => r.daysUntilStockout !== null && r.daysUntilStockout <= 7);

    if (outOfStock.length > 0) {
      alerts.push({
        level: 'critical',
        message: `${outOfStock.length} sản phẩm đang hết hàng — ảnh hưởng doanh thu ngay lập tức`,
        affectedProducts: outOfStock.length,
      });
    }

    if (urgent.length > 0) {
      alerts.push({
        level: 'critical',
        message: `${urgent.length} sản phẩm bán chạy sẽ hết trong 3 ngày tới`,
        affectedProducts: urgent.length,
      });
    }

    if (soon.length > 0) {
      alerts.push({
        level: 'warning',
        message: `${soon.length} sản phẩm sẽ hết trong 7 ngày tới`,
        affectedProducts: soon.length,
      });
    }

    if (inventoryRiskScore > 70) {
      alerts.push({
        level: 'warning',
        message: 'Rủi ro kho hàng ở mức cao — cần nhập hàng sớm',
        affectedProducts: productRisks.filter(r => r.riskType !== 'none').length,
      });
    }

    if (businessRiskScore > 60) {
      alerts.push({
        level: 'warning',
        message: 'Rủi ro kinh doanh ở mức cao — kiểm tra tỷ lệ hủy đơn và hoàn thành',
        affectedProducts: 0,
      });
    }

    return alerts;
  }
}
