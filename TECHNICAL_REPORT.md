# BÁO CÁO KỸ THUẬT HỆ THỐNG
## Chợ Nhà Mình — E-commerce Platform với AI Automation

---

> Tài liệu phân tích kỹ thuật toàn diện từ codebase thực tế. Xuất bản: 2026-05-10.
> Framework: NestJS Backend + Next.js Admin + Expo React Native Mobile + Local LLM AI System.

---

# PHẦN 1 — TỔNG QUAN KIẾN TRÚC

## 1.1. Kiến Trúc Tổng Thể

Hệ thống **Chợ Nhà Mình** là một nền tảng thương mại điện tử tích hợp AI tự động hóa (AI-First E-commerce), gồm 3 tầng chính:

```
┌──────────────────────────────────────────────────────────────┐
│                    KHÁCH HÀNG (Mobile App)                  │
│         Expo SDK 54 / React Native 0.81 / TypeScript          │
│   Trang sức • Tìm kiếm AI • Giỏ hàng • Thanh toán QR      │
└──────────────────────┬───────────────────────────────────────┘
                      │ HTTP + Socket.IO
                      ↓
┌──────────────────────────────────────────────────────────────┐
│                  BACKEND (NestJS :5005)                     │
│         MongoDB + Mongoose • JWT Auth • Socket.IO             │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │              AI AUTONOMOUS ENGINE                       │ │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌─────────┐ │ │
│  │  │ Forecast │ │ Alert   │ │ Restock  │ │DeadProd │ │ │
│  │  │ Engine   │ │ Service │ │ Service  │ │Service  │ │ │
│  │  └──────────┘ └──────────┘ └──────────┘ └─────────┘ │ │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌─────────┐ │ │
│  │  │Promotion │ │Customer │ │ Health   │ │Rule     │ │ │
│  │  │ Engine   │ │Insights │ │ Score    │ │Engine   │ │ │
│  │  └──────────┘ └──────────┘ └──────────┘ └─────────┘ │ │
│  └─────────────────────────────────────────────────────────┘ │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌─────────────┐ │
│  │Safety    │ │Scheduler │ │Cooldown  │ │Circuit     │ │
│  │ Failsafe │ │(BullMQ)  │ │Service   │ │Breaker     │ │
│  └──────────┘ └──────────┘ └──────────┘ └─────────────┘ │
└──────────────────────┬───────────────────────────────────────┘
                      │ HTTP + Socket.IO
                      ↓
┌──────────────────────────────────────────────────────────────┐
│                  ADMIN PANEL (Next.js :3000)                 │
│         TypeScript • shadcn/ui • Tailwind CSS 4              │
│   Dashboard AI • Analytics • Chatbot • Autonomous Control      │
└──────────────────────┬───────────────────────────────────────┘
                      ↓
              ┌──────────────┐
              │   MongoDB    │
              │ mongodb://   │
              │ localhost:   │
              │ 27017/market│
              │     _db      │
              └──────────────┘
```

## 1.2. Frontend Architecture

### Admin Panel (Next.js 15 App Router)
- **Pattern:** Server Components + Client Components (hybrid)
- **State Management:** React `useState` / `useCallback` (không dùng Redux/Zustand)
- **HTTP Client:** Axios với interceptors (auto-inject JWT token)
- **Form:** React Hook Form + Zod validation
- **UI Library:** shadcn/ui (~50 Radix UI components)
- **Styling:** Tailwind CSS 4 + Geist font
- **Charts:** Recharts cho analytics charts
- **Realtime:** Socket.IO Client

### Mobile App (Expo SDK 54)
- **Navigation:** Expo Router (file-based routing)
- **State:** TanStack Query + AsyncStorage persistence
- **AI:** Google Gemini + React Native Voice
- **Maps:** Expo Location + Geocoding
- **UI:** Custom components + @gorhom/bottom-sheet

## 1.3. Backend Architecture

NestJS 10 modular architecture với 26+ modules:

```
AppModule
├── AuthModule (JWT/Passport)
├── AdminModule (CRUD sub-modules)
│   ├── ProductModule
│   ├── OrderModule
│   ├── DashboardModule
│   ├── PromotionModule
│   └── UserModule
├── AIModule (Customer-facing chatbot)
├── AIAdminModule (Smart analytics)
├── AIAutonomousModule (Full orchestration)
├── AIRuleEngineModule (Safety validation)
├── AISafetyModule (Circuit breaker, cooldown)
├── AIFailsafeModule (Retry/fallback chain)
├── AISchedulerModule (BullMQ + Native)
├── AIForecastModule (WMA, EWMA, Seasonality)
├── AICustomerInsightsModule
├── AIAutomationModule (Restock, DeadProduct, PromotionEngine)
├── AIAlertsModule
├── AIPoliciesModule
├── AIMonitoringModule
├── AIIncidentModule
├── AIActionLogModule
├── AIPendingApprovalsModule
├── EventsModule (Socket.IO Gateway)
├── PaymentModule (Sepay)
├── FavoritesModule
├── InventoryTransactionsModule
├── UsersModule
├── UploadsModule
├── CommonModule (Filters, Interceptors)
└── SeederModule
```

## 1.4. Database Architecture

**Database:** MongoDB + Mongoose 8 (ODM)
**Connection:** `mongodb://localhost:27017/market_db`
**Pattern:** Document-based, embedded subdocuments cho order items và cart items
**Soft Delete:** Plugin-based soft delete trên Product schema
**Indexes:** Text search (name), category filtering, stock queries, ObjectId lookups

## 1.5. AI Architecture

```
AI System Stack (Local LLM - No Cloud Dependency)
┌────────────────────────────────────────────────────────────┐
│ LM Studio (Local) @ http://127.0.0.1:1234/v1              │
│ Model: google/gemma-4-e2b (OpenAI-compatible API)         │
└──────────────────────┬─────────────────────────────────────┘
                      │
┌──────────────────────▼─────────────────────────────────────┐
│ AI Providers Module (LMStudioProvider)                     │
│  - Chat completions (temperature, max_tokens control)       │
│  - Embeddings endpoint (text → vector)                     │
└──────────────────────┬─────────────────────────────────────┘
                      │
┌──────────────────────▼─────────────────────────────────────┐
│ AI Service Layer                                          │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │ AIService  │  │AIAdminService│  │AIAutonomousService│   │
│  │(Customer) │  │ (Admin)      │  │  (Orchestrator)  │   │
│  └─────────────┘  └──────────────┘  └──────────────────┘   │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │EmbeddingSvc │  │ForecastEngine│  │AlertService     │   │
│  └─────────────┘  └──────────────┘  └──────────────────┘   │
└───────────────────────────────────────────────────────────┘
```

## 1.6. Realtime Architecture

Socket.IO Gateway chạy trên cùng port với NestJS (5005), hỗ trợ CORS open:
- Admin panel: lắng nghe `productsUpdated`, `new_order`, `order_paid`, `ai_notification`, `ai_action`, `ai_alert`
- Mobile app: lắng nghe realtime order status updates
- AI events: `ai_action`, `ai_activity_log`, `ai_alert`, `health_score_update`, `restock_warning`, `revenue_anomaly`, `autonomous_action`

## 1.7. Automation Architecture

```
AI Autonomous Decision Pipeline:
┌─────────┐   ┌──────────┐   ┌───────────┐   ┌──────────┐
│ Scheduler│──▶│ Fetch DB │──▶│Analytics  │──▶│ AI Modules│
│(Cronjob) │   │  (lean)  │   │(compute) │   │(parallel) │
└─────────┘   └──────────┘   └───────────┘   └────┬─────┘
                                                 │
┌────────────────────────────────────────────────▼──────┐
│              SAFETY INFRASTRUCTURE                  │
│  ┌────────────┐  ┌────────────┐  ┌──────────────┐  │
│  │Rule Engine │─▶│ Cooldown  │─▶│CircuitBreaker│  │
│  │(validate) │  │(prevent  │  │(LM Studio  │  │
│  │            │  │ spam)    │  │ protection) │  │
│  └────────────┘  └────────────┘  └──────────────┘  │
│  ┌────────────┐  ┌────────────┐  ┌──────────────┐  │
│  │ Failsafe  │─▶│PendingApp │─▶│ ActionLog  │  │
│  │(retry/fb) │  │(approval) │  │ (audit trail)│  │
│  └────────────┘  └────────────┘  └──────────────┘  │
└────────────────────────────────────────────────────┘
```

---

# PHẦN 2 — CẤU TRÚC THƯ MỤC

## Backend — `market-be/market-be/src/`

