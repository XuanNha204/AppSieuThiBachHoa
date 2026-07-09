/**
 * Trend Analysis Service
 * Weighted trend calculation with day-recentcy bias.
 *
 * Key features:
 * - Recent days weighted higher (today 40%, yesterday 25%, 2d ago 15%, older 10%)
 * - Growth rate calculation with multiple time windows
 * - Trend stability scoring
 */

import { Injectable } from '@nestjs/common';
import { Logger } from '@nestjs/common';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface DailyRevenue {
  date: Date;
  revenue: number;
  dayOfWeek: number; // 0=Sun, 6=Sat
  dayName: string;
  orderCount: number;
}

export interface WeightedTrendResult {
  /** Raw growth rate (unclamped) */
  rawGrowthPct: number;
  /** Clamped growth rate (-50% to +50%) */
  clampedGrowthPct: number;
  /** Trend direction */
  direction: 'up' | 'down' | 'stable';
  /** How stable/consistent the trend is (0-1) */
  stability: number;
  /** Trend score: positive = bullish, negative = bearish, 0 = neutral */
  trendScore: number;
  /** Days of data used */
  daysUsed: number;
  /** Revenue by day used for calculation */
  dayBreakdown: Array<{ date: string; revenue: number; weight: number; contribution: number }>;
  /** Warning if growth is extreme */
  warning?: string;
}

export interface TrendAnalysisResult {
  /** Weekly trend */
  weekly: WeightedTrendResult;
  /** Monthly trend */
  monthly: WeightedTrendResult;
  /** Combined trend score (-100 to +100) */
  combinedScore: number;
  /** All warnings */
  warnings: string[];
  /** Key insights */
  insights: string[];
}

// ─── Weights by recency ───────────────────────────────────────────────────────
// Today gets highest weight, decreasing linearly toward older days

const DAY_WEIGHTS: Record<number, number> = {
  0: 0.10, // 7+ days ago: 10%
  1: 0.10,
  2: 0.15, // 2 days ago: 15%
  3: 0.25, // yesterday: 25%
  4: 0.40, // today: 40%
};

const WEIGHT_SUM = Object.values(DAY_WEIGHTS).reduce((a, b) => a + b, 0); // = 1.0

function getDayWeight(daysAgo: number): number {
  if (daysAgo <= 0) return DAY_WEIGHTS[4]; // today
  if (daysAgo === 1) return DAY_WEIGHTS[3]; // yesterday
  if (daysAgo === 2) return DAY_WEIGHTS[2]; // 2 days ago
  if (daysAgo <= 4) return DAY_WEIGHTS[1]; // 3-4 days ago
  return DAY_WEIGHTS[0]; // 5+ days ago
}

// ─── Service ──────────────────────────────────────────────────────────────────

@Injectable()
export class TrendAnalysisService {
  private readonly logger = new Logger(TrendAnalysisService.name);

  /**
   * Analyze trend for a set of daily revenues.
   * Compares recent period vs previous period with weighted recency.
   */
  analyzeTrend(
    recentDays: DailyRevenue[],
    previousDays: DailyRevenue[],
    label: string,
  ): WeightedTrendResult {
    const log = (msg: string) => this.logger.log(`[WEIGHTED_TREND][${label}] ${msg}`);

    const recentTotal = recentDays.reduce((s, d) => s + d.revenue, 0);
    const previousTotal = previousDays.reduce((s, d) => s + d.revenue, 0);

    const recentAvg = recentDays.length > 0 ? recentTotal / recentDays.length : 0;
    const previousAvg = previousDays.length > 0 ? previousTotal / previousDays.length : 0;

    // ─── Raw growth rate ───────────────────────────────────────────────────
    const rawGrowthPct = previousAvg > 0
      ? ((recentAvg - previousAvg) / previousAvg) * 100
      : 0;

    // ─── Clamped growth rate ────────────────────────────────────────────────
    const clampedGrowthPct = this.clampGrowth(rawGrowthPct);

    // ─── Direction ─────────────────────────────────────────────────────────
    const direction: 'up' | 'down' | 'stable' =
      clampedGrowthPct > 10 ? 'up' :
      clampedGrowthPct < -10 ? 'down' : 'stable';

    // ─── Stability (coefficient of variation) ──────────────────────────────
    const stability = this.calculateStability(recentDays);

    // ─── Day breakdown with weights ─────────────────────────────────────────
    const dayBreakdown = this.computeDayBreakdown(recentDays);

    // ─── Trend score ────────────────────────────────────────────────────────
    const trendScore = Math.round(
      clampedGrowthPct * stability * 10 // max ≈ ±500
    );

    // ─── Warnings ───────────────────────────────────────────────────────────
    let warning: string | undefined;
    if (rawGrowthPct > 100) {
      warning = `Tăng trưởng cực kỳ cao (${rawGrowthPct.toFixed(0)}%) — có thể do khuyến mãi hoặc anomaly`;
    } else if (rawGrowthPct < -75) {
      warning = `Giảm mạnh (${rawGrowthPct.toFixed(0)}%) — kiểm tra anomalies`;
    } else if (recentDays.filter(d => d.revenue === 0).length > recentDays.length * 0.5) {
      warning = 'Nhiều ngày không có doanh thu — dữ liệu không đầy đủ';
    }

    log(`rawGrowth=${rawGrowthPct.toFixed(1)}%, clamped=${clampedGrowthPct.toFixed(1)}%, direction=${direction}, stability=${(stability * 100).toFixed(0)}%, score=${trendScore}`);

    return {
      rawGrowthPct: Math.round(rawGrowthPct * 10) / 10,
      clampedGrowthPct: Math.round(clampedGrowthPct * 10) / 10,
      direction,
      stability,
      trendScore,
      daysUsed: recentDays.length,
      dayBreakdown,
      warning,
    };
  }

