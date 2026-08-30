/**
 * AI Types & Interfaces
 * Centralized type definitions for the AI system.
 */

// ─── Provider Types ────────────────────────────────────────────────────────────

export type AIProviderType =
  | 'deepseek'
  | 'openai'
  | 'anthropic'
  | 'nvidia-nim'
  | 'openrouter';

export interface AIProviderConfig {
  provider: AIProviderType;
  baseUrl: string;
  model: string;
  apiKey?: string;
  timeout?: number;
  temperature?: number;
  maxTokens?: number;
}

export interface AIChatMessage {
  role: 'system' | 'user' | 'assistant' | 'function';
  content: string;
  name?: string;
}

export interface AIChatRequest {
  model: string;
  messages: AIChatMessage[];
  temperature?: number;
  top_p?: number;
  max_tokens?: number;
  stream?: boolean;
}

export interface AIChatResponse {
  id: string;
  model: string;
  choices: Array<{
    index: number;
    message: {
      role: string;
      content: string | null;
      reasoning_content?: string | null;
    };
    finish_reason: string;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
  error?: string | Record<string, unknown>;
}

export interface AIEmbeddingRequest {
  model: string;
  input: string | string[];
}

export interface AIEmbeddingResponse {
  object: string;
  data: Array<{
    object: string;
    embedding: number[];
    index: number;
  }>;
  model: string;
  error?: string;
}

// ─── Customer Chat Types ──────────────────────────────────────────────────────

export type IntentType =
  | 'category_browse'
  | 'product_search'
  | 'meal_suggestion'
  | 'price_inquiry'
  | 'stock_inquiry'
  | 'compare'
  | 'greeting'
  | 'out_of_stock_category'
  | 'vague';

export interface CategoryMatch {
  dbName: string;
  label: string;
}

export interface ChatResult {
  reply: string;
  products: SanitizedProduct[];
  agent?: ShoppingCartAgentResult;
  addToCart?: {
    productId: string;
    productName: string;
  };
}

export interface ShoppingCartAgentItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  reason?: string;
}

export interface ShoppingCartAgentResult {
  type: 'budget_meal';
  permission: 'add_to_cart_only';
  status: 'completed' | 'partial' | 'failed';
  budget: number;
  total: number;
  remaining: number;
  items: ShoppingCartAgentItem[];
  failedItems: Array<{
    productId: string;
    productName: string;
    reason: string;
  }>;
}

export interface SanitizedProduct {
  _id: string;
  name: string;
  price: number;
  stock: number;
  unit: string;
  description: string;
  images: string[];
  category: string;
  lowStock: boolean;
  cheapPrice: boolean;
  outOfStock: boolean;
  similarity?: number;
}

// ─── Admin AI Types ───────────────────────────────────────────────────────────

export interface ProductContext {
  name: string;
  category?: string;
  price?: number;
  unit?: string;
  description?: string;
  stock?: number;
}

export interface OrderContext {
  totalRevenue: number;
  orderCount: number;
  avgOrderValue: number;
  topProducts: Array<{ name: string; sold: number; revenue: number }>;
  ordersByStatus: Record<string, number>;
  peakHours: number[];
}

export interface InventoryContext {
  totalProducts: number;
  outOfStock: number;
  lowStock: number;
  topProducts: Array<{ name: string; stock: number; category: string }>;
  slowMoving: Array<{ name: string; stock: number; daysInStock: number }>;
}

export interface AnalyticsContext {
  todayRevenue: number;
  weekRevenue: number;
  monthRevenue: number;
  todayOrders: number;
  weekOrders: number;
  topCategories: Array<{ category: string; revenue: number; growth: number }>;
  revenueByDay: Array<{ date: string; revenue: number }>;
}

export interface ProductAssistantResult {
  description: string;
  tags: string[];
  suggestedCategory: string;
  comboSuggestions: string[];
}

export interface InventoryAnalysisResult {
  insights: string[];
  restockRecommendations: Array<{
    name: string;
    quantity: number;
    reason: string;
  }>;
  discountRecommendations: Array<{
    name: string;
    reason: string;
    discountPercent: number;
  }>;
  promoteRecommendations: Array<{ name: string; reason: string }>;
}

export interface SalesPredictionResult {
  predictedRevenue: { min: number; max: number };
  hotCategories: Array<{ category: string; reason: string }>;
  recommendedProducts: Array<{ name: string; reason: string }>;
  promotionSuggestion: { title: string; reason: string };
}

export interface CustomerInsightResult {
  insights: string[];
  bundleRecommendations: string[];
  timeInsights: string[];
  strategyRecommendations: string[];
}

export interface NotificationResult {
  title: string;
  content: string;
  level: string;
  action: string;
}