```
src/
├── main.ts                         # NestJS bootstrap, CORS config, global prefix /api
├── app.module.ts                   # Root module (26 imports)
├── app.controller.ts               # Health check endpoint
├── app.service.ts                 # Health check service
│
├── schemas/                        # MongoDB Document Models (Mongoose)
│   ├── product.schema.ts           # name, price, stock, category, unit, images[], embedding[], isDeleted
│   ├── user.schema.ts              # name, email (unique), password (bcrypt), phone, avatar, role
│   ├── order.schema.ts             # userId, items[], promotionId, discountAmount, subtotal, total, status, payment, sepayTransactionId
│   ├── cart.schema.ts             # userId (unique), items[{productId, quantity}]
│   ├── promotion.schema.ts         # code (unique), discountType, discountValue, active, quantity, startAt, endAt, minOrderAmount
│   ├── order-status-log.schema.ts  # orderId, oldStatus, newStatus, updatedBy (audit log)
│   ├── favorite.schema.ts          # userId, productId[]
│   ├── inventory-transaction.schema.ts  # productId, type, quantity, balance, reason, createdBy
│   ├── pending-approval.schema.ts  # entityType, entityId, actionType, suggestedChanges, status, requestedBy
│   └── ai-action-log.schema.ts    # actionType, entityType, entityId, status, sandboxed, riskScore, beforeState, afterState, metadata
│
├── auth/                           # JWT Authentication
│   ├── auth.controller.ts          # /auth/local/login, /auth/register, /auth/forgot-password, /auth/change-password
│   ├── auth.service.ts            # validateUser, signUp, login, forgotPassword (Nodemailer), changePassword
│   ├── auth.module.ts
│   ├── jwt.strategy.ts            # Passport JWT strategy (extractFromAuthHeaderAsBearerToken)
│   ├── local.strategy.ts          # Passport local strategy (email + password)
│   ├── jwt-auth.guard.ts         # JWT validation
│   ├── local-auth.guard.ts
│   ├── admin-roles.guard.ts     # Role-based (admin only)
│   ├── roles.decorator.ts        # @Roles('admin')
│   ├── roles.guard.ts            # Roles check
│   ├── google-oauth.guard.ts
│   ├── constants.ts              # JWT_SECRET
│   └── dto/
│       ├── login.dto.ts
│       ├── sign-up.dto.ts
│       └── reset-password.dto.ts
│
├── admin/                          # Admin CRUD Modules
│   ├── admin.module.ts
│   ├── dashboard/
│   │   ├── dashboard.controller.ts  # GET /admin/dashboard/stats
│   │   ├── dashboard.service.ts
│   │   └── dashboard.module.ts
│   ├── product/
│   │   ├── product.controller.ts   # CRUD + stock management + Excel import
│   │   ├── product.service.ts      # Business logic + embedding generation + Excel parsing (ExcelJS)
│   │   ├── product.module.ts
│   │   └── dto/
│   │       └── product.dto.ts      # CreateProductDto, UpdateProductDto, normalizeCategory()
│   ├── order/
│   │   ├── admin-order.controller.ts   # CRUD + status update + payment confirmation
│   │   ├── admin-order.service.ts      # updateStatus (with OrderStatusLog), stock deduction, Sepay auto-confirm
│   │   ├── admin-order.module.ts
│   │   └── dto/
│   │       └── order-status.dto.ts
│   ├── user/
│   │   ├── admin-user.controller.ts
│   │   ├── admin-user.service.ts
│   │   ├── admin-user.module.ts
│   │   ├── user-promotion.controller.ts  # GET /admin/promotions/user/:userId
│   │   └── dto/
│   │       ├── user.dto.ts
│   │       ├── update-profile.dto.ts
│   │       └── change-password.dto.ts
│   └── promotion/
│       ├── promotion.controller.ts
│       ├── promotion.service.ts
│       ├── promotion.module.ts
│       └── dto/
│           └── promotion.dto.ts
│
├── users/                          # Public User Module
│   ├── users.controller.ts
│   ├── users.service.ts
│   ├── users.module.ts
│   └── dto/
│       └── update-profile.dto.ts
│
├── uploads/                        # File Upload (Multer)
│   ├── upload.controller.ts        # POST /upload (single file)
│   ├── upload.service.ts          # getFileUrl(), random filename generation
│   └── upload.module.ts
│
├── events/                         # Socket.IO Gateway
│   ├── events.gateway.ts          # 15 emit methods (productsUpdated, orders, AI events, health, scheduler)
│   └── events.module.ts
│
├── payment/                        # Sepay Bank Integration
│   ├── payment.controller.ts       # POST /payment/create, webhook callback
│   ├── payment.service.ts
│   ├── payment.module.ts
│   ├── sepay.controller.ts        # Separate Sepay controller
│   └── dto/
│       └── sepay-webhook.dto.ts
│
├── favorites/                      # User Wishlist
│   ├── favorites.controller.ts
│   ├── favorites.service.ts       # add, remove, list
│   └── favorites.module.ts
│
├── inventory-transactions/           # Inventory Audit Log
│   ├── inventory-transaction.controller.ts
│   ├── inventory-transaction.service.ts
│   ├── inventory-transaction.schema.ts
│   └── inventory-transaction.module.ts
│
├── pending-approvals/              # AI Action Approval Queue
│   ├── pending-approval.controller.ts
│   ├── pending-approval.service.ts
│   ├── pending-approval.schema.ts
│   ├── pending-approval-scheduler.service.ts   # Auto-expire old pending approvals
│   └── pending-approval.module.ts
│
├── ai-action-log/                  # AI Action Audit Trail
│   ├── ai-action-log.controller.ts
│   ├── ai-action-log.service.ts    # create, markSuccess, markFailed, getMetrics, countRecentByType
│   ├── ai-action-log.schema.ts
│   └── ai-action-log.module.ts
│
├── ai-incident/                    # AI Incident Tracking
│   ├── ai-incident.controller.ts
│   ├── ai-incident.service.ts
│   └── ai-incident.module.ts
│
├── ai-monitoring/                 # AI Monitoring Endpoints
│   ├── ai-monitoring.controller.ts
│   └── ai-monitoring.module.ts
│
├── ai-policies/                    # Automation Policies
│   ├── ai-policies.controller.ts
│   ├── automation-policies.service.ts
│   └── ai-policies.module.ts
│
├── ai/                            # AI Core (Customer-Facing Chatbot)
│   ├── ai.controller.ts           # POST /ai/chat, GET /ai/suggestions
│   ├── ai.service.ts              # Intent detection, embedding search, prompt engineering, LM Studio
│   ├── ai-enhanced.service.ts
│   ├── ai.module.ts
│   ├── ai-providers.module.ts
│   ├── embedding.service.ts        # Text → embedding vector via LM Studio
│   ├── chat.dto.ts
│   ├── types/
│   │   └── ai.types.ts           # ChatResult, IntentType, CategoryMatch, SanitizedProduct
│   ├── prompts/
│   │   └── ai-prompts.ts         # System prompts cho từng intent
│   ├── utils/
│   │   └── ai.utils.ts           # LanguageUtils, MathUtils (cosine similarity, tokenization)
│   ├── providers/
│   │   └── lmstudio.provider.ts  # OpenAI-compatible LM Studio client
│   ├── index.ts
│   │
│   ├── admin/                    # AI Smart Admin System
│   │   ├── ai-admin.controller.ts   # /ai-admin/analytics, /inventory, /customers, /prediction, /chat, /product-assist, /notification
│   │   ├── ai-admin.module.ts
│   │   ├── ai-admin.service.ts       # Central AI service (rate limit 30req/min, cache, retry)
│   │   ├── ai-admin-analytics.service.ts  # Data collection (revenue, orders, inventory, customers)
│   │   ├── ai-admin-cache.service.ts     # In-memory TTL cache (5min default)
│   │   ├── ai-admin-prediction.service.ts # Sales prediction
│   │   ├── ai-admin-prompt.ts           # Admin prompt templates
│   │   ├── ai-admin-scheduler.service.ts # Background jobs (15min stock alerts, hourly insights)
│   │   └── forecast/               # Forecasting Engine
│   │       ├── forecast.module.ts
│   │       ├── forecast-engine.service.ts  # Smart Forecast (WMA+EWMA+Trend+Seasonality+Risk)
│   │       ├── trend-analysis.service.ts   # Weighted Moving Average + Growth Rate
│   │       ├── seasonality.service.ts     # Day-of-week patterns
│   │       ├── risk-analysis.service.ts   # Inventory + Business risk scoring
│   │       └── index.ts
│   │
│   ├── automation/               # AI Automation Engines
│   │   ├── automation.module.ts
│   │   ├── auto-restock.service.ts    # Predict stockout days, recommend reorder qty
│   │   ├── dead-product.service.ts     # Detect dead/slow products, recommend action
│   │   ├── promotion-engine.service.ts  # 7 promotion types (voucher, flash_sale, bundle, etc.)
│   │   └── index.ts
│   │
│   ├── autonomous/              # AI Orchestrator
│   │   ├── ai-autonomous.controller.ts  # GET /full-dashboard, /alerts, /restock, /dead-products, /promotions, /customers, /health, /actions, /system-metrics
│   │   ├── ai-autonomous.module.ts
│   │   ├── ai-autonomous.service.ts    # Main orchestrator (Step 1→10 pipeline)
│   │   └── ai-autonomous-scheduler.service.ts
│   │
│   ├── scheduler/              # Job Scheduling
│   │   ├── ai-scheduler.module.ts
│   │   ├── bullmq-scheduler.provider.ts  # BullMQ (Redis-free fallback available)
│   │   ├── native-scheduler.provider.ts  # setInterval-based scheduler
│   │   ├── scheduler.factory.ts
│   │   └── scheduler-provider.interface.ts
│   │
│   ├── rule-engine/            # Safety Validation
│   │   ├── ai-rule-engine.module.ts
│   │   ├── rule-engine.service.ts     # checkRule(), executeRule()
│   │   ├── rule-registry.service.ts
│   │   └── rules.registry.ts           # AUTO_CONFIRM_ORDER, FULL_AUTONOMOUS rules
│   │
│   ├── safety/                # AI Safety Infrastructure
│   │   ├── ai-safety.module.ts
│   │   ├── circuit-breaker.controller.ts
│   │   ├── circuit-breaker.service.ts  # FAILURE_THRESHOLD=5, TIMEOUT=60000ms, HALF_OPEN successes needed
│   │   ├── cooldown.service.ts         # In-memory cooldown (5min default)
│   │   ├── cooldown.types.ts
│   │   └── risk-scoring.service.ts     # Action risk assessment
│   │
│   ├── health/                # Business Health Scoring
│   │   ├── health.module.ts
│   │   ├── health-score.module.ts
│   │   ├── health-score.service.ts     # Overall health (A+ to F), 4 dimensions weighted
│   │   └── index.ts
│   │
│   ├── customer-insights/      # Customer Analytics
│   │   ├── customer-insights.module.ts
│   │   ├── customer-insights.service.ts  # Segmentation (VIP, loyal, at_risk, churned)
│   │   └── index.ts
│   │
│   ├── alerts/               # Alert Detection Engine
│   │   ├── ai-alert.module.ts
│   │   ├── ai-alert.service.ts        # 11 alert types, threshold-based detection
│   │   └── index.ts
│   │
│   └── index.ts
│
├── ai-failsafe/               # Failsafe / Retry Logic
│   ├── ai-failsafe.module.ts
│   ├── failsafe.service.ts          # Retry → Fallback → Skip chain, max 3 retries, exponential backoff
│   └── failsafe.types.ts
│
├── config/
│   ├── database.ts           # MongoDB connection config
│   ├── constants/
│   │   └── category.ts       # 15 categories (kebab-case), normalizeCategory(), LEGACY_CATEGORY_MAP
│   └── dto/
│       └── pagination.ts     # PaginationQueryDto (page, limit, search)
│
├── seeder/
│   ├── seeder.module.ts
│   └── seeder.service.ts    # Seeds admin account, sample products
│
└── common/
    ├── common.module.ts
    ├── analytics/
    │   └── analytics.utils.ts
    ├── filters/
    │   └── http-exception.filter.ts
    ├── interceptors/
    │   └── response.interceptor.ts
    ├── interfaces/
    │   └── api-response.interface.ts
    ├── soft-delete/
    │   ├── soft-delete.decorator.ts
    │   └── soft-delete.plugin.ts    # Mongoose plugin for soft delete
    └── utils/
        └── order.utils.ts           # isRevenueOrder() — completed || paid || shipping
```

