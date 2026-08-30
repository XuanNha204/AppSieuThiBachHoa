/**
 * AI Admin Controller
 * REST endpoints for AI-powered admin features.
 * Data comes from MongoDB; AI generates insights from that data.
 */

import { Controller, Get, Post, Body, UseGuards, Logger } from '@nestjs/common';
import { AIAdminService } from './ai-admin.service';
import { AIAdminAnalyticsService } from './ai-admin-analytics.service';
import { AIAdminPredictionService } from './ai-admin-prediction.service';
import { AIGatewayProvider } from '../providers/ai-gateway.provider';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { AdminRolesGuard } from '../../auth/admin-roles.guard';

@Controller('ai-admin')
@UseGuards(JwtAuthGuard, AdminRolesGuard)
export class AIAdminController {
  private readonly logger = new Logger(AIAdminController.name);

  constructor(
    private readonly aiService: AIAdminService,
    private readonly analyticsService: AIAdminAnalyticsService,
    private readonly predictionService: AIAdminPredictionService,
    private readonly aiProvider: AIGatewayProvider,
  ) {}

  /**
   * GET /ai-admin/ai-status
   * Returns the active AI provider connection and model status.
   */
  @Get('ai-status')
  async getAIStatus() {
    const ai = await this.aiProvider.healthCheck();
    return {
      ai: {
        available: ai.available,
        provider: ai.provider,
        baseUrl: ai.baseUrl,
        model: ai.model,
        models: ai.models,
        latencyMs: ai.latencyMs,
        error: ai.error ?? null,
      },
    };
  }

  /**
   * GET /ai-admin/analytics
   * Returns analytics data + AI insights (insights are optional - data always returned).
   */
  @Get('analytics')
  async getAnalytics() {
    try {
      const summary = await this.analyticsService.getAnalyticsSummary();
      this.logger.log(
        `[analytics] Returning: todayRev=${summary.todayRevenue}, weekRev=${summary.weekRevenue}, monthRev=${summary.monthRevenue}, todayOrders=${summary.todayOrders}, weekOrders=${summary.weekOrders}`,
      );

      // AI insights are optional - dashboard works even if AI is down
      let insights =
        '⚠️ Chưa có AI insights (NVIDIA NIM có thể chưa sẵn sàng).';
      try {
        insights = await this.aiService.getDashboardInsights({
          todayRevenue: summary.todayRevenue,
          weekRevenue: summary.weekRevenue,
          monthRevenue: summary.monthRevenue,
          todayOrders: summary.todayOrders,
          weekOrders: summary.weekOrders,
          topCategories: summary.topCategories,
          revenueByDay: summary.revenueByDay,
        });
        this.logger.log(`[analytics] AI insights generated successfully`);
      } catch (aiErr) {
        this.logger.warn(
          `[analytics] AI insights failed (non-fatal): ${aiErr instanceof Error ? aiErr.message : String(aiErr)}`,
        );
      }

      return { ...summary, insights };
    } catch (err) {
      this.logger.error(
        `[analytics] Fatal error: ${err instanceof Error ? err.message : String(err)}`,
      );
      throw err;
    }
  }

  /**
   * GET /ai-admin/inventory
   * Returns inventory summary + AI recommendations.
   */
  @Get('inventory')
  async getInventory() {
    try {
      const summary = await this.analyticsService.getInventorySummary();
      this.logger.log(
        `[inventory] Returning: total=${summary.totalProducts}, outOfStock=${summary.outOfStock}, lowStock=${summary.lowStock}`,
      );

      let recommendations = {
        insights: [],
        restockRecommendations: [],
        discountRecommendations: [],
        promoteRecommendations: [],
      };
      try {
        recommendations = await this.aiService.analyzeInventory({
          totalProducts: summary.totalProducts,
          outOfStock: summary.outOfStock,
          lowStock: summary.lowStock,
          topProducts: summary.topProducts,
          slowMoving: summary.slowMoving.map((p) => ({
            name: p.name,
            stock: p.stock,
            daysInStock: p.daysInStock,
          })),
        });
      } catch (aiErr) {
        this.logger.warn(
          `[inventory] AI recommendations failed (non-fatal): ${aiErr instanceof Error ? aiErr.message : String(aiErr)}`,
        );
      }

      return { ...summary, ...recommendations };
    } catch (err) {
      this.logger.error(
        `[inventory] Fatal error: ${err instanceof Error ? err.message : String(err)}`,
      );
      throw err;
    }
  }