  /**
   * Clamp growth rate to prevent extreme predictions.
   * Growth beyond ±50% is clamped to ±50%.
   */
  clampGrowth(growthPct: number): number {
    const MIN = -50;
    const MAX = 50;
    return Math.max(MIN, Math.min(MAX, growthPct));
  }

  /**
   * Calculate stability score (0–1) based on coefficient of variation.
   * Lower CV = more stable = higher score.
   */
  private calculateStability(days: DailyRevenue[]): number {
    if (days.length < 2) return 0.3;

    const revenues = days.map(d => d.revenue);
    const mean = revenues.reduce((a, b) => a + b, 0) / revenues.length;

    if (mean === 0) return 0.2; // No revenue = low stability

    const variance = revenues.reduce((s, r) => s + Math.pow(r - mean, 2), 0) / revenues.length;
    const stdDev = Math.sqrt(variance);
    const cv = stdDev / mean; // Coefficient of variation

    // CV < 0.3 = high stability (score 1.0)
    // CV > 1.5 = low stability (score 0.1)
    const stability = Math.max(0.1, Math.min(1.0, 1 - (cv - 0.3) / 1.2));
    return Math.round(stability * 100) / 100;
  }

  /**
   * Compute contribution of each day to the weighted average.
   */
  private computeDayBreakdown(
    days: DailyRevenue[],
  ): Array<{ date: string; revenue: number; weight: number; contribution: number }> {
    return days
      .filter(d => d && d.date instanceof Date && !isNaN(d.date.getTime()))
      .map((d, idx) => {
        const weight = getDayWeight(idx);
        return {
          date: d.date.toISOString().slice(0, 10),
          revenue: d.revenue,
          weight: Math.round(weight * 1000) / 1000,
          contribution: Math.round(d.revenue * weight),
        };
      });
  }

  /**
   * Full trend analysis combining weekly and monthly.
   */
  analyzeFullTrend(
    trend7Days: Array<{ date: string; revenue: number; dayName: string }>,
    trend30Days: Array<{ date: string; revenue: number }>,
    today: Date,
  ): TrendAnalysisResult {
    const log = (msg: string) => this.logger.log(`[TREND_ANALYSIS] ${msg}`);

    // Build DailyRevenue arrays for analysis — filter out undefined/null entries
    const recent7 = trend7Days.slice(0, 7).filter(Boolean);
    const previous7 = this.getPreviousPeriodDays(trend7Days, 7, 7, today).filter(Boolean);

    const recent30 = trend30Days.slice(0, 30).filter(Boolean);
    const previous30 = this.getPreviousPeriodDays(trend30Days, 30, 30, today).filter(Boolean);

    const weekly = this.analyzeTrend(
      recent7.map(d => this.toDailyRevenue(d, today)),
      previous7.map(d => this.toDailyRevenue30(d, today)),
      'weekly',
    );

    const monthly = this.analyzeTrend(
      recent30.map(d => this.toDailyRevenue30(d, today)),
      previous30.map(d => this.toDailyRevenue30(d, today)),
      'monthly',
    );

    // Combined score: weekly is more important (60%) than monthly (40%)
    const combinedScore = Math.round(
      weekly.trendScore * 0.6 + monthly.trendScore * 0.4,
    );

    const warnings = [weekly.warning, monthly.warning].filter((w): w is string => !!w);

    const insights: string[] = [];
    if (weekly.direction === 'up' && weekly.stability > 0.7) {
      insights.push('Xu hướng tăng ổn định — duy trì chiến lược hiện tại');
    } else if (weekly.direction === 'down') {
      insights.push('Xu hướng giảm — cần hành động kích cầu');
    } else if (weekly.stability < 0.4) {
      insights.push('Doanh thu biến động mạnh — khó dự đoán chính xác');
    }

    log(`combinedScore=${combinedScore}, weekly=${weekly.direction}, monthly=${monthly.direction}, warnings=${warnings.length}`);

    return { weekly, monthly, combinedScore, warnings, insights };
  }

  private toDailyRevenue(
    d: { date: string; revenue: number; dayName?: string },
    refDate: Date,
  ): DailyRevenue {
    const date = new Date(d.date);
    return {
      date,
      revenue: d.revenue,
      dayOfWeek: date.getDay(),
      dayName: d.dayName || '',
      orderCount: 0,
    };
  }

  private toDailyRevenue30(
    d: { date: string; revenue: number },
    refDate: Date,
  ): DailyRevenue {
    const date = new Date(d.date);
    return {
      date,
      revenue: d.revenue,
      dayOfWeek: date.getDay(),
      dayName: '',
      orderCount: 0,
    };
  }

  private getPreviousPeriodDays(
    days: Array<{ date: string; revenue: number }>,
    count: number,
    offset: number,
    refDate: Date,
  ): Array<{ date: string; revenue: number }> {
    const result: Array<{ date: string; revenue: number }> = [];
    for (let i = count; i < count + offset && i < days.length; i++) {
      result.push(days[i]);
    }
    return result;
  }
}