## Admin Frontend — `market-admin/market-admin/`

```
market-admin/market-admin/
├── app/
│   ├── layout.tsx             # Root layout (theme-provider, toaster)
│   ├── page.tsx               # Redirect → /admin
│   ├── globals.css            # Tailwind + custom CSS variables
│   ├── admin/
│   │   ├── layout.tsx        # Admin layout (sidebar + header)
│   │   ├── page.tsx          # Dashboard (AI insights banner, stats, charts)
│   │   ├── products/page.tsx  # Product grid + CRUD modal + Excel import
│   │   ├── orders/page.tsx    # Order table + detail modal + status update
│   │   ├── inventory/page.tsx  # Stock table + inline edit
│   │   ├── promotions/page.tsx # Promotion CRUD
│   │   ├── users/page.tsx     # User management
│   │   ├── settings/page.tsx  # Admin settings
│   │   ├── ai-analytics/page.tsx   # Tabs: Overview/Inventory/Customers/Prediction
│   │   ├── ai-chatbot/page.tsx     # Admin AI chatbot
│   │   ├── ai-actions/page.tsx      # AI action log (live feed)
│   │   ├── ai-actions/layout.tsx
│   │   └── ai-autonomous/page.tsx   # Autonomous control panel
│   └── api/upload/route.ts    # Proxy upload API
│
├── components/
│   ├── ui/                   # shadcn/ui (50+ Radix components)
│   ├── shared/
│   │   ├── pagination.tsx    # Page navigation
│   │   ├── search-input.tsx   # Debounced search
│   │   ├── status-badge.tsx  # StockBadge, OrderStatusBadge
│   │   ├── empty-state.tsx
│   │   ├── confirm-dialog.tsx
│   │   └── dashboard-card.tsx
│   ├── product-form.tsx      # Full-screen modal + AI assist button
│   ├── promotion-form.tsx
│   ├── user-form.tsx
│   ├── login-form.tsx
│   ├── admin-sidebar.tsx
│   ├── auth-guard.tsx
│   └── theme-provider.tsx
│
├── lib/
│   ├── api-services.ts        # All API calls + TypeScript interfaces
│   ├── axios.ts              # Axios instance + interceptors
│   ├── auth.tsx              # AuthContext (login, logout, user state)
│   ├── socket.ts             # Socket.IO singleton + useSocketClient hook
│   └── utils.ts              # cn() utility
│
├── constants/
│   ├── lang/{index,en,vi}.ts  # i18n system
│   ├── product-categories.ts
│   ├── product-units.ts
│   └── status.ts
│
└── hooks/
    ├── use-mobile.ts
    └── use-toast.ts
```

## Mobile App — `base-react-native/base-react-native/`

```
base-react-native/base-react-native/
├── app/
│   ├── _layout.tsx          # Root layout (QueryClient, Auth, Theme)
│   ├── _auth.tsx             # Auth layout (login/register screens)
│   ├── (tabs)/              # Bottom tab navigator
│   │   ├── _layout.tsx
│   │   ├── index.tsx        # Home (banners, categories, products)
│   │   ├── chat.tsx          # AI Chat tab
│   │   ├── order.tsx         # Orders tab
│   │   └── account.tsx       # Account tab
│   ├── menu.tsx              # Main menu
│   ├── search.tsx            # Search screen
│   ├── login.tsx             # Login
│   ├── register.tsx           # Register
│   ├── forgot-password.tsx
│   ├── checkout.tsx           # Checkout
│   ├── checkout-qr.tsx       # Sepay QR payment
│   ├── favorites.tsx          # Wishlist
│   ├── orders/[orderId].tsx   # Order detail
│   └── modal.tsx              # Modal overlay
│
├── components/
│   ├── ui/{EmptyState,Skeleton,Toast,Collapsible}*
│   ├── themed-text.tsx
│   ├── themed-view.tsx
│   └── ...
│
├── constants/
│   ├── category.ts           # 15 categories
│   └── theme.ts             # Theme colors
│
├── elements/
│   ├── input/{Input,Textarera,input-error,input-label}
│   └── icon/{icon.tsx,icon.type.ts,figma/*}
│
├── hooks/
│   ├── use-login.ts
│   ├── use-theme-color.ts
│   └── use-color-scheme.ts
│
└── screens/                  # Screen components (home, cart, order-detail, etc.)
```

---

# PHẦN 3 — CÔNG NGHỆ SỬ DỤNG

## Backend

| Công nghệ | Phiên bản | Vai trò |
|---|---|---|
| **NestJS** | 10.x | Backend framework (TypeScript, decorators, DI, modules) |
| **MongoDB** | (local) | Document database (NoSQL) |
| **Mongoose** | 8.x | ODM (Object-Document Mapping) |
| **Passport.js** | — | JWT + Local auth strategies |
| **Socket.IO** | — | Realtime bidirectional communication |
| **Multer** | — | File upload (multipart/form-data) |
| **ExcelJS** | — | Excel import cho products |
| **Nodemailer** | — | Email (forgot password) |
| **bcrypt** | — | Password hashing (10 rounds) |
| **class-validator** | — | DTO validation decorators |
| **class-transformer** | — | DTO transformation/serialization |

## AI System

| Công nghệ | Vai trò |
|---|---|
| **LM Studio** | Local LLM server (OpenAI-compatible API) |
| **Gemma 4 E2B** | LLM model (local, không cloud dependency) |
| **Embedding Vectors** | Cosine similarity search cho product discovery |
| **WMA (Weighted Moving Average)** | Revenue forecasting base |
| **EWMA (Exponentially Weighted MA)** | Smoothed trend analysis |
| **BullMQ** | Job queue (với native scheduler fallback) |
| **In-memory Cache** | TTL cache cho AI responses (5min) |
| **Circuit Breaker** | LM Studio failure protection |

## Frontend

| Công nghệ | Vai trò |
|---|---|
| **Next.js** | 15 App Router, SSR/SSG hybrid |
| **React** | 19 |
| **TypeScript** | 5.x |
| **Tailwind CSS** | 4.x |
| **shadcn/ui** | ~50 Radix UI components |
| **Recharts** | Analytics charts |
| **React Hook Form** | Form state management |
| **Zod** | Schema validation |
| **Axios** | HTTP client with interceptors |
| **Socket.IO Client** | Realtime connection |

## Mobile

| Công nghệ | Vai trò |
|---|---|
| **Expo SDK** | 54 |
| **React Native** | 0.81 |
| **Expo Router** | File-based navigation |
| **TanStack Query** | Data fetching + caching |
| **AsyncStorage** | Offline persistence |
| **Google Gemini** | AI chatbot |
| **React Native Voice** | Voice input |
| **Expo Location** | GPS + Geocoding |

## Infrastructure

| Công nghệ | Vai trò |
|---|---|
| **Sepay API** | VietQR bank transfer |
| **Ngrok** | Local HTTPS tunneling (dev) |
| **JWT** | Stateless authentication |
| **bcrypt** | Password hashing |

---

# PHẦN 4 — DATABASE DESIGN

## Schema Overview

### 4.1. Product Schema

```typescript
// File: src/schemas/product.schema.ts
{
  name: string            // required
  description: string     // optional
  price: number          // required, > 0
  stock: number           // required, default: 0, min: 0
  category: string        // kebab-case key (15 categories)
  unit: string           // display unit: "kg", "cái", "gói"...
  images: string[]        // filenames only (no http/https URLs)
  embedding: number[]     // AI vector (semantic search)
  isDeleted: boolean     // soft delete flag
  deletedAt: Date | null // soft delete timestamp
  createdAt: Date
  updatedAt: Date
}

// Indexes: name (text/regex), category, stock
```

### 4.2. User Schema

```typescript
// File: src/schemas/user.schema.ts
{
  name: string           // required
  email: string         // required, unique
  password: string       // bcrypt hashed
  phone: string         // optional
  avatar: string         // optional URL
  role: 'admin' | 'user'  // default: 'user'
  createdAt: Date
  updatedAt: Date
}

// Indexes: email (unique)
```

