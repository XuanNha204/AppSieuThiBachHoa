/**
 * Customer Insights Service
 * AI-powered customer segmentation, churn risk analysis, and retention insights.
 *
 * Features:
 * - Customer segmentation (VIP, Loyal, Active, At-Risk, Churned, New)
 * - Churn risk scoring (0-100) with multi-factor analysis
 * - Next purchase prediction
 * - Recommended actions per customer segment
 */

import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Order, OrderDocument } from '../../schemas/order.schema';
import { User, UserDocument } from '../../schemas/user.schema';
import { isRevenueOrder } from '../../common/utils/order.utils';
import type {
  RevenueAnalytics,
  OrderAnalytics,
  ProductAnalytics,
  CustomerAnalytics,
} from '../admin/ai-admin-prediction.service';

// ─── Types ────────────────────────────────────────────────────────────────────

export type CustomerSegment = 'vip' | 'loyal' | 'active' | 'at_risk' | 'churned' | 'new';
export type CustomerUrgency = 'critical' | 'high' | 'medium' | 'low';

export interface CustomerInsight {
  customerId: string;
  name: string;
  email: string;
  segment: CustomerSegment;
  totalOrders: number;
  totalSpent: number;
  avgOrderValue: number;
  lastOrderDate: Date;
  daysSinceLastOrder: number;
  churnRiskScore: number; // 0-100
  churnReason: string;
  recommendedActions: string[];
  urgency: CustomerUrgency;
  lifetimeValue: number;
  predictedNextPurchase: Date;
  tags: string[];
}

interface LeanOrder {
  _id: any;
  userId: any;
  items: Array<{ productId: any; quantity: number; total: number; price: number }>;
  subtotal: number;
  total: number;
  status: string;
  payment?: { status?: string };
  createdAt?: Date;
  updatedAt?: Date;
}

interface LeanUser {
  _id: any;
  name?: string;
  email: string;
  createdAt?: Date;
}

// ─── Service ──────────────────────────────────────────────────────────────────

@Injectable()
export class CustomerInsightsService {
  private readonly logger = new Logger(CustomerInsightsService.name);

  constructor(
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
  ) {}

  // ─── Main entry point ───────────────────────────────────────────────────────

  /**
   * Analyze all customers and return insights including segmentation,
   * churn risk, and recommended actions.
   */
  async analyzeCustomers(
    orders?: LeanOrder[],
    users?: LeanUser[],
  ): Promise<CustomerInsight[]> {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);

    // Fetch data if not provided
    const [recentOrders, allUsers] = await Promise.all([
      orders ?? this.orderModel
        .find({ createdAt: { $gte: ninetyDaysAgo } })
        .lean<LeanOrder[]>(),
      users ?? this.userModel.find({ role: 'user' }).lean<LeanUser[]>(),
    ]);

    this.logger.log(`[CUSTOMER_INSIGHTS] Analyzing ${allUsers.length} users from ${recentOrders.length} orders`);

    // Group orders by user
    const userOrderMap = this.buildUserOrderMap(recentOrders);

    // Compute insights per user
    const insights: CustomerInsight[] = [];

    for (const user of allUsers) {
      const uid = user._id.toString();
      const userOrders = userOrderMap.get(uid) ?? [];

      const insight = this.computeUserInsight(user, userOrders, now);
      insights.push(insight);
    }

    this.logger.log(`[CUSTOMER_INSIGHTS] Segments: ${
      ['vip', 'loyal', 'active', 'at_risk', 'churned', 'new']
        .map(s => `${s}=${insights.filter(i => i.segment === s).length}`)
        .join(', ')
    }`);

