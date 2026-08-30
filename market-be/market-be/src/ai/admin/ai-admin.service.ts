/**
 * AI Admin Service
 * Central AI service for all admin operations.
 * Uses ordered NVIDIA NIM and optional OpenRouter model pools.
 * Features: rate limiting, caching, retry.
 */

import { Injectable, Logger } from '@nestjs/common';
import { AIGatewayProvider } from '../providers/ai-gateway.provider';
import { AIAdminCacheService } from './ai-admin-cache.service';
import { ADMIN_PROMPTS } from '../prompts/ai-prompts';
import type {
  ProductContext,
  InventoryContext,
  AnalyticsContext,
  ProductAssistantResult,
  InventoryAnalysisResult,
  SalesPredictionResult,
  CustomerInsightResult,
  NotificationResult,
  AIChatMessage,
} from '../types/ai.types';

@Injectable()
export class AIAdminService {
  private readonly logger = new Logger(AIAdminService.name);
  private readonly REQUEST_LIMIT = 30;
  private readonly requestTimestamps: number[] = [];

  constructor(
    private readonly cacheService: AIAdminCacheService,
    private readonly aiProvider: AIGatewayProvider,
  ) {
    this.logger.log(`AIAdminService initialized (model: ${this.aiProvider.getModel()})`);
  }

  // ─── Rate Limiting ───────────────────────────────────────────────────────

  private checkRateLimit(): boolean {
    const now = Date.now();
    const windowMs = 60 * 1000;
    this.requestTimestamps.push(now);
    while (this.requestTimestamps.length > 0 && this.requestTimestamps[0] < now - windowMs) {
      this.requestTimestamps.shift();
    }
    if (this.requestTimestamps.length > this.REQUEST_LIMIT) {
      this.logger.warn('Rate limit exceeded for AI Admin');
      return false;
    }
    return true;
  }

  private sanitizeInput(input: string): string {
    return input.replace(/[<>]/g, '').slice(0, 2000);
  }

  // ─── Generic AI Call ────────────────────────────────────────────────────

