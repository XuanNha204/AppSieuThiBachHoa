/**
 * AI Enhanced Service
 * Advanced product enrichment using LM Studio (OpenAI-compatible API).
 *
 * Features:
 * - Product metadata generation (synonyms, typos, descriptions, usage)
 * - Text normalization with Vietnamese abbreviation expansion
 * - Levenshtein-based typo correction
 * - Batch product enrichment with caching
 */

import { Injectable, Logger } from '@nestjs/common';
import { LMStudioProvider } from './providers/lmstudio.provider';
import { EmbeddingService } from './embedding.service';
import { ProductService } from 'src/admin/product/product.service';
import { LanguageUtils, MathUtils } from './utils/ai.utils';
import type { AIChatMessage } from './types/ai.types';

interface ProductMetadata {
  synonyms: string[];
  commonTypos: string[];
  description: string;
  usage: string[];
  cookingTips: string[];
  pairing: string[];
  unit: string;
}

interface EnhancedProduct {
  name: string;
  price: number;
  category?: string;
  metadata: ProductMetadata;
  nameNormalized: string;
  categoryNormalized: string;
  searchTokens: string[];
}

@Injectable()
export class AIEnhancedService {
  private readonly logger = new Logger(AIEnhancedService.name);
  private readonly MIN_SIMILARITY = 0.65;
  private productMetadataCache = new Map<string, ProductMetadata>();

  private readonly STOPWORDS = new Set([
    'khong', 'ko', 'k', 'co', 'nhung', 'loai', 'gi', 'nao', 'nhe',
    'anh', 'chi', 'ban', 'em', 'thi', 'la', 'gia', 'bao', 'nhieu', 'theo', 'the',
    'san', 'pham', 'cho', 'minh', 'voi', 'cua', 'duoc', 'nen', 'hay', 'hoac',
    'va', 'de', 'ma', 'len', 'ra', 'vào',
  ]);

  constructor(
    private productService: ProductService,
    private embeddingService: EmbeddingService,
    private lmProvider: LMStudioProvider,
  ) {
    this.logger.log('AIEnhancedService initialized with LM Studio');
  }

  // ─── Metadata Generation ───────────────────────────────────────────────────

  async generateProductMetadata(product: any): Promise<ProductMetadata> {
    const cacheKey = `${product.id}_${product.name}`;
    if (this.productMetadataCache.has(cacheKey)) {
      return this.productMetadataCache.get(cacheKey)!;
    }

    const prompt = `
Sản phẩm: ${product.name}
Danh mục: ${product.category}
Đơn vị: ${product.unit || 'kg'}
Mô tả: ${product.description || 'Không có mô tả'}

Hãy tạo metadata cho sản phẩm này với:
1. Từ đồng nghĩa/phổ biến trong tiếng Việt (tối đa 10 từ)
2. Các lỗi chính tả thường gặp khi người dùng tìm kiếm (tối đa 15 từ)
3. Mô tả ngắn gọn công dụng (1-2 câu)
4. Cách sử dụng cơ bản (3-5 điểm)
5. Gợi ý món ăn nếu là thực phẩm (3-5 món)
6. Sản phẩm thường kết hợp với (nếu có)

Trả về JSON với định dạng:
{
  "synonyms": string[],
  "commonTypos": string[],
  "description": string,
  "usage": string[],
  "cookingTips": string[],
  "pairing": string[]
}
`.trim();

    try {
      const messages: AIChatMessage[] = [
        { role: 'system', content: 'Bạn là chuyên gia marketing bách hóa. Trả lời bằng JSON hợp lệ.' },
        { role: 'user', content: prompt },
      ];

      const response = await this.lmProvider.chat(messages, { temperature: 0.3, maxTokens: 400 });
      const jsonMatch = response.match(/\{[\s\S]*\}/);

      if (jsonMatch) {
        const metadata: ProductMetadata = JSON.parse(jsonMatch[0]);
        metadata.unit = product.unit || 'kg';
        this.productMetadataCache.set(cacheKey, metadata);
        return metadata;
      }
    } catch (error) {
      this.logger.warn(`Metadata generation failed for "${product.name}": ${error}`);
    }

    const fallback: ProductMetadata = {
      synonyms: [],
      commonTypos: [],
      description: product.description || `${product.name} chất lượng cao`,
      usage: ['Sử dụng theo hướng dẫn'],
      cookingTips: [],
      pairing: [],
      unit: product.unit || 'kg',
    };
    this.productMetadataCache.set(cacheKey, fallback);
    return fallback;
  }

