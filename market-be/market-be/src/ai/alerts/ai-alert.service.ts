/**
 * AI Alert Service
 * Core alert detection engine for ecommerce monitoring.
 * Detects anomalies in revenue, orders, inventory, customers, and categories.
 */

import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Product, ProductDocument } from '../../schemas/product.schema';
import { Order, OrderDocument } from '../../schemas/order.schema';
import { User, UserDocument } from '../../schemas/user.schema';
import {
  RevenueAnalytics,
  OrderAnalytics,
  ProductAnalytics,
  CategoryAnalytics,
} from '../admin/ai-admin-prediction.service';

// ─── Alert Types & Interfaces ─────────────────────────────────────────────────

export type AlertSeverity = 'low' | 'medium' | 'high' | 'critical';
export type AlertType =
  | 'revenue_drop'
  | 'revenue_spike'
  | 'order_spike'
  | 'cancellation_spike'
  | 'low_stock'
  | 'out_of_stock'
  | 'dead_product'
  | 'slow_moving'
  | 'category_drop'
  | 'inactive_user'
  | 'general';

export interface AIAlert {
  id: string;
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  description: string;
  recommendedAction: string;
  confidence: number; // 0-100
  timestamp: Date;
  metadata: Record<string, any>;
  acknowledged: boolean;
  autoResolved: boolean;
}

export interface AlertSummary {
  total: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
  byType: Record<AlertType, number>;
  unacknowledged: number;
}

// ─── Helper Interfaces ────────────────────────────────────────────────────────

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

interface LeanProduct {
  _id: any;
  name: string;
  category: string;
  stock: number;
  price: number;
  updatedAt?: Date;
}

interface LeanUser {
  _id: any;
  name: string;
  email: string;
  role?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

// ─── Alert Service ────────────────────────────────────────────────────────────

@Injectable()
export class AIAlertService {
  private readonly logger = new Logger(AIAlertService.name);
  private readonly activeAlerts: Map<string, AIAlert> = new Map();

  // Severity thresholds for revenue drop
  private readonly REVENUE_DROP_THRESHOLDS = {
    critical: 50,
    high: 30,
    medium: 15,
    low: 5,
  };

  // Severity thresholds for cancellation rate
  private readonly CANCELLATION_RATE_THRESHOLDS = {
    critical: 30,
    high: 20,
    medium: 10,
    low: 0,
  };

  // Severity thresholds for stock level
  private readonly STOCK_THRESHOLDS = {
    critical: 2,
    high: 5,
    medium: 10,
    low: 20,
  };

  // Severity thresholds for days without sales
  private readonly DEAD_PRODUCT_THRESHOLDS = {
    critical: 30,
    high: 21,
    medium: 14,
    low: 7,
  };

  constructor(
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
  ) {}

  // ─── Main Detection Orchestrator ───────────────────────────────────────────

  async detectAllAlerts(
    orders: LeanOrder[],
    products: LeanProduct[],
    users: LeanUser[],
    revenue: RevenueAnalytics,
    recentAlerts?: AIAlert[],
  ): Promise<AIAlert[]> {
    this.logger.log('[AI_ALERT] Starting comprehensive alert detection...');

    const alerts: AIAlert[] = [];

    // Detect revenue alerts
    const revenueAlerts = this.detectRevenueAlerts(revenue, orders);
    alerts.push(...revenueAlerts);

    // Detect stock alerts
    const stockAlerts = this.detectStockAlerts(products);
    alerts.push(...stockAlerts);

    // Detect order pattern alerts
    const orderAlerts = this.detectOrderAlerts(orders);
    alerts.push(...orderAlerts);

    // Detect dead products
    const deadProductAlerts = this.detectDeadProducts(products, orders);
    alerts.push(...deadProductAlerts);

    // Detect customer alerts
    const customerAlerts = this.detectCustomerAlerts(users, orders);
    alerts.push(...customerAlerts);

    // Detect category alerts
    const categoryAlerts = this.detectCategoryAlerts(
      revenue, // Reuse revenue analytics for category info
    );
    alerts.push(...categoryAlerts);

    // Deduplicate and update active alerts
    this.updateActiveAlerts(alerts, recentAlerts);

    this.logger.log(
      `[AI_ALERT] Detection complete: ${alerts.length} alerts generated`,
    );

    return alerts;
  }

  // ─── Revenue Alert Detection ─────────────────────────────────────────────────

