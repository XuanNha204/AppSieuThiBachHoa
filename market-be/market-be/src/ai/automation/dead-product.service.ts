/**
 * Dead Product Detection Service
 * Identifies underperforming / dead products and recommends remediation actions.
 */

import { Injectable, Logger } from '@nestjs/common';
import {
  ProductAnalytics,
  OrderAnalytics,
} from '../admin/ai-admin-prediction.service';

// ─── Interface ─────────────────────────────────────────────────────────────────

export interface DeadProduct {
  productId: string;
  productName: string;
  category: string;
  stock: number;
  viewCount: number;
  daysSinceLastSale: number;
  totalSales: number;
  revenue: number;
  deadScore: number; // 0–100, higher = deader
  reason: string;
  recommendations: string[]; // e.g. 'discount', 'bundle', 'hide', 'banner', etc.
  action: 'discount' | 'bundle' | 'flash_sale' | 'hide' | 'banner' | 'delist';
}

// ─── Service ───────────────────────────────────────────────────────────────────

@Injectable()
export class DeadProductService {
  private readonly logger = new Logger(DeadProductService.name);

  /**
   * Detect dead / unprofitable products from analytics.
   * Since ProductAnalytics doesn't include viewCount or stock per top-selling item,
   * this service uses sales velocity, revenue, and order volume as proxies.
   * Products with very low sales and revenue get flagged.
   */
  detectDeadProducts(
    products: ProductAnalytics,
    orders: OrderAnalytics,
  ): DeadProduct[] {
    const now = new Date();
    const deadProducts: DeadProduct[] = [];

    // ── Analyze top-selling list for low performers ─────────────────────────────
    for (const p of products.topSelling) {
      // Use sales velocity as a signal: sold=0 or sold<3 over the period = slow
      const daysActive = orders.ordersWeek > 0 ? 7 : 30;
      const avgDailySales = p.sold / daysActive;

      // Products with sold < 3 AND revenue < avg order value × 3 are "dead"
      const isLowPerformer = p.sold < 3 && p.revenue < orders.avgOrderValue * 3;
      if (!isLowPerformer) continue;

      const deadScore = this.computeDeadScore(999, 0, 0, p.sold, p.revenue, orders.avgOrderValue);
      const recommendations = this.buildRecommendations(deadScore);
      const action = this.chooseAction(deadScore, recommendations);
      const reason = this.buildDeadReason(deadScore, p.sold, p.revenue, orders.avgOrderValue);

      deadProducts.push({
        productId: p.productId,
        productName: p.name,
        category: p.category,
        stock: 0, // topSelling doesn't include stock
        viewCount: 0, // not available in analytics
        daysSinceLastSale: 999,
        totalSales: p.sold,
        revenue: p.revenue,
        deadScore,
        reason,
        recommendations,
        action,
      });
    }

    // ── Out-of-stock products that have been out for a long time ─────────────
    for (const p of products.outOfStock) {
      // Assume out-of-stock for > 14 days = potentially dead
      const estimatedDaysOut = orders.ordersWeek > 0 ? 14 : 30;
      if (estimatedDaysOut < 14) continue;

      const deadScore = Math.min(100, 50 + Math.floor(estimatedDaysOut * 1.5));
      const recommendations = this.buildRecommendations(deadScore);
      const action = this.chooseAction(deadScore, recommendations);

      deadProducts.push({
        productId: p.productId,
        productName: p.name,
        category: p.category,
        stock: 0,
        viewCount: 0,
        daysSinceLastSale: estimatedDaysOut,
        totalSales: 0,
        revenue: 0,
        deadScore,
        reason: `Hết hàng khoảng ${estimatedDaysOut} ngày — cần xem xét delist nếu không còn kinh doanh.`,
        recommendations,
        action,
      });
    }

    // ── Fast-growing products that are low-revenue → hidden gems? skip ────────
    // (fastGrowing with growthPct high are already performing, skip them)

    deadProducts.sort((a, b) => b.deadScore - a.deadScore);

    this.logger.log(
      `[DEAD_PRODUCT] Detected ${deadProducts.length} dead/underperforming products. ` +
        `Top score: ${deadProducts[0]?.deadScore ?? 'N/A'}`,
    );

    return deadProducts;
  }

  // ─── Private helpers ─────────────────────────────────────────────────────────

  /**
   * Compute dead score from multiple signals.
   * Primary: days with no sales, stock level, view count.
   * Fallback when data is limited: low sales + low revenue.
   */
  private computeDeadScore(
    daysNoSales: number,
    stock: number,
    viewCount: number,
    totalSold?: number,
    totalRevenue?: number,
    avgOrderValue?: number,
  ): number {
    // Standard formula
    let score = daysNoSales * 15 + stock * 0.5 + (viewCount === 0 ? 30 : 0);

    // Fallback: low sales signal
    if (totalSold !== undefined && totalRevenue !== undefined && avgOrderValue !== undefined) {
      if (totalSold < 3 && totalRevenue < avgOrderValue * 3) {
        score = Math.max(score, 40 + (avgOrderValue * 3 - totalRevenue) / avgOrderValue);
      }
    }

    return Math.max(0, Math.min(100, Math.floor(score)));
  }

  private buildRecommendations(deadScore: number): string[] {
    const recs: string[] = [];

    if (deadScore > 80) {
      recs.push('delist', 'hide');
    } else if (deadScore > 60) {
      recs.push('flash_sale');
    } else if (deadScore > 40) {
      recs.push('discount', 'bundle');
    } else if (deadScore > 20) {
      recs.push('banner', 'change_banner');
    }

    return [...new Set(recs)];
  }

  private chooseAction(
    deadScore: number,
    recommendations: string[],
  ): DeadProduct['action'] {
    if (deadScore > 80 && recommendations.includes('delist')) return 'delist';
    if (deadScore > 80 && recommendations.includes('hide')) return 'hide';
    if (recommendations.includes('flash_sale')) return 'flash_sale';
    if (recommendations.includes('discount')) return 'discount';
    if (recommendations.includes('bundle')) return 'bundle';
    if (recommendations.includes('banner')) return 'banner';
    return 'hide';
  }

  private buildDeadReason(
    deadScore: number,
    totalSold: number,
    totalRevenue: number,
    avgOrderValue: number,
  ): string {
    const parts: string[] = [];

    if (totalSold === 0) {
      parts.push('Không có giao dịch nào trong kỳ');
    } else {
      parts.push(`Chỉ bán được ${totalSold} cái`);
    }

    if (totalRevenue > 0) {
      parts.push(`doanh thu ${totalRevenue.toLocaleString('vi-VN')}đ`);
    }

    if (deadScore > 80) parts.push('→ Cần delist/hide ngay');
    else if (deadScore > 60) parts.push('→ Cần flash sale gấp');
    else if (deadScore > 40) parts.push('→ Nên giảm giá hoặc bundle');
    else parts.push('→ Cần cải thiện banner/hiển thị');

    return parts.join(', ') + '.';
  }
}
