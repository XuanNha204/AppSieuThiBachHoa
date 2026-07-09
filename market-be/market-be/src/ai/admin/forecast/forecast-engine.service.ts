/**
 * Forecast Engine — Core Smart Prediction Engine
 * Multi-layer forecasting combining Moving Average, Weighted Trend, Seasonality, Risk.
 *
 * Key features:
 * - Weighted Moving Average (WMA): 7d × 0.5 + 14d × 0.3 + 30d × 0.2
 * - EWMA (Exponentially Weighted Moving Average) for smooth trend
 * - Anomaly detection: spikes, zero days, abnormal orders
 * - Promotion-aware boosting
 * - Smart confidence scoring
 * - Forecast explainability
 * - Full fallback chain
 */

import { Injectable } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { TrendAnalysisService, type TrendAnalysisResult } from './trend-analysis.service';
import { SeasonalityService, type SeasonalityResult } from './seasonality.service';
import { RiskAnalysisService, type RiskAnalysisResult } from './risk-analysis.service';
import type { RevenueAnalytics, OrderAnalytics, ProductAnalytics } from '../ai-admin-prediction.service';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Anomaly {
  type: 'spike' | 'zero_revenue' | 'abnormal_orders' | 'huge_cancellation';
  dayIndex: number;
  value: number;
  description: string;
  severity: 'critical' | 'warning' | 'info';
}

export interface PromotionImpact {
  hasActivePromotions: boolean;
  estimatedBoostPct: number;
  reason: string;
}

export interface ForecastExplanation {
  /** Human-readable summary of the forecast */
  summary: string;
  /** Key factors that influenced the forecast */
  factors: Array<{ factor: string; impact: 'positive' | 'negative' | 'neutral'; weight: string }>;
  /** Warnings about data quality or anomalies */
  warnings: string[];
  /** Raw data quality assessment */
  dataQuality: 'excellent' | 'good' | 'fair' | 'poor';
  /** Number of data days used */
  daysUsed: number;
  /** Algorithm used */
  algorithm: string;
}

export interface SmartForecast {
  /** Weighted Moving Average forecast base */
  wmaForecast: number;
  /** EWMA-based forecast */
  ewmaForecast: number;
  /** Seasonality-adjusted forecast */
  seasonalityAdjusted: number;
  /** Promotion-boosted forecast */
  promotionBoosted: number;
  /** Final consensus forecast */
  finalForecast: number;
  /** Range: min */
  minForecast: number;
  /** Range: max */
  maxForecast: number;
  /** Smart confidence score (0-100) */
  confidenceScore: number;
  /** Anomalies detected */
  anomalies: Anomaly[];
  /** Promotion impact */
  promotionImpact: PromotionImpact;
  /** Trend analysis */
  trendAnalysis: TrendAnalysisResult;
  /** Seasonality analysis */
  seasonality: SeasonalityResult;
  /** Risk analysis */
  riskAnalysis: RiskAnalysisResult;
  /** Forecast explainability */
  explanation: ForecastExplanation;
  /** Revenue range with uncertainty */
  predictedRevenue: {
    min: number;
    max: number;
    avg: number;
    confidenceBand: number; // range width as %
  };
  /** Revenue trend */
  revenueTrend: 'up' | 'down' | 'stable';
}

// ─── Constants ────────────────────────────────────────────────────────────────

const WMA_WEIGHTS = {
  weight7d: 0.50,  // 50% — recent data most important
  weight14d: 0.30, // 30%
  weight30d: 0.20, // 20%
};

const EWMA_ALPHA = 0.3; // Smoothing factor (higher = more reactive to recent changes)

// ─── Service ──────────────────────────────────────────────────────────────────

@Injectable()
export class ForecastEngineService {
  private readonly logger = new Logger(ForecastEngineService.name);

  constructor(
    private readonly trendService: TrendAnalysisService,
    private readonly seasonalityService: SeasonalityService,
    private readonly riskService: RiskAnalysisService,
  ) {}

