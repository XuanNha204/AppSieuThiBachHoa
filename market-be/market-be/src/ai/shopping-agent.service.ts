import { Injectable, Logger } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { LanguageUtils } from './utils/ai.utils';
import { AIGatewayProvider } from './providers/ai-gateway.provider';
import type {
  AIChatMessage,
  ShoppingCartAgentItem,
  ShoppingCartAgentResult,
} from './types/ai.types';

const MIN_BUDGET = 10_000;
const MAX_BUDGET = 100_000_000;
const MAX_AGENT_ITEMS = 8;
const MAX_ITEM_QUANTITY = 5;
const FOOD_CATEGORIES = new Set([
  'vegetable',
  'meat',
  'seafood',
  'dry-food',
  'spice',
  'beverage',
  'snack',
  'frozen-food',
  'instant-food',
  'dairy',
  'grain',
]);

interface AgentProduct {
  _id: unknown;
  name?: string;
  price?: number;
  stock?: number;
  category?: string;
  unit?: string;
  description?: string;
  [key: string]: unknown;
}

interface ProposedItem {
  productId?: string;
  quantity?: number;
  reason?: string;
}

interface ProposedPlan {
  menu?: string;
  items?: ProposedItem[];
}

interface ValidatedItem extends ShoppingCartAgentItem {
  product: AgentProduct;
}

export interface ShoppingAgentExecution {
  reply: string;
  products: AgentProduct[];
  agent: ShoppingCartAgentResult;
}

function parseLocalizedNumber(value: string): number {
  return Number(value.replace(',', '.'));
}

function validBudget(value: number): number | null {
  const rounded = Math.round(value);
  return Number.isFinite(rounded) &&
    rounded >= MIN_BUDGET &&
    rounded <= MAX_BUDGET
    ? rounded
    : null;
}

/** Parse common Vietnamese money formats such as 400k, 400 nghìn and 1,5 triệu. */
export function extractBudgetVnd(message: string): number | null {
  const normalized = LanguageUtils.normalize(message);

  const million = normalized.match(/(\d+(?:[.,]\d+)?)\s*(?:trieu|million)\b/i);
  if (million) {
    return validBudget(parseLocalizedNumber(million[1]) * 1_000_000);
  }

  const thousand = normalized.match(
    /(\d+(?:[.,]\d+)?)\s*(?:k|nghin|ngan|thousand)\b/i,
  );
  if (thousand) {
    return validBudget(parseLocalizedNumber(thousand[1]) * 1_000);
  }

  const rawMoney = normalized.match(
    /\b(\d{1,3}(?:[.,]\d{3})+|\d{4,})\s*(?:d|vnd|dong)?\b/i,
  );
  if (!rawMoney) return null;

  return validBudget(Number(rawMoney[1].replace(/[.,]/g, '')));
}

export function isBudgetShoppingRequest(message: string): boolean {
  if (!extractBudgetVnd(message)) return false;
  const normalized = LanguageUtils.normalize(message);
  return [
    /nguyen lieu/,
    /bua\s*(toi|trua|sang)/,
    /buoi\s*(toi|trua|sang)/,
    /thuc don/,
    /nau\s*(an|mon|gi)/,
    /an\s*(toi|trua|sang)/,
    /chon.*(mon|do an|thuc pham|san pham)/,
    /mua.*(do an|thuc pham|nguyen lieu)/,
    /ingredients?/,
    /(dinner|lunch|breakfast|meal)/,
    /choose.*(food|products?|ingredients?|groceries)/,
    /buy.*(food|ingredients?|groceries)/,
  ].some((pattern) => pattern.test(normalized));
}

@Injectable()
export class ShoppingAgentService {
  private readonly logger = new Logger(ShoppingAgentService.name);

  constructor(
    private readonly aiProvider: AIGatewayProvider,
    private readonly usersService: UsersService,
  ) {}