### 4.3. Order Schema

```typescript
// File: src/schemas/order.schema.ts
{
  userId: ObjectId        // ref: User
  items: [{
    productId: ObjectId   // ref: Product
    quantity: number       // snapshot at order time
    price: number         // snapshot at order time
    total: number         // quantity * price
  }]
  promotionId: ObjectId   // optional ref: Promotion
  discountAmount: number   // default: 0
  subtotal: number        // sum of items totals
  total: number           // subtotal - discountAmount
  status: string          // pending | paid | shipping | completed | cancelled
  address: string
  phone: string
  note: string
  paymentMethod: 'COD' | 'BANK_TRANSFER'
  payment: {
    status: 'unpaid' | 'paid'
    method: string
    paidAt: Date
  }
  sepayTransactionId: string
  paymentCode: string      // e.g. "ORDER_12345"
  createdAt: Date
  updatedAt: Date
}

// Status Flow:
// pending → paid → shipping → completed
// pending → cancelled

// Indexes: userId, status, createdAt
// Revenue orders: status IN ['completed', 'paid', 'shipping'] OR payment.status='paid'
```

### 4.4. Cart Schema

```typescript
// File: src/schemas/cart.schema.ts
{
  userId: ObjectId        // ref: User, UNIQUE (one cart per user)
  items: [{
    productId: ObjectId   // ref: Product
    quantity: number
  }]
  createdAt: Date
  updatedAt: Date
}

// Indexes: userId (unique)
```

### 4.5. Promotion Schema

```typescript
// File: src/schemas/promotion.schema.ts
{
  code: string           // unique, e.g. "WELCOME10"
  discountType: 'percent' | 'fixed'
  discountValue: number  // e.g. 10 (10% or 10 VND)
  active: boolean        // default: true
  quantity: number       // remaining uses, default: 0
  startAt: Date
  endAt: Date
  userCondition: string  // display note
  adminCondition: string // internal note
  minOrderAmount: number // minimum subtotal to apply
  createdAt: Date
  updatedAt: Date
}

// Indexes: code (unique), active
```

### 4.6. Favorite Schema

```typescript
// File: src/schemas/favorite.schema.ts
{
  userId: ObjectId        // ref: User
  productId: ObjectId[]   // array of favorited product IDs
  createdAt: Date
  updatedAt: Date
}
```

### 4.7. AIActionLog Schema

```typescript
// File: src/schemas/ai-action-log.schema.ts
{
  actionType: string      // e.g. "AUTO_CONFIRM_ORDER"
  entityType: string     // e.g. "Order"
  entityId: string
  triggeredBy: 'AI' | 'ADMIN' | 'SYSTEM'
  status: 'pending' | 'success' | 'failed' | 'rolled_back' | 'skipped'
  reason: string
  sandboxed: boolean
  riskScore: number      // 0-100
  ruleId: string
  ruleName: string
  cooldownKey: string
  beforeState: object    // snapshot before action
  afterState: object    // snapshot after action
  metadata: object       // additional context
  executionTimeMs: number
  retryCount: number
  errorMessage: string
  createdAt: Date
  updatedAt: Date
}
```

### 4.8. PendingApproval Schema

```typescript
// File: src/schemas/pending-approval.schema.ts
{
  entityType: string     // "Order", "Product"
  entityId: string
  actionType: string     // "AUTO_CONFIRM_ORDER"
  suggestedChanges: object
  status: 'pending' | 'approved' | 'rejected' | 'expired'
  requestedBy: string     // 'AI' | 'ADMIN'
  reviewedBy: ObjectId    // ref: User
  reviewedAt: Date
  expiresAt: Date
  reason: string
  createdAt: Date
  updatedAt: Date
}
```

### 4.9. InventoryTransaction Schema

```typescript
// File: src/schemas/inventory-transaction.schema.ts
{
  productId: ObjectId
  type: 'increase' | 'decrease' | 'adjust' | 'order_deduction' | 'order_restore' | 'manual'
  quantity: number       // positive for increase, negative for decrease
  balance: number        // stock after transaction
  reason: string
  orderId: ObjectId      // optional (for order-related transactions)
  createdBy: ObjectId    // ref: User
  createdAt: Date
}
```

---

# PHẦN 5 — CHỨC NĂNG HỆ THỐNG

## USER (Mobile App)

| Chức năng | Mô tả |
|---|---|
| Đăng ký | Email, password, name, phone → JWT token |
| Đăng nhập | Email + password → JWT → AsyncStorage |
| Xem sản phẩm | Grid view với category filter, stock badge |
| Tìm kiếm | Search bar với category filter |
| AI Chatbot | Intent detection, semantic search, Gemini-powered |
| Giỏ hàng | Add/remove/update quantity, promotion code |
| Đặt hàng | Checkout → Order tạo → Stock deduction |
| Thanh toán | COD (default) hoặc Sepay VietQR |
| Yêu thích | Heart icon → favorites collection |
| Lịch sử đơn | Order list + detail, cancel, reorder |
| Tài khoản | Profile edit, đổi mật khẩu, địa chỉ |
| Realtime update | Socket.IO → order status notifications |

## ADMIN (Web Panel)

| Chức năng | Mô tả |
|---|---|
| Quản lý sản phẩm | CRUD, search, pagination, Excel import |
| Quản lý đơn hàng | List, detail, status update, payment confirm |
| Quản lý kho | Stock table, inline edit, adjust stock |
| Quản lý khuyến mãi | CRUD, percent/fixed discount |
| Quản lý người dùng | List, create, update, delete |
| AI Dashboard | Insights banner, quick stats, auto-refresh |
| AI Analytics | 4 tabs: Overview/Inventory/Customers/Prediction |
| AI Chatbot | Admin tự hỏi về business data |
| AI Actions | Live feed của tất cả AI actions |
| AI Autonomous | Control panel cho autonomous mode |

---

# PHẦN 6 — AI SYSTEM CHI TIẾT

## 6.1. AI Chatbot (Customer-Facing)

**File:** `src/ai/ai.service.ts`

### Input Processing Pipeline:
```
User message
    ↓
Normalize (lowercase, remove accents)
    ↓
Intent Detection (regex patterns)
    ↓
  • greeting        → template reply
  • price_inquiry   → search products
  • stock_inquiry   → category stock lookup
  • compare         → multi-product comparison
  • meal_suggestion → random selection from meal categories
  • vague          → vague intent map → random products
  • product_search  → keyword + embedding search
    ↓
Find Relevant Products
    ↓
LM Studio chat (temperature=0.7, maxTokens=300)
    ↓
Output Validation:
  • Prompt leak detection (LEAK_SIGNALS)
  • Response too short check
  • Fake product detection
  • Hallucination check
    ↓
Fallback reply (template-based) if validation fails
    ↓
Reply + SanitizedProduct[]
```

### Intent Detection Patterns (15 categories, 60+ synonyms each):
```typescript
const INTENT_PATTERNS = [
  { intent: 'greeting', patterns: [/xin chao/i, /hello/i, /hi/i, /chao/i] },
  { intent: 'price_inquiry', patterns: [/gia bao nhieu/i, /bao nhieu tien/i, /giam gia/i] },
  { intent: 'stock_inquiry', patterns: [/con hang khong/i, /het chua/i] },
  { intent: 'compare', patterns: [/loai nao ngon/i, /nen mua gi/i] },
  { intent: 'meal_suggestion', patterns: [/goi y bua/i, /nau gi/i, /(\d+)\s*nguoi/] },
  { intent: 'vague', patterns: [/co gi ngon/i, /hang gi hot/i] },
];
```

### Search Strategy:
1. **Keyword matching:** Token overlap scoring
2. **Embedding similarity:** Cosine similarity (threshold 0.4)
3. **Category filter:** detectCategory() → exact match
4. **Add-to-cart detection:** Pattern matching for implicit cart actions

## 6.2. AI Admin Analytics

**File:** `src/ai/admin/ai-admin-analytics.service.ts`

### Data Collection:
```typescript
// Revenue periods: today, yesterday, week, month
// Aggregation: by day, by category, by product
// Revenue orders definition: completed || paid || shipping || (payment.status === 'paid')

interface IAnalyticsSummary {
  todayRevenue, weekRevenue, monthRevenue
  todayOrders, weekOrders
  topCategories: [{ category, revenue, growth }]
  revenueByDay: [{ date, revenue }]
  avgOrderValue
}
```

### Inventory Summary:
```typescript
interface IInventorySummary {
  outOfStock: products where stock <= 0
  lowStock: products where stock < 5
  slowMoving: products not updated in 30 days
}
```

## 6.3. Forecast Engine

**File:** `src/ai/admin/forecast/forecast-engine.service.ts`

### 7-Layer Forecasting Pipeline:

```
Layer 1: WMA
  forecast = avg7d × 0.5 + avg14d × 0.3 + avg30d × 0.2

Layer 2: EWMA
  ewma[0] = oldest
  ewma[i] = α × value[i] + (1-α) × ewma[i-1]
  α (ALPHA) = 0.3

Layer 3: Trend Analysis
  weightedGrowth = today×0.4 + yesterday×0.25 + 2dAgo×0.15 + older×0.1
  clampedGrowth = clamp(weightedGrowth, -50%, +50%)
  trendFactor = 1 + clampedGrowth/100

Layer 4: Anomaly Detection
  zScore = (value - mean) / stdDev
  spike: zScore > 2
  zero_revenue: value === 0 && mean > 0
  huge_cancellation: cancelRate > 30%

Layer 5: Seasonality
  dayMultiplier = avgDayRevenue / overallAvgRevenue
  clamped to [0.5, 1.5]
  Weekend boost: CN, T7 multipliers

Layer 6: Promotion Impact
  spikeBoost = avg(spikes) / avgRevenue × 100%
  clamped to 0-25%

Layer 7: Risk Penalty
  highInventoryRisk (>60%) → forecast × 0.95

FINAL = baseBlend × trendFactor × seasonality × promotionBoost × riskPenalty
```