  async enrichProducts(products: any[]): Promise<EnhancedProduct[]> {
    const enriched = await Promise.all(
      products.map(async (product) => {
        const metadata = await this.generateProductMetadata(product);
        const nameNormalized = this.normalizeText(product.name);
        const categoryNormalized = this.normalizeText(product.category || '');

        const searchTokens = [
          ...this.tokenize(nameNormalized),
          ...this.tokenize(categoryNormalized),
          ...metadata.synonyms.map((s) => this.normalizeText(s)),
          ...metadata.commonTypos.map((t) => this.normalizeText(t)),
        ].filter(Boolean);

        return {
          ...product,
          metadata,
          nameNormalized,
          categoryNormalized,
          searchTokens: Array.from(new Set(searchTokens)),
        };
      }),
    );
    return enriched;
  }

  // ─── Text Normalization ───────────────────────────────────────────────────

  private normalizeText(text: string): string {
    if (!text) return '';
    let normalized = text.toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D');

    const abbreviations: Record<string, string> = {
      kg: 'kilogram', g: 'gram', cai: 'chiếc', lon: 'hộp',
      bo: 'bò', heo: 'lợn', ga: 'gà', rau: 'rau củ',
      tp: 'thực phẩm', vs: 'vệ sinh', cscn: 'chăm sóc cá nhân',
      d: 'được', ko: 'không', k: 'không', dc: 'được',
      j: 'gì', bt: 'bình thường', thit: 'thịt',
    };

    for (const [abbr, full] of Object.entries(abbreviations)) {
      normalized = normalized.replace(new RegExp(`\\b${abbr}\\b`, 'g'), full);
    }
    return normalized.trim();
  }

  private tokenize(text: string): string[] {
    const normalized = this.normalizeText(text);
    return normalized.split(/[^a-z0-9]+/g)
      .filter((token) => token.length >= 2 && !this.STOPWORDS.has(token));
  }

  // ─── Spelling Correction ──────────────────────────────────────────────────

  private findClosestMatch(input: string, targets: string[]): string | null {
    if (!input || !targets.length) return null;
    const normalizedInput = this.normalizeText(input);
    let bestMatch: string | null = null;
    let minDistance = Infinity;

    for (const target of targets) {
      const distance = MathUtils.levenshtein(normalizedInput, this.normalizeText(target));
      const maxAllowed = input.length <= 5 ? 2 : 3;
      if (distance < minDistance && distance <= maxAllowed) {
        minDistance = distance;
        bestMatch = target;
      }
    }
    return minDistance < Infinity ? bestMatch : null;
  }

  // ─── Intent Detection ────────────────────────────────────────────────────

  private detectIntent(query: string) {
    const normalized = this.normalizeText(query);
    return {
      isGreeting: /^(chao|hello|hi|xin chao|helo|hey)/.test(normalized),
      isAskHave: /(co.*khong|co.*ko|co.*k|co.*hong|co.*hem)/.test(normalized),
      isAskWhatKind: /(loai nao|nhung loai|co gi|mat hang gi|san pham gi)/.test(normalized),
      isCooking: /(nau gi|lam mon gi|mon an nao|goi y mon|che bien)/.test(normalized),
      isAskPrice: /(gia|bao nhieu tien|het bao nhieu|tong cong|tinh tien)/.test(normalized),
      isAskUsage: /(dung lam gi|cong dung|su dung nhu the nao|cach dung)/.test(normalized),
      isCompare: /(so sanh|khac nhau|hon kem|nao tot)/.test(normalized),
      isOrder: /(dat|order|mua|cho toi|cho minh)/.test(normalized),
    };
  }