  async planAndAdd(
    userMessage: string,
    userId: string,
    allProducts: AgentProduct[],
    language: 'vi' | 'en' = 'vi',
  ): Promise<ShoppingAgentExecution | null> {
    if (!isBudgetShoppingRequest(userMessage)) return null;

    const budget = extractBudgetVnd(userMessage)!;
    const candidates = this.getCandidates(allProducts, budget);
    if (!candidates.length) {
      return this.emptyExecution(
        budget,
        language === 'en'
          ? 'There are currently no in-stock ingredients that fit your budget.'
          : 'Dạ, hiện chưa có nguyên liệu còn hàng phù hợp với ngân sách của anh/chị ạ.',
      );
    }

    const proposedPlan = await this.askModelForPlan(
      userMessage,
      budget,
      candidates,
      language,
    );
    let selected = this.validatePlan(proposedPlan, candidates, budget);
    if (!selected.length) {
      selected = this.buildFallbackPlan(candidates, budget);
    } else {
      selected = this.completeMealPlan(selected, candidates, budget);
    }

    if (!selected.length) {
      return this.emptyExecution(
        budget,
        language === 'en'
          ? 'I could not find a suitable ingredient combination within your budget.'
          : 'Dạ, em chưa tìm được tổ hợp nguyên liệu phù hợp mà không vượt ngân sách ạ.',
      );
    }

    return this.executeAddToCart(
      userId,
      budget,
      selected,
      proposedPlan?.menu,
      language,
    );
  }

  private getCandidates(
    allProducts: AgentProduct[],
    budget: number,
  ): AgentProduct[] {
    const eligible = allProducts.filter((product) => {
      const price = Number(product.price);
      const stock = Number(product.stock);
      return (
        FOOD_CATEGORIES.has(String(product.category || '')) &&
        Number.isFinite(price) &&
        price > 0 &&
        price <= budget &&
        Number.isFinite(stock) &&
        stock > 0
      );
    });

    const grouped = new Map<string, AgentProduct[]>();
    for (const product of eligible) {
      const category = String(product.category || 'other');
      const products = grouped.get(category) || [];
      products.push(product);
      grouped.set(category, products);
    }

    return [...grouped.values()]
      .flatMap((products) =>
        products.sort((a, b) => Number(a.price) - Number(b.price)).slice(0, 8),
      )
      .slice(0, 80);
  }