  /**
   * Main forecast method — combines all layers.
   */
  runForecast(
    revenue: RevenueAnalytics,
    orders: OrderAnalytics,
    products: ProductAnalytics,
  ): SmartForecast {
    const log = (msg: string) => this.logger.log(`[FORECAST_ENGINE] ${msg}`);

    // ─── Layer 1: Weighted Moving Average ────────────────────────────────────
    const wmaForecast = this.computeWMA(revenue);
    log(`WMA forecast = ${wmaForecast.toLocaleString('vi-VN')}đ`);

    // ─── Layer 2: EWMA ──────────────────────────────────────────────────────
    const ewmaForecast = this.computeEWMA(revenue);
    log(`EWMA forecast = ${ewmaForecast.toLocaleString('vi-VN')}đ`);

    // ─── Layer 3: Trend Analysis ─────────────────────────────────────────────
    const trendAnalysis = this.trendService.analyzeFullTrend(
      revenue.trend7Days,
      revenue.trend30Days,
      new Date(),
    );
    log(`Trend combinedScore=${trendAnalysis.combinedScore}, weekly=${trendAnalysis.weekly.direction}`);

    // ─── Layer 4: Anomaly Detection ─────────────────────────────────────────
    const anomalies = this.detectAnomalies(revenue, orders);
    if (anomalies.length > 0) {
      log(`Anomalies detected: ${anomalies.map(a => a.type).join(', ')}`);
    }

    // ─── Layer 5: Seasonality ────────────────────────────────────────────────
    const seasonality = this.seasonalityService.analyzeSeasonality(
      revenue.trend7Days,
      revenue.trend30Days,
    );
    log(`Seasonality score=${(seasonality.seasonalityScore * 100).toFixed(0)}%, todayMultiplier=${seasonality.todayMultiplier}`);

    // ─── Layer 6: Risk Analysis ─────────────────────────────────────────────
    const riskAnalysis = this.riskService.analyzeRisks(
      products,
      orders,
      revenue.weekCurrent,
      revenue.avgDailyRevenue,
    );
    log(`Risk: inventory=${riskAnalysis.inventoryRiskScore}, business=${riskAnalysis.businessRiskScore}`);

    // ─── Layer 7: Promotion Impact ─────────────────────────────────────────
    const promotionImpact = this.estimatePromotionImpact(anomalies, revenue);

    // ─── Combine forecasts ───────────────────────────────────────────────────
    // Base: blend WMA and EWMA (EWMA is smoother, WMA is more responsive)
    const baseBlend = wmaForecast * 0.4 + ewmaForecast * 0.6;

    // Apply trend adjustment (clamped growth from trend analysis)
    const trendFactor = 1 + (trendAnalysis.weekly.clampedGrowthPct / 100);
    const trendAdjusted = baseBlend * trendFactor;

    // Apply seasonality
    const { adjusted: seasonalityAdjusted } = this.seasonalityService.applySeasonality(
      trendAdjusted,
      seasonality,
    );

    // Apply promotion boost
    const promotionBoosted = seasonalityAdjusted * (1 + promotionImpact.estimatedBoostPct / 100);

    // Apply risk penalty (high risk = slightly lower confidence in forecast)
    const riskPenalty = riskAnalysis.inventoryRiskScore > 60 ? 0.95 : 1.0;
    const finalForecast = Math.round(promotionBoosted * riskPenalty);

    // ─── Confidence Score ───────────────────────────────────────────────────
    const confidenceScore = this.computeConfidence(
      orders,
      trendAnalysis,
      anomalies,
      revenue,
    );
    log(`Confidence score = ${confidenceScore}`);

    // ─── Revenue Range ────────────────────────────────────────────────────────
    const confidenceBand = this.computeConfidenceBand(confidenceScore);
    const rangeWidth = Math.round(finalForecast * confidenceBand);
    const minForecast = Math.max(0, finalForecast - rangeWidth);
    const maxForecast = finalForecast + rangeWidth;

    // ─── Revenue Trend ───────────────────────────────────────────────────────
    const revenueTrend: 'up' | 'down' | 'stable' =
      trendAnalysis.weekly.clampedGrowthPct > 10 ? 'up' :
      trendAnalysis.weekly.clampedGrowthPct < -10 ? 'down' : 'stable';

    // ─── Forecast Explanation ─────────────────────────────────────────────────
    const explanation = this.generateExplanation(
      wmaForecast,
      ewmaForecast,
      finalForecast,
      trendAnalysis,
      seasonality,
      anomalies,
      revenue,
      confidenceScore,
      riskAnalysis,
    );

    log(`FINAL: forecast=${finalForecast.toLocaleString('vi-VN')}đ, range=[${minForecast.toLocaleString('vi-VN')}đ, ${maxForecast.toLocaleString('vi-VN')}đ], confidence=${confidenceScore}%`);

    return {
      wmaForecast,
      ewmaForecast,
      seasonalityAdjusted,
      promotionBoosted,
      finalForecast,
      minForecast,
      maxForecast,
      confidenceScore,
      anomalies,
      promotionImpact,
      trendAnalysis,
      seasonality,
      riskAnalysis,
      explanation,
      predictedRevenue: {
        min: minForecast,
        max: maxForecast,
        avg: finalForecast,
        confidenceBand,
      },
      revenueTrend,
    };
  }

