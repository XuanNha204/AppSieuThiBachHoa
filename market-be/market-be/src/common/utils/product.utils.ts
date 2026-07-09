/**
 * Product Utilities
 *
 * SINGLE SOURCE OF TRUTH cho mọi thao tác với product ID và product lookup.
 *
 * Vấn đề giải quyết:
 * - ObjectId instance không bằng string khi dùng Map.get()
 * - productId trong order items có thể là: string, ObjectId, hoặc populated object
 * - lean() trả về ObjectId instance không bằng string key
 *
 * QUY TẮC:
 * 1. Luôn gọi normalizeId() trước khi dùng làm Map key
 * 2. Luôn dùng createProductMap() để tạo map — tự động normalize
 * 3. Luôn dùng getProductName() để lấy tên sản phẩm — có debug logging
 */

import { Types } from 'mongoose';

/** Một product từ MongoDB (lean) */
export interface LeanProductMap {
  _id: any;
  name: string;
  category?: string;
  stock?: number;
}

// ─── normalizeId ────────────────────────────────────────────────────────────────

/**
 * Chuyển productId về string chuẩn hóa.
 * Hỗ trợ mọi format:
 *   - ObjectId instance (Mongoose)
 *   - Types.ObjectId (nestjs/mongoose)
 *   - Plain string ("67f1...")
 *   - Populated object { _id: "67f1...", name: "...", ... }
 *   - null / undefined
 *
 * QUAN TRỌNG: Không gọi raw.toString() trực tiếp trên ObjectId instance
 * vì Mongoose ObjectId.toString() getter gọi this.get() → this.toString() → infinite recursion.
 * Luôn gọi trước khi dùng làm Map key hoặc so sánh.
 */
export function normalizeId(raw: any): string {
  if (raw === null || raw === undefined) return '';

  // Mongoose/Types ObjectId instance — check BEFORE _id check because
  // Mongoose ObjectId prototype has _id as a getter that returns `this` (the ObjectId itself),
  // causing infinite recursion if _id check runs first.
  // toHexString() is the safe method — NOT toString() which triggers getter recursion.
  if (
    raw &&
    typeof raw === 'object' &&
    typeof (raw as any).toHexString === 'function'
  ) {
    return (raw as any).toHexString();
  }

  // Populated object: { _id: "..." | ObjectId, ... }
  // At this point raw is not an ObjectId, so _id check is safe
  if (typeof raw === 'object' && '_id' in raw && raw._id !== undefined) {
    return normalizeId(raw._id);
  }

  // Plain string
  if (typeof raw === 'string') return raw.trim();

  // Số (hiếm gặp)
  if (typeof raw === 'number') return String(raw);

  // Fallback
  return String(raw);
}

// ─── createProductMap ──────────────────────────────────────────────────────────

/**
 * Tạo Map<string, LeanProductMap> từ danh sách product.
 * Map key luôn là string chuẩn hóa.
 * Dùng Map thay vì object để tránh prototype pollution và O(1) lookup.
 */
export function createProductMap(products: LeanProductMap[]): Map<string, LeanProductMap> {
  const map = new Map<string, LeanProductMap>();
  for (const p of products) {
    const key = normalizeId(p._id);
    if (key) map.set(key, p);
  }
  return map;
}

// ─── getProductName ───────────────────────────────────────────────────────────

/**
 * Lấy tên sản phẩm an toàn từ order item.
 *
 * Priority:
 * 1. productMap lookup (nếu có) — trả về tên từ DB
 * 2. Populated item.productId.name — trả về tên từ populate
 * 3. "Sản phẩm đã xóa"
 *
 * @param item         - order item có thể có productId ở mọi format
 * @param productMap   - optional Map từ createProductMap()
 * @param logger       - optional NestJS Logger để debug
 * @param context      - optional string mô tả context (e.g. "dashboard", "ai-analytics")
 */
export function getProductName(
  item: { productId: any; quantity?: number; total?: number },
  productMap?: Map<string, LeanProductMap>,
  logger?: { log: (msg: string) => void; debug?: (msg: string) => void },
  context?: string,
): string {
  const raw = item.productId;
  const ctx = context || 'UNKNOWN';

  // ── Bước 1: Xác định pid chuẩn hóa ──────────────────────────────────
  let pid: string;

  // Populated object: { _id: "...", name: "...", ... }
  if (raw !== null && raw !== undefined && typeof raw === 'object' && raw._id !== undefined) {
    pid = normalizeId(raw._id);
    if (productMap && !productMap.has(pid)) {
      productMap.set(pid, raw as LeanProductMap);
    }
    if (raw.name && raw.name.trim()) {
      logger?.debug?.(`[PRODUCT_RESOLVE][${ctx}] Populated hit pid=${pid} name="${raw.name}"`);
      return raw.name.trim();
    }
  }
  // ObjectId instance hoặc string
  else {
    pid = normalizeId(raw);
  }

  if (!pid) {
    logger?.log?.(`[PRODUCT_RESOLVE][${ctx}] UNKNOWN_PRODUCT pid="${pid}" raw=${JSON.stringify(raw)} — no valid id`);
    return 'Sản phẩm đã xóa';
  }

  // ── Bước 2: Lookup productMap ───────────────────────────────────────────
  if (productMap) {
    const found = productMap.get(pid);
    if (found) {
      if (found.name && found.name.trim()) {
        logger?.debug?.(`[PRODUCT_RESOLVE][${ctx}] Map hit pid=${pid} name="${found.name}"`);
        return found.name.trim();
      }
      // Product có trong map nhưng name rỗng — có thể đã xóa
      logger?.log?.(`[PRODUCT_RESOLVE][${ctx}] UNKNOWN_PRODUCT pid=${pid} foundInMapButNoName — product may be deleted`);
      return 'Sản phẩm đã xóa';
    }

    // Thử fallback với Types.ObjectId nếu raw là string
    if (Types.ObjectId.isValid(pid)) {
      try {
        const altKey = new Types.ObjectId(pid).toString();
        const alt = productMap.get(altKey);
        if (alt && alt.name && alt.name.trim()) {
          logger?.debug?.(`[PRODUCT_RESOLVE][${ctx}] Alt key hit pid=${pid} alt=${altKey} name="${alt.name}"`);
          return alt.name.trim();
        }
      } catch { /* not a valid ObjectId */ }
    }
  }

  logger?.log?.(`[PRODUCT_RESOLVE][${ctx}] UNKNOWN_PRODUCT pid=${pid} noMapLookup raw=${JSON.stringify(raw).slice(0, 80)}`);
  return 'Sản phẩm đã xóa';
}

// ─── safeGetProductInfo ────────────────────────────────────────────────────────

/**
 * Lấy product info đầy đủ từ order item.
 * Trả về name, category, _id an toàn.
 */
export function safeGetProductInfo(
  item: { productId: any },
  productMap?: Map<string, LeanProductMap>,
): { _id: string; name: string; category: string } {
  const raw = item.productId;
  let pid = '';
  let name = '';
  let category = '';

  // Populated object
  if (raw !== null && raw !== undefined && typeof raw === 'object' && raw._id !== undefined) {
    pid = normalizeId(raw._id);
    name = (raw as any).name || '';
    category = (raw as any).category || '';
  } else {
    pid = normalizeId(raw);
  }

  if (pid && productMap) {
    const fromMap = productMap.get(pid);
    if (fromMap) {
      name = name || fromMap.name || '';
      category = category || fromMap.category || '';
    }
  }

  return { _id: pid, name: name.trim() || 'Sản phẩm đã xóa', category };
}
