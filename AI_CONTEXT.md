# AI Context — Chợ Nhà Mình

> AI Project Memory System — Read this file FIRST when opening a new chat session.

---

## Project Overview

**Project Name:** Chợ Nhà Mình (Cho Nha Minh) — E-commerce marketplace for groceries and household goods.

**Product Type:** Vietnamese grocery marketplace with AI-powered chat assistant, admin management panel, and mobile app.

**Core Business Logic:**
- Admin manages products, orders, promotions, inventory, users
- Customers use mobile app to browse, search (with AI chat), add to cart, order
- Realtime order notifications via Socket.IO
- AI chatbot for product search (LM Studio + embedding-based similarity search)

---

## Tech Stack

### Backend — `market-be/market-be/`
| Category | Technology |
|---|---|
| Framework | NestJS 10 (TypeScript) |
| Database | MongoDB + Mongoose 8 |
| Auth | JWT (Passport) + bcrypt |
| Realtime | Socket.IO |
| AI/ML | LM Studio (local LLM) + embedding vectors |
| File Upload | Multer (disk storage) |
| Excel Import | ExcelJS |
| Email | Nodemailer (Gmail SMTP) |
| Payment | Sepay bank integration |
| ORM | Mongoose ODM |

### Frontend Admin — `market-admin/market-admin/`
| Category | Technology |
|---|---|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript |
| UI Library | shadcn/ui (Radix UI) |
| Styling | Tailwind CSS 4 + Geist font |
| Form | React Hook Form + Zod |
| HTTP | Axios |
| Realtime | Socket.IO Client |
| State | React useState/useCallback |

### Mobile App — `base-react-native/base-react-native/`
| Category | Technology |
|---|---|
| Framework | Expo SDK 54 (React Native 0.81) |
| Language | TypeScript |
| Navigation | Expo Router + React Navigation 7 |
| State | TanStack Query + AsyncStorage persistence |
| AI | Google Gemini + React Native Voice |
| Maps | Expo Location + Geocoding |
| UI | Custom components + @gorhom/bottom-sheet |
| Realtime | Socket.IO Client |
| i18n | i18next + React I18next |

---

## Architecture

```
market-be/market-be/          (NestJS API — port 5005)
├── src/
│   ├── schemas/              # Mongoose schemas (Product, User, Order, Cart, Promotion, OrderStatusLog)
│   ├── admin/                # Admin CRUD modules (product, order, user, promotion)
│   ├── auth/                 # JWT auth, roles guard, strategies
│   ├── uploads/              # File upload (multer → ./uploads/)
│   ├── events/               # Socket.IO gateway
│   ├── ai/                   # AI chat service + embedding service
│   ├── users/                # Public user module
│   ├── address/              # User address management
│   ├── payment/              # Sepay payment integration
│   ├── config/               # Database, DTOs, constants
│   ├── seeder/               # Database seeder
│   └── common/               # Filters, interceptors, interfaces

market-admin/market-admin/    (Next.js Admin — port 3000)
├── app/
│   ├── admin/                # Admin pages (products, orders, inventory, promotions, users, settings)
│   └── api/upload/           # Proxy upload API
├── components/
│   ├── ui/                   # shadcn/ui components (50+ components)
│   ├── shared/               # Shared components (Pagination, SearchInput, StatusBadge, EmptyState, ConfirmDialog)
│   ├── product-form.tsx      # Product create/edit form
│   ├── promotion-form.tsx     # Promotion create/edit form
│   ├── user-form.tsx          # User create/edit form
│   ├── login-form.tsx        # Admin login form
│   ├── admin-sidebar.tsx     # Admin sidebar navigation
│   └── auth-guard.tsx        # Auth guard HOC
└── lib/
    ├── api-services.ts       # All API service functions
    ├── axios.ts              # Axios instance with interceptors
    ├── auth.tsx              # Auth context provider
    └── socket.ts             # Socket.IO client hook

base-react-native/            (Expo React Native — mobile)
├── app/                      # Expo Router pages (auth, menu, search, checkout, orders, account)
├── components/               # Shared React Native components
├── hooks/                    # Custom hooks
├── constants/                # App constants
├── elements/                 # UI element components
├── screens/                  # Screen components
└── utils/                    # Utility functions
```