  // ─── Weighted Moving Average ───────────────────────────────────────────────

  /**
   * Compute WMA forecast.
   * forecastBase = avg7d × 0.5 + avg14d × 0.3 + avg30d × 0.2
   */
  private computeWMA(revenue: RevenueAnalytics): number {
    const avg7d = revenue.avgDailyRevenue; // 7-day average

    // 14-day average
    const rev14d = revenue.trend30Days.slice(0, 14);
    const avg14d = rev14d.length > 0
      ? rev14d.reduce((s, d) => s + d.revenue, 0) / rev14d.length
      : avg7d;

    // 30-day average
    const avg30d = revenue.trend30Days.length > 0
      ? revenue.trend30Days.reduce((s, d) => s + d.revenue, 0) / revenue.trend30Days.length
      : avg14d;

    const wma =
      avg7d * WMA_WEIGHTS.weight7d +
      avg14d * WMA_WEIGHTS.weight14d +
      avg30d * WMA_WEIGHTS.weight30d;

    // Project to weekly: multiply by 7
    return Math.round(wma * 7);
  }

  // ─── EWMA ─────────────────────────────────────────────────────────────────

  /**
   * Compute Exponentially Weighted Moving Average.
   * EWMA gives more weight to recent values with exponential decay.
   * SMOOTHER than WMA — good for eliminating noise.
   */
  private computeEWMA(revenue: RevenueAnalytics): number {
    const days = revenue.trend7Days.slice().reverse(); // oldest first

    if (days.length === 0) {
      return revenue.avgDailyRevenue * 7;
    }

    // Start with the oldest value
    let ewma = days[0].revenue;

    // Apply exponential smoothing
    for (let i = 1; i < days.length; i++) {
      ewma = EWMA_ALPHA * days[i].revenue + (1 - EWMA_ALPHA) * ewma;
    }

    // Project to weekly
    return Math.round(ewma * 7);
  }

  // ─── Anomaly Detection ─────────────────────────────────────────────────────

  /**
   * Detect anomalies in revenue and order data.
   */
  private detectAnomalies(
    revenue: RevenueAnalytics,
    orders: OrderAnalytics,
  ): Anomaly[] {
    const anomalies: Anomaly[] = [];
    const days = revenue.trend7Days;

    if (days.length < 3) return anomalies;

    // Calculate mean and standard deviation of recent revenues
    const revenues = days.map(d => d.revenue);
    const mean = revenues.reduce((a, b) => a + b, 0) / revenues.length;
    const variance = revenues.reduce((s, r) => s + Math.pow(r - mean, 2), 0) / revenues.length;
    const stdDev = Math.sqrt(variance);

    for (let i = 0; i < days.length; i++) {
      const day = days[i];
      const zScore = stdDev > 0 ? (day.revenue - mean) / stdDev : 0;

      // Spike: revenue more than 2 stdDev above mean
      if (zScore > 2) {
        anomalies.push({
          type: 'spike',
          dayIndex: i,
          value: day.revenue,
          description: `Ngày ${day.dayName} có doanh thu spike cao bất thường (${zScore.toFixed(1)}σ trên trung bình)`,
          severity: zScore > 3 ? 'critical' : 'warning',
        });
      }

      // Zero revenue day
      if (day.revenue === 0 && mean > 0) {
        anomalies.push({
          type: 'zero_revenue',
          dayIndex: i,
          value: 0,
          description: `Ngày ${day.dayName} không có doanh thu — có thể shop đóng cửa hoặc lỗi hệ thống`,
          severity: 'warning',
        });
      }
    }

    // Abnormal order count
    if (orders.total > 0) {
      const cancelRate = orders.cancelled / orders.total;
      if (cancelRate > 0.3) {
        anomalies.push({
          type: 'huge_cancellation',
          dayIndex: -1,
          value: cancelRate,
          description: `Tỷ lệ hủy đơn cao bất thường: ${(cancelRate * 100).toFixed(0)}% — ảnh hưởng dự đoán`,
          severity: cancelRate > 0.5 ? 'critical' : 'warning',
        });
      }
    }

    return anomalies;
  }