  // ─── Query Parsing ────────────────────────────────────────────────────────

  private parseQuery(query: string): {
    products: string[];
    quantities: Array<{ product: string; amount: number; unit: string }>;
    modifiers: string[];
    intent: string;
  } {
    const normalized = this.normalizeText(query);
    const intents = this.detectIntent(query);

    const quantityRegex = /(\d+(?:[.,]\d+)?)\s*(kg|g|kilogram|gram|gam|lon|cai|goi|hop)?/gi;
    const quantities: Array<{ product: string; amount: number; unit: string }> = [];
    let match;
    while ((match = quantityRegex.exec(query)) !== null) {
      const amount = parseFloat(match[1].replace(',', '.'));
      const unit = match[2]?.toLowerCase() || 'cai';
      quantities.push({ product: '', amount, unit });
    }

    const productKeywords = [
      'thit bo', 'bo ta', 'bo my', 'thit heo', 'thit ga', 'thit lon',
      'ca', 'tom', 'rau', 'cu', 'qua', 'trung', 'sua', 'banh', 'keo',
      'nuoc ngot', 'bia', 'ruou', 'bot giat', 'nuoc lau san', 'bong tay trang',
    ];
    const foundProducts: string[] = [];
    productKeywords.forEach((keyword) => {
      if (normalized.includes(keyword)) foundProducts.push(keyword);
    });

    const modifiers: string[] = [];
    const modifierWords = ['tuoi', 'ngon', 'sach', 'chinh hang', 'giam gia', 'khuyen mai'];
    modifierWords.forEach((mod) => { if (normalized.includes(mod)) modifiers.push(mod); });

    let mainIntent = 'unknown';
    if (intents.isGreeting) mainIntent = 'greeting';
    else if (intents.isOrder && quantities.length > 0) mainIntent = 'order';
    else if (intents.isAskPrice) mainIntent = 'price';
    else if (intents.isAskUsage) mainIntent = 'usage';
    else if (intents.isCooking) mainIntent = 'cooking';
    else if (intents.isAskHave) mainIntent = 'availability';
    else if (intents.isAskWhatKind) mainIntent = 'categories';

    return { products: foundProducts, quantities, modifiers, intent: mainIntent };
  }

  // ─── Product Matching ────────────────────────────────────────────────────

  private async findBestProductMatch(
    query: string,
    products: EnhancedProduct[],
  ): Promise<{ product: EnhancedProduct | null; confidence: number }> {
    const normalizedQuery = this.normalizeText(query);
    const queryTokens = this.tokenize(normalizedQuery);

    let bestMatch: EnhancedProduct | null = null;
    let bestScore = 0;

    for (const product of products) {
      let score = 0;

      if (normalizedQuery.includes(product.nameNormalized) || product.nameNormalized.includes(normalizedQuery)) {
        score += 0.5;
      }

      const commonTokens = queryTokens.filter((token) => product.searchTokens.includes(token));
      score += (commonTokens.length / Math.max(queryTokens.length, 1)) * 0.3;

      if (normalizedQuery.includes(product.categoryNormalized)) {
        score += 0.2;
      }

      const synonymMatch = product.metadata.synonyms.some((synonym) =>
        normalizedQuery.includes(this.normalizeText(synonym)),
      );
      if (synonymMatch) score += 0.3;

      const typoMatch = product.metadata.commonTypos.some((typo) =>
        MathUtils.levenshtein(normalizedQuery, this.normalizeText(typo)) <= 2,
      );
      if (typoMatch) score += 0.25;

      if (score > bestScore) {
        bestScore = score;
        bestMatch = product;
      }
    }

    return { product: bestScore >= 0.3 ? bestMatch : null, confidence: bestScore };
  }

  // ─── Price Calculation ───────────────────────────────────────────────────

