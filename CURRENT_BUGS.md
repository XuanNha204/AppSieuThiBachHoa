# Current Bugs — Chợ Nhà Mình

> Known bugs and issues. Update this file after each fix or when new bugs are discovered.

---

## Unresolved

_(No known bugs currently recorded. Update this section when bugs are found.)_

---

## Resolved (History)

### Order history screen bugs (RESOLVED — 2026-05-09)
**Issues found and fixed:**
1. **Date format bug** — `OrderRecipientInformation.tsx:61` used `HH:MM` (capital MM = MONTH, not minutes) instead of `HH:mm` (lowercase mm = minutes). Fixed to `DD/MM/YYYY HH:mm`.
2. **Total amount display bug** — `OrderDetailCart.tsx:120` displayed `subtotal` instead of `total` (which includes discount). Fixed to show `order?.total`.
3. **Missing Alert import** — `Order.tsx` used `Alert.alert()` for cancel confirmation but didn't import `Alert` from react-native. Added `Alert` to imports.
4. **Status comparison bug** — Both `OrderDetailCart.tsx` and `OrderRecipientInformation.tsx` compared status without `toLowerCase()`, causing mismatch with `list_status` keys. Fixed to use case-insensitive comparison.
**Files:** `base-react-native/base-react-native/screens/order-detail/items/OrderRecipientInformation.tsx`, `base-react-native/base-react-native/screens/order-detail/items/OrderDetailCart.tsx`, `base-react-native/base-react-native/screens/order/Order.tsx`

### Order search: 500 error on ObjectId regex (RESOLVED — 2026-05-08)
**Issue:** Admin orders page returned 500 when searching by order ID because `$regex` was applied to `_id` (ObjectId), which is invalid in MongoDB.
**Fix:** `admin-order.service.ts` now checks if search term is a valid 24-char hex string before using `new Types.ObjectId(term)` — only query ObjectId directly for valid hex strings, not via regex.
**Files:** `market-be/src/admin/order/admin-order.service.ts`

### Category values normalized to kebab-case (RESOLVED — 2026-05-08)
**Issue:** Project had mixed snake_case (`frozen_food`, `instant_food`, `personal_care`, `dry_food`) and kebab-case (`frozen-food`, etc.) category values across backend, admin, and mobile. This caused filter mismatches and broken category grouping.
**Fix:** Standardized all 15 category values to kebab-case. Updated `category.ts`, `ai.service.ts`, `product.service.ts`, `product-categories.ts`, `lang/en.ts`, `lang/vi.ts`, `mobile/category.ts`. `normalizeCategory()` maps legacy snake_case to kebab-case for backward compatibility.
**Files:** All category constants files across backend/admin/mobile

### Mobile search: TypeError trim is not a function (RESOLVED — 2026-05-08)
**Issue:** `handleSubmitSearch` in `Home.tsx` crashed when both `term` and `search` were `undefined` — `(undefined).trim()` throws.
**Fix:** Added `?? ""` fallback to `term ?? search ?? ""`. Also updated `HomeHeader.onSearchSubmit` type to accept optional string.
**Files:** `base-react-native/screens/home/Home.tsx`

### Category UI: dynamic generation from products instead of fixed constants (RESOLVED — 2026-05-08)
**Issue:** Mobile CategoryMenu and Home screen only displayed categories that had products. Categories without products disappeared. Admin filter only showed categories present in DB.
**Root Cause:** Both `CategoryMenu.tsx` (left sidebar) and `useProducts.ts` (sections) generated categories dynamically from `products.map()` / `Object.keys(groups)` — so category with zero products never rendered.
**Fix:**
- Rewrote `CategoryMenu.tsx`: left sidebar iterates `CATEGORIES` constants (always 15 items), right SectionList also iterates `CATEGORIES` then filters products
- Rewrote `useProducts.ts`: `data` and `categories` now iterate `CATEGORIES` first, then filter products — never generate from products
- Restored 15 categories in all constants (backend/admin/mobile)
- Added empty state "Chưa có sản phẩm" for categories with no products
**Files:** `base-react-native/base-react-native/screens/home/CategoryMenu.tsx`, `base-react-native/base-react-native/screens/home/modules/useProducts.ts`, `market-be/src/config/constants/category.ts`, `market-admin/market-admin/constants/product-categories.ts`

