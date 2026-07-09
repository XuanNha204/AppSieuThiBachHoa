/**
 * Promotion Engine Service
 * AI-powered promotion recommendation engine.
 * Analyzes revenue trends, order patterns, category performance,
 * and product velocity to recommend targeted promotions.
 */

import { Injectable, Logger } from '@nestjs/common';
import {
  RevenueAnalytics,
  OrderAnalytics,
  CategoryAnalytics,
  ProductAnalytics,
} from '../admin/ai-admin-prediction.service';

// ─── Interface ─────────────────────────────────────────────────────────────────

export interface PromotionRecommendation {
  type: 'voucher' | 'combo' | 'flash_sale' | 'free_ship' | 'category_promo' | 'bundle';
  title: string;
  description: string;
  targetScope: string; // 'all' | 'category:meat' | 'product:xxx' | 'user:xxx'
  discountPercent: number;
  minOrderValue: number;
  startDate: Date;
  endDate: Date;
  expectedLift: number; // expected revenue lift %
  confidence: number;
  reason: string;
  priority: 'high' | 'medium' | 'low';
}

// ─── Service ───────────────────────────────────────────────────────────────────

@Injectable()
export class PromotionEngineService {
  private readonly logger = new Logger(PromotionEngineService.name);

  /**
   * Generate promotion recommendations based on analytics.
   * Combines revenue trends, order patterns, category growth, and product velocity.
   */
  generatePromotionRecommendations(
    revenue: RevenueAnalytics,
    orders: OrderAnalytics,
    categories: CategoryAnalytics,
    products: ProductAnalytics,
  ): PromotionRecommendation[] {
    const recommendations: PromotionRecommendation[] = [];
    const now = new Date();

    // ── 1. Weekend promotion ────────────────────────────────────────────────
    const weekendRec = this.analyzeWeekendPattern(revenue, orders);
    if (weekendRec) recommendations.push(weekendRec);

    // ── 2. Category promotions (growth > 20%) ───────────────────────────────
    const categoryPromos = this.analyzeCategoryGrowth(categories);
    recommendations.push(...categoryPromos);

    // ── 3. Flash sale for dead/slow products ───────────────────────────────
    const flashSales = this.suggestFlashSales(products);
    recommendations.push(...flashSales);

    // ── 4. Voucher for churned / at-risk users ─────────────────────────────
    const vouchers = this.suggestVouchers(revenue, orders);
    recommendations.push(...vouchers);

    // ── 5. Bundle recommendations for slow-moving products ────────────────
    const bundles = this.suggestBundles(products);
    recommendations.push(...bundles);

    // ── 6. Free shipping for high-value orders ─────────────────────────────
    const freeShip = this.suggestFreeShipping(orders);
    if (freeShip) recommendations.push(freeShip);

    // ── 7. Revenue trend-based promotion ───────────────────────────────────
    const trendPromo = this.analyzeTrendPromotion(revenue);
    if (trendPromo) recommendations.push(trendPromo);

    // Sort by priority
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    recommendations.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

    this.logger.log(
      `[PROMOTION_ENGINE] Generated ${recommendations.length} recommendations: ` +
        recommendations.map((r) => `${r.type}(${r.priority})`).join(', '),
    );

    return recommendations;
  }

  // ─── Private analysis methods ────────────────────────────────────────────────