  private calculatePrice(product: EnhancedProduct, quantity: number, unit: string): {
    total: number; unitPrice: number; displayUnit: string;
  } {
    const baseUnit = product.metadata.unit;
    const basePrice = product.price;
    let conversionRate = 1;
    let displayUnit = baseUnit;

    if (unit === 'g' && baseUnit === 'kg') { conversionRate = quantity / 1000; displayUnit = 'g'; }
    else if (unit === 'kg' && baseUnit === 'g') { conversionRate = quantity * 1000; displayUnit = 'kg'; }
    else if (unit === 'kg' && baseUnit === '100g') { conversionRate = quantity * 10; displayUnit = 'kg'; }
    else if (unit === 'g' && baseUnit === '100g') { conversionRate = quantity / 100; displayUnit = 'g'; }
    else if (unit !== baseUnit) { conversionRate = quantity; displayUnit = unit; }
    else { conversionRate = quantity; }

    return { total: basePrice * conversionRate, unitPrice: basePrice, displayUnit };
  }

  // ─── Response Generation ──────────────────────────────────────────────────

  private formatCurrency(amount: number): string {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  }

  private generateGreetingResponse(): string {
    const greetings = [
      'Chào bạn! Rất vui được hỗ trợ bạn tại Chợ Nhà Mình 😊',
      'Xin chào! Tôi có thể giúp gì cho bạn hôm nay?',
      'Chào mừng bạn đến với Chợ Nhà Mình! Tôi sẵn sàng hỗ trợ bạn.',
    ];
    return greetings[Math.floor(Math.random() * greetings.length)];
  }

  private generateProductResponse(product: EnhancedProduct, intent: string, quantity?: number, unit?: string): string {
    const priceInfo = quantity && unit
      ? this.calculatePrice(product, quantity, unit)
      : { total: product.price, unitPrice: product.price, displayUnit: product.metadata.unit };

    const responses: Record<string, string> = {
      availability: `Dạ có ạ! Bên em đang có ${product.name} với giá ${this.formatCurrency(product.price)}/${product.metadata.unit}.`,
      price: `${product.name} hiện có giá ${this.formatCurrency(product.price)}/${product.metadata.unit} bạn nhé.`,
      order: quantity && unit
        ? `Bạn muốn mua ${quantity}${unit} ${product.name} đúng không? Tổng cộng sẽ là ${this.formatCurrency(priceInfo.total)} (${this.formatCurrency(product.price)}/${product.metadata.unit}).`
        : `Bạn muốn mua bao nhiêu ${product.metadata.unit} ${product.name} ạ?`,
      usage: `${product.name}: ${product.metadata.description}\n\nCách sử dụng:\n${product.metadata.usage.map((u, i) => `${i + 1}. ${u}`).join('\n')}`,
      cooking: product.metadata.cookingTips.length > 0
        ? `Với ${product.name}, bạn có thể tham khảo các món sau:\n${product.metadata.cookingTips.map((tip, i) => `${i + 1}. ${tip}`).join('\n')}`
        : `Để nấu ${product.name} ngon, bạn nên ướp gia vị trước khi chế biến và kết hợp với rau củ tươi nhé!`,
    };

    return responses[intent] ||
      `Thông tin về ${product.name}:\nGiá: ${this.formatCurrency(product.price)}/${product.metadata.unit}\n${product.metadata.description}`;
  }

  private generateMultiProductResponse(products: EnhancedProduct[], quantities: Array<{ amount: number; unit: string }>): string {
    if (products.length === 0) {
      return 'Hiện tại em không tìm thấy sản phẩm phù hợp với yêu cầu của bạn.';
    }

    if (products.length === 1) {
      const quantity = quantities[0];
      return this.generateProductResponse(products[0], 'order', quantity?.amount, quantity?.unit);
    }

    let total = 0;
    const lines = products.map((product, index) => {
      const quantity = quantities[index] || { amount: 1, unit: product.metadata.unit };
      const priceInfo = this.calculatePrice(product, quantity.amount, quantity.unit);
      total += priceInfo.total;
      return `${quantity.amount}${quantity.unit} ${product.name}: ${this.formatCurrency(priceInfo.total)}`;
    });

    return `Đơn hàng của bạn gồm:\n${lines.join('\n')}\n\nTổng cộng: ${this.formatCurrency(total)}\n\nBạn có muốn đặt hàng không ạ?`;
  }