    return insights;
  }

  /**
   * Get customers at risk of churning (at_risk or churned segments).
   */
  async getAtRiskCustomers(): Promise<CustomerInsight[]> {
    const all = await this.analyzeCustomers();
    return all.filter(c => c.segment === 'at_risk' || c.segment === 'churned');
  }

  /**
   * Get VIP customers with highest lifetime value.
   */
  async getVipCustomers(): Promise<CustomerInsight[]> {
    const all = await this.analyzeCustomers();
    return all
      .filter(c => c.segment === 'vip')
      .sort((a, b) => b.lifetimeValue - a.lifetimeValue);
  }

  /**
   * Generate AI prompt context for retention campaigns.
   */
  async getRetentionCampaign(): Promise<string> {
    const insights = await this.analyzeCustomers();

    const atRisk = insights.filter(c => c.segment === 'at_risk' || c.segment === 'churned');
    const loyal = insights.filter(c => c.segment === 'loyal');
    const vip = insights.filter(c => c.segment === 'vip');
    const newCustomers = insights.filter(c => c.segment === 'new');

    const topRetention = atRisk
      .sort((a, b) => b.lifetimeValue - a.lifetimeValue)
      .slice(0, 10);

    return `
=== RETENTION CAMPAIGN CONTEXT ===

[OVERVIEW]
- Total customers analyzed: ${insights.length}
- VIP customers (${vip.length}): Top spenders, maintain relationship
- Loyal customers (${loyal.length}): Regular buyers, upsell opportunities
- At-risk customers (${atRisk.length}): Need re-engagement
- New customers (${newCustomers.length}): Nurture into loyalty

[TOP RETENTION TARGETS — High-Value At-Risk Customers]
${topRetention.map((c, i) => `
${i + 1}. ${c.name} (${c.email})
   - Segment: ${c.segment} | Orders: ${c.totalOrders} | Spent: ${c.totalSpent.toLocaleString('vi-VN')}đ
   - Days since last order: ${c.daysSinceLastOrder} | Churn risk: ${c.churnRiskScore}%
   - Last order: ${c.lastOrderDate ? c.lastOrderDate.toLocaleDateString('vi-VN') : 'Never'}
   - Tags: ${c.tags.join(', ')}
   - Recommended: ${c.recommendedActions.join('; ')}
`).join('\n')}

[RECOMMENDED ACTIONS]
${this.generateRetentionActions(insights)}

[CAMPAIGN PRIORITIES]
1. Immediate (Critical urgency): ${atRisk.filter(c => c.urgency === 'critical').length} customers
2. High priority: ${atRisk.filter(c => c.urgency === 'high').length} customers
3. Medium priority: ${atRisk.filter(c => c.urgency === 'medium').length} customers

[SEGMENT-SPECIFIC MESSAGES]
- VIP: Exclusive offers, early access, loyalty rewards
- Loyal: Bundle deals, cross-sell recommendations
- At-Risk: Win-back discounts, personalized re-engagement
- New: Welcome series, product education

[KEY METRICS]
- Average churn risk: ${Math.round(insights.reduce((s, c) => s + c.churnRiskScore, 0) / insights.length)}%
- VIP revenue contribution: ${vip.reduce((s, c) => s + c.totalSpent, 0).toLocaleString('vi-VN')}đ
- At-risk revenue at stake: ${atRisk.reduce((s, c) => s + c.totalSpent, 0).toLocaleString('vi-VN')}đ
`.trim();
  }

  // ─── Core computation ────────────────────────────────────────────────────────

  /**
   * Compute insight for a single user from their order history.
   */
  private computeUserInsight(
    user: LeanUser,
    orders: LeanOrder[],
    now: Date,
  ): CustomerInsight {
    // Filter to revenue-generating orders
    const revenueOrders = orders.filter(o => isRevenueOrder(o));

    const totalOrders = revenueOrders.length;
    const totalSpent = revenueOrders.reduce((s, o) => s + (o.total || 0), 0);
    const avgOrderValue = totalOrders > 0 ? Math.round(totalSpent / totalOrders) : 0;

    // Last order date
    const sortedOrders = [...revenueOrders].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    const lastOrderDate = sortedOrders.length > 0
      ? new Date(sortedOrders[0].createdAt)
      : new Date(0);
    const daysSinceLastOrder = sortedOrders.length > 0
      ? Math.floor((now.getTime() - lastOrderDate.getTime()) / (24 * 60 * 60 * 1000))
      : 999;

    // Segment determination
    const segment = this.determineSegment(totalOrders, totalSpent, daysSinceLastOrder, now, user);

    // Churn risk score
    const { score: churnRiskScore, reason: churnReason } = this.computeChurnRisk(
      totalOrders,
      avgOrderValue,
      daysSinceLastOrder,
      revenueOrders,
    );

    // Urgency
    const urgency = this.determineUrgency(segment, churnRiskScore, daysSinceLastOrder);

    // Recommended actions
    const recommendedActions = this.generateRecommendedActions(
      segment,
      churnRiskScore,
      totalOrders,
      avgOrderValue,
      daysSinceLastOrder,
    );

    // Lifetime value (proxy: total spent with risk multiplier)
    const lifetimeValue = this.computeLifetimeValue(totalSpent, segment, churnRiskScore);

    // Next purchase prediction
    const predictedNextPurchase = this.predictNextPurchase(revenueOrders, now);

    // Tags
    const tags = this.generateTags(segment, totalOrders, totalSpent, churnRiskScore);

    return {
      customerId: user._id.toString(),
      name: user.name || 'Unknown',
      email: user.email || '',
      segment,
      totalOrders,
      totalSpent,
      avgOrderValue,
      lastOrderDate,
      daysSinceLastOrder,
      churnRiskScore,
      churnReason,
      recommendedActions,
      urgency,
      lifetimeValue,
      predictedNextPurchase,
      tags,
    };
  }

  /**
   * Segment a customer based on order history and recency.
   *
   * Logic:
   * - vip: totalSpent > 5M AND orders > 10
   * - loyal: orders > 5 OR (orders > 2 AND daysSinceLastOrder < 14)
   * - active: orders > 0 AND daysSinceLastOrder < 30
   * - at_risk: orders > 0 AND daysSinceLastOrder 30-60
   * - churned: orders > 0 AND daysSinceLastOrder > 60
   * - new: orders > 0 AND daysSinceLastOrder < 7
   */
  private determineSegment(
    totalOrders: number,
    totalSpent: number,
    daysSinceLastOrder: number,
    now: Date,
    user: LeanUser,
  ): CustomerSegment {
    // VIP: spent > 5M AND orders > 10
    if (totalSpent > 5_000_000 && totalOrders > 10) return 'vip';

    // Loyal: orders > 5 OR (orders > 2 AND recency < 14 days)
    if (totalOrders > 5) return 'loyal';
    if (totalOrders > 2 && daysSinceLastOrder < 14) return 'loyal';

    // New: has orders AND very recent (< 7 days)
    if (totalOrders > 0 && daysSinceLastOrder < 7) return 'new';

    // Churned: has orders AND very inactive (> 60 days)
    if (totalOrders > 0 && daysSinceLastOrder > 60) return 'churned';

    // At-Risk: has orders AND moderately inactive (30-60 days)
    if (totalOrders > 0 && daysSinceLastOrder >= 30) return 'at_risk';

    // Active: has orders AND relatively recent (< 30 days)
    if (totalOrders > 0 && daysSinceLastOrder < 30) return 'active';

    // Fallback: consider new user (created recently, no orders yet)
    const daysSinceCreated = Math.floor(
      (now.getTime() - new Date(user.createdAt).getTime()) / (24 * 60 * 60 * 1000),
    );
    if (daysSinceCreated < 7) return 'new';

    return 'active';
  }

  /**
   * Compute churn risk score (0-100) with multi-factor analysis.
   *
   * Base score on recency:
   * - days > 60 → 80-100
   * - days 30-60 → 50-80
   * - days 14-30 → 20-50
   *
   * Modifiers:
   * - Decreasing AOV → +20 risk
   * - Single order → +10 risk
   */
  private computeChurnRisk(
    totalOrders: number,
    avgOrderValue: number,
    daysSinceLastOrder: number,
    revenueOrders: LeanOrder[],
  ): { score: number; reason: string } {
    let score = 0;
    const reasons: string[] = [];

    // ─── Base score from recency ──────────────────────────────────────────────
    if (daysSinceLastOrder > 60) {
      score = 80 + Math.min(20, daysSinceLastOrder - 60);
      reasons.push(`Inactive for ${daysSinceLastOrder} days`);
    } else if (daysSinceLastOrder >= 30) {
      score = 50 + Math.floor((daysSinceLastOrder - 30) / 3);
      reasons.push(`No purchase in ${daysSinceLastOrder} days`);
    } else if (daysSinceLastOrder >= 14) {
      score = 20 + Math.floor((daysSinceLastOrder - 14) * 2);
      reasons.push(`No purchase in ${daysSinceLastOrder} days`);
    } else {
      score = Math.max(0, 20 - daysSinceLastOrder);
    }

    // ─── Modifiers ───────────────────────────────────────────────────────────

    // Decreasing AOV: compare last 2 orders to earlier average
    if (revenueOrders.length >= 2) {
      const sorted = [...revenueOrders].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
      const recentAOV = sorted[0].total || 0;
      const prevAOV = sorted[1].total || 0;

      if (recentAOV < prevAOV * 0.7) {
        score += 20;
        reasons.push(`AOV declining (${prevAOV.toLocaleString('vi-VN')}đ → ${recentAOV.toLocaleString('vi-VN')}đ)`);
      } else if (recentAOV < prevAOV * 0.9) {
        score += 10;
        reasons.push(`Slight AOV decline`);
      }
    }

    // Single order: higher risk
    if (totalOrders === 1) {
      score += 10;
      reasons.push('Only one order — not yet engaged');
    }

    // No recent orders at all
    if (totalOrders === 0) {
      score = 50;
      reasons.push('Never made a purchase');
    }

    // Very recent: low risk
    if (daysSinceLastOrder <= 3) {
      score = Math.min(score, 10);
    }

    const reason = reasons.length > 0 ? reasons[0] : 'Active customer';
    return { score: Math.min(100, score), reason };
  }

  /**
   * Determine urgency level for customer outreach.
   */
  private determineUrgency(
    segment: CustomerSegment,
    churnRiskScore: number,
    daysSinceLastOrder: number,
  ): CustomerUrgency {
    if (segment === 'churned' && churnRiskScore >= 90) return 'critical';
    if (segment === 'at_risk' && daysSinceLastOrder >= 45) return 'critical';
    if (segment === 'churned') return 'high';
    if (segment === 'at_risk') return 'medium';
    if (segment === 'vip' && churnRiskScore >= 30) return 'high';
    if (segment === 'vip') return 'medium';
    return 'low';
  }

  /**
   * Generate recommended actions based on segment and metrics.
   */
  private generateRecommendedActions(
    segment: CustomerSegment,
    churnRiskScore: number,
    totalOrders: number,
    avgOrderValue: number,
    daysSinceLastOrder: number,
  ): string[] {
    const actions: string[] = [];

    switch (segment) {
      case 'vip':
        actions.push('Send exclusive early access for new products');
        if (avgOrderValue < 500_000) actions.push('Upsell with bundle/combo deals');
        actions.push('Personal thank-you message from store');
        actions.push('VIP loyalty rewards program invitation');
        break;

      case 'loyal':
        actions.push('Cross-sell complementary products');
        actions.push('Invite to referral program');
        if (avgOrderValue < 300_000) actions.push('Offer free shipping threshold increase');
        break;

      case 'active':
        actions.push('Re-engage with seasonal promotions');
        actions.push('Recommend trending products');
        actions.push('Offer loyalty points milestone reward');
        break;

      case 'at_risk':
        actions.push('Send win-back discount (10-20% off)');
        actions.push('Highlight new arrivals since last visit');
        actions.push('Personal outreach via email/SMS');
        if (totalOrders >= 3) actions.push('"We miss you" campaign with personalized picks');
        break;

      case 'churned':
        actions.push('aggressive win-back: 25-30% discount or free shipping');
        actions.push('Survey: "What would bring you back?"');
        actions.push('Show recent product improvements/new arrivals');
        actions.push('Consider removing from email list if > 180 days');
        break;

      case 'new':
        actions.push('Welcome series with product education');
        actions.push('First-order discount for second purchase');
        actions.push('Showcase best-sellers and reviews');
        actions.push('Build trust with satisfaction guarantee');
        break;
    }

    return actions;
  }

  /**
   * Compute lifetime value with segment and risk adjustments.
   */
  private computeLifetimeValue(
    totalSpent: number,
    segment: CustomerSegment,
    churnRiskScore: number,
  ): number {
    // Base LTV: total spent
    let ltv = totalSpent;

    // Segment multiplier
    const multipliers: Record<CustomerSegment, number> = {
      vip: 3.0,
      loyal: 2.0,
      active: 1.5,
      at_risk: 0.8,
      churned: 0.3,
      new: 1.2,
    };
    ltv *= multipliers[segment];

    // Risk penalty
    if (churnRiskScore >= 80) ltv *= 0.3;
    else if (churnRiskScore >= 50) ltv *= 0.6;
    else if (churnRiskScore >= 20) ltv *= 0.9;

    return Math.round(ltv);
  }

  /**
   * Predict next purchase date based on order frequency.
   * Formula: avgDaysBetweenOrders * 1.5 (or 7 days if < 2 orders).
   */
  private predictNextPurchase(orders: LeanOrder[], now: Date): Date {
    if (orders.length < 2) {
      return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days default
    }

    const sorted = [...orders].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    // Compute average days between orders
    const gaps: number[] = [];
    for (let i = 0; i < sorted.length - 1; i++) {
      const gap =
        (new Date(sorted[i].createdAt).getTime() -
          new Date(sorted[i + 1].createdAt).getTime()) /
        (24 * 60 * 60 * 1000);
      gaps.push(Math.max(1, gap));
    }

    const avgGap = gaps.reduce((s, g) => s + g, 0) / gaps.length;
    const predictedDays = Math.round(avgGap * 1.5);

    return new Date(now.getTime() + predictedDays * 24 * 60 * 60 * 1000);
  }

  /**
   * Generate descriptive tags for the customer.
   */
  private generateTags(
    segment: CustomerSegment,
    totalOrders: number,
    totalSpent: number,
    churnRiskScore: number,
  ): string[] {
    const tags: string[] = [segment];

    if (totalOrders >= 10) tags.push('high_frequency');
    if (totalSpent >= 5_000_000) tags.push('big_spender');
    if (churnRiskScore >= 70) tags.push('high_churn_risk');
    if (totalOrders === 1) tags.push('one_timer');
    if (totalSpent >= 1_000_000) tags.push('valuable');

    // Price sensitivity tag
    if (totalOrders >= 3) {
      const avg = totalSpent / totalOrders;
      if (avg >= 500_000) tags.push('premium');
      else if (avg >= 200_000) tags.push('mid_range');
      else tags.push('budget_conscious');
    }

    return tags;
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────

  /**
   * Build a map of userId → orders from raw order array.
   */
  private buildUserOrderMap(orders: LeanOrder[]): Map<string, LeanOrder[]> {
    const map = new Map<string, LeanOrder[]>();

    for (const order of orders) {
      const uid = this.extractUserId(order);
      if (!uid) continue;

      if (!map.has(uid)) map.set(uid, []);
      map.get(uid)!.push(order);
    }

    return map;
  }

  /**
   * Extract user ID string from an order, handling various formats.
   */
  private extractUserId(order: LeanOrder): string | null {
    if (!order.userId) return null;

    // Embedded user object: has _id
    if (typeof order.userId === 'object' && (order.userId as any)._id !== undefined) {
      return String((order.userId as any)._id);
    }

    // Mongoose ObjectId instance
    if (typeof order.userId === 'object' && typeof (order.userId as any).toString === 'function') {
      return order.userId.toString();
    }

    // Plain string
    if (typeof order.userId === 'string') return order.userId;

    return null;
  }

  /**
   * Generate retention campaign recommended actions summary.
   */
  private generateRetentionActions(insights: CustomerInsight[]): string {
    const atRisk = insights.filter(c => c.segment === 'at_risk');
    const churned = insights.filter(c => c.segment === 'churned');
    const vip = insights.filter(c => c.segment === 'vip');

    const highValueAtRisk = [...atRisk, ...churned]
      .filter(c => c.lifetimeValue >= 500_000)
      .sort((a, b) => b.lifetimeValue - a.lifetimeValue);

    const actions = [];

    if (highValueAtRisk.length > 0) {
      actions.push(`🎯 HIGH PRIORITY: ${highValueAtRisk.length} high-value customers need immediate win-back (avg LTV: ${Math.round(highValueAtRisk.reduce((s, c) => s + c.lifetimeValue, 0) / highValueAtRisk.length / 1000)}Kđ)`);
    }

    if (atRisk.length > 0) {
      actions.push(`⚠️ AT-RISK: ${atRisk.length} customers inactive 30-60 days — send re-engagement email`);
    }

    if (churned.length > 0) {
      actions.push(`🚨 CHURNED: ${churned.length} customers inactive 60+ days — aggressive discount + feedback survey`);
    }

    if (vip.length > 0) {
      actions.push(`👑 VIP: ${vip.length} VIP customers — maintain with exclusive offers and early access`);
    }

    if (actions.length === 0) {
      actions.push('✅ All customers are active — focus on upsell and referral programs');
    }

    return actions.join('\n');
  }
}