---

## Auth Flow

### JWT Authentication
1. **Admin Login:** `POST /auth/local/login` → JWT token returned
2. **Token Storage:** Frontend stores `{ id, email, name, token }` in `localStorage.admin_user`
3. **Token Header:** Every API request includes `Authorization: Bearer {token}`
4. **Axios Interceptor:** Automatically injects token from localStorage on every request
5. **401 Handling:** Axios interceptor auto-redirects to `/admin` on 401

### Roles
- `admin` — full access to all admin endpoints
- `user` — regular customer (mobile app)

### Guards
- `JwtAuthGuard` — validates JWT on all protected routes
- `AdminRolesGuard` — checks `role === 'admin'` on admin routes

---

## Upload Flow

### Backend Upload (`/upload`)
- `POST /upload` — single file upload
- Files stored at `./uploads/` with random filename: `{name}-{timestamp}-{random}.{ext}`
- Returns: `{ filename, originalname, path }`

### Frontend Upload
- `uploadService.uploadFile()` — uploads single file
- `uploadService.uploadFiles()` — uploads multiple files
- Progress callback supported via `onUploadProgress`

### Image URL Resolution
- DB stores **filename only** (no URL)
- `getImageUrl(filename)` in `api-services.ts` resolves to:
  ```
  ${NEXT_PUBLIC_API_URL}/uploads/${filename}
  ```
- `isValidImageUrl()` checks if URL starts with `http://` or `https://`
- **IMPORTANT:** `ProductService` strips HTTP URLs from images array during create/update — only local filenames are stored

### Product Images Validation
```typescript
// product.service.ts — strips http/https URLs on save
dto.images = dto.images.filter((img) =>
  !img.startsWith("http://") && !img.startsWith("https://")
);
```

---

## Socket.IO Flow

### Backend Gateway (`EventsGateway`)
- Namespace: `/` (default)
- CORS: open to all origins
- Events emitted:
  - `productsUpdated` — when any product is created/updated/deleted
  - `order_paid` — when an order payment is confirmed
  - `new_order` — when a new order is created

### Frontend Hook (`useSocketClient`)
- Connects to `${NEXT_PUBLIC_API_URL}/socket.io/`
- Auto-reconnect: 5 attempts, 1s delay
- Events listened:
  - `productsUpdated` → refetch products
  - `order_paid` → refetch orders
  - `new_order` → refetch orders + toast notification

### Usage in Pages
- `ProductsPage`: listens for `productsUpdated` to auto-refetch
- `OrdersPage`: listens for `new_order`, `order_paid` to auto-refetch

---

## Product Logic

### Product Fields
| Field | Type | Description |
|---|---|---|
| name | string | Required |
| price | number | Required, > 0 |
| stock | number | Required, >= 0 |
| category | string | kebab-case English key (`vegetable`, `meat`, `seafood`, `dry-food`, `spice`, `beverage`, `snack`, `frozen-food`, `instant-food`, `dairy`, `grain`, `houseware`, `personal-care`, `cleaning`, `pet`) |
| unit | string | Display unit (kg, cái, gói...) |
| images | string[] | Filenames only (no HTTP URLs) |
| description | string | Optional |
| embedding | number[] | AI vector for semantic search |

### Category System
**Storage:** English keys in DB (e.g., `vegetable`, `meat`)
**Display:** Vietnamese labels from `CATEGORY_LABELS` map

