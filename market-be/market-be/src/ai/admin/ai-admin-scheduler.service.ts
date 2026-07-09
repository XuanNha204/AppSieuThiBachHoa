/**
 * AI Admin Scheduler Service
 * Background jobs for auto-analytics using setInterval.
 */

import { Injectable, OnModuleInit, OnModuleDestroy, Logger, Inject, forwardRef } from '@nestjs/common';
import { AIAdminService } from './ai-admin.service';
import { AIAdminAnalyticsService } from './ai-admin-analytics.service';
import { EventsGateway } from '../../events/events.gateway';

@Injectable()
export class AIAdminSchedulerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AIAdminSchedulerService.name);
  private intervals: NodeJS.Timeout[] = [];
  private eventsGateway: EventsGateway | null = null;

  constructor(
    private readonly aiService: AIAdminService,
    private readonly analyticsService: AIAdminAnalyticsService,
  ) {}

  onModuleInit() {
    this.logger.log('AI Admin Scheduler started');

    // Run every 15 minutes: check for stock alerts
    const stockAlertInterval = setInterval(async () => {
      await this.checkStockAlerts();
    }, 15 * 60 * 1000);
    this.intervals.push(stockAlertInterval);

    // Run every hour: refresh AI insights cache
    const insightsInterval = setInterval(async () => {
      await this.refreshInsights();
    }, 60 * 60 * 1000);
    this.intervals.push(insightsInterval);
  }

  private getEventsGateway(): EventsGateway | null {
    if (this.eventsGateway) return this.eventsGateway;
    try {
      const { ApplicationRef } = require('@nestjs/core');
      // Lazy get to avoid circular dependency
      const { EventsGateway: GW } = require('../../events/events.gateway');
      // Access via global application reference trick
      return null; // will use socket fallback
    } catch {
      return null;
    }
  }

  onModuleDestroy() {
    this.intervals.forEach(clearInterval);
    this.logger.log('AI Admin Scheduler stopped');
  }

  private async checkStockAlerts() {
    try {
      const inventory = await this.analyticsService.getInventorySummary();

      if (inventory.outOfStock > 0 || inventory.lowStock > 0) {
        const topProducts = inventory.lowStockProducts.slice(0, 3).map(p => ({
          name: p.name,
          stock: p.stock,
          category: p.category,
        }));

        const notification = await this.aiService.generateNotification('low_stock', {
          outOfStock: inventory.outOfStock,
          lowStock: inventory.lowStock,
          products: topProducts.map(p => `${p.name} (còn ${p.stock})`).join(', '),
        });

        this.logger.log(`Stock alert: ${notification.title}`);
      }
    } catch (err) {
      this.logger.error('Stock alert check failed', err);
    }
  }

  private async refreshInsights() {
    try {
      const analytics = await this.analyticsService.getAnalyticsSummary();

      if (analytics.revenueByDay.length >= 2) {
        const today = analytics.revenueByDay[analytics.revenueByDay.length - 1];
        const yesterday = analytics.revenueByDay[analytics.revenueByDay.length - 2];

        if (yesterday.revenue > 0) {
          const growth = ((today.revenue - yesterday.revenue) / yesterday.revenue) * 100;

          if (growth > 20) {
            const notification = await this.aiService.generateNotification('revenue_spike', {
              todayRevenue: today.revenue,
              yesterdayRevenue: yesterday.revenue,
              growthPercent: growth.toFixed(1),
            });

            this.logger.log(`Revenue spike alert: +${growth.toFixed(1)}%`);
          }
        }
      }
    } catch (err) {
      this.logger.error('Insights refresh failed', err);
    }
  }
}