### Category synchronization mismatch across 3 layers (RESOLVED — 2026-05-07)
**Issue:** Category mismatch between Admin (15 categories), Mobile (15 categories), and Backend (6 categories). Products filtered incorrectly, some categories not displayed, category labels shown instead of values.
**Root Cause:**
1. Admin `constants/product-categories.ts` used 15 old categories (`frozen`, `instant`, `seafood`, `dry_food`...)
2. Mobile `constants/category.ts` used same 15 old categories
3. Backend `src/config/constants/category.ts` defined only 6 canonical categories (`frozen-food`, `instant-food`...)
4. Backend DTO validation had no `@IsEnum` — allowed any value through
5. AI service `CATEGORY_CONFIG` used Vietnamese labels as `dbName` (e.g., `'Thịt'`) but DB stores English keys (`'meat'`) — so `p.category === cat.dbName` NEVER matched
6. Excel import silently allowed unknown categories without normalizing
**Fix:**
- Rewrote backend `category.ts` with `normalizeCategory()` + `LEGACY_CATEGORY_MAP` for safe migration
- Rewrote admin `constants/product-categories.ts` with 6 canonical categories
- Rewrote mobile `constants/category.ts` with 6 canonical categories
- Updated mobile `useProducts.ts` to use canonical `CATEGORIES` constant
- Added `@Transform` on DTO `category` fields → auto-normalize on input
- Fixed `product.service.ts` create/update to call `normalizeCategory()`
- Fixed AI service `CATEGORY_CONFIG` to use English keys (`dbName: 'meat'` not `'Thịt'`)
- Fixed AI service `VAGUE_INTENT_MAP` and `getMealSuggestionProducts` to use English keys
- Fixed Excel import to use `normalizeCategory()` (accepts English, Vietnamese, legacy)
**Files:** `market-be/src/config/constants/category.ts`, `market-be/src/admin/product/dto/product.dto.ts`, `market-be/src/admin/product/product.service.ts`, `market-be/src/ai/ai.service.ts`, `market-admin/market-admin/constants/product-categories.ts`, `base-react-native/base-react-native/constants/category.ts`, `base-react-native/base-react-native/screens/home/modules/useProducts.ts`

### Duplicate AIService class definition (RESOLVED — 2026-05-07)
**Issue:** `src/ai/ai.service.ts` contained two complete class definitions of `AIService`, `ChatResult`, `IntentType`, and `CategoryMatch` — causing 12 TypeScript errors (`TS2300: Duplicate identifier`, `TS2353: dbName does not exist`).
**Root Cause:** A previous AI coding session accidentally appended a second copy of the entire `AIService` class to the end of the file.
**Fix:** Rewrote `ai.service.ts` with only the correct second implementation (15 Vietnamese categories: `Rau, hoa, quả` through `Đồ cho thú cưng`).
**Files:** `src/ai/ai.service.ts`

### Image URL resolution issue (RESOLVED)
**Issue:** Images not rendering in admin product cards.
**Root Cause:** `ProductService` strips HTTP URLs from images array. DB stores filenames only.
**Fix:** Used `getImageUrl(filename)` to resolve `${API_URL}/uploads/${filename}`.
**Files:** `lib/api-services.ts`, `app/admin/products/page.tsx`

### AI chatbot returning English (RESOLVED)
**Issue:** AI chat responses occasionally contained English reasoning.
**Root Cause:** LM Studio returning unfiltered reasoning content.
**Fix:** Multiple layers of Vietnamese extraction + English leak detection in `AIService`.
**Files:** `src/ai/ai.service.ts`

### Excel import category mapping (RESOLVED)
**Issue:** Excel import failed for Vietnamese category labels.
**Root Cause:** Only English keys were accepted.
**Fix:** Added bidirectional `CATEGORY_LABELS_TO_VALUES` map.
**Files:** `src/admin/product/product.service.ts`, `src/config/constants/category.ts`

---

## Investigation Notes

When investigating bugs, document:
- **Symptom:** What the user sees
- **Root Cause:** What actually causes it
- **Files Involved:** List all relevant files
- **Fix Status:** Unresolved / In Progress / Resolved
- **Date Reported:** YYYY-MM-DD

---

## Debugging Tips

### Image not showing
1. Check browser Network tab for 404 on image URL
2. Verify backend is running and uploads directory exists
3. Check `getImageUrl()` is being called (not raw filename used in img src)
4. Check if filename was stripped by `ProductService` (no http/https allowed)

### API returns 500
1. Check NestJS console for error stack trace
2. Verify MongoDB is running
3. Check for invalid ObjectId format
4. Check `chat_debug.json` in market-be root for AI debug info

### Socket not working
1. Check Socket.IO server running at port 5005
2. Check CORS settings in `EventsGateway`
3. Verify `useSocketClient` is called with `enabled: true`
4. Check browser console for socket connection errors

### AI chat returns empty/silent response
1. Verify LM Studio is running at `http://127.0.0.1:1234`
2. Check `chat_debug.json` for error details
3. Check if embedding vectors exist in DB for products
4. Check `MIN_SIMILARITY` threshold (0.4) — too high might filter all results

---

# HOW TO CONTINUE PROJECT

> See `TASKS.md` for full workflow. Summary:
> 1. Read `AI_CONTEXT.md` → `TASKS.md` → `CURRENT_BUGS.md`
> 2. Check running services (backend port 5005, frontend port 3000, MongoDB, LM Studio)
> 3. Pick task from `IN_PROGRESS` or `NEXT` in TASKS.md
> 4. Update memory files after each change