  // ─── Promotion Impact ─────────────────────────────────────────────────────

  /**
   * Estimate promotion impact on forecast.
   * If anomalies detected (revenue spikes), likely due to promotions.
   */
  private estimatePromotionImpact(
    anomalies: Anomaly[],
    revenue: RevenueAnalytics,
  ): PromotionImpact {
    const spikes = anomalies.filter(a => a.type === 'spike');
    const avgRevenue = revenue.avgDailyRevenue;

    if (spikes.length === 0) {
      return {
        hasActivePromotions: false,
        estimatedBoostPct: 0,
        reason: 'Không phát hiện promotion từ dữ liệu',
      };
    }

    // Estimate boost from spike magnitude
    const spikeBoost = spikes.reduce((sum, s) => {
      const excess = s.value - avgRevenue;
      const boostPct = (excess / avgRevenue) * 100;
      return sum + Math.max(0, boostPct);
    }, 0) / spikes.length;

    const clampedBoost = Math.min(25, Math.max(0, spikeBoost));

    return {
      hasActivePromotions: true,
      estimatedBoostPct: Math.round(clampedBoost),
      reason: `Phát hiện ${spikes.length} spike trong tuần — có thể do khuyến mãi, boost ước tính +${Math.round(clampedBoost)}%`,
    };
  }

  // ─── Smart Confidence Score ───────────────────────────────────────────────

  /**
   * Compute smart confidence score based on multiple factors.
   * 0-100 scale.
   */
  private computeConfidence(
    orders: OrderAnalytics,
    trend: TrendAnalysisResult,
    anomalies: Anomaly[],
    revenue: RevenueAnalytics,
  ): number {
    let score = 0;

    // ─── Order Volume (30 points max) ────────────────────────────────────
    if (orders.ordersWeek >= 50) score += 30;
    else if (orders.ordersWeek >= 30) score += 25;
    else if (orders.ordersWeek >= 10) score += 15;
    else if (orders.ordersWeek >= 5) score += 8;
    else score += 3;

    // ─── Data Consistency (25 points max) ────────────────────────────────
    const zeroDays = anomalies.filter(a => a.type === 'zero_revenue').length;
    const dataCoverage = Math.max(0, 7 - zeroDays) / 7;
    score += Math.round(dataCoverage * 25);

    // ─── Trend Stability (20 points max) ────────────────────────────────
    score += Math.round(trend.weekly.stability * 20);

    // ─── Revenue Stability (15 points max) ──────────────────────────────
    const avgRev = revenue.avgDailyRevenue;
    if (avgRev > 0) {
      const spikeCount = anomalies.filter(a => a.type === 'spike').length;
      if (spikeCount === 0) score += 15;
      else if (spikeCount <= 1) score += 10;
      else score += 5;
    }

    // ─── Historical Coverage (10 points max) ────────────────────────────
    if (revenue.trend30Days.length >= 20) score += 10;
    else if (revenue.trend30Days.length >= 10) score += 7;
    else if (revenue.trend30Days.length >= 3) score += 4;

    // ─── Penalty: anomaly count ──────────────────────────────────────────
    if (anomalies.filter(a => a.severity === 'critical').length > 0) {
      score = Math.max(10, score * 0.5); // halve confidence for critical anomalies
    } else if (anomalies.filter(a => a.severity === 'warning').length >= 2) {
      score = Math.round(score * 0.8);
    }

    return Math.min(95, Math.max(5, score));
  }

  // ─── Confidence Band ───────────────────────────────────────────────────────