### Confidence Score Formula (0-100):
```
Order Volume:   max 30 points (50+ orders → full)
Data Coverage:   max 25 points (7-zeroDays/7)
Trend Stability: max 20 points (CV-based)
Revenue Stability: max 15 points (no spikes → full)
Historical:     max 10 points (20+ days → full)
Penalty: critical anomaly → ×0.5; warning×2 → ×0.8
```

## 6.4. Trend Analysis

**File:** `src/ai/admin/forecast/trend-analysis.service.ts`

### Weighted Moving Average with Recency Bias:
```
DAY_WEIGHTS = {
  0: 0.10,  // 7+ days ago
  1: 0.10,
  2: 0.15,  // 2 days ago
  3: 0.25,  // yesterday
  4: 0.40,  // today
}

rawGrowthPct = (recentAvg - previousAvg) / previousAvg × 100
clampedGrowth = clamp(rawGrowth, -50%, +50%)
direction: up if >10%, down if <-10%, stable otherwise
stability = 1 - (CV - 0.3) / 1.2, clamped [0.1, 1.0]
trendScore = clampedGrowth × stability × 10
combinedScore = weekly.trendScore × 0.6 + monthly.trendScore × 0.4
```

## 6.5. Seasonality Analysis

**File:** `src/ai/admin/forecast/seasonality.service.ts`

### Day-of-Week Patterns:
```
Aggregate 30-day data by day-of-week (0=CN to 6=T7)
For each day:
  avgRevenue = sum(day revenues) / count
  deviationPct = (avgRevenue - overallAvg) / overallAvg × 100
  multiplier = clamp(1 + deviationPct/100, 0.5, 1.5)

DEFAULT MULTIPLIERS (when insufficient data):
  CN: 1.05, T2: 0.90, T3: 0.95, T4: 1.00
  T5: 1.05, T6: 1.15, T7: 1.20

Seasonality Score = avg(|deviationPct|) / 30, clamped [0, 1]
```

## 6.6. Risk Analysis

**File:** `src/ai/admin/forecast/risk-analysis.service.ts`

### Risk Dimensions:
```
Inventory Risk Score:
  outOfStock × 15 + lowStock × 5, capped 100

Business Risk Score:
  inventoryRisk × 0.4
  + cancelRate × 100 × 0.3
  + (100 - completionRate) × 0.3

Product Risk per item:
  outOfStock → riskScore=100, action=restock_urgent
  stock ≤ 2 → riskScore=90
  stock ≤ 5 → riskScore=70
  stock ≤ 10 → riskScore=50
  slow_moving → riskScore=60, daysLeft estimation
```

## 6.7. Alert System

**File:** `src/ai/alerts/ai-alert.service.ts`

### 11 Alert Types:

| Type | Trigger | Severity Thresholds |
|---|---|---|
| `revenue_drop` | week revenue drop | >5% low, >15% medium, >30% high, >50% critical |
| `revenue_spike` | week revenue >50% increase | >50% medium, >75% high, >100% critical |
| `order_spike` | today >3× avg daily orders + >10 orders | multiplier >3 medium, >4 high, >5 critical |
| `cancellation_spike` | cancelRate >10% | >10% medium, >20% high, >30% critical |
| `out_of_stock` | stock === 0 | critical always |
| `low_stock` | stock ≤2 | critical, ≤5 high, ≤10 medium, ≤20 low |
| `dead_product` | no sales 7+ days | >7d low, >14d medium, >21d high, >30d critical |
| `slow_moving` | turnover < 0.1 && stock > 50 | medium always |
| `category_drop` | week-over-week < -30% | <-30% high, <-50% critical |
| `inactive_user` | no orders >30 days | medium, >60 days high |
| `general` | Low order volume | medium |

### Confidence Calculation:
```typescript
confidence = clamp(min(value / threshold × 80 + 20, 100), min=20)
```

## 6.8. Promotion Engine

**File:** `src/ai/automation/promotion-engine.service.ts`

### 7 Promotion Recommendation Types:

1. **Flash Sale (Weekend):**
   - Trigger: weekend avg > weekday avg
   - Boost: `(weekendAvg - weekdayAvg) / weekdayAvg × 100%`
   - Discount: `min(15, max(5, boost × 0.5))%`

2. **Category Promo:**
   - Trigger: category growth >20%
   - Discount: `min(12, max(5, growth × 0.3))%`

3. **Flash Sale (Slow Product):**
   - Trigger: sold < 3 units
   - Discount: 15% fixed, 3-day duration

4. **Win-back Voucher:**
   - Trigger: revenue decline >10%
   - Discount: 10% fixed, minOrder 100k, 14-day validity

5. **Bundle Deal:**
   - Trigger: ≥2 slow products (sold 1-5 units)
   - Discount: 10% fixed, 10-day validity

6. **Free Shipping:**
   - Trigger: avgOrderValue < 500k
   - minOrder: 500k VND

7. **Revenue Recovery Flash:**
   - Trigger: weekly revenue negative growth
   - Discount: `min(20, max(8, decline × 0.5))%`

## 6.9. Auto Restock Service

**File:** `src/ai/automation/auto-restock.service.ts`

```typescript
// Daily velocity estimation
avgDailySales = max(globalAvgDailyRate, 0.5)
daysLeft = currentStock / avgDailySales
urgency: safe(>14d) | warning(7-14d) | urgent(3-7d) | critical(≤3d)
reorderQty = ceil(avgDailySales × 30)
reorderDate = now + (daysLeft - 7) days
confidence: ≥5/day → 90%, ≥2 → 75%, ≥1 → 60%, else → 40%
```

## 6.10. Dead Product Detection

**File:** `src/ai/automation/dead-product.service.ts`

```typescript
deadScore = daysNoSales × 15 + stock × 0.5 + (viewCount===0 ? 30 : 0)
fallback: if sold<3 && revenue < avgOrderValue×3 → score = max(score, 40 + ...)

Action thresholds:
  score > 80 → {delist, hide}
  score > 60 → {flash_sale}
  score > 40 → {discount, bundle}
  score > 20 → {banner, change_banner}
```

## 6.11. Customer Insights

**File:** `src/ai/customer-insights/customer-insights.service.ts`

### Segmentation Algorithm:
```
VIP: totalSpent > 500k OR orderCount >= 5
loyal: orderCount >= 3 OR (orderCount == 2 AND totalSpent > 200k)
active: orderCount >= 1 AND lastOrder < 14 days ago
at_risk: lastOrder 14-30 days ago
churned: lastOrder > 30 days ago
new: createdAt < 7 days ago AND no orders
```

### Metrics Computed:
- Lifetime Value (LTV)
- Churn Risk Score
- Average Order Value
- Purchase Frequency
- Peak Hours
- Top Returning Customers

## 6.12. Health Score

**File:** `src/ai/health/health-score.service.ts`

### 4 Weighted Dimensions:

| Dimension | Weight | Metrics |
|---|---|---|
| Revenue Health | 35% | today/week/month revenue, growth %, avg daily |
| Order Health | 25% | completion rate, cancel rate, today/week orders |
| Inventory Health | 20% | outOfStock count, lowStock count |
| Customer Health | 20% | new users, retention rate |

### Grades:
```
A+: score >= 90, trend = 'excellent'
A:  score >= 80
B+: score >= 70
B:  score >= 60
C:  score >= 50
D:  score >= 40
F:  score < 40
```

---

# PHẦN 7 — THUẬT TOÁN CHI TIẾT

## 7.1. Weighted Moving Average (WMA)

**Công thức:**
```
WMA = (avg7d × 0.5) + (avg14d × 0.3) + (avg30d × 0.2)
forecastWeekly = WMA × 7
```

**Giải thích:** Ưu tiên dữ liệu gần nhất (7 ngày = 50%) nhưng vẫn cân bằng với xu hướng dài hạn (30 ngày = 20%).

**Sử dụng:** Forecast Engine — Layer 1.

## 7.2. EWMA (Exponentially Weighted Moving Average)

**Công thức:**
```
ewma[0] = value[0]  // oldest value
for i = 1 to n:
  ewma[i] = α × value[i] + (1-α) × ewma[i-1]
  // α = 0.3 (smoothing factor)

forecastWeekly = ewma[last] × 7
```

**Giải thích:** Mỗi giá trị mới được weighted theo exponential decay. α càng lớn → càng nhạy với thay đổi gần đây. α = 0.3 cân bằng giữa responsiveness và smoothness.

**Sử dụng:** Forecast Engine — Layer 2.

## 7.3. Growth Rate Analysis

**Công thức:**
```
rawGrowthPct = (recentAvg - previousAvg) / previousAvg × 100
clampedGrowth = clamp(rawGrowthPct, -50%, +50%)
direction = up (>10%) | stable (-10% to 10%) | down (<-10%)
stability = 1 - clamp((CV - 0.3) / 1.2, 0.1, 1.0)
// CV = stdDev / mean (Coefficient of Variation)
```

**Sử dụng:** Trend Analysis Service.

## 7.4. Seasonality Analysis

**Công thức:**
```
dayAvg[dow] = sum(revenues where dayOfWeek===dow) / count
overallAvg = sum(all revenues) / count
deviationPct[dow] = (dayAvg[dow] - overallAvg) / overallAvg × 100
multiplier[dow] = clamp(1 + deviationPct[dow]/100, 0.5, 1.5)

seasonalityScore = avg(|deviationPct|) / 30, clamped [0, 1]
```

