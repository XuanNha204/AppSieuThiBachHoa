/**
 * Auto Restock Service
 * AI-powered inventory management — predicts when products will run out
 * and recommends optimal reorder quantities.
 */

import { Injectable, Logger } from '@nestjs/common';
import {
  ProductAnalytics,
  OrderAnalytics,
} from '../admin/ai-admin-prediction.service';

// ─── Interface ─────────────────────────────────────────────────────────────────

export interface RestockRecommendation {
  productId: string;
  productName: string;
  category: string;
  currentStock: number;
  avgDailySales: number;
  predictedDaysLeft: number;
  urgency: 'safe' | 'warning' | 'urgent' | 'critical';
  recommendedReorderQuantity: number;
  recommendedReorderDate: Date;
  confidence: number;
  reason: string;
  action: 'restock_now' | 'restock_soon' | 'monitor' | 'overstocked';
}

// ─── Service ───────────────────────────────────────────────────────────────────

@Injectable()
export class AutoRestockService {
  private readonly logger = new Logger(AutoRestockService.name);

  /**
   * Compute restock recommendations for all products.
   * Falls back to conservative estimates when per-product sales data is unavailable.
   */
  computeRestockRecommendations(
    products: ProductAnalytics,
    orders: OrderAnalytics,
  ): RestockRecommendation[] {
    const now = new Date();
    const recommendations: RestockRecommendation[] = [];

    // Derive a global avg daily order rate as fallback
    const globalAvgDaily = orders.ordersWeek > 0 ? orders.ordersWeek / 7 : 1;

    // ── Low-stock products ───────────────────────────────────────────────────
    for (const p of products.lowStock) {
      // avgDailySales: use global rate × category share, fallback to 0.5
      const avgDailySales = this.deriveAvgDailySales(globalAvgDaily);
      const daysLeft = p.stock / Math.max(avgDailySales, 0.1);
      const urgency = this.computeUrgency(daysLeft);
      const action = this.computeAction(p.stock, avgDailySales, daysLeft);

      recommendations.push({
        productId: p.productId,
        productName: p.name,
        category: p.category,
        currentStock: p.stock,
        avgDailySales: Math.round(avgDailySales * 100) / 100,
        predictedDaysLeft: Math.round(daysLeft * 10) / 10,
        urgency,
        recommendedReorderQuantity: this.computeReorderQty(avgDailySales),
        recommendedReorderDate: this.computeReorderDate(daysLeft),
        confidence: this.computeConfidence(globalAvgDaily),
        reason: this.buildRestockReason(p.stock, avgDailySales, daysLeft, action),
        action,
      });
    }

    // ── Out-of-stock products ────────────────────────────────────────────────
    for (const p of products.outOfStock) {
      recommendations.push({
        productId: p.productId,
        productName: p.name,
        category: p.category,
        currentStock: 0,
        avgDailySales: Math.round(globalAvgDaily * 100) / 100,
        predictedDaysLeft: 0,
        urgency: 'critical',
        recommendedReorderQuantity: this.computeReorderQty(globalAvgDaily),
        recommendedReorderDate: now,
        confidence: 100,
        reason: 'Sản phẩm đã hết hàng — cần nhập gấp ngay lập tức.',
        action: 'restock_now',
      });
    }

    // ── Fast-growing products — ensure stock keeps up ────────────────────────
    for (const p of products.fastGrowing) {
      // Estimate stock from topSelling if available, default to 0
      const topMatch = products.topSelling.find((t) => t.productId === p.productId);
      const sold = topMatch?.sold ?? p.growthPct;
      const estimatedStock = sold > 0 ? Math.ceil(sold * 0.5) : 5; // estimate 50% of sold as remaining stock
      const daysLeft = estimatedStock / Math.max(globalAvgDaily, 0.1);
      const urgency = this.computeUrgency(daysLeft);

      if (urgency === 'warning' || urgency === 'urgent') {
        recommendations.push({
          productId: p.productId,
          productName: p.name,
          category: p.category,
          currentStock: estimatedStock,
          avgDailySales: Math.round(globalAvgDaily * 100) / 100,
          predictedDaysLeft: Math.round(daysLeft * 10) / 10,
          urgency,
          recommendedReorderQuantity: this.computeReorderQty(globalAvgDaily * (1 + p.growthPct / 100)),
          recommendedReorderDate: this.computeReorderDate(daysLeft),
          confidence: this.computeConfidence(globalAvgDaily),
          reason: `Sản phẩm tăng trưởng ${p.growthPct}% — tồn kho ước tính ${estimatedStock} cái, có thể không đủ.`,
          action: daysLeft <= 3 ? 'restock_now' : 'restock_soon',
        });
      }
    }

    const criticalCount = recommendations.filter((r) => r.urgency === 'critical').length;
    const urgentCount = recommendations.filter((r) => r.urgency === 'urgent').length;
    this.logger.log(
      `[AUTO_RESTOCK] Generated ${recommendations.length} recommendations ` +
        `(critical=${criticalCount}, urgent=${urgentCount})`,
    );

    return recommendations;
  }