Categories (15 total — kebab-case, source of truth is `src/config/constants/category.ts`):
`vegetable` | `meat` | `seafood` | `dry-food` | `spice` | `beverage` | `snack` | `frozen-food` | `instant-food` | `dairy` | `grain` | `houseware` | `personal-care` | `cleaning` | `pet`

Note: `category.ts` defines 15 categories. The AI service (`src/ai/ai.service.ts`) uses English keys (`dbName`) for DB matching, with synonyms for all 15 categories. Admin/mobile ALWAYS render from `CATEGORIES` constants — never generate from products. `normalizeCategory()` auto-fixes bad values.

### Excel Import Format
Columns: `name | unit | description | price | stock | category | images`
- Category accepts both English key (`beverage`) and Vietnamese label (`Đồ uống`)
- Images column: comma-separated URLs starting with `http://` or `https://`
- If product with same name exists → update; otherwise → create

### Inventory Management
- `PATCH /admin/products/:id/stock` — set absolute stock
- `PATCH /admin/products/:id/stock-adjust` — delta adjust (+/-)
- `POST /admin/products/:id/decrease` — atomic decrease with stock check
- `POST /admin/products/:id/increase` — atomic increase

---

## Order Logic

### Order Status Flow
`pending` → `paid` → `shipping` → `completed`
`pending` → `cancelled`

### Payment Methods
- `COD` — Cash on delivery (default)
- `BANK_TRANSFER` — Sepay bank transfer

### Order Fields
- `userId`, `items[]`, `promotionId`, `discountAmount`, `subtotal`, `total`, `status`, `address`, `phone`, `note`, `paymentMethod`, `payment`, `sepayTransactionId`

### Order Status Log
Every status change is logged in `OrderStatusLog` collection with `orderId`, `oldStatus`, `newStatus`, `updatedBy`.

---

## Promotion Logic

### Promotion Fields
| Field | Type |
|---|---|
| code | string (unique) |
| discountType | `percent` \| `fixed` |
| discountValue | number |
| active | boolean |
| quantity | number |
| startAt / endAt | Date |
| userCondition | string (display note) |
| adminCondition | string (internal note) |
| minOrderAmount | number |

### Discount Rules
- `percent`: discount = subtotal * (discountValue / 100)
- `fixed`: discount = discountValue
- Must meet `minOrderAmount` threshold

---

## AI Chat System

### Components
- `AIService` — main chat logic, prompt engineering, intent detection
- `EmbeddingService` — generates text embeddings for semantic search

### Intent Types
`greeting` | `price_inquiry` | `stock_inquiry` | `compare` | `meal_suggestion` | `product_search` | `out_of_stock_category` | `vague`

### Search Strategy
1. Token-based keyword search
2. Fallback to cosine similarity on embedding vectors
3. MIN_SIMILARITY threshold: 0.4

### AI Configuration
- **Provider:** LM Studio (local, OpenAI-compatible API)
- **Base URL:** `http://127.0.0.1:1234/v1`
- **Model:** `google/gemma-4-e2b`
- **Temperature:** 0.3 (chat) / 0.7 (admin), Max tokens: 512
- **Timeout:** 25 seconds with 2 retries + exponential backoff
- **Language:** Vietnamese only — strong English-leak detection built in

### Prompt Leak Prevention
- Multiple layers of Vietnamese content extraction
- English reasoning score threshold: 0.25
- Prompt leak signal detection (30+ signals)
- Fallback to template reply if leak detected

---

## API URL Configuration

### Backend (.env)
```
MONGO_URI=mongodb://localhost:27017/market_db
PORT=5005
JWT_SECRET=your_jwt_secret
AI_PROVIDER=lmstudio
LMSTUDIO_BASE_URL=http://127.0.0.1:1234/v1
LMSTUDIO_MODEL=google/gemma-4-e2b
SEPAY_BANK_ID=mb
SEPAY_ACCOUNT_NO=150420047777
SEPAY_ACCOUNT_NAME=HUYNH XUAN NHA
SEPAY_SECRET=spsk_live_...
```