  /**
   * Weekend promotion: if weekend avg > weekday avg, recommend weekend promo.
   */
  private analyzeWeekendPattern(
    revenue: RevenueAnalytics,
    orders: OrderAnalytics,
  ): PromotionRecommendation | null {
    const { trend7Days } = revenue;
    if (!trend7Days || trend7Days.length < 5) return null;

    // Identify weekend days (index 0=CN, 5=T6, 6=T7 in trend7Days from oldest→newest)
    const weekdayNames = ['T2', 'T3', 'T4', 'T5'];
    const weekendNames = ['CN', 'T6', 'T7'];

    const weekendDays = trend7Days.filter((d) => weekendNames.includes(d.dayName));
    const weekdayDays = trend7Days.filter((d) => weekdayNames.includes(d.dayName));

    if (weekendDays.length === 0 || weekdayDays.length === 0) return null;

    const weekendAvg = weekendDays.reduce((s, d) => s + d.revenue, 0) / weekendDays.length;
    const weekdayAvg = weekdayDays.reduce((s, d) => s + d.revenue, 0) / weekdayDays.length;

    if (weekendAvg <= weekdayAvg) return null;

    const liftPct = Math.round(((weekendAvg - weekdayAvg) / weekdayAvg) * 100);
    const now = new Date();
    const startOfWeekend = new Date(now);
    const dayOfWeek = now.getDay();
    const daysUntilFriday = (5 - dayOfWeek + 7) % 7 || 7;
    startOfWeekend.setDate(now.getDate() + daysUntilFriday);
    const endOfWeekend = new Date(startOfWeekend);
    endOfWeekend.setDate(startOfWeekend.getDate() + 2);

    return {
      type: 'flash_sale',
      title: `Khuyến mãi cuối tuần +${liftPct}%`,
      description: `Doanh thu cuối tuần cao hơn ${liftPct}% so với ngày thường — tận dụng đà tăng.`,
      targetScope: 'all',
      discountPercent: Math.min(15, Math.max(5, Math.round(liftPct * 0.5))),
      minOrderValue: 0,
      startDate: startOfWeekend,
      endDate: endOfWeekend,
      expectedLift: liftPct,
      confidence: Math.min(85, 50 + liftPct),
      reason: `Weekend avg = ${weekendAvg.toFixed(0)}đ > weekday avg = ${weekdayAvg.toFixed(0)}đ`,
      priority: liftPct > 20 ? 'high' : 'medium',
    };
  }

  /**
   * Category promotion: if category growth > 20%, push harder with a category promo.
   */
  private analyzeCategoryGrowth(categories: CategoryAnalytics): PromotionRecommendation[] {
    const recs: PromotionRecommendation[] = [];

    if (!categories.fastestGrowing || categories.fastestGrowing.growthPct < 20) {
      // Also check all categories
      for (const cat of categories.byRevenue) {
        if (cat.growthPct >= 20) {
          recs.push(this.buildCategoryPromo(cat.category, cat.growthPct));
        }
      }
      return recs;
    }

    recs.push(this.buildCategoryPromo(categories.fastestGrowing.category, categories.fastestGrowing.growthPct));
    return recs;
  }

  private buildCategoryPromo(category: string, growthPct: number): PromotionRecommendation {
    const now = new Date();
    const endDate = new Date(now);
    endDate.setDate(now.getDate() + 7);

    return {
      type: 'category_promo',
      title: `Ưu đãi ${category} — tăng ${growthPct}%`,
      description: `Danh mục ${category} đang tăng trưởng mạnh — khuyến khích mua thêm để tăng AOV.`,
      targetScope: `category:${category.toLowerCase()}`,
      discountPercent: Math.min(12, Math.max(5, Math.round(growthPct * 0.3))),
      minOrderValue: 0,
      startDate: now,
      endDate,
      expectedLift: Math.round(growthPct * 0.5),
      confidence: Math.min(80, 40 + growthPct),
      reason: `${category} tăng trưởng ${growthPct}% — khuyến mãi để duy trì đà tăng.`,
      priority: growthPct > 40 ? 'high' : 'medium',
    };
  }

  /**
   * Flash sale for slow-moving / dead products.
   */
  private suggestFlashSales(products: ProductAnalytics): PromotionRecommendation[] {
    const recs: PromotionRecommendation[] = [];
    const slowProducts = products.topSelling.filter((p) => p.sold < 3);

    for (const p of slowProducts.slice(0, 3)) {
      recs.push({
        type: 'flash_sale',
        title: `Flash Sale: ${p.name}`,
        description: `Sản phẩm "${p.name}" bán chậm — giảm giá để kích cầu.`,
        targetScope: `product:${p.productId}`,
        discountPercent: 15,
        minOrderValue: 0,
        startDate: new Date(),
        endDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        expectedLift: 20,
        confidence: 55,
        reason: `Chỉ bán được ${p.sold} cái — cần flash sale để tăng velocity.`,
        priority: 'low',
      });
    }

    return recs;
  }