  detectRevenueAlerts(
    revenue: RevenueAnalytics,
    orders: LeanOrder[],
  ): AIAlert[] {
    const alerts: AIAlert[] = [];
    const now = new Date();

    // Revenue drop detection (comparing current week vs last week)
    if (revenue.growthWeekPct < 0) {
      const dropPct = Math.abs(revenue.growthWeekPct);
      const severity = this.getRevenueDropSeverity(dropPct);

      if (severity !== null) {
        alerts.push({
          id: this.generateAlertId('revenue_drop'),
          type: 'revenue_drop',
          severity,
          title: `Revenue Drop: ${dropPct.toFixed(1)}% decline`,
          description: `Weekly revenue has dropped ${dropPct.toFixed(1)}% compared to last week. Current: ${revenue.weekCurrent.toLocaleString()}đ vs Last: ${revenue.weekLast.toLocaleString()}đ.`,
          recommendedAction: this.getRevenueDropAction(revenue),
          confidence: this.calculateConfidence(dropPct, 50),
          timestamp: now,
          metadata: {
            currentRevenue: revenue.weekCurrent,
            previousRevenue: revenue.weekLast,
            dropPercentage: dropPct,
            todayRevenue: revenue.today,
            avgDailyRevenue: revenue.avgDailyRevenue,
            trend30Days: revenue.trend30Days,
          },
          acknowledged: false,
          autoResolved: false,
        });
      }
    }

    // Revenue spike detection (abnormal increase >50% in short period)
    if (revenue.growthWeekPct > 50) {
      const spikePct = revenue.growthWeekPct;
      alerts.push({
        id: this.generateAlertId('revenue_spike'),
        type: 'revenue_spike',
        severity: spikePct > 100 ? 'critical' : spikePct > 75 ? 'high' : 'medium',
        title: `Revenue Spike: +${spikePct.toFixed(1)}% increase`,
        description: `Weekly revenue has increased by ${spikePct.toFixed(1)}% compared to last week. This is an abnormal spike. Current: ${revenue.weekCurrent.toLocaleString()}đ vs Last: ${revenue.weekLast.toLocaleString()}đ.`,
        recommendedAction:
          'Investigate the cause of the spike. Ensure inventory can handle increased demand. Consider capitalizing on the momentum with targeted promotions.',
        confidence: this.calculateConfidence(spikePct, 100),
        timestamp: now,
        metadata: {
          currentRevenue: revenue.weekCurrent,
          previousRevenue: revenue.weekLast,
          spikePercentage: spikePct,
          todayRevenue: revenue.today,
        },
        acknowledged: false,
        autoResolved: false,
      });
    }

    // Monthly revenue drop check
    if (revenue.growthMonthPct < -30) {
      const dropPct = Math.abs(revenue.growthMonthPct);
      alerts.push({
        id: this.generateAlertId('revenue_drop'),
        type: 'revenue_drop',
        severity: dropPct > 50 ? 'critical' : 'high',
        title: `Monthly Revenue Drop: ${dropPct.toFixed(1)}% decline`,
        description: `Monthly revenue has dropped ${dropPct.toFixed(1)}% compared to last month. Current: ${revenue.monthCurrent.toLocaleString()}đ vs Last: ${revenue.monthLast.toLocaleString()}đ.`,
        recommendedAction:
          'Analyze monthly trends and identify root causes. Consider seasonal adjustments, marketing campaigns, or product mix optimization.',
        confidence: this.calculateConfidence(dropPct, 50),
        timestamp: now,
        metadata: {
          currentMonthRevenue: revenue.monthCurrent,
          lastMonthRevenue: revenue.monthLast,
          dropPercentage: dropPct,
        },
        acknowledged: false,
        autoResolved: false,
      });
    }

    return alerts;
  }

  private getRevenueDropSeverity(dropPct: number): AlertSeverity | null {
    if (dropPct >= this.REVENUE_DROP_THRESHOLDS.critical) return 'critical';
    if (dropPct >= this.REVENUE_DROP_THRESHOLDS.high) return 'high';
    if (dropPct >= this.REVENUE_DROP_THRESHOLDS.medium) return 'medium';
    if (dropPct >= this.REVENUE_DROP_THRESHOLDS.low) return 'low';
    return null;
  }