### Admin Frontend (.env)
```
NEXT_PUBLIC_API_URL=http://10.15.77.137:5005
```
⚠️ **NOTE:** Admin frontend connects to `10.15.77.137:5005` (LAN IP), NOT localhost. This allows mobile app on same network to access the API.

---

## Coding Rules

### Database
- Always use `Model.find().lean()` for read-only queries (performance)
- Use `Types.ObjectId` for refs
- Timestamps auto-added via `@Schema({ timestamps: true })`
- Stock validation: `>= 0` everywhere

### API Responses
- NestJS returns data directly (no wrapper) for successful responses
- Error responses use `throw new BadRequestException()` / `NotFoundException()` etc.
- Axios interceptors handle all error toasts automatically

### Image Handling
- **NEVER** store full URLs in DB — store filenames only
- Always use `getImageUrl()` to resolve for display
- Always filter HTTP URLs before saving products

### Socket Events
- Emit `productsUpdated` after every product create/update/delete
- Emit `order_paid` after payment confirmation
- Emit `new_order` after order creation

### Excel Import
- Skip header row (row 1)
- Accept both English category keys and Vietnamese labels
- Images must start with `http://` or `https://`

### AI Chat
- All user-facing text must be Vietnamese with proper diacritics
- AI responses MUST start with "Dạ"
- Never generate fake product names
- Fallback to template reply on any error

### AI Admin System (`src/ai/admin/`)
**Module**: `AIAdminModule` — AI-powered admin features using LM Studio (OpenAI-compatible API).
**Services**:
- `AIAdminService` — central AI service using LM Studio with caching + rate limiting
- `AIAdminCacheService` — in-memory TTL cache for AI responses (5-min default)
- `AIAdminAnalyticsService` — data collection for analytics, inventory, customers
- `AIAdminSchedulerService` — background jobs: stock alerts (every 15 min), insights refresh (every hour)

**REST Endpoints** (prefix `/ai-admin`):
- `GET /ai-admin/analytics` — analytics summary + AI insights
- `GET /ai-admin/inventory` — inventory summary + AI recommendations
- `GET /ai-admin/customers` — customer insights
- `GET /ai-admin/prediction` — sales prediction
- `POST /ai-admin/chat` — admin AI chatbot
- `POST /ai-admin/product-assist` — AI product assistant (description, tags, category, combos)
- `POST /ai-admin/notification` — generate smart notification content

**Admin Frontend Pages**:
- `/admin/ai-analytics` — tabbed page (Overview, Inventory, Customers, Prediction) with AI insights
- `/admin/ai-chatbot` — AI chatbot page with quick questions
- Product form (`product-form.tsx`) — AI assist button generating description, tags, category, combos
- Dashboard (`page.tsx`) — AI insights banner, quick AI stats, auto-refresh on socket events

**Socket Events**:
- `ai_notification` — AI-generated notifications (stock alerts, revenue spikes) pushed to admin in real-time

---

## Important Warnings

1. **Image URLs stripped on backend** — any `http://` or `https://` URL in `images[]` array is filtered out during `create`/`update`. Images must be uploaded via `/upload` first, then filename is stored.

2. **AI uses LM Studio (local)** — the AI chat requires LM Studio running at `http://127.0.0.1:1234`. If LM Studio is not running, all chat falls back to template replies.

3. **Sepay API is live** — `SEPAY_SECRET` uses live credentials. Do not expose in frontend.

4. **JWT token in localStorage** — admin token stored in `localStorage.admin_user`. Not the most secure but functional.

5. **Category mapping is bidirectional** — `CATEGORY_LABELS_TO_VALUES` maps Vietnamese labels to English keys for Excel import. Single source of truth is `CATEGORY_VALUES` array.

6. **Admin frontend URL** — `NEXT_PUBLIC_API_URL=http://10.15.77.137:5005` (LAN IP). Backend must be accessible from mobile device on same network.