  // ─── Main Chat Method ───────────────────────────────────────────────────

  async chat(message: string): Promise<string> {
    try {
      const query = message.trim();
      if (!query) return 'Bạn có thể cho em biết bạn đang tìm kiếm sản phẩm gì không ạ?';

      const rawProducts = await this.productService.listWithEmbedding();
      if (!rawProducts.length) {
        return 'Hiện tại cửa hàng chưa có sản phẩm nào. Vui lòng quay lại sau!';
      }

      const enrichedProducts = await this.enrichProducts(rawProducts.slice(0, 50));
      const parsedQuery = this.parseQuery(query);
      const intents = this.detectIntent(query);

      if (intents.isGreeting) return this.generateGreetingResponse();

      if (parsedQuery.intent === 'categories') {
        const categories = [...new Set(enrichedProducts.map((p) => p.category))];
        return `Hiện tại bên em có các danh mục sau:\n${categories.map((cat) => `• ${cat}`).join('\n')}\n\nBạn quan tâm đến danh mục nào ạ?`;
      }

      const matchedProducts: EnhancedProduct[] = [];

      if (parsedQuery.products.length > 0) {
        for (const productQuery of parsedQuery.products) {
          const match = await this.findBestProductMatch(productQuery, enrichedProducts);
          if (match.product && match.confidence >= 0.4) {
            matchedProducts.push(match.product);
          }
        }
      } else {
        const match = await this.findBestProductMatch(query, enrichedProducts);
        if (match.product) matchedProducts.push(match.product);
      }

      if (matchedProducts.length === 0) {
        const queryTokens = this.tokenize(this.normalizeText(query));
        const suggested = enrichedProducts
          .map((p) => ({
            product: p,
            score: p.searchTokens.filter((t) => queryTokens.includes(t)).length,
          }))
          .filter((x) => x.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, 3)
          .map((x) => x.product);

        if (suggested.length > 0) {
          const suggestions = suggested
            .map((p) => `• ${p.name} - ${this.formatCurrency(p.price)}/${p.metadata.unit}`)
            .join('\n');
          return `Em không tìm thấy sản phẩm chính xác với yêu cầu của bạn. Bạn có thể tham khảo:\n${suggestions}\n\nHoặc mô tả chi tiết hơn sản phẩm bạn cần tìm ạ.`;
        }
        return 'Xin lỗi, em không tìm thấy sản phẩm phù hợp với yêu cầu của bạn. Bạn có thể thử tìm kiếm với từ khóa khác hoặc liên hệ trực tiếp với cửa hàng ạ.';
      }

      if (parsedQuery.intent === 'order' && parsedQuery.quantities.length > 0) {
        return this.generateMultiProductResponse(matchedProducts, parsedQuery.quantities);
      }

      if (matchedProducts.length === 1) {
        const quantity = parsedQuery.quantities[0];
        return this.generateProductResponse(matchedProducts[0], parsedQuery.intent, quantity?.amount, quantity?.unit);
      }

      const productList = matchedProducts.slice(0, 5)
        .map((p) => `• ${p.name} - ${this.formatCurrency(p.price)}/${p.metadata.unit}`)
        .join('\n');

      return `Em tìm thấy một số sản phẩm phù hợp:\n${productList}\n\nBạn quan tâm đến sản phẩm nào cụ thể để em tư vấn chi tiết hơn ạ?`;
    } catch (error) {
      this.logger.error('AI Enhanced Service Error:', error);
      return 'Xin lỗi, hệ thống đang gặp sự cố. Vui lòng thử lại sau hoặc liên hệ trực tiếp với cửa hàng!';
    }
  }

  // ─── Batch Processing ────────────────────────────────────────────────────

  async indexAllProducts(): Promise<{ success: boolean; count: number }> {
    try {
      const products = await this.productService.listWithEmbedding();
      const enriched = await this.enrichProducts(products);
      this.logger.log(`Indexed ${enriched.length} products with enhanced metadata`);
      return { success: true, count: enriched.length };
    } catch (error) {
      this.logger.error('Error indexing products:', error);
      return { success: false, count: 0 };
    }
  }
}