  private getRevenueDropAction(revenue: RevenueAnalytics): string {
    const actions: string[] = [];

    if (revenue.growthWeekPct < -30) {
      actions.push(
        'URGENT: Launch emergency promotional campaign to boost revenue',
      );
    }
    if (revenue.avgDailyRevenue > 0) {
      actions.push(
        `Analyze daily patterns - current avg: ${revenue.avgDailyRevenue.toLocaleString()}đ/day`,
      );
    }
    if (revenue.trend30Days.length > 0) {
      const last7Days = revenue.trend30Days.slice(-7);
      const avgLast7 = last7Days.reduce((s, d) => s + d.revenue, 0) / 7;
      const prev7Days = revenue.trend30Days.slice(-14, -7);
      const avgPrev7 = prev7Days.reduce((s, d) => s + d.revenue, 0) / 7;
      if (avgLast7 < avgPrev7) {
        actions.push('Trend is consistently declining - review pricing and marketing strategy');
      }
    }

    actions.push('Monitor competitor activity and adjust pricing strategy');
    actions.push('Reach out to inactive customers with special offers');

    return actions.join('. ') + '.';
  }

  // ─── Stock Alert Detection ──────────────────────────────────────────────────

  detectStockAlerts(products: LeanProduct[]): AIAlert[] {
    const alerts: AIAlert[] = [];
    const now = new Date();

    for (const product of products) {
      const stock = product.stock;

      // Out of stock alert
      if (stock <= 0) {
        alerts.push({
          id: this.generateAlertId('out_of_stock'),
          type: 'out_of_stock',
          severity: 'critical',
          title: `Out of Stock: ${product.name}`,
          description: `Product "${product.name}" (${product.category || 'uncategorized'}) is completely out of stock. This is directly impacting revenue.`,
          recommendedAction: `Immediately restock "${product.name}". Consider setting up automatic reorder alerts for this product.`,
          confidence: 100,
          timestamp: now,
          metadata: {
            productId: this.getProductId(product),
            productName: product.name,
            category: product.category,
            currentStock: stock,
            price: product.price,
          },
          acknowledged: false,
          autoResolved: false,
        });
      }
      // Low stock alert
      else if (stock > 0 && stock <= this.STOCK_THRESHOLDS.critical) {
        const severity = this.getStockSeverity(stock);
        alerts.push({
          id: this.generateAlertId('low_stock'),
          type: 'low_stock',
          severity,
          title: `Low Stock: ${product.name} (${stock} remaining)`,
          description: `Product "${product.name}" (${product.category || 'uncategorized'}) has critically low stock of ${stock} units. ${
            severity === 'critical'
              ? 'Immediate restock required.'
              : 'Restock soon to avoid stockout.'
          }`,
          recommendedAction: `Restock "${product.name}" ${
            severity === 'critical' ? 'immediately' : 'within the next few days'
          }. Price: ${product.price.toLocaleString()}đ.`,
          confidence: this.calculateConfidence(stock, 20),
          timestamp: now,
          metadata: {
            productId: this.getProductId(product),
            productName: product.name,
            category: product.category,
            currentStock: stock,
            price: product.price,
            threshold: this.STOCK_THRESHOLDS.critical,
          },
          acknowledged: false,
          autoResolved: false,
        });
      }
    }

    return alerts;
  }

  private getStockSeverity(stock: number): AlertSeverity {
    if (stock <= this.STOCK_THRESHOLDS.critical) return 'critical';
    if (stock <= this.STOCK_THRESHOLDS.high) return 'high';
    if (stock <= this.STOCK_THRESHOLDS.medium) return 'medium';
    return 'low';
  }

  // ─── Order Alert Detection ───────────────────────────────────────────────────