  /**
   * GET /ai-admin/customers
   * Returns customer insights.
   */
  @Get('customers')
  async getCustomers() {
    try {
      const summary = await this.analyticsService.getCustomerSummary();
      this.logger.log(
        `[customers] Returning: total=${summary.totalCustomers}, newToday=${summary.newCustomersToday}`,
      );

      let insights: string[] = [];
      try {
        const insightText = await this.aiService.analyzeCustomers(
          summary.topProducts
            .map(
              (p) =>
                `${p.name} - đã bán ${p.sold} cái - doanh thu ${p.revenue.toLocaleString('vi-VN')}đ`,
            )
            .join('\n'),
        );
        insights = insightText.insights;
      } catch (aiErr) {
        this.logger.warn(
          `[customers] AI insights failed (non-fatal): ${aiErr instanceof Error ? aiErr.message : String(aiErr)}`,
        );
      }

      return { ...summary, insights };
    } catch (err) {
      this.logger.error(
        `[customers] Fatal error: ${err instanceof Error ? err.message : String(err)}`,
      );
      throw err;
    }
  }

  /**
   * GET /ai-admin/prediction
   * Returns full AI-powered business intelligence prediction.
   * Includes: revenue forecast, category trends, product analysis, AI insights, risk alerts.
   */
  @Get('prediction')
  async getPrediction() {
    try {
      this.logger.log(`[prediction] Starting prediction analysis...`);
      const result = await this.predictionService.getPrediction();
      this.logger.log(
        `[prediction] Complete - forecast=${result.forecast.smartForecast.predictedRevenue.min}-${result.forecast.smartForecast.predictedRevenue.max}, insights=${result.businessInsights.length}, confidence=${result.forecast.smartForecast.confidenceScore}%`,
      );
      return result;
    } catch (err) {
      this.logger.error(
        `[prediction] Fatal error: ${err instanceof Error ? err.message : String(err)}`,
      );
      throw err;
    }
  }

  /**
   * POST /ai-admin/chat
   * AI chatbot for admin queries.
   */
  @Post('chat')
  async chat(@Body() body: { question: string }) {
    try {
      const dataContext = await this.analyticsService.getDataContext();
      this.logger.log(
        `[AI_ADMIN_CHAT] question="${body.question}" | context_length=${dataContext.length}`,
      );
      const reply = await this.aiService.adminChat(body.question, dataContext);
      this.logger.log(`[AI_ADMIN_CHAT] reply_length=${reply.length}`);
      return { reply };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`[AI_ADMIN_CHAT_ERROR] ${msg}`);
      throw new Error(`AI chat failed: ${msg}`);
    }
  }

  /**
   * POST /ai-admin/product-assist
   * AI product assistant — generate description, tags, category.
   */
  @Post('product-assist')
  async assistProduct(
    @Body()
    body: {
      name: string;
      category?: string;
      price?: number;
      unit?: string;
      description?: string;
    },
  ) {
    const result = await this.aiService.assistProduct({
      name: body.name,
      category: body.category,
      price: body.price,
      unit: body.unit,
      description: body.description,
    });
    return result;
  }

  /**
   * POST /ai-admin/notification
   * Generate smart notification content.
   */
  @Post('notification')
  async generateNotification(
    @Body()
    body: {
      type: 'low_stock' | 'order_anomaly' | 'revenue_spike' | 'new_trend';
      data: Record<string, any>;
    },
  ) {
    const result = await this.aiService.generateNotification(
      body.type,
      body.data,
    );
    return result;
  }
}