7. **Embedding regeneration** — every product create/update/import triggers `embeddingService.generateEmbedding()`. If AI fails, embedding is `[]` and semantic search skips that product.

8. **Stock cannot go negative** — `adjustStock` uses `$gte` query to prevent race conditions. `setStock` floors the value.

---

## Project Naming Conventions

| Pattern | Example |
|---|---|
| Schema | `ProductDocument`, `ProductSchema` |
| Service | `ProductService`, `AuthService` |
| Controller | `ProductController` |
| Module | `ProductModule` |
| DTO | `CreateProductDto`, `UpdateProductDto` |
| Frontend Type | `Product`, `Order`, `User` (interfaces in `api-services.ts`) |
| Component | `ProductCard`, `ProductForm` |
| Hook | `useSocketClient`, `useToast` |
| API Service | `productService`, `orderService` |

---

## Auto-Update Protocol

After every code change, AI should:
1. Update `TASKS.md` — move completed tasks from `IN_PROGRESS` to `DONE`
2. Update `CURRENT_BUGS.md` — mark fixed bugs as resolved, add new bugs
3. Update `API_FLOW.md` — add/remove/modify documented endpoints
4. Update `COMPONENT_MAP.md` — register new components, update dependencies
5. Update `DATABASE_STRUCTURE.md` — reflect schema changes
6. Update `AI_CONTEXT.md` — update rules/warnings if architecture changes

---

## Quick Reference

| Question | Answer |
|---|---|
| Where is auth token stored? | `localStorage.admin_user` |
| Where are images stored? | `market-be/market-be/uploads/` |
| How to fix broken image render? | Check `getImageUrl()` — ensure backend is running |
| How to add a new category? | Update `src/config/constants/category.ts` |
| How to test AI chat? | Start LM Studio, ensure `http://127.0.0.1:1234` accessible |
| How to add new admin page? | Create in `app/admin/{name}/page.tsx` |
| How to debug Socket? | Check `EventsGateway` emit calls in product/order services |
| How to import products via Excel? | Upload `.xlsx` file at `ProductsPage` with columns: name, unit, description, price, stock, category, images |

---

# HOW TO CONTINUE PROJECT

When opening a new chat session, ALWAYS follow this workflow:

## 1. Read Memory Files First
```
1. AI_CONTEXT.md      → architecture, rules, warnings
2. TASKS.md           → DONE / IN_PROGRESS / NEXT tasks
3. CURRENT_BUGS.md    → known bugs before starting
4. API_FLOW.md       → API contracts (backend work)
5. COMPONENT_MAP.md  → existing components (frontend work)
6. DATABASE_STRUCTURE.md → schemas (data work)
```

## 2. Check System State
- Backend running? `npm run start:dev` in market-be (port 5005)
- Frontend running? `npm run dev` in market-admin (port 3000)
- MongoDB running? `mongodb://localhost:27017/market_db`
- LM Studio running? `http://127.0.0.1:1234` (for AI chat)
- Check `chat_debug.json` for AI debug info

## 3. Start Work
- Pick task from `IN_PROGRESS` or top of `NEXT` in TASKS.md
- Read relevant files before editing
- Make changes

## 4. Update Memory Files After Each Change
| Change Type | Update This File |
|---|---|
| Task completed | TASKS.md → move to DONE |
| Bug found | CURRENT_BUGS.md → add to Unresolved |
| Bug fixed | CURRENT_BUGS.md → mark Resolved |
| New API | API_FLOW.md → add endpoint |
| New component | COMPONENT_MAP.md → register |
| Schema changed | DATABASE_STRUCTURE.md → update fields |
| Architecture change | AI_CONTEXT.md → update rules |

## 5. Auto-Update Checklist
After every code session, ensure:
- [ ] TASKS.md reflects current state
- [ ] CURRENT_BUGS.md is up to date
- [ ] No duplicate documentation across files