  detectOrderAlerts(orders: LeanOrder[]): AIAlert[] {
    const alerts: AIAlert[] = [];
    const now = new Date();

    if (orders.length === 0) return alerts;

    // Calculate order metrics
    const statusCounts = this.countOrderStatuses(orders);
    const totalOrders = orders.length;
    const cancelledOrders = statusCounts['cancelled'] || 0;
    const cancellationRate = (cancelledOrders / totalOrders) * 100;

    // Cancellation spike detection
    if (cancellationRate >= this.CANCELLATION_RATE_THRESHOLDS.medium) {
      const severity = this.getCancellationSeverity(cancellationRate);
      alerts.push({
        id: this.generateAlertId('cancellation_spike'),
        type: 'cancellation_spike',
        severity,
        title: `High Cancellation Rate: ${cancellationRate.toFixed(1)}%`,
        description: `Cancellation rate of ${cancellationRate.toFixed(1)}% is above normal threshold. ${cancelledOrders} out of ${totalOrders} orders were cancelled. ${
          severity === 'critical' || severity === 'high'
            ? 'This indicates potential issues with delivery, pricing, or customer satisfaction.'
            : 'Monitor closely and investigate root causes.'
        }`,
        recommendedAction: this.getCancellationAction(cancellationRate, statusCounts),
        confidence: this.calculateConfidence(cancellationRate, 30),
        timestamp: now,
        metadata: {
          totalOrders,
          cancelledOrders,
          cancellationRate,
          pendingOrders: statusCounts['pending'] || 0,
          completedOrders: statusCounts['completed'] || 0,
          shippingOrders: statusCounts['shipping'] || 0,
          statusBreakdown: statusCounts,
        },
        acknowledged: false,
        autoResolved: false,
      });
    }

    // Order spike detection (abnormal volume)
    const ordersByDay = this.groupOrdersByDay(orders);
    const avgDailyOrders = totalOrders / Math.max(ordersByDay.length, 1);
    const todayOrders = ordersByDay[ordersByDay.length - 1]?.count || 0;

    if (todayOrders > avgDailyOrders * 3 && todayOrders > 10) {
      const spikeMultiplier = todayOrders / avgDailyOrders;
      alerts.push({
        id: this.generateAlertId('order_spike'),
        type: 'order_spike',
        severity: spikeMultiplier > 5 ? 'critical' : spikeMultiplier > 4 ? 'high' : 'medium',
        title: `Order Volume Spike: ${todayOrders} orders today (${spikeMultiplier.toFixed(1)}x average)`,
        description: `Today's order volume is ${spikeMultiplier.toFixed(1)}x the daily average of ${avgDailyOrders.toFixed(0)}. This could be a promotional success, flash sale, or external event driving traffic.`,
        recommendedAction:
          'Ensure customer support is prepared for increased volume. Verify inventory levels can meet demand. Consider extending promotional period if performance is positive.',
        confidence: this.calculateConfidence(spikeMultiplier, 5),
        timestamp: now,
        metadata: {
          todayOrders,
          avgDailyOrders: Math.round(avgDailyOrders),
          spikeMultiplier,
          ordersByDay: ordersByDay.slice(-7),
        },
        acknowledged: false,
        autoResolved: false,
      });
    }

    // Low order volume detection (concerning drop)
    const recentDays = ordersByDay.slice(-7);
    if (recentDays.length >= 3) {
      const recentAvg = recentDays.reduce((s, d) => s + d.count, 0) / recentDays.length;
      if (todayOrders < recentAvg * 0.3 && todayOrders < 3) {
        alerts.push({
          id: this.generateAlertId('general'),
          type: 'general',
          severity: 'medium',
          title: `Low Order Volume: ${todayOrders} orders today`,
          description: `Order volume is significantly below average (${todayOrders} vs ${recentAvg.toFixed(0)} expected). This could indicate technical issues, competitive pressure, or seasonal factors.`,
          recommendedAction:
            'Check website functionality and payment systems. Review recent marketing activities. Consider launching a targeted promotion.',
          confidence: 70,
          timestamp: now,
          metadata: {
            todayOrders,
            expectedOrders: Math.round(recentAvg),
            recentDaysCount: recentDays.length,
          },
          acknowledged: false,
          autoResolved: false,
        });
      }
    }

    return alerts;
  }

  private getCancellationSeverity(rate: number): AlertSeverity {
    if (rate >= this.CANCELLATION_RATE_THRESHOLDS.critical) return 'critical';
    if (rate >= this.CANCELLATION_RATE_THRESHOLDS.high) return 'high';
    if (rate >= this.CANCELLATION_RATE_THRESHOLDS.medium) return 'medium';
    return 'low';
  }

  private getCancellationAction(
    rate: number,
    statusCounts: Record<string, number>,
  ): string {
    const actions: string[] = [];

    if (rate > 30) {
      actions.push('URGENT: Review and address cancellation reasons immediately');
    }
    if ((statusCounts['cancelled'] || 0) > 10) {
      actions.push('Contact recent cancellers to understand their concerns');
    }
    actions.push('Analyze cancellation patterns by time, product, and customer segment');
    actions.push('Improve product descriptions and delivery time estimates');
    actions.push('Consider implementing cancellation prevention strategies');

    return actions.join('. ') + '.';
  }