**Sử dụng:** Seasonality Service.

## 7.5. Threshold Detection (Alerts)

**Công thức:**
```typescript
// Revenue drop
if (drop >= 5%) severity = 'low'
if (drop >= 15%) severity = 'medium'
if (drop >= 30%) severity = 'high'
if (drop >= 50%) severity = 'critical'

// Cancellation rate
if (rate >= 10%) severity = 'medium'
if (rate >= 20%) severity = 'high'
if (rate >= 30%) severity = 'critical'

// Stock
if (stock === 0) severity = 'critical'
if (stock <= 2) severity = 'critical'
if (stock <= 5) severity = 'high'
if (stock <= 10) severity = 'medium'
if (stock <= 20) severity = 'low'

// Confidence
confidence = clamp(value / threshold × 80 + 20, 20, 100)
```

**Sử dụng:** AI Alert Service.

## 7.6. Rule-based Automation

**Công thức:**
```typescript
checkRule('AUTO_CONFIRM_ORDER', order):
  if (order.payment.status === 'paid' && order.status === 'pending')
    && riskScore < 2
    && cooldown inactive
    → { allowed: true, riskScore: computed }
  else if (requiresApproval conditions met)
    → { allowed: false, requiresApproval: true }
  else
    → { allowed: false, reason: ... }
```

**Sử dụng:** Rule Engine Service, AIAutonomousService.

## 7.7. Risk Scoring

**Công thức:**
```typescript
// Inventory Risk
score = outOfStock × 15 + lowStock × 5, capped 100

// Business Risk
score = inventoryRisk × 0.4
       + cancelRate × 100 × 0.3
       + (100 - completionRate) × 0.3

// Product Risk
if (stock === 0) score = 100
if (stock ≤ 2) score = 90
if (stock ≤ 5) score = 70
if (stock ≤ 10) score = 50
```

**Sử dụng:** Risk Analysis Service, Safety System.

## 7.8. Business Intelligence Aggregation

**Công thức:**
```typescript
// Revenue by period
periodRevenue = orders
  .filter(o => isRevenueOrder(o) && o.createdAt >= periodStart)
  .reduce((sum, o) => sum + o.total, 0)

// Growth rate
growthPct = (current - previous) / previous × 100

// Category revenue
catRevenue[category] = orders
  .flatMap(o => o.items)
  .filter(i => i.category === category)
  .reduce((sum, i) => sum + i.total, 0)

// Top products
topProducts = Object.entries(productSold)
  .sort((a, b) => b.sold - a.sold)
  .slice(0, 10)
```

**Sử dụng:** AIAdminAnalyticsService, AIAutonomousService.

## 7.9. Realtime Event Processing

**Công thức:**
```typescript
// Socket.IO broadcast on every product/order change
emit('productsUpdated')    // after any product CRUD
emit('new_order', order)   // after order.create()
emit('order_paid', order)  // after payment confirmation
emit('order_updated', order) // after any order update
emit('inventory_updated', {productId}) // after stock change
emit('ai_notification', {type, title, content, level, action})
emit('ai_action', AIActionEvent)
emit('ai_alert', AIAlert)
emit('health_score_update', {score, grade, trend})
emit('restock_warning', {productId, daysLeft, urgency})
emit('dead_product_alert', {productId, deadScore})
emit('revenue_anomaly', {type, pct, currentRevenue})
emit('autonomous_action', action)
emit('scheduler_heartbeat', {running, activeJobs})
emit('lm_studio_status', {available, error})
```

**Sử dụng:** EventsGateway (Socket.IO).

---

# PHẦN 8 — REALTIME SYSTEM

## 8.1. Socket.IO Architecture

**Namespace:** `/` (default)
**CORS:** open to all origins
**Transport:** WebSocket (primary), polling (fallback)
**Reconnection:** 5 attempts, 1s delay

## 8.2. Events Gateway Methods

```typescript
// Product/Order Events
emitProductUpdate()           // broadcast → productsUpdated
emitNewOrder(order)           // broadcast → new_order
emitOrderPaid(order)          // broadcast → order_paid
emitOrderUpdated(order)       // broadcast → order_updated
emitInventoryUpdated(productId?) // broadcast → inventory_updated

// AI Events
emitAINotification({type, title, content, level, action})
emitAIAction(AIActionEvent)   // live AI action feed
emitAIActivityLog(msg, type)
emitAIAlert(AIAlert)         // alert system push
emitHealthScoreUpdate(score, grade, trend)
emitRestockWarning(productId, name, daysLeft, urgency)
emitDeadProductAlert(productId, name, deadScore)
emitRevenueAnomaly(type, pct, revenue)
emitAutonomousAction(action)
emitSchedulerHeartbeat({running, activeJobs, timestamp})
emitLMStudioStatus(available, error?)
```

## 8.3. Client Subscription (Admin Frontend)

```typescript
// lib/socket.ts — useSocketClient hook
socket.on('productsUpdated', () => refetchProducts())
socket.on('new_order', (order) => { refetchOrders(); showToast('Đơn hàng mới!') })
socket.on('order_paid', (order) => refetchOrders())
socket.on('ai_notification', (n) => showToast(n.title, n.content))
socket.on('ai_action', (e) => addToActionLog(e))
socket.on('ai_alert', (a) => addToAlertFeed(a))
socket.on('health_score_update', (s) => updateHealth(s))
socket.on('restock_warning', (w) => showWarning(w))
socket.on('dead_product_alert', (d) => showDeadAlert(d))
socket.on('revenue_anomaly', (a) => showRevenueAlert(a))
socket.on('lm_studio_status', (s) => updateAIStatus(s))
```

---

# PHẦN 9 — AI AUTOMATION SAFETY

## 9.1. Safety Layer Architecture

```
┌─────────────────────────────────────────────────────┐
│            MASTER KILL SWITCH                        │
│  AI_AUTOMATION_MASTER_ENABLED=false  →  ALL BLOCKED  │
└──────────────────┬──────────────────────────────────┘
                   ↓
┌──────────────────▼──────────────────────────────────┐
│              SANDBOX MODE                            │
│  AI_SANDBOX_MODE=true  →  Log only, NO execution    │
│  Action marked as sandboxed, rolled back count++    │
└──────────────────┬──────────────────────────────────┘
                   ↓
┌──────────────────▼──────────────────────────────────┐
│           CIRCUIT BREAKER                            │
│  FAILURE_THRESHOLD=5 failures  →  OPEN state        │
│  TIMEOUT=60000ms  →  HALF_OPEN                       │
│  SUCCESS_THRESHOLD=2  →  CLOSED                      │
│  Protects LM Studio from cascade failures           │
└──────────────────┬──────────────────────────────────┘
                   ↓
┌──────────────────▼──────────────────────────────────┐
│             COOLDOWN SERVICE                        │
│  In-memory Map<cooldownKey, expiresAt>              │
│  Default TTL: 5 minutes                            │
│  Prevents duplicate actions on same entity         │
└──────────────────┬──────────────────────────────────┘
                   ↓
┌──────────────────▼──────────────────────────────────┐
│            RULE ENGINE                              │
│  checkRule(actionType, entityData)                │
│  Returns: {allowed, riskScore, requiresApproval}   │
│  Rules: AUTO_CONFIRM_ORDER, FULL_AUTONOMOUS         │
└──────────────────┬──────────────────────────────────┘
                   ↓
┌──────────────────▼──────────────────────────────────┐
│           PENDING APPROVAL                         │
│  High-risk actions → PendingApproval collection    │
│  Admin reviews → approve/reject                    │
│  Auto-expire after 24 hours                      │
└──────────────────┬──────────────────────────────────┘
                   ↓
┌──────────────────▼──────────────────────────────────┐
│            FAILSAFE SERVICE                        │
│  Execute → Retry (max 3) → Fallback → Skip        │
│  Exponential backoff: 1000, 2000, 4000ms          │
│  Full state snapshots for rollback                │
└──────────────────┬──────────────────────────────────┘
                   ↓
┌──────────────────▼──────────────────────────────────┐
│           ACTION LOG (Audit Trail)                 │
│  AIActionLog collection: every action logged      │
│  Status: pending/success/failed/rolled_back/skipped │
│  Metrics: success rate, avg execution time        │
└────────────────────────────────────────────────────┘
```

## 9.2. Circuit Breaker States

```
CLOSED (normal):
  - All requests pass through
  - Failures counted
  - At FAILURE_THRESHOLD (5) → OPEN

OPEN (failing fast):
  - All requests immediately fail
  - After TIMEOUT (60s) → HALF_OPEN

HALF_OPEN (testing):
  - Limited requests pass through
  - SUCCESS_THRESHOLD (2) successes → CLOSED
  - Any failure → OPEN

State persisted in memory (resets on server restart)
```

## 9.3. Failsafe Retry Chain

```typescript
async execute(fn, args, config, operationKey):
  for attempt = 1 to maxRetries:
    try:
      result = await fn(...args)
      return { success: true, data: result }
    catch error:
      log retry attempt
      await sleep(exponentialBackoff[attempt])
  // All retries failed
  return fallback(config.fallbackValue)
```

## 9.4. Rate Limiting

```typescript
// AI Admin: 30 requests per 60 seconds
requestTimestamps = []
windowMs = 60 * 1000
checkRateLimit():
  now = Date.now()
  requestTimestamps = requestTimestamps.filter(t => t > now - windowMs)
  if (length > 30) return false
  requestTimestamps.push(now)
  return true
```

---

# PHẦN 10 — API SYSTEM

## 10.1. Authentication APIs

### POST `/auth/local/login`
- **Purpose:** Login with email + password
- **Request:** `{ email, password }`
- **Response:** `{ user, accessToken }`
- **Guard:** Public

