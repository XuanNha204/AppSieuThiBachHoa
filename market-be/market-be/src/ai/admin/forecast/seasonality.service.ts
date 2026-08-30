/**
 * Seasonality Service
 * Day-of-week seasonality detection and weekend/weekday pattern analysis.
 *
 * Key features:
 * - Average revenue by day of week (Sunday=0 through Saturday=6)
 * - Weekend boost detection (+15% for Sat/Sun)
 * - Monday dip detection (-5%)
 * - Seasonality multiplier for forecast adjustment
 */

import { Injectable } from '@nestjs/common';
import { Logger } from '@nestjs/common';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface DayOfWeekPattern {
  dayOfWeek: number; // 0=Sun, 1=Mon, ..., 6=Sat
  dayName: string;
  avgRevenue: number;
  avgOrders: number;
  orderCount: number; // how many weeks have data for this day
  /** How much this day differs from overall average (positive = above avg) */
  deviationPct: number;
  /** Multiplier for forecast (e.g. 1.15 for weekend boost) */
  multiplier: number;
}

export interface SeasonalityResult {
  /** Day-of-week patterns for all 7 days */
  dayOfWeekPatterns: DayOfWeekPattern[];
  /** Weekend vs weekday comparison */
  weekendBoostPct: number;
  weekdayDipPct: number;
  /** Is weekend significantly higher? */
  hasWeekendBoost: boolean;
  /** Is Monday significantly lower? */
  hasMondayDip: boolean;
  /** Overall seasonality score (0-1, higher = stronger pattern) */
  seasonalityScore: number;
  /** Today's day-of-week (0-6) */
  currentDayOfWeek: number;
  /** Today's seasonality multiplier */
  todayMultiplier: number;
  /** Forecast for next 7 days with seasonality applied */
  next7DaysForecast: Array<{ date: string; dayName: string; multiplier: number; projectedRevenue: number }>;
  /** Human-readable insights */
  insights: string[];
}

// ─── Constants ────────────────────────────────────────────────────────────────

const DAY_NAMES = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

// Multipliers for each day of week based on typical Vietnamese ecommerce patterns
const DEFAULT_MULTIPLIERS: Record<number, number> = {
  0: 1.05,  // Sunday: slightly up
  1: 0.90,  // Monday: dip
  2: 0.95,  // Tuesday: slightly down
  3: 1.00,  // Wednesday: normal
  4: 1.05,  // Thursday: slight up
  5: 1.15,  // Friday: building up
  6: 1.20,  // Saturday: peak
};

// ─── Service ──────────────────────────────────────────────────────────────────

@Injectable()
export class SeasonalityService {
  private readonly logger = new Logger(SeasonalityService.name);