  private countOrderStatuses(orders: LeanOrder[]): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const order of orders) {
      counts[order.status] = (counts[order.status] || 0) + 1;
    }
    return counts;
  }

  private groupOrdersByDay(
    orders: LeanOrder[],
  ): Array<{ date: string; count: number }> {
    const byDay: Record<string, number> = {};
    for (const order of orders) {
      const date = new Date(order.createdAt);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      byDay[key] = (byDay[key] || 0) + 1;
    }
    return Object.entries(byDay)
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  // ─── Dead Product Detection ─────────────────────────────────────────────────

  detectDeadProducts(
    products: LeanProduct[],
    orders: LeanOrder[],
  ): AIAlert[] {
    const alerts: AIAlert[] = [];
    const now = new Date();

    // Build product sales map from orders
    const productLastSale = new Map<string, Date>();
    const productSalesCount = new Map<string, number>();

    for (const order of orders) {
      const orderDate = new Date(order.createdAt);
      for (const item of order.items || []) {
        const pid = this.extractProductId(item.productId);
        if (!pid) continue;

        const lastSale = productLastSale.get(pid);
        if (!lastSale || orderDate > lastSale) {
          productLastSale.set(pid, orderDate);
        }
        productSalesCount.set(pid, (productSalesCount.get(pid) || 0) + 1);
      }
    }

    // Analyze each product
    for (const product of products) {
      const pid = this.getProductId(product);
      const lastSale = productLastSale.get(pid);
      const salesCount = productSalesCount.get(pid) || 0;

      // No sales at all - dead product
      if (!lastSale) {
        const daysSinceCreation = Math.floor(
          (now.getTime() - new Date(product.updatedAt).getTime()) /
            (1000 * 60 * 60 * 24),
        );

        if (daysSinceCreation >= this.DEAD_PRODUCT_THRESHOLDS.medium) {
          const severity = this.getDeadProductSeverity(daysSinceCreation);
          alerts.push({
            id: this.generateAlertId('dead_product'),
            type: 'dead_product',
            severity,
            title: `Dead Product: ${product.name}`,
            description: `Product "${product.name}" (${
              product.category || 'uncategorized'
            }) has never been sold in ${daysSinceCreation} days since creation. Price: ${product.price.toLocaleString()}đ. Stock: ${product.stock}.`,
            recommendedAction: this.getDeadProductAction(product, daysSinceCreation),
            confidence: this.calculateConfidence(daysSinceCreation, 30),
            timestamp: now,
            metadata: {
              productId: pid,
              productName: product.name,
              category: product.category,
              daysNoSales: daysSinceCreation,
              currentStock: product.stock,
              price: product.price,
            },
            acknowledged: false,
            autoResolved: false,
          });
        }
        continue;
      }

      // Has had sales but no recent sales
      const daysSinceLastSale = Math.floor(
        (now.getTime() - lastSale.getTime()) / (1000 * 60 * 60 * 24),
      );

      if (daysSinceLastSale >= this.DEAD_PRODUCT_THRESHOLDS.low) {
        const severity = this.getDeadProductSeverity(daysSinceLastSale);
        alerts.push({
          id: this.generateAlertId('dead_product'),
          type: 'dead_product',
          severity,
          title: `No Recent Sales: ${product.name} (${daysSinceLastSale} days)`,
          description: `Product "${product.name}" (${
            product.category || 'uncategorized'
          }) last sold ${daysSinceLastSale} days ago. Total historical sales: ${salesCount}. Stock: ${product.stock}.`,
          recommendedAction: this.getDeadProductAction(product, daysSinceLastSale),
          confidence: this.calculateConfidence(daysSinceLastSale, 30),
          timestamp: now,
          metadata: {
            productId: pid,
            productName: product.name,
            category: product.category,
            daysNoSales: daysSinceLastSale,
            totalSales: salesCount,
            currentStock: product.stock,
            price: product.price,
            lastSaleDate: lastSale.toISOString(),
          },
          acknowledged: false,
          autoResolved: false,
        });
      }
    }

    // Slow moving products (high stock, low sales relative to stock)
    for (const product of products) {
      if (product.stock <= 0) continue;

      const salesCount = productSalesCount.get(this.getProductId(product)) || 0;
      const inventoryTurnover = product.stock > 0 ? salesCount / product.stock : 0;

      if (inventoryTurnover < 0.1 && product.stock > 50) {
        alerts.push({
          id: this.generateAlertId('slow_moving'),
          type: 'slow_moving',
          severity: 'medium',
          title: `Slow Moving Inventory: ${product.name}`,
          description: `Product "${product.name}" has ${product.stock} units in stock but only ${salesCount} total sales. Inventory turnover is very low.`,
          recommendedAction: `Consider discounting "${product.name}" to improve turnover, or reduce reorder quantities. Current stock: ${product.stock}, value: ${(product.stock * product.price).toLocaleString()}đ.`,
          confidence: 75,
          timestamp: now,
          metadata: {
            productId: this.getProductId(product),
            productName: product.name,
            category: product.category,
            currentStock: product.stock,
            totalSales: salesCount,
            inventoryTurnover: Math.round(inventoryTurnover * 100) / 100,
            stockValue: product.stock * product.price,
          },
          acknowledged: false,
          autoResolved: false,
        });
      }
    }

    return alerts;
  }

  private getDeadProductSeverity(daysNoSales: number): AlertSeverity {
    if (daysNoSales >= this.DEAD_PRODUCT_THRESHOLDS.critical) return 'critical';
    if (daysNoSales >= this.DEAD_PRODUCT_THRESHOLDS.high) return 'high';
    if (daysNoSales >= this.DEAD_PRODUCT_THRESHOLDS.medium) return 'medium';
    return 'low';
  }

  private getDeadProductAction(product: LeanProduct, daysNoSales: number): string {
    const actions: string[] = [];

    if (daysNoSales > 30) {
      actions.push('Consider removing this product or running a significant promotion');
    }
    if (product.stock > 20) {
      actions.push(
        `Evaluate inventory cost: ${(product.stock * product.price).toLocaleString()}đ tied up`,
      );
    }
    actions.push('Review product positioning and pricing');
    actions.push('Consider seasonal adjustments or bundle deals');
    actions.push('Check customer reviews and feedback for improvement ideas');

    return actions.join('. ') + '.';
  }

  // ─── Customer Alert Detection ───────────────────────────────────────────────

  detectCustomerAlerts(users: LeanUser[], orders: LeanOrder[]): AIAlert[] {
    const alerts: AIAlert[] = [];
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Build set of active users (users with orders in last 30 days)
    const activeUsers = new Set<string>();
    for (const order of orders) {
      if (new Date(order.createdAt) >= thirtyDaysAgo) {
        const uid = this.extractUserId(order.userId);
        if (uid) activeUsers.add(uid);
      }
    }

    // Find inactive users
    const inactiveUsers: LeanUser[] = [];
    for (const user of users) {
      if (user.role !== 'user') continue;
      const uid = this.getUserId(user);
      if (!activeUsers.has(uid)) {
        const lastOrder = this.getUserLastOrder(uid, orders);
        if (lastOrder) {
          inactiveUsers.push(user);
        }
      }
    }

    // Alert for inactive users
    const inactiveThreshold = 30;
    if (inactiveUsers.length > 0) {
      const inactiveWithDays = inactiveUsers.map((u) => {
        const lastOrder = this.getUserLastOrder(this.getUserId(u), orders);
        const daysSince = lastOrder
          ? Math.floor((now.getTime() - new Date(lastOrder).getTime()) / (1000 * 60 * 60 * 24))
          : inactiveThreshold;
        return { user: u, daysSince };
      });

      // Critical inactivity (>60 days)
      const veryInactive = inactiveWithDays.filter((x) => x.daysSince > 60);
      if (veryInactive.length > 0) {
        alerts.push({
          id: this.generateAlertId('inactive_user'),
          type: 'inactive_user',
          severity: 'high',
          title: `${veryInactive.length} Users Inactive >60 Days`,
          description: `${veryInactive.length} customers have not ordered in over 60 days. These customers are at high risk of churning permanently.`,
          recommendedAction:
            'Launch win-back campaign with special offers for these users. Personal outreach may be effective for high-value customers.',
          confidence: 85,
          timestamp: now,
          metadata: {
            inactiveCount: veryInactive.length,
            totalUsers: users.filter((u) => u.role === 'user').length,
            inactivePercentage: Math.round((veryInactive.length / users.length) * 100),
            sampleUsers: veryInactive.slice(0, 5).map((x) => ({
              name: x.user.name,
              email: x.user.email,
              daysSince: x.daysSince,
            })),
          },
          acknowledged: false,
          autoResolved: false,
        });
      }

      // General inactivity (30-60 days)
      const moderatelyInactive = inactiveWithDays.filter(
        (x) => x.daysSince > 30 && x.daysSince <= 60,
      );
      if (moderatelyInactive.length > 0) {
        alerts.push({
          id: this.generateAlertId('inactive_user'),
          type: 'inactive_user',
          severity: 'medium',
          title: `${moderatelyInactive.length} Users Inactive 30-60 Days`,
          description: `${moderatelyInactive.length} customers have not ordered in 30-60 days. Early intervention can prevent permanent churn.`,
          recommendedAction:
            'Send personalized re-engagement emails with new product highlights or exclusive offers. Consider SMS outreach for high-value customers.',
          confidence: 75,
          timestamp: now,
          metadata: {
            inactiveCount: moderatelyInactive.length,
            totalUsers: users.filter((u) => u.role === 'user').length,
            inactivePercentage: Math.round((moderatelyInactive.length / users.length) * 100),
            sampleUsers: moderatelyInactive.slice(0, 5).map((x) => ({
              name: x.user.name,
              email: x.user.email,
              daysSince: x.daysSince,
            })),
          },
          acknowledged: false,
          autoResolved: false,
        });
      }
    }

    return alerts;
  }

  private getUserLastOrder(uid: string, orders: LeanOrder[]): Date | null {
    let lastOrder: Date | null = null;
    for (const order of orders) {
      const orderUid = this.extractUserId(order.userId);
      if (orderUid === uid) {
        const orderDate = new Date(order.createdAt);
        if (!lastOrder || orderDate > lastOrder) {
          lastOrder = orderDate;
        }
      }
    }
    return lastOrder;
  }

  // ─── Category Alert Detection ────────────────────────────────────────────────

  detectCategoryAlerts(revenue: RevenueAnalytics): AIAlert[] {
    const alerts: AIAlert[] = [];
    const now = new Date();

    // Analyze category trends from 30-day revenue data
    const trend30Days = revenue.trend30Days;
    if (trend30Days.length < 14) return alerts;

    // Calculate weekly totals for comparison
    const recentWeeks = this.groupRevenueByWeek(trend30Days);
    if (recentWeeks.length < 2) return alerts;

    const lastWeek = recentWeeks[recentWeeks.length - 1];
    const prevWeek = recentWeeks[recentWeeks.length - 2];

    const weekOverWeekChange =
      prevWeek.total > 0
        ? ((lastWeek.total - prevWeek.total) / prevWeek.total) * 100
        : 0;

    if (weekOverWeekChange < -30) {
      const severity = weekOverWeekChange < -50 ? 'critical' : 'high';
      alerts.push({
        id: this.generateAlertId('category_drop'),
        type: 'category_drop',
        severity,
        title: `Category Revenue Drop: ${Math.abs(weekOverWeekChange).toFixed(1)}% decline`,
        description: `Weekly revenue has dropped ${Math.abs(weekOverWeekChange).toFixed(1)}% compared to the previous week. This affects overall category performance.`,
        recommendedAction: 'Analyze which categories are underperforming. Consider promotional campaigns for declining categories. Review competitor pricing.',
        confidence: this.calculateConfidence(Math.abs(weekOverWeekChange), 50),
        timestamp: now,
        metadata: {
          currentWeekRevenue: lastWeek.total,
          previousWeekRevenue: prevWeek.total,
          changePercentage: weekOverWeekChange,
          daysAnalyzed: trend30Days.length,
        },
        acknowledged: false,
        autoResolved: false,
      });
    }

    return alerts;
  }

  private groupRevenueByWeek(
    dailyRevenue: Array<{ date: string; revenue: number }>,
  ): Array<{ weekStart: string; total: number }> {
    const weeks: Array<{ weekStart: string; total: number }> = [];
    let currentWeek: { weekStart: string; total: number } | null = null;

    for (const day of dailyRevenue) {
      const date = new Date(day.date);
      const dayOfWeek = date.getDay();
      const weekStart = new Date(date);
      weekStart.setDate(date.getDate() - dayOfWeek);
      const weekKey = `${weekStart.getFullYear()}-${String(weekStart.getMonth() + 1).padStart(2, '0')}-${String(weekStart.getDate()).padStart(2, '0')}`;

      if (!currentWeek || currentWeek.weekStart !== weekKey) {
        if (currentWeek) weeks.push(currentWeek);
        currentWeek = { weekStart: weekKey, total: day.revenue };
      } else {
        currentWeek.total += day.revenue;
      }
    }

    if (currentWeek) weeks.push(currentWeek);
    return weeks;
  }

  // ─── Active Alert Management ────────────────────────────────────────────────

  private updateActiveAlerts(
    newAlerts: AIAlert[],
    recentAlerts?: AIAlert[],
  ): void {
    // Add new alerts
    for (const alert of newAlerts) {
      this.activeAlerts.set(alert.id, alert);
    }

    // Preserve acknowledged status from recent alerts
    if (recentAlerts) {
      for (const recent of recentAlerts) {
        const current = this.activeAlerts.get(recent.id);
        if (current && recent.acknowledged) {
          current.acknowledged = true;
        }
        if (current && recent.autoResolved) {
          current.autoResolved = true;
        }
      }
    }
  }

  getActiveAlerts(): AIAlert[] {
    return Array.from(this.activeAlerts.values())
      .filter((alert) => !alert.autoResolved)
      .sort((a, b) => {
        const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
        const severityDiff =
          severityOrder[a.severity] - severityOrder[b.severity];
        if (severityDiff !== 0) return severityDiff;
        return b.timestamp.getTime() - a.timestamp.getTime();
      });
  }

  acknowledgeAlert(alertId: string): boolean {
    const alert = this.activeAlerts.get(alertId);
    if (alert) {
      alert.acknowledged = true;
      this.logger.log(`[AI_ALERT] Alert acknowledged: ${alertId}`);
      return true;
    }
    return false;
  }

  resolveAlert(alertId: string): boolean {
    const alert = this.activeAlerts.get(alertId);
    if (alert) {
      alert.autoResolved = true;
      this.logger.log(`[AI_ALERT] Alert auto-resolved: ${alertId}`);
      return true;
    }
    return false;
  }

  getAlertSummary(): AlertSummary {
    const alerts = this.getActiveAlerts();
    const summary: AlertSummary = {
      total: alerts.length,
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      byType: {
        revenue_drop: 0,
        revenue_spike: 0,
        order_spike: 0,
        cancellation_spike: 0,
        low_stock: 0,
        out_of_stock: 0,
        dead_product: 0,
        slow_moving: 0,
        category_drop: 0,
        inactive_user: 0,
        general: 0,
      },
      unacknowledged: 0,
    };

    for (const alert of alerts) {
      summary[alert.severity]++;
      summary.byType[alert.type]++;
      if (!alert.acknowledged) summary.unacknowledged++;
    }

    return summary;
  }

  // ─── Utility Methods ────────────────────────────────────────────────────────

  private generateAlertId(type: AlertType): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    return `${type}_${timestamp}_${random}`;
  }

  private calculateConfidence(
    value: number,
    maxThreshold: number,
  ): number {
    // Higher confidence as the value approaches or exceeds threshold
    const ratio = Math.min(value / maxThreshold, 1.5);
    return Math.min(Math.round(ratio * 80 + 20), 100);
  }

  private getProductId(product: LeanProduct): string {
    if (product._id instanceof Types.ObjectId) {
      return product._id.toString();
    }
    return String(product._id);
  }

  private getUserId(user: LeanUser): string {
    if (user._id instanceof Types.ObjectId) {
      return user._id.toString();
    }
    return String(user._id);
  }

  private extractProductId(productId: any): string | null {
    if (!productId) return null;

    // Embedded product object
    if (typeof productId === 'object' && productId._id !== undefined) {
      return String(productId._id);
    }

    // Mongoose ObjectId instance
    if (typeof productId.toString === 'function') {
      return productId.toString();
    }

    // Plain string or other
    return String(productId);
  }

  private extractUserId(userId: any): string | null {
    if (!userId) return null;

    // Embedded user object
    if (typeof userId === 'object' && userId._id !== undefined) {
      return String(userId._id);
    }

    // Mongoose ObjectId instance
    if (typeof userId.toString === 'function') {
      return userId.toString();
    }

    // Plain string or other
    return String(userId);
  }
}