  private async askModelForPlan(
    userMessage: string,
    budget: number,
    products: AgentProduct[],
    language: 'vi' | 'en',
  ): Promise<ProposedPlan | null> {
    const catalog = products
      .map(
        (product) =>
          `- id=${this.productId(product)} | ${product.name} | category=${product.category} | price=${Number(product.price)} | unit=${product.unit || 'sản phẩm'} | stock=${Number(product.stock)}`,
      )
      .join('\n');

    const systemPrompt = [
      'Bạn là shopping agent của cửa hàng thực phẩm.',
      'Nhiệm vụ duy nhất: lập danh sách nguyên liệu để thêm vào giỏ hàng.',
      'Không được tạo đơn, thanh toán, xóa giỏ, thay đổi tài khoản hoặc thực hiện hành động khác.',
      `Tổng price * quantity phải <= ${budget} VND. Chọn tối đa ${MAX_AGENT_ITEMS} dòng, quantity là số nguyên dương và không vượt stock.`,
      'Ưu tiên một bữa ăn cân bằng: món chính/protein, rau và tinh bột hoặc nguyên liệu bổ trợ.',
      'Chỉ dùng đúng productId trong danh mục. Trả về JSON thuần, không markdown:',
      language === 'en'
        ? 'Write the menu and item reasons in English.'
        : 'Viết mô tả thực đơn và lý do bằng tiếng Việt.',
      '{"menu":"mô tả bữa ăn ngắn","items":[{"productId":"id","quantity":1,"reason":"lý do ngắn"}]}',
      '',
      'DANH MỤC SẢN PHẨM:',
      catalog,
    ].join('\n');

    const messages: AIChatMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userMessage },
    ];

    try {
      const response = await this.aiProvider.chatJson<ProposedPlan>(messages, {
        temperature: 0.2,
        maxTokens: 900,
        thinking: false,
      });
      return response.parsed || null;
    } catch (error) {
      this.logger.warn(
        `Agent planning failed; using deterministic fallback: ${this.errorMessage(error)}`,
      );
      return null;
    }
  }

  private validatePlan(
    plan: ProposedPlan | null,
    candidates: AgentProduct[],
    budget: number,
  ): ValidatedItem[] {
    if (!Array.isArray(plan?.items)) return [];

    const catalog = new Map(
      candidates.map((product) => [this.productId(product), product]),
    );
    const selected: ValidatedItem[] = [];
    const seen = new Set<string>();
    let remaining = budget;

    for (const proposed of plan.items.slice(0, MAX_AGENT_ITEMS)) {
      const productId = String(proposed?.productId || '');
      const product = catalog.get(productId);
      if (!product || seen.has(productId)) continue;

      const unitPrice = Number(product.price);
      const requestedQuantity = Math.floor(Number(proposed.quantity) || 1);
      const maxQuantity = Math.min(
        Math.floor(Number(product.stock)),
        MAX_ITEM_QUANTITY,
        Math.floor(remaining / unitPrice),
      );
      const quantity = Math.min(Math.max(requestedQuantity, 1), maxQuantity);
      if (quantity < 1) continue;

      selected.push({
        product,
        productId,
        productName: String(product.name || 'Sản phẩm'),
        quantity,
        unitPrice,
        lineTotal: unitPrice * quantity,
        reason:
          typeof proposed.reason === 'string'
            ? proposed.reason.trim().slice(0, 120)
            : undefined,
      });
      seen.add(productId);
      remaining -= unitPrice * quantity;
    }

    return selected;
  }

  private buildFallbackPlan(
    candidates: AgentProduct[],
    budget: number,
  ): ValidatedItem[] {
    const selected: ValidatedItem[] = [];
    const used = new Set<string>();
    let remaining = budget;

    const addBest = (categories: string[], share: number, reason: string) => {
      if (selected.length >= MAX_AGENT_ITEMS) return;
      const pool = candidates
        .filter(
          (product) =>
            categories.includes(String(product.category)) &&
            !used.has(this.productId(product)) &&
            Number(product.price) <= remaining,
        )
        .sort((a, b) => Number(a.price) - Number(b.price));
      if (!pool.length) return;

      const target = budget * share;
      const withinTarget = pool.filter(
        (product) => Number(product.price) <= target,
      );
      const product = withinTarget.at(-1) || pool[0];
      const productId = this.productId(product);
      const unitPrice = Number(product.price);

      selected.push({
        product,
        productId,
        productName: String(product.name || 'Sản phẩm'),
        quantity: 1,
        unitPrice,
        lineTotal: unitPrice,
        reason,
      });
      used.add(productId);
      remaining -= unitPrice;
    };

    addBest(['meat', 'seafood', 'frozen-food'], 0.5, 'Món chính cho bữa ăn');
    addBest(['vegetable'], 0.25, 'Bổ sung rau cho bữa ăn');
    addBest(['grain', 'dry-food', 'instant-food'], 0.25, 'Phần tinh bột');
    addBest(['spice'], 0.1, 'Gia vị bổ trợ');

    if (!selected.length) {
      addBest([...FOOD_CATEGORIES], 1, 'Sản phẩm phù hợp nhất trong ngân sách');
    }

    return selected;
  }

  /** Fill missing core meal groups when the model proposes an incomplete cart. */
  private completeMealPlan(
    selected: ValidatedItem[],
    candidates: AgentProduct[],
    budget: number,
  ): ValidatedItem[] {
    const completed = [...selected];
    const used = new Set(completed.map((item) => item.productId));
    let remaining =
      budget - completed.reduce((sum, item) => sum + item.lineTotal, 0);
    const mealGroups = [
      {
        categories: ['meat', 'seafood', 'frozen-food'],
        reason: 'Bổ sung món chính cho bữa ăn',
      },
      {
        categories: ['vegetable'],
        reason: 'Bổ sung rau cho bữa ăn',
      },
      {
        categories: ['grain', 'dry-food', 'instant-food'],
        reason: 'Bổ sung phần tinh bột',
      },
    ];

    for (const group of mealGroups) {
      if (completed.length >= MAX_AGENT_ITEMS) break;
      const alreadyCovered = completed.some((item) =>
        group.categories.includes(String(item.product.category)),
      );
      if (alreadyCovered) continue;

      const product = candidates
        .filter(
          (candidate) =>
            group.categories.includes(String(candidate.category)) &&
            !used.has(this.productId(candidate)) &&
            Number(candidate.price) <= remaining,
        )
        .sort((a, b) => Number(a.price) - Number(b.price))[0];
      if (!product) continue;

      const productId = this.productId(product);
      const unitPrice = Number(product.price);
      completed.push({
        product,
        productId,
        productName: String(product.name || 'Sản phẩm'),
        quantity: 1,
        unitPrice,
        lineTotal: unitPrice,
        reason: group.reason,
      });
      used.add(productId);
      remaining -= unitPrice;
    }

    return completed;
  }

  private async executeAddToCart(
    userId: string,
    budget: number,
    selected: ValidatedItem[],
    menu?: string,
    language: 'vi' | 'en' = 'vi',
  ): Promise<ShoppingAgentExecution> {
    const addedItems: ShoppingCartAgentItem[] = [];
    const addedProducts: AgentProduct[] = [];
    const failedItems: ShoppingCartAgentResult['failedItems'] = [];

    for (const item of selected) {
      try {
        await this.usersService.addToCart(userId, {
          productId: item.productId,
          quantity: item.quantity,
        });
        const { product: _product, ...publicItem } = item;
        addedItems.push(publicItem);
        addedProducts.push(item.product);
      } catch (error) {
        failedItems.push({
          productId: item.productId,
          productName: item.productName,
          reason: this.errorMessage(error),
        });
      }
    }

    const total = addedItems.reduce((sum, item) => sum + item.lineTotal, 0);
    const status: ShoppingCartAgentResult['status'] =
      addedItems.length === 0
        ? 'failed'
        : failedItems.length > 0
          ? 'partial'
          : 'completed';
    const agent: ShoppingCartAgentResult = {
      type: 'budget_meal',
      permission: 'add_to_cart_only',
      status,
      budget,
      total,
      remaining: Math.max(0, budget - total),
      items: addedItems,
      failedItems,
    };

    return {
      reply: this.buildReply(agent, menu, language),
      products: addedProducts,
      agent,
    };
  }

  private buildReply(
    agent: ShoppingCartAgentResult,
    menu?: string,
    language: 'vi' | 'en' = 'vi',
  ): string {
    if (language === 'en') {
      if (!agent.items.length) {
        return 'I selected the ingredients, but could not add them because stock changed. Please try again.';
      }

      const itemLines = agent.items
        .map(
          (item) =>
            `- ${item.productName} x${item.quantity}: ${this.formatCurrency(item.lineTotal)}`,
        )
        .join('\n');
      const partialNote = agent.failedItems.length
        ? `\n${agent.failedItems.length} item(s) could not be added because stock changed.`
        : '';
      const menuNote = menu?.trim()
        ? `\nSuggestion: ${menu.trim().slice(0, 180)}.`
        : '';

      return [
        `I selected and added ${agent.items.length} item(s) to your cart:`,
        itemLines,
        `Estimated total: ${this.formatCurrency(agent.total)}/${this.formatCurrency(agent.budget)}. Remaining: ${this.formatCurrency(agent.remaining)}.`,
        `${menuNote}${partialNote}`.trim(),
        'I only added items to the cart; no order or payment was created.',
      ]
        .filter(Boolean)
        .join('\n');
    }

    if (!agent.items.length) {
      return 'Dạ, em đã chọn nguyên liệu nhưng chưa thể thêm vào giỏ do tồn kho vừa thay đổi. Anh/chị thử lại giúp em ạ.';
    }

    const itemLines = agent.items
      .map(
        (item) =>
          `- ${item.productName} x${item.quantity}: ${this.formatCurrency(item.lineTotal)}`,
      )
      .join('\n');
    const partialNote = agent.failedItems.length
      ? `\nCó ${agent.failedItems.length} sản phẩm chưa thêm được do tồn kho thay đổi.`
      : '';
    const menuNote = menu?.trim()
      ? `\nGợi ý: ${menu.trim().slice(0, 180)}.`
      : '';

    return [
      `Dạ, em đã tự chọn và thêm ${agent.items.length} sản phẩm vào giỏ hàng:`,
      itemLines,
      `Tạm tính: ${this.formatCurrency(agent.total)}/${this.formatCurrency(agent.budget)}. Còn lại ${this.formatCurrency(agent.remaining)}.`,
      `${menuNote}${partialNote}`.trim(),
      'Em chỉ thêm vào giỏ, chưa tạo đơn hay thanh toán ạ.',
    ]
      .filter(Boolean)
      .join('\n');
  }

  private emptyExecution(
    budget: number,
    reply: string,
  ): ShoppingAgentExecution {
    return {
      reply,
      products: [],
      agent: {
        type: 'budget_meal',
        permission: 'add_to_cart_only',
        status: 'failed',
        budget,
        total: 0,
        remaining: budget,
        items: [],
        failedItems: [],
      },
    };
  }

  private productId(product: AgentProduct): string {
    const id = product._id as { toString?: () => string } | null;
    return id?.toString?.() || String(product._id || '');
  }

  private formatCurrency(amount: number): string {
    return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