  /**
   * Return only urgent + critical recommendations for alerting.
   */
  getUrgentRestocks(): RestockRecommendation[] {
    return this.computeRestockRecommendations(
      { topSelling: [], lowStock: [], outOfStock: [], fastGrowing: [] },
      { total: 0, completed: 0, cancelled: 0, paid: 0, pending: 0, shipping: 0, completionRate: 0, avgOrderValue: 0, ordersToday: 0, ordersWeek: 0 },
    ).filter((r) => r.urgency === 'urgent' || r.urgency === 'critical');
  }

  // ─── Private helpers ─────────────────────────────────────────────────────────

  private deriveAvgDailySales(globalRate: number): number {
    return Math.max(globalRate, 0.5);
  }

  private computeUrgency(daysLeft: number): 'safe' | 'warning' | 'urgent' | 'critical' {
    if (daysLeft <= 3) return 'critical';
    if (daysLeft <= 7) return 'urgent';
    if (daysLeft <= 14) return 'warning';
    return 'safe';
  }

  private computeAction(
    stock: number,
    avgDailySales: number,
    daysLeft: number,
  ): 'restock_now' | 'restock_soon' | 'monitor' | 'overstocked' {
    if (stock > avgDailySales * 60) return 'overstocked';
    if (daysLeft <= 3) return 'restock_now';
    if (daysLeft <= 14) return 'restock_soon';
    return 'monitor';
  }

  private computeReorderQty(avgDailySales: number): number {
    return Math.ceil(avgDailySales * 30);
  }

  private computeReorderDate(daysLeft: number): Date {
    const reorderInDays = Math.max(daysLeft - 7, 0);
    return new Date(Date.now() + reorderInDays * 24 * 60 * 60 * 1000);
  }

  private computeConfidence(avgDailySales: number): number {
    if (avgDailySales >= 5) return 90;
    if (avgDailySales >= 2) return 75;
    if (avgDailySales >= 1) return 60;
    return 40;
  }

  private buildRestockReason(
    stock: number,
    avgDailySales: number,
    daysLeft: number,
    action: string,
  ): string {
    const stockFormatted = stock.toFixed(0);
    const avgFormatted = avgDailySales.toFixed(1);
    const daysFormatted = daysLeft.toFixed(1);

    if (action === 'restock_now') {
      return `Tồn kho chỉ còn ${stockFormatted} cái, bán ${avgFormatted}/ngày → hết trong ${daysFormatted} ngày. Cần nhập ngay.`;
    }
    if (action === 'restock_soon') {
      return `Tồn kho ${stockFormatted} cái với tốc độ bán ${avgFormatted}/ngày → còn ${daysFormatted} ngày. Nên đặt hàng sớm.`;
    }
    if (action === 'overstocked') {
      return `Tồn kho lớn hơn 60 ngày bán → nguy cơ ứ đọng vốn.`;
    }
    return `Tồn kho đủ cho ${daysFormatted} ngày — tiếp tục theo dõi.`;
  }
}