  private async callAI(prompt: string, cacheKey?: string): Promise<string> {
    if (!this.checkRateLimit()) {
      return '⚠️ Quá nhiều yêu cầu. Vui lòng chờ 1 phút rồi thử lại.';
    }

    if (cacheKey) {
      const cached = this.cacheService.get(cacheKey);
      if (cached) {
        this.logger.debug(`Cache hit for: ${cacheKey}`);
        return cached;
      }
    }

    try {
      const messages: AIChatMessage[] = [
        { role: 'user', content: prompt },
      ];
      this.logger.debug(`[AI_ADMIN_CALL] Sending to NVIDIA NIM | prompt_length=${prompt.length} | temp=0.7 | maxTokens=600`);
      const response = await this.aiProvider.chat(messages, { temperature: 0.7, maxTokens: 600 });
      this.logger.debug(`[AI_ADMIN_RESPONSE] Received | response_length=${response.length}`);

      if (cacheKey && response.length > 10) {
        this.cacheService.set(cacheKey, response);
      }
      return response;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`[AI_CHAT_ERROR] AI generation failed: ${msg}`, err instanceof Error ? err.stack : '');
      throw err; // Re-throw so caller can handle properly
    }
  }

  // ─── Dashboard Insights ─────────────────────────────────────────────────

  async getDashboardInsights(ctx: AnalyticsContext): Promise<string> {
    const cacheKey = `dashboard_insights_${Math.floor(Date.now() / 300000)}`;
    const prompt = ADMIN_PROMPTS.dashboardInsights(ctx);
    return this.callAI(prompt, cacheKey);
  }

  // ─── Product Assistant ──────────────────────────────────────────────────

  async assistProduct(product: ProductContext): Promise<ProductAssistantResult> {
    const cacheKey = `product_assist_${this.sanitizeInput(product.name)}`;
    const cached = this.cacheService.get(cacheKey);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch { /* ignore */ }
    }

    const prompt = ADMIN_PROMPTS.productAssistant(product);

    try {
      const messages: AIChatMessage[] = [
        { role: 'system', content: 'Bạn là chuyên gia marketing bách hóa. Trả lời bằng JSON hợp lệ, không giải thích gì thêm.' },
        { role: 'user', content: prompt },
      ];
      const response = await this.aiProvider.chat(messages, { temperature: 0.3, maxTokens: 500 });

      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        this.cacheService.set(cacheKey, JSON.stringify(parsed));
        return {
          description: parsed.description || '',
          tags: Array.isArray(parsed.tags) ? parsed.tags : [],
          suggestedCategory: parsed.suggestedCategory || '',
          comboSuggestions: Array.isArray(parsed.comboSuggestions) ? parsed.comboSuggestions : [],
        };
      }
    } catch (err) {
      this.logger.error('Product assistant failed', err);
    }

    return { description: '', tags: [], suggestedCategory: '', comboSuggestions: [] };
  }

  // ─── Inventory Analysis ─────────────────────────────────────────────────

  async analyzeInventory(ctx: InventoryContext): Promise<InventoryAnalysisResult> {
    const cacheKey = `inventory_${Math.floor(Date.now() / 300000)}`;
    const prompt = ADMIN_PROMPTS.inventoryAnalysis(ctx);
    const response = await this.callAI(prompt, cacheKey);

    const insights: string[] = [];
    const restockRecommendations: Array<{ name: string; quantity: number; reason: string }> = [];
    const discountRecommendations: Array<{ name: string; reason: string; discountPercent: number }> = [];
    const promoteRecommendations: Array<{ name: string; reason: string }> = [];

    const lines = response.split('\n').filter(Boolean);
    for (const line of lines) {
      const [type, ...rest] = line.split('|');
      const content = rest.join('|').trim();
      if (type === 'PHÂN_TÍCH') insights.push(content);
      else if (type === 'NHẬP_HÀNG') {
        const [name, qtyStr, reason] = content.split('|');
        restockRecommendations.push({ name: name?.trim() || '', quantity: parseInt(qtyStr) || 10, reason: reason?.trim() || '' });
      } else if (type === 'GIẢM_GIÁ') {
        const [name, reason, discountStr] = content.split('|');
        discountRecommendations.push({ name: name?.trim() || '', reason: reason?.trim() || '', discountPercent: parseInt(discountStr) || 10 });
      } else if (type === 'ĐẨY_BÁN') {
        const [name, reason] = content.split('|');
        promoteRecommendations.push({ name: name?.trim() || '', reason: reason?.trim() || '' });
      }
    }

    return { insights, restockRecommendations, discountRecommendations, promoteRecommendations };
  }

  // ─── Admin Chat ────────────────────────────────────────────────────────

  async adminChat(question: string, dataContext: string): Promise<string> {
    const sanitizedQuestion = this.sanitizeInput(question);
    // Clear old cache for similar questions to ensure fresh data
    const oldCacheKey = `admin_chat_${this.sanitizeInput(sanitizedQuestion)}`;
    this.cacheService.delete(oldCacheKey);

    const prompt = ADMIN_PROMPTS.adminChat(sanitizedQuestion, dataContext);
    try {
      return await this.callAI(prompt);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`[AI_CHAT_ERROR] adminChat failed: ${msg}`);
      throw new Error(`AI chat failed: ${msg}`);
    }
  }

  // ─── Sales Prediction ───────────────────────────────────────────────────

  async predictSales(ctx: AnalyticsContext): Promise<SalesPredictionResult> {
    const cacheKey = `sales_predict_${Math.floor(Date.now() / 3600000)}`;
    const prompt = ADMIN_PROMPTS.salesPrediction(ctx);
    const response = await this.callAI(prompt, cacheKey);

    let predictedMin = Math.round(ctx.weekRevenue * 0.9);
    let predictedMax = Math.round(ctx.weekRevenue * 1.3);
    const hotCategories: Array<{ category: string; reason: string }> = [];
    const recommendedProducts: Array<{ name: string; reason: string }> = [];
    let promotionSuggestion = { title: '', reason: '' };

    const lines = response.split('\n').filter(Boolean);
    for (const line of lines) {
      const [type, ...rest] = line.split('|');
      const content = rest.join('|').trim();
      if (type === 'DỰ_BÁO') {
        const parts = content.split('-').map((p) => parseInt(p.replace(/\D/g, '')) || 0);
        if (parts[0]) predictedMin = parts[0];
        if (parts[1]) predictedMax = parts[1];
      } else if (type === 'HOT_CATEGORY') {
        const [cat, reason] = content.split('|');
        hotCategories.push({ category: cat?.trim() || '', reason: reason?.trim() || '' });
      } else if (type === 'SẢN_PHẨM_NÊN_BÁN') {
        const [name, reason] = content.split('|');
        recommendedProducts.push({ name: name?.trim() || '', reason: reason?.trim() || '' });
      } else if (type === 'KHUYẾN_MÃI') {
        const [title, reason] = content.split('|');
        promotionSuggestion = { title: title?.trim() || '', reason: reason?.trim() || '' };
      }
    }

    return { predictedRevenue: { min: predictedMin, max: predictedMax }, hotCategories, recommendedProducts, promotionSuggestion };
  }

  // ─── Notification Content ───────────────────────────────────────────────

  async generateNotification(
    type: 'low_stock' | 'order_anomaly' | 'revenue_spike' | 'new_trend',
    data: Record<string, any>,
  ): Promise<NotificationResult> {
    const dataStr = Object.entries(data).map(([k, v]) => `${k}: ${v}`).join(', ');
    const typeMap: Record<string, string> = {
      low_stock: 'Cảnh báo kho sắp hết',
      order_anomaly: 'Đơn hàng bất thường',
      revenue_spike: 'Doanh thu tăng mạnh',
      new_trend: 'Xu hướng mới',
    };
    const prompt = ADMIN_PROMPTS.notificationContent(typeMap[type] || type, dataStr);

    try {
      const messages: AIChatMessage[] = [
        { role: 'system', content: 'Bạn là chuyên gia marketing bách hóa. Trả lời theo format đã cho, không giải thích gì thêm.' },
        { role: 'user', content: prompt },
      ];
      const response = await this.aiProvider.chat(messages, { temperature: 0.5, maxTokens: 200 });

      let title = '', content = '', level = 'normal', action = '';
      const lines = response.split('\n').filter(Boolean);
      for (const line of lines) {
        const [key, ...rest] = line.split('|');
        const val = rest.join('|').trim();
        if (key === 'TIÊU_ĐỀ') title = val;
        else if (key === 'NỘI_DUNG') content = val;
        else if (key === 'CẤP_ĐỘ') level = val;
        else if (key === 'HÀNH_ĐỘNG') action = val;
      }
      return { title, content, level, action };
    } catch (err) {
      this.logger.error('Notification generation failed', err);
      return { title: 'Thông báo', content: dataStr, level: 'normal', action: '' };
    }
  }

  // ─── Customer Insight ───────────────────────────────────────────────────

  async analyzeCustomers(orderData: string): Promise<CustomerInsightResult> {
    const cacheKey = `customer_insight_${Math.floor(Date.now() / 3600000)}`;
    const prompt = ADMIN_PROMPTS.customerInsight(orderData);
    const response = await this.callAI(prompt, cacheKey);

    const insights: string[] = [];
    const bundleRecommendations: string[] = [];
    const timeInsights: string[] = [];
    const strategyRecommendations: string[] = [];

    const lines = response.split('\n').filter(Boolean);
    for (const line of lines) {
      const content = line.replace(/^[💡🛒⏰📈🎯]\s*/, '').trim();
      if (line.startsWith('💡')) insights.push(content);
      else if (line.startsWith('🛒')) bundleRecommendations.push(content);
      else if (line.startsWith('⏰')) timeInsights.push(content);
      else if (line.startsWith('📈') || line.startsWith('🎯')) strategyRecommendations.push(content);
      else insights.push(content);
    }

    return { insights, bundleRecommendations, timeInsights, strategyRecommendations };
  }

  // ─── Full Sales Prediction (AI analysis only) ────────────────────────────

  /**
   * Sends structured business data to the NVIDIA NIM model pool for AI analysis.
   * Returns AI-generated insights, strategy, and recommendations.
   * This is the AI component only — actual forecasting is done by AIAdminPredictionService.
   */
  async generateSalesPrediction(contextData: string): Promise<string> {
    const cacheKey = `sales_predict_ai_${Math.floor(Date.now() / 3600000)}`;
    const prompt = `
Bạn là chuyên gia phân tích kinh doanh cho cửa hàng bách hóa "XuanNha Xanh".
Dựa trên báo cáo kinh doanh tuần này, hãy phân tích và đưa ra chiến lược.

DỮ LIỆU KINH DOANH:
${contextData}

YÊU CẦU - trả lời bằng tiếng Việt có dấu, mỗi dòng là 1 mục:

1️⃣ INSIGHT KINH DOANH (5-6 dòng, mỗi dòng bắt đầu bằng emoji phù hợp):
💡 [insight về doanh thu/xu hướng]
📈 [insight về tăng trưởng]
🛒 [insight về sản phẩm]
⚡ [insight về khách hàng/giờ cao điểm]
🔥 [insight về danh mục hot]
🎯 [insight về chiến lược]

2️⃣ KHUYẾN MÃI (2-3 dòng):
🎁 [loại khuyến mãi]: [mô tả ngắn]
💰 [loại khuyến mãi]: [mô tả ngắn]

3️⃣ CHIẾN LƯỢC KHO (3-4 dòng):
📦 [sản phẩm cần nhập]: [lý do]
⚠️ [sản phẩm cần theo dõi]: [lý do]

4️⃣ CHIẾN LƯỢC MARKETING (1-2 câu):
[chiến lược cụ thể cho tuần tới]

5️⃣ CẢNH BÁO (2-3 dòng):
⚠️ [cảnh báo rủi ro nếu có]

Không bịa đặt số liệu. Chỉ phân tích dựa trên dữ liệu trên.
`.trim();

    return this.callAI(prompt, cacheKey);
  }
}