### POST `/auth/register`
- **Purpose:** User registration
- **Request:** `{ name, email, password, phone }`
- **Response:** `{ user, accessToken }`
- **Guard:** Public

### POST `/auth/forgot-password`
- **Purpose:** Send reset password via email
- **Request:** `{ email }`
- **Guard:** Public

### POST `/auth/change-password`
- **Purpose:** Change password while logged in
- **Request:** `{ oldPassword, newPassword }`
- **Guard:** JWT Auth

## 10.2. Product APIs (Admin)

### GET `/admin/products`
- **Query:** `page, limit, search`
- **Guard:** JWT + Admin Role

### GET `/admin/products/:id`
### POST `/admin/products`
- **Special:** Auto-generates embedding via EmbeddingService
- **Side-effect:** `emitProductUpdate()` socket event
### PUT `/admin/products/:id`
### DELETE `/admin/products/:id`
### PATCH `/admin/products/:id/stock` — `{ stock: number }`
### PATCH `/admin/products/:id/stock-adjust` — `{ delta: number }`
### POST `/admin/products/upload` — Excel import (multipart/form-data)

## 10.3. Order APIs (Admin)

### GET `/admin/orders`
- **Query:** `page, limit, search`
### GET `/admin/orders/:id`
### PATCH `/admin/orders/:id/status` — `{ status: string }`
- **Side-effects:** OrderStatusLog creation, stock adjustment, `emitOrderPaid()` if status='paid'

## 10.4. AI APIs

### POST `/ai/chat` — `{ message: string }`
- **Guard:** Optional JWT (mobile app uses this)
- **Response:** `{ reply: string, products: SanitizedProduct[] }`

### GET `/ai/suggestions`
- **Response:** `string[]` (8 quick suggestion prompts)

## 10.5. AI Admin APIs

### GET `/ai-admin/analytics`
- **Response:** IAnalyticsSummary (revenue, orders, top categories)

### GET `/ai-admin/inventory`
- **Response:** IInventorySummary (outOfStock, lowStock, slowMoving)

### GET `/ai-admin/customers`
- **Response:** ICustomerSummary (segmentation, peak hours)

### GET `/ai-admin/prediction`
- **Response:** ForecastData (WMA, EWMA, anomalies, seasonality, risk)

### POST `/ai-admin/chat` — `{ question: string }`
### POST `/ai-admin/product-assist` — `{ name: string, category: string }`
### POST `/ai-admin/notification` — `{ type, data }`

## 10.6. AI Autonomous APIs

### GET `/ai-autonomous/full-dashboard`
- **Response:** AutonomousDashboard (alerts, restocks, dead products, promotions, customers, health, actions)

### GET `/ai-autonomous/alerts`
### GET `/ai-autonomous/restock`
### GET `/ai-autonomous/dead-products`
### GET `/ai-autonomous/promotions`
### GET `/ai-autonomous/customers`
### GET `/ai-autonomous/health`
### GET `/ai-autonomous/actions`
### GET `/ai-autonomous/system-metrics`

## 10.7. Favorites APIs

### GET `/favorites` — Get user's favorites
### POST `/favorites/:productId` — Add to favorites
### DELETE `/favorites/:productId` — Remove from favorites

## 10.8. Upload APIs

### POST `/upload`
- **Body:** `multipart/form-data` (field: `file`)
- **Response:** `{ filename, originalname, path }`

## 10.9. Payment APIs

### POST `/payment/create` — `{ orderId, amount }`
### POST `/payment/webhook` — Sepay callback

---

# PHẦN 11 — LUỒNG HOẠT ĐỘNG HỆ THỐNG

## 11.1. Luồng Đặt Hàng Hoàn Chỉnh

```
┌──────────────┐    HTTP POST     ┌──────────────────┐
│  Mobile App  │ ──────────────▶ │  Auth Guard      │
│  (checkout)  │                │  validate JWT    │
└──────────────┘                 └────────┬─────────┘
                                         │
┌──────────────┐                 ┌────────▼─────────┐
│  Validate    │ ◀── Cart       │  OrderService    │
│  Promotion   │   items +      │  createOrder()   │
│  (if any)    │   promotion    └────────┬─────────┘
└──────────────┘                        │
                                     │ Save Order (status='pending')
┌──────────────┐                 ┌────▼─────────────┐
│  Inventory   │ ◀── decrease   │  ProductService  │
│  Deduction  │   stock         │  adjustStock()   │
└──────────────┘                 └────────┬─────────┘
                                         │
                          ┌──────────────▼──────────┐
                          │  InventoryTransaction   │
                          │  Log every change     │
                          └──────────────┬──────────┘
                                         │
┌──────────────┐  ┌───────────────────────▼───────────────┐
│  Socket.IO   │  │  EventsGateway                  │
│  Broadcast   │  │  emitNewOrder(order)             │
└──────┬───────┘  └───────────────────────┬─────────────┘
       │                                  │
       │  WebSocket                       │ Save to DB
       ▼                                  ▼
┌──────────────────────────────────────────────────────┐
│                   MongoDB                             │
│  orders collection → status: 'pending'              │
│  inventory_transactions → type: 'order_deduction'   │
│  products → stock reduced                           │
└────────────────────────────────────────────────────┘

┌──────────────┐   Payment Method?
│  Mobile App  │
│  checkout    │
└──────┬───────┘
       │
       ├── COD ───────────────────────▶ Order confirmed
       │                                  │
       │                                  ▼
       │                          ┌──────────────┐
       │                          │  Admin sees │
       │                          │  new_order  │
       │                          │  socket     │
       │                          └──────────────┘
       │
       └── Sepay QR ──────────────▶ POST /payment/create
                                  ┌──────────────┐
                                  │  Sepay API   │
                                  │  VietQR      │
                                  └──────┬───────┘
                                         │
                              Webhook ──▼── POST /payment/webhook
                                         │
                                  ┌──────▼─────────────┐
                                  │  Update status     │
                                  │  to 'paid'        │
                                  │  emitOrderPaid()   │
                                  └────────────────────┘
```

## 11.2. AI Autonomous Pipeline

```
SCHEDULER (every 15 min or on-demand endpoint)
    │
    ▼
Step 1: FETCH RAW DATA
  Promise.all([
    orderModel.find(last 30 days),
    productModel.find(all),
    userModel.find(role='user')
  ])

Step 2: COMPUTE ANALYTICS
  revenue: today/week/month, trend7/30 days
  orders: total/cancelled/completed, completionRate, avgOrderValue
  categories: byRevenue, byVolume, fastestGrowing
  products: topSelling, lowStock, outOfStock, fastGrowing
  customers: newThisWeek, peakHours, topReturning

Step 3: RUN FORECAST ENGINE (parallel)
  WMA + EWMA + Trend + Anomaly + Seasonality + Risk
  → SmartForecast with confidence score

Step 4: RUN AI MODULES (Promise.allSettled)
  [AlertService, RestockService, DeadProductService, CustomerService]
  → Each is independent, any can fail without crashing pipeline

Step 5: PROMOTION ENGINE
  7 recommendation types generated

Step 6: HEALTH SCORE
  4-dimension weighted scoring → A+ to F grade

Step 7: AI SUGGESTIONS
  LM Studio → natural language insights

Step 8: COMPUTE ACTION ITEMS
  Priority-sorted action list from all results

Step 9: BUILD SUMMARY
  Alert summary counts, urgent restocks, segments

Step 10: RETURN FULL DASHBOARD
  AutonomousDashboard object

SAFETY PIPELINE (for auto-confirm orders):
  Master Kill Switch → Sandbox Check → Rule Engine
  → Cooldown Check → Failsafe Execute
  → Action Log → Socket Broadcast
```

## 11.3. AI Auto-Confirm Order Flow

```
1. Scheduler triggers autoConfirmPaidOrders()
2. Find: orders where payment.status='paid' && status='pending'
3. For each order:
   a. Check cooldownService.isCooldownActive()
   b. ruleEngine.checkRule('AUTO_CONFIRM_ORDER', orderData)
   c. If !allowed → skip (log reason)
   d. If requiresApproval → create PendingApproval → skip
   e. Create AIActionLog (pending)
   f. If sandbox=true → mark sandboxed → skip
   g. failsafeService.execute(
        () => orderService.updateStatus(orderId, 'paid'),
        [orderId, 'paid'],
        config,
        operationKey
      )
   h. On success:
        - markSuccess(log)
        - cooldownService.setCooldown(5min)
        - emitAIAction(SUCCESS)
        - emitOrderPaid()
      i. On failure:
        - markFailed(log, error)
        - emitAIAction(FAILED)
```

---

# PHẦN 12 — ĐÁNH GIÁ HỆ THỐNG

## 12.1. Ưu Điểm

### Kiến Trúc & Thiết Kế
- **Modular Architecture:** 26+ NestJS modules, separation of concerns rõ ràng
- **AI-First Design:** AI không chỉ là chatbot mà tích hợp sâu vào mọi khía cạnh vận hành (inventory, promotion, customer, health)
- **Safety-by-Design:** 6 lớp safety infrastructure (kill switch → sandbox → circuit breaker → cooldown → rule engine → failsafe → action log)
- **Local LLM:** Không phụ thuộc cloud AI → chi phí vận hành thấp, privacy tốt

### AI System
- **Multi-layer Forecasting:** WMA + EWMA + Trend + Seasonality + Risk = 7 layers
- **Comprehensive Alert Detection:** 11 alert types với threshold-based severity
- **Parallel Execution:** AI modules chạy song song (Promise.allSettled), không blocking
- **Graceful Degradation:** Mọi AI module đều có fallback, hệ thống không bao giờ crash
- **Actionable Insights:** Không chỉ phát hiện vấn đề mà còn đề xuất hành động cụ thể