  /**
   * Compute the confidence band (range width) based on confidence score.
   * High confidence = narrow band, Low confidence = wide band.
   */
  private computeConfidenceBand(confidenceScore: number): number {
    // 95% confidence → 15% band
    // 50% confidence → 40% band
    // 5% confidence  → 80% band
    return (100 - confidenceScore) / 100 * 0.65 + 0.15;
  }

  // ─── Forecast Explanation ─────────────────────────────────────────────────

  /**
   * Generate human-readable forecast explanation.
   */
  private generateExplanation(
    wma: number,
    ewma: number,
    final: number,
    trend: TrendAnalysisResult,
    seasonality: SeasonalityResult,
    anomalies: Anomaly[],
    revenue: RevenueAnalytics,
    confidence: number,
    risk: RiskAnalysisResult,
  ): ForecastExplanation {
    const factors = [];
    const warnings: string[] = [];

    // Trend factor
    const trendDirection = trend.weekly.direction;
    if (trendDirection === 'up') {
      factors.push({
        factor: `Xu hướng tăng ${trend.weekly.clampedGrowthPct}% tuần này`,
        impact: 'positive',
        weight: '30%',
      });
    } else if (trendDirection === 'down') {
      factors.push({
        factor: `Xu hướng giảm ${Math.abs(trend.weekly.clampedGrowthPct)}% tuần này`,
        impact: 'negative',
        weight: '30%',
      });
    } else {
      factors.push({
        factor: 'Doanh thu ổn định — không thay đổi đáng kể',
        impact: 'neutral',
        weight: '20%',
      });
    }

    // Seasonality factor
    if (seasonality.todayMultiplier > 1.05) {
      factors.push({
        factor: `Hôm nay là ngày có seasonality cao (×${seasonality.todayMultiplier.toFixed(2)}) — cuối tuần hoặc ngày cao điểm`,
        impact: 'positive',
        weight: '15%',
      });
    } else if (seasonality.todayMultiplier < 0.95) {
      factors.push({
        factor: `Hôm nay là ngày thấp điểm (×${seasonality.todayMultiplier.toFixed(2)}) — thứ 2 hoặc ngày thường`,
        impact: 'negative',
        weight: '15%',
      });
    }

    // WMA vs EWMA comparison
    const diff = Math.abs(wma - ewma) / Math.max(wma, ewma, 1);
    if (diff > 0.3) {
      factors.push({
        factor: `Dữ liệu có biến động (WMA ≠ EWMA) — forecast có thể thiên về giá trị trung bình`,
        impact: 'neutral',
        weight: '10%',
      });
    }

    // Risk factor
    if (risk.inventoryRiskScore > 50) {
      factors.push({
        factor: `Rủi ro kho cao (${risk.inventoryRiskScore}%) — forecast điều chỉnh giảm`,
        impact: 'negative',
        weight: '10%',
      });
      warnings.push('Rủi ro kho hàng ảnh hưởng đến độ chính xác của dự đoán');
    }

    // Anomaly warnings
    const criticalAnomalies = anomalies.filter(a => a.severity === 'critical');
    if (criticalAnomalies.length > 0) {
      warnings.push(...criticalAnomalies.map(a => a.description));
    }

    // Data quality
    let dataQuality: ForecastExplanation['dataQuality'] = 'good';
    if (confidence >= 75) dataQuality = 'excellent';
    else if (confidence >= 50) dataQuality = 'good';
    else if (confidence >= 25) dataQuality = 'fair';
    else dataQuality = 'poor';

    const summary = trendDirection === 'up'
      ? `Dự đoán doanh thu tuần tới tăng so với tuần này. `
        + `Base forecast: ${final.toLocaleString('vi-VN')}đ. `
        + `Độ tin cậy: ${confidence}%.`
      : trendDirection === 'down'
      ? `Dự đoán doanh thu tuần tới giảm. `
        + `Base forecast: ${final.toLocaleString('vi-VN')}đ. `
        + `Cần hành động kích cầu.`
      : `Dự đoán doanh thu tuần tới ổn định. `
        + `Base forecast: ${final.toLocaleString('vi-VN')}đ. `
        + `Độ tin cậy: ${confidence}%.`;

    return {
      summary,
      factors,
      warnings,
      dataQuality,
      daysUsed: revenue.trend30Days.length,
      algorithm: 'Smart Forecast Engine v1.0 (WMA + EWMA + Trend + Seasonality + Risk)',
    };
  }
}
