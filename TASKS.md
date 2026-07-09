# Tasks — Chợ Nhà Mình

> Auto-updated by AI after each coding session.

---

## DONE

- [x] Project scaffolding — NestJS backend + Next.js admin + Expo RN app
- [x] MongoDB schemas — Product, User, Order, Cart, Promotion, OrderStatusLog
- [x] JWT authentication — login, register, guards, roles
- [x] Admin product management — CRUD + pagination + search
- [x] Excel import for products — with category mapping
- [x] Inventory management — set stock, adjust stock (atomic)
- [x] Admin order management — list, detail, status update
- [x] Socket.IO integration — productsUpdated, order_paid, new_order events
- [x] Image upload system — multer → local disk, filename storage
- [x] Admin login page + auth guard
- [x] Admin sidebar navigation
- [x] AI chatbot system — intent detection, embedding search, LM Studio integration
- [x] Promotion system — CRUD with percent/fixed discounts
- [x] User management in admin
- [x] Sepay bank payment integration
- [x] User address management
- [x] shadcn/ui component library (50+ components)
- [x] TanStack Query + AsyncStorage in RN app
- [x] Category system — 15 fixed categories (vegetable, meat, seafood, dry-food, spice, beverage, snack, frozen-food, instant-food, dairy, grain, houseware, personal-care, cleaning, pet) in kebab-case; always render from CATEGORIES constants; normalizeCategory() auto-fixes bad values; AI service uses English keys for DB matching
- [x] AI chatbot system — intent detection, embedding search, LM Studio integration
- [x] Loading Skeleton — shimmer skeleton components (ProductCardSkeleton, BannerSkeleton, OrderCardSkeleton, CartItemSkeleton, HomeSkeleton, OrderListSkeleton, CheckoutSkeleton)
- [x] Empty States — beautiful empty states (EmptyCart, EmptyOrders, EmptySearch, EmptyFavorites, EmptyCategory, EmptyAI)
- [x] Toast Notification System — global toast (success, error, warning, info) with animations, auto-hide
- [x] Favorites/Wishlist — backend Favorites schema + service + controller + mobile FavoritesScreen + heart icon on ProductCard
- [x] AI Shopping Enhancement — add-to-cart detection, smart meal suggestion patterns, improved quick suggestions
- [x] Home UI Enhancement — Quick Actions Row (8 items: Flash Sale, Voucher, AI Gợi ý, Bán chạy, Rau sạch, Miễn phí ship, Trái cây, Thịt tươi) with press scale animation, shipping promotion toast

---

## IN_PROGRESS

- [ ] Mobile app full implementation — checkout, orders, account, cart, AI chat, Sepay QR payment, Gemini voice

---

## BUGS

_(Update this section with current known bugs. Remove items once fixed.)_

---

- [x] AI Smart Ecommerce Admin System — AI Dashboard (insights, charts), AI Analytics (overview/inventory/customers/prediction tabs), AI Chatbot for admins, AI Product Assistant in product form, AI Smart Notification via Socket.IO, AI Scheduler (auto stock alerts, revenue spikes), Gemini 2.0 Flash integration, in-memory caching, rate limiting

## NEXT

- [ ] Product detail page in mobile app
- [ ] Push notifications setup
- [ ] User profile + address management UI
- [x] Settings page in admin
- [ ] SEO / metadata for Next.js admin pages
- [x] Mobile app screens — checkout, orders, account pages need full implementation
- [x] Cart flow in mobile app — add to cart, update quantity, remove
- [x] Order creation flow — from cart to checkout with promotion
- [x] AI chatbot UI in mobile app
- [x] Real-time notifications in mobile app
- [x] Payment screen integration with Sepay QR
- [x] AI Smart Ecommerce Admin System — AI Dashboard + Analytics + Chatbot + Product Assistant + Notifications

---

## LOW_PRIORITY

- [ ] Email notifications — order confirmation emails
- [ ] Password reset email UI
- [ ] Admin analytics dashboard (now covered by AI Analytics)
- [ ] Order export to Excel from admin
- [ ] Product export to Excel from admin
- [ ] Multiple image upload per product (currently working)
- [ ] Image compression / optimization
- [ ] PWA support for admin
- [ ] Dark mode toggle in admin
- [ ] Mobile app theme customization
- [ ] Internationalization (i18n) in admin
- [ ] Unit testing
- [ ] API rate limiting
- [ ] Redis caching for product listings
- [ ] Admin audit log
- [ ] Refresh token mechanism
- [ ] Google OAuth for user login

---

## HOW TO CONTINUE PROJECT

When opening a new chat session, follow this order:

### Step 1 — Read context files (in order)
1. Read `AI_CONTEXT.md` first — understand tech stack, architecture, and rules
2. Read `TASKS.md` — know what's done, what's next, current bugs
3. Read `CURRENT_BUGS.md` — understand active issues before starting
4. Read `API_FLOW.md` — understand API contracts if working on backend
5. Read `COMPONENT_MAP.md` — find existing components before creating new ones
6. Read `DATABASE_STRUCTURE.md` — understand data model before schema changes

### Step 2 — Check current state
- Check `market-be` terminal for backend errors
- Check `market-admin` terminal for frontend errors
- Look at `chat_debug.json` in `market-be` for AI debug info
- Check MongoDB is running

### Step 3 — Resume work
- Find task in `IN_PROGRESS` section of `TASKS.md`
- If no task in progress, pick from `NEXT` section
- Read relevant files before editing
- After completing a task, update `TASKS.md` (move to DONE)
- After fixing a bug, update `CURRENT_BUGS.md` (mark resolved)

### Step 4 — Document changes
After each change:
- Update `AI_CONTEXT.md` if architecture/rules changed
- Update `API_FLOW.md` if endpoints changed
- Update `COMPONENT_MAP.md` if components added/removed
- Update `DATABASE_STRUCTURE.md` if schemas changed

---

## Quick Start Commands

```bash
# Backend
cd D:\DoAnNganh\market-be\market-be
npm run start:dev  # port 5005

# Admin Frontend
cd D:\DoAnNganh\market-admin\market-admin
npm run dev  # port 3000

# Mobile App
cd D:\DoAnNganh\base-react-native\base-react-native
npx expo start

# LM Studio (for AI chat)
# Must be running at http://127.0.0.1:1234

# MongoDB
# Must be running at mongodb://localhost:27017/market_db
```
