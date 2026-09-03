export interface RecommendationProductInput {
  _id: unknown;
  name?: string;
  category?: string;
  stock?: number;
  createdAt?: Date | string;
}

export interface RecommendationOrderInput {
  items?: Array<{
    productId?: unknown;
    quantity?: number;
  }>;
}

export interface RankedRecommendation {
  productId: string;
  score: number;
  reason: string;
}

export interface RecommendationCategory {
  category: string;
  purchaseQuantity: number;
  favoriteCount: number;
  globalPurchaseQuantity: number;
}

export interface RecommendationRanking {
  rankedProducts: RankedRecommendation[];
  categoryOrder: string[];
  topCategories: RecommendationCategory[];
  personalized: boolean;
}

function idOf(value: unknown): string {
  if (value && typeof value === 'object' && '_id' in value) {
    return String((value as { _id: unknown })._id);
  }
  return value == null ? '' : String(value);
}

function increment(map: Map<string, number>, key: string, amount = 1) {
  if (!key) return;
  map.set(key, (map.get(key) ?? 0) + amount);
}

function collectPurchases(
  orders: RecommendationOrderInput[],
  productCategories: Map<string, string>,
) {
  const byProduct = new Map<string, number>();
  const byCategory = new Map<string, number>();

  for (const order of orders) {
    for (const item of order.items ?? []) {
      const productId = idOf(item.productId);
      const quantity = Math.max(0, Number(item.quantity) || 0);
      if (!productId || quantity === 0) continue;

      increment(byProduct, productId, quantity);
      increment(byCategory, productCategories.get(productId) ?? '', quantity);
    }
  }

  return { byProduct, byCategory };
}

function maxValue(map: Map<string, number>): number {
  return Math.max(1, ...map.values());
}

/**
 * Hybrid personalized ranking:
 * - 50% category purchase affinity (the user's most purchased category wins)
 * - 24% product repurchase frequency
 * - 20% favorite product/category signals
 * - 5% global purchase popularity
 * - 1% freshness for deterministic tie-breaking
 */
export function rankPersonalizedProducts(input: {
  products: RecommendationProductInput[];
  userOrders: RecommendationOrderInput[];
  globalOrders: RecommendationOrderInput[];
  favoriteProductIds: string[];
  now?: Date;
}): RecommendationRanking {
  const now = input.now ?? new Date();
  const productCategories = new Map(
    input.products.map((product) => [
      idOf(product._id),
      String(product.category ?? ''),
    ]),
  );
  const user = collectPurchases(input.userOrders, productCategories);
  const global = collectPurchases(input.globalOrders, productCategories);
  const favoriteIds = new Set(
    input.favoriteProductIds.map(idOf).filter(Boolean),
  );
  const favoriteCategories = new Map<string, number>();

  for (const productId of favoriteIds) {
    increment(favoriteCategories, productCategories.get(productId) ?? '');
  }

  const maxUserProduct = maxValue(user.byProduct);
  const maxUserCategory = maxValue(user.byCategory);
  const maxFavoriteCategory = maxValue(favoriteCategories);
  const maxGlobalProduct = maxValue(global.byProduct);

  const rankedProducts = input.products
    .filter((product) => Number(product.stock ?? 0) > 0)
    .map((product) => {
      const productId = idOf(product._id);
      const category = String(product.category ?? '');
      const userProduct = user.byProduct.get(productId) ?? 0;
      const userCategory = user.byCategory.get(category) ?? 0;
      const favoriteCategory = favoriteCategories.get(category) ?? 0;
      const globalProduct = global.byProduct.get(productId) ?? 0;
      const isFavorite = favoriteIds.has(productId);
      const createdAt = product.createdAt
        ? new Date(product.createdAt).getTime()
        : 0;
      const ageInDays = Math.max(
        0,
        (now.getTime() - createdAt) / (24 * 60 * 60 * 1000),
      );
      const freshness = createdAt ? Math.max(0, 1 - ageInDays / 90) : 0;

      const score =
        (userCategory / maxUserCategory) * 50 +
        (userProduct / maxUserProduct) * 24 +
        (favoriteCategory / maxFavoriteCategory) * 12 +
        (isFavorite ? 8 : 0) +
        (globalProduct / maxGlobalProduct) * 5 +
        freshness;

      let reason = 'Được nhiều khách hàng lựa chọn';
      if (userProduct > 0) reason = 'Sản phẩm bạn thường mua';
      else if (userCategory > 0) reason = 'Thuộc danh mục bạn mua nhiều';
      else if (isFavorite) reason = 'Sản phẩm bạn đã yêu thích';
      else if (favoriteCategory > 0) reason = 'Tương tự danh mục bạn yêu thích';

      return {
        productId,
        score: Number(score.toFixed(4)),
        reason,
        name: String(product.name ?? ''),
      };
    })
    .sort(
      (left, right) =>
        right.score - left.score || left.name.localeCompare(right.name, 'vi'),
    )
    .map(({ name: _name, ...recommendation }) => recommendation);

  const categories = new Set(
    input.products
      .map((product) => String(product.category ?? ''))
      .filter(Boolean),
  );
  const topCategories = [...categories]
    .map((category) => ({
      category,
      purchaseQuantity: user.byCategory.get(category) ?? 0,
      favoriteCount: favoriteCategories.get(category) ?? 0,
      globalPurchaseQuantity: global.byCategory.get(category) ?? 0,
    }))
    .sort(
      (left, right) =>
        right.purchaseQuantity - left.purchaseQuantity ||
        right.favoriteCount - left.favoriteCount ||
        right.globalPurchaseQuantity - left.globalPurchaseQuantity ||
        left.category.localeCompare(right.category, 'vi'),
    );

  return {
    rankedProducts,
    categoryOrder: topCategories.map((item) => item.category),
    topCategories,
    personalized: input.userOrders.length > 0 || favoriteIds.size > 0,
  };
}