  /**
   * Analyze day-of-week patterns from historical revenue data.
   */
  analyzeSeasonality(
    trend7Days: Array<{ date: string; revenue: number; dayName: string }>,
    trend30Days: Array<{ date: string; revenue: number }>,
  ): SeasonalityResult {
    const log = (msg: string) => this.logger.log(`[SEASONALITY] ${msg}`);
    const now = new Date();

    // ─── Aggregate by day of week ───────────────────────────────────────────
    // Use 30-day data for more reliable patterns
    const dayAggregates: Record<number, { revenues: number[]; count: number }> = {};
    for (let i = 0; i < 7; i++) {
      dayAggregates[i] = { revenues: [], count: 0 };
    }

    for (const day of trend30Days) {
      const parts = day.date.split('/');
      const date = new Date(now.getFullYear(), parseInt(parts[1] || '1') - 1, parseInt(parts[0] || '1'));
      const dow = date.getDay();
      if (dayAggregates[dow]) {
        dayAggregates[dow].revenues.push(day.revenue);
        dayAggregates[dow].count++;
      }
    }

    // Also add 7-day data
    for (const day of trend7Days) {
      const parts = day.date.split('/');
      const date = new Date(now.getFullYear(), parseInt(parts[1] || '1') - 1, parseInt(parts[0] || '1'));
      const dow = date.getDay();
      if (dayAggregates[dow]) {
        dayAggregates[dow].revenues.push(day.revenue);
        dayAggregates[dow].count++;
      }
    }

    // ─── Compute average revenue per day of week ──────────────────────────────
    const overallAvgRevenue = trend30Days.length > 0
      ? trend30Days.reduce((s, d) => s + d.revenue, 0) / trend30Days.length
      : 0;

    const dayOfWeekPatterns: DayOfWeekPattern[] = Object.entries(dayAggregates).map(([dowStr, agg]) => {
      const dow = parseInt(dowStr);
      const avgRevenue = agg.revenues.length > 0
        ? agg.revenues.reduce((a, b) => a + b, 0) / agg.revenues.length
        : overallAvgRevenue;

      const avgOrders = agg.count; // Each entry is one day

      const deviationPct = overallAvgRevenue > 0
        ? ((avgRevenue - overallAvgRevenue) / overallAvgRevenue) * 100
        : 0;

      // Use observed deviation if enough data, otherwise fall back to defaults
      const hasEnoughData = agg.revenues.length >= 2;
      const observedMultiplier = 1 + deviationPct / 100;
      const multiplier = hasEnoughData
        ? this.clampMultiplier(observedMultiplier)
        : DEFAULT_MULTIPLIERS[dow];

      return {
        dayOfWeek: dow,
        dayName: DAY_NAMES[dow],
        avgRevenue: Math.round(avgRevenue),
        avgOrders: avgOrders,
        orderCount: agg.count,
        deviationPct: Math.round(deviationPct * 10) / 10,
        multiplier: Math.round(multiplier * 100) / 100,
      };
    });

    // ─── Weekend vs weekday comparison ────────────────────────────────────────
    const weekendDays = dayOfWeekPatterns.filter(d => d.dayOfWeek === 0 || d.dayOfWeek === 6);
    const weekdayDays = dayOfWeekPatterns.filter(d => d.dayOfWeek >= 1 && d.dayOfWeek <= 5);

    const weekendAvg = weekendDays.reduce((s, d) => s + d.avgRevenue, 0) / (weekendDays.length || 1);
    const weekdayAvg = weekdayDays.reduce((s, d) => s + d.avgRevenue, 0) / (weekdayDays.length || 1);

    const weekendBoostPct = weekdayAvg > 0 ? ((weekendAvg - weekdayAvg) / weekdayAvg) * 100 : 0;
    const weekdayDipPct = weekdayAvg > 0 ? ((dayOfWeekPatterns[1]?.avgRevenue ?? 0 - weekdayAvg) / weekdayAvg) * 100 : 0;

    const hasWeekendBoost = weekendBoostPct > 5;
    const hasMondayDip = weekdayDipPct < -5;

    // ─── Seasonality score ────────────────────────────────────────────────────
    const avgDeviation = dayOfWeekPatterns.reduce((s, d) => s + Math.abs(d.deviationPct), 0) / 7;
    const seasonalityScore = Math.min(1, avgDeviation / 30); // 0–1 scale, 30% avg deviation = max score

    // ─── Today's multiplier ───────────────────────────────────────────────────
    const currentDayOfWeek = now.getDay();
    const todayPattern = dayOfWeekPatterns.find(d => d.dayOfWeek === currentDayOfWeek);
    const todayMultiplier = todayPattern?.multiplier ?? 1.0;

    // ─── Next 7 days forecast with seasonality ──────────────────────────────
    const next7DaysForecast = this.projectNext7Days(
      dayOfWeekPatterns,
      overallAvgRevenue,
      currentDayOfWeek,
    );

    // ─── Insights ────────────────────────────────────────────────────────────
    const insights: string[] = [];

    if (hasWeekendBoost) {
      insights.push(`Cuối tuần doanh thu cao hơn ${weekendBoostPct.toFixed(0)}% so với ngày thường — nên tăng inventory`);
    }
    if (hasMondayDip) {
      insights.push(`Thứ 2 thường thấp hơn — giảm chi phí marketing vào ngày này`);
    }
    if (seasonalityScore < 0.2) {
      insights.push('Doanh thu ổn định theo ngày — không có mô hình seasonality rõ ràng');
    }

    log(`seasonalityScore=${(seasonalityScore * 100).toFixed(0)}%, weekendBoost=${weekendBoostPct.toFixed(1)}%, hasWeekendBoost=${hasWeekendBoost}, hasMondayDip=${hasMondayDip}`);

    return {
      dayOfWeekPatterns,
      weekendBoostPct: Math.round(weekendBoostPct * 10) / 10,
      weekdayDipPct: Math.round(weekdayDipPct * 10) / 10,
      hasWeekendBoost,
      hasMondayDip,
      seasonalityScore: Math.round(seasonalityScore * 100) / 100,
      currentDayOfWeek,
      todayMultiplier,
      next7DaysForecast,
      insights,
    };
  }

  /**
   * Apply seasonality multiplier to a base forecast.
   */
  applySeasonality(
    baseRevenue: number,
    seasonalityResult: SeasonalityResult,
  ): { adjusted: number; multiplier: number } {
    // Use today's multiplier as the base adjustment
    return {
      adjusted: Math.round(baseRevenue * seasonalityResult.todayMultiplier),
      multiplier: seasonalityResult.todayMultiplier,
    };
  }

  /**
   * Project revenue for next 7 days using day-of-week patterns.
   */
  private projectNext7Days(
    patterns: DayOfWeekPattern[],
    baseAvg: number,
    _startDow: number,
  ): Array<{ date: string; dayName: string; multiplier: number; projectedRevenue: number }> {
    const result = [];
    const now = new Date();

    for (let i = 0; i < 7; i++) {
      const futureDate = new Date(now);
      futureDate.setDate(now.getDate() + i);
      const dow = futureDate.getDay();
      const pattern = patterns.find(p => p.dayOfWeek === dow);
      const multiplier = pattern?.multiplier ?? 1.0;
      const projectedRevenue = isNaN(baseAvg) || isNaN(multiplier)
        ? 0
        : Math.round(baseAvg * multiplier);

      result.push({
        date: `${futureDate.getDate()}/${futureDate.getMonth() + 1}`,
        dayName: DAY_NAMES[dow],
        multiplier: Math.round(multiplier * 100) / 100,
        projectedRevenue,
      });
    }

    return result;
  }

  /**
   * Clamp multiplier to reasonable range (0.5 to 1.5).
   */
  private clampMultiplier(m: number): number {
    return Math.max(0.5, Math.min(1.5, m));
  }
}