  /**
   * Voucher for churned / at-risk users (low recent order volume).
   */
  private suggestVouchers(
    revenue: RevenueAnalytics,
    orders: OrderAnalytics,
  ): PromotionRecommendation[] {
    const recs: PromotionRecommendation[] = [];

    if (revenue.growthWeekPct < -10 || revenue.growthMonthPct < -15) {
      // Revenue declining — suggest win-back voucher
      recs.push({
        type: 'voucher',
        title: 'Voucher khuyến mãi — Win-back',
        description: 'Doanh thu đang giảm — gửi voucher 10% cho khách cũ để kích hoạt mua lại.',
        targetScope: 'all',
        discountPercent: 10,
        minOrderValue: 100000,
        startDate: new Date(),
        endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        expectedLift: 15,
        confidence: 65,
        reason: `Doanh thu tuần giảm ${revenue.growthWeekPct}%, tháng giảm ${revenue.growthMonthPct}%.`,
        priority: revenue.growthWeekPct < -20 ? 'high' : 'medium',
      });
    }

    return recs;
  }

  /**
   * Bundle recommendation for slow-moving products.
   */
  private suggestBundles(products: ProductAnalytics): PromotionRecommendation[] {
    const recs: PromotionRecommendation[] = [];
    const slowProducts = products.topSelling.filter((p) => p.sold > 0 && p.sold < 5);

    if (slowProducts.length >= 2) {
      const names = slowProducts.slice(0, 2).map((p) => p.name).join(' + ');
      recs.push({
        type: 'bundle',
        title: `Bundle Deal: ${names}`,
        description: `Kết hợp ${slowProducts.length} sản phẩm bán chậm thành combo để tăng doanh thu.`,
        targetScope: 'all',
        discountPercent: 10,
        minOrderValue: 0,
        startDate: new Date(),
        endDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
        expectedLift: 12,
        confidence: 60,
        reason: `${names} bán chậm — bundle để tăng purchase intent.`,
        priority: 'low',
      });
    }

    return recs;
  }

  /**
   * Free shipping for high-value orders (threshold: 500k VND).
   */
  private suggestFreeShipping(orders: OrderAnalytics): PromotionRecommendation | null {
    const threshold = 500000;

    if (orders.avgOrderValue >= threshold) return null; // Already above threshold

    const now = new Date();
    const endDate = new Date(now);
    endDate.setDate(now.getDate() + 7);

    return {
      type: 'free_ship',
      title: 'Miễn phí vận chuyển đơn >500k',
      description: `Giá trị TB hiện tại ${orders.avgOrderValue.toLocaleString('vi-VN')}đ — miễn phí ship để tăng AOV lên >500k.`,
      targetScope: 'all',
      discountPercent: 0,
      minOrderValue: threshold,
      startDate: now,
      endDate,
      expectedLift: 8,
      confidence: 70,
      reason: `avgOrderValue=${orders.avgOrderValue.toLocaleString('vi-VN')}đ — free ship là động lực mạnh để tăng AOV.`,
      priority: 'medium',
    };
  }

  /**
   * Revenue trend-based promotion — push harder when trend is down.
   */
  private analyzeTrendPromotion(revenue: RevenueAnalytics): PromotionRecommendation | null {
    if (revenue.growthWeekPct >= 0) return null;

    const decline = Math.abs(revenue.growthWeekPct);
    const now = new Date();
    const endDate = new Date(now);
    endDate.setDate(now.getDate() + 14);

    return {
      type: 'flash_sale',
      title: `Khuyến mãi đặc biệt — cứu doanh thu`,
      description: `Doanh thu tuần giảm ${decline}% — cần hành động mạnh để kích cầu.`,
      targetScope: 'all',
      discountPercent: Math.min(20, Math.max(8, Math.round(decline * 0.5))),
      minOrderValue: 0,
      startDate: now,
      endDate,
      expectedLift: decline,
      confidence: 70,
      reason: `Revenue down ${decline}% week-over-week.`,
      priority: decline > 25 ? 'high' : 'medium',
    };
  }
}