### Realtime System
- **Full-duplex Communication:** Socket.IO cho cả frontend và mobile
- **15 Event Types:** Bao phủ products, orders, AI, health, scheduler
- **Zero-latency Updates:** Admin và mobile nhận thay đổi ngay lập tức

### Database Design
- **Soft Delete:** Plugin-based, không mất dữ liệu
- **Price Snapshotting:** Order items lưu giá tại thời điểm đặt
- **Audit Trail:** InventoryTransaction, OrderStatusLog, AIActionLog

## 12.2. Nhược Điểm & Hạn Chế

### AI System
- **Local LLM Dependency:** Yêu cầu LM Studio chạy trên cùng máy (hoặc network accessible)
- **No ML Model Training:** Chỉ dùng rule-based + heuristic algorithms, chưa có training data feedback loop
- **No Redis:** In-memory cache không persistent, mất khi restart
- **BullMQ requires Redis:** Hiện tại dùng native scheduler fallback

### Infrastructure
- **No Microservices:** Monolithic NestJS, khó scale horizontally
- **No CDN:** Static assets không được CDN-ified
- **No Database Index Optimization:** Chưa có compound indexes cho analytics queries
- **No Caching Layer:** Analytics tính toán lại từ đầu mỗi request

### Mobile App
- **No Push Notifications:** Chưa có FCM/APNs integration
- **No Offline Mode:** Yêu cầu network
- **No Deep Linking:** Chưa implement
- **No i18n:** Chỉ tiếng Việt (mặc dù có lang/ constants structure)

### Code Quality
- **No Unit Tests:** Chưa có Jest/Mocha test coverage
- **No API Rate Limiting:** Backend không có rate limit (AI Admin có 30/min thôi)
- **No Refresh Token:** JWT không có refresh mechanism
- **JWT in localStorage:** Không ideal cho security

## 12.3. So Sánh với Production E-commerce Platforms

| Tính năng | Chợ Nhà Mình | Shopify/BigCommerce |
|---|---|---|
| AI Chatbot | ✅ Local LLM + Embedding | ✅ GPT-based |
| Demand Forecasting | ✅ WMA + EWMA + Seasonality | ✅ ML-based |
| Inventory Auto-reorder | ✅ Rule-based | ✅ App ecosystem |
| Realtime Dashboard | ✅ Socket.IO | ✅ Polling |
| Promotion Engine | ✅ 7 types | ✅ Limited |
| Customer Segmentation | ✅ RFM-based | ✅ Advanced ML |
| Circuit Breaker | ✅ ✅ (unique) | ❌ |
| Action Audit Trail | ✅ Full logging | ❌ |
| Local LLM (no cloud AI cost) | ✅ ✅ (unique) | ❌ |
| ML Training Pipeline | ❌ | ✅ |
| CDN | ❌ | ✅ |
| Microservices | ❌ | ✅ |
| Full Testing Suite | ❌ | ✅ |

---

# PHẦN 13 — KẾT LUẬN KỸ THUẬT

## 13.1. Hệ Thống Đã Đạt Được

Dự án **Chợ Nhà Mình** là một hệ thống thương mại điện tử tích hợp AI tự động hóa hoàn chỉnh, được xây dựng theo kiến trúc microservices-ready với NestJS modular design. Hệ thống bao gồm:

- **3 tầng ứng dụng:** Mobile (Expo), Admin (Next.js), Backend (NestJS)
- **10 MongoDB collections** với relationships rõ ràng
- **26+ NestJS modules** cho separation of concerns
- **50+ API endpoints** RESTful
- **15 Socket.IO events** cho realtime communication
- **11 thuật toán AI/analytics** độc lập
- **6 lớp safety infrastructure** cho AI automation
- **3 schema audit trail** (OrderStatusLog, InventoryTransaction, AIActionLog)

## 13.2. AI Hỗ Trợ Gì

```
┌─────────────────────────────────────────────────────────┐
│ AI ANALYTICS LAYER                                      │
│                                                         │
│ Customer Chat ──► Intent Detection ──► Product Search     │
│                  (8 intents)     ──► Semantic Search    │
│                                                         │
│ Admin Dashboard                                        │
│   ├── AI Analytics ──► Business Intelligence Reports     │
│   ├── AI Chatbot  ──► Natural Language Business Q&A     │
│   ├── AI Actions  ──► Live Action Feed + Control        │
│   └── AI Autonomous──► Full Autonomous Decision Engine  │
│                                                         │
│ PREDICTION LAYER                                       │
│   ├── WMA ─────────► 7/14/30-day weighted average     │
│   ├── EWMA ────────► Smoothed exponential MA           │
│   ├── Trend ───────► Growth rate + stability           │
│   ├── Seasonality ──► Day-of-week patterns            │
│   ├── Risk ────────► Inventory + Business risk          │
│   └── Confidence ──► Data quality scoring             │
│                                                         │
│ AUTOMATION LAYER                                       │
│   ├── Alert Engine ──► 11 alert types, thresholds     │
│   ├── Auto Restock ──► Stockout prediction             │
│   ├── Dead Product ──► Slow-mover detection           │
│   ├── Promotion ─────► 7 promotion types              │
│   ├── Customer ──────► RFM segmentation               │
│   └── Health Score ──► 4-dimension scoring            │
│                                                         │
│ SAFETY LAYER                                           │
│   ├── Kill Switch ────► Master disable                 │
│   ├── Sandbox ────────► Log-only mode                  │
│   ├── Circuit Breaker ─► LM Studio protection         │
│   ├── Cooldown ──────► Duplicate prevention           │
│   ├── Rule Engine ───► Action validation              │
│   ├── Pending Approv──► Human-in-the-loop             │
│   ├── Failsafe ───────► Retry → Fallback → Skip       │
│   └── Audit Log ─────► Full action trail               │
└─────────────────────────────────────────────────────────┘
```

## 13.3. Automation Giúp Gì

1. **Tiết kiệm thời gian vận hành:**
   - AI tự động confirm đơn đã thanh toán (Sepay webhook)
   - Alert system phát hiện vấn đề trước khi admin nhận ra
   - Promotion engine đề xuất khuyến mãi dựa trên data

2. **Quyết định dựa trên data:**
   - Forecast doanh thu với confidence score
   - Restock recommendations với urgency
   - Customer segmentation cho targeted marketing

3. **An toàn tuyệt đối:**
   - 6 lớp safety → AI không bao giờ gây thiệt hại không kiểm soát
   - Sandbox mode → test mà không sợ production affected
   - Full audit trail → mọi action đều có log

## 13.4. Khả Năng Mở Rộng Tương Lai

| Hướng | Chi Tiết |
|---|---|
| **ML Pipeline** | Thêm feedback loop: AI action → outcome → training data → model improvement |
| **Redis Cache** | Persistent AI response cache, session store, pub/sub |
| **RabbitMQ/Kafka** | Message queue cho async AI jobs, event sourcing |
| **Elasticsearch** | Full-text search mạnh hơn MongoDB text index |
| **Microservices** | Tách AI modules thành independent services |
| **CI/CD** | GitHub Actions, Docker, Kubernetes deployment |
| **Monitoring** | Prometheus metrics, Grafana dashboards |
| **Cloud LLM** | OpenAI/Anthropic fallback khi LM Studio unavailable |
| **Push Notifications** | FCM (Android) + APNs (iOS) |
| **A/B Testing** | Experiment framework cho promotion engine |
| **Multi-tenancy** | SaaS support cho nhiều cửa hàng |

---

# PHỤ LỤC

## A. Environment Variables

### Backend (`market-be/.env`)
```env
MONGO_URI=mongodb://localhost:27017/market_db
PORT=5005
JWT_SECRET=your_jwt_secret_here
AI_PROVIDER=lmstudio
LMSTUDIO_BASE_URL=http://127.0.0.1:1234/v1
LMSTUDIO_MODEL=google/gemma-4-e2b
SEPAY_BANK_ID=mb
SEPAY_ACCOUNT_NO=150420047777
SEPAY_ACCOUNT_NAME=HUYNH XUAN NHA
SEPAY_SECRET=spsk_live_...
MAIL_USER=your@gmail.com
MAIL_PASS=your_app_password
AI_AUTOMATION_MASTER_ENABLED=true
AI_SANDBOX_MODE=false
AI_AUTO_CONFIRM=true
AI_MAX_ACTIONS_PER_HOUR=100
AI_SCHEDULER_PROVIDER=native
```

### Admin Frontend (`market-admin/.env`)
```env
NEXT_PUBLIC_API_URL=http://10.15.77.137:5005
```

## B. Quick Start Commands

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

# LM Studio (AI - must be running separately)
# Download from lmstudio.ai, load google/gemma-4-e2b model

# MongoDB
# Must be running at mongodb://localhost:27017/market_db
```

## C. Tài Liệu Liên Quan

| File | Mô tả |
|---|---|
| `AI_CONTEXT.md` | AI memory system, architecture rules, warnings |
| `TASKS.md` | Project tasks roadmap (DONE/IN_PROGRESS/NEXT) |
| `CURRENT_BUGS.md` | Known bugs và resolutions |
| `API_FLOW.md` | Complete API documentation |
| `COMPONENT_MAP.md` | Frontend component inventory |
| `DATABASE_STRUCTURE.md` | MongoDB schema details |

---

> **Document Version:** 1.0 — Generated 2026-05-10
> **Source:** Full codebase analysis of `market-be/`, `market-admin/`, `base-react-native/`
> **Framework Versions:** NestJS 10, Next.js 15, Expo SDK 54, MongoDB + Mongoose 8
> **AI Model:** Gemma 4 E2B via LM Studio (OpenAI-compatible API)
