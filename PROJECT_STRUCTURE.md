# Project Structure — Chợ Nhà Mình

> Full directory tree with purpose explanations. Auto-updated from codebase scan.

---

## Root Directory

```
D:\DoAnNganh\
├── market-be/              # NestJS Backend API (port 5005)
├── market-admin/           # Next.js Admin Panel (port 3000)
├── base-react-native/       # Expo React Native Mobile App
├── AI_CONTEXT.md            # AI memory system
├── API_FLOW.md              # API documentation
├── COMPONENT_MAP.md         # Frontend component inventory
├── CURRENT_BUGS.md           # Known bugs & resolutions
├── DATABASE_STRUCTURE.md    # MongoDB schema definitions
├── PACKAGE.md               # Dependencies
└── TASKS.md                 # Project tasks & roadmap
```

---

## Backend — `market-be/market-be/`

```
src/
├── main.ts                     # NestJS bootstrap — entry point
├── app.module.ts               # Root module — registers all feature modules
├── app.controller.ts           # Health check controller
├── app.service.ts              # Health check service
│
├── schemas/                     # Mongoose Schema Definitions
│   ├── product.schema.ts        # Product schema (name, price, stock, category, unit, images, embedding)
│   ├── user.schema.ts           # User schema (name, email, password, phone, avatar, role)
│   ├── order.schema.ts          # Order schema (userId, items[], payment, status, address, phone)
│   ├── cart.schema.ts           # Cart schema (userId, items[])
│   ├── promotion.schema.ts      # Promotion schema (code, discountType, discountValue, active, quantity)
│   ├── order-status-log.schema.ts   # Order status change audit log
│   ├── favorite.schema.ts       # Favorite schema (userId, productId[])
│   ├── inventory-transaction.schema.ts  # Inventory transaction log
│   └── pending-approval.schema.ts   # Pending approval schema (for AI autonomous actions)
│
├── auth/                        # Authentication Module
│   ├── auth.controller.ts       # POST /auth/local/login, /auth/register, /auth/profile
│   ├── auth.service.ts          # validateUser, signUp, login, forgotPassword, changePassword
│   ├── auth.module.ts
│   ├── jwt.strategy.ts          # Passport JWT strategy
│   ├── local.strategy.ts        # Passport local strategy
│   ├── jwt-auth.guard.ts        # JWT validation guard
│   ├── local-auth.guard.ts
│   ├── admin-roles.guard.ts     # Admin-only access guard
│   ├── roles.decorator.ts       # @Roles('admin') decorator
│   ├── roles.guard.ts           # Roles-based access guard
│   ├── google-oauth.guard.ts
│   ├── constants.ts             # JWT_SECRET
│   └── dto/
│       ├── login.dto.ts
│       ├── sign-up.dto.ts
│       └── reset-password.dto.ts
│
├── admin/                       # Admin Feature Modules
│   ├── admin.module.ts          # Admin module — imports all admin sub-modules
│   ├── dashboard/
│   │   ├── dashboard.controller.ts
│   │   ├── dashboard.service.ts
│   │   └── dashboard.module.ts
│   ├── product/
│   │   ├── product.controller.ts    # CRUD + stock + Excel upload
│   │   ├── product.service.ts       # Business logic + embedding generation + Excel parsing
│   │   ├── product.module.ts
│   │   └── dto/
│   │       └── product.dto.ts       # CreateProductDto, UpdateProductDto
│   ├── order/
│   │   ├── admin-order.controller.ts   # CRUD + status update + payment confirmation
│   │   ├── admin-order.service.ts      # Order logic + status log + stock deduction
│   │   ├── admin-order.module.ts
│   │   └── dto/
│   │       └── order-status.dto.ts
│   ├── user/
│   │   ├── admin-user.controller.ts    # Admin user management
│   │   ├── admin-user.service.ts
│   │   ├── admin-user.module.ts
│   │   ├── user-promotion.controller.ts  # User promotions endpoint
│   │   └── dto/
│   │       ├── user.dto.ts
│   │       ├── update-profile.dto.ts
│   │       └── change-password.dto.ts
│   └── promotion/
│       ├── promotion.controller.ts     # CRUD for promotions
│       ├── promotion.service.ts
│       ├── promotion.module.ts
│       └── dto/
│           └── promotion.dto.ts
│
├── users/                        # Public User Module (for user profile management)
│   ├── users.controller.ts
│   ├── users.service.ts
│   ├── users.module.ts
│   └── dto/
│       └── update-profile.dto.ts
│
├── uploads/                      # File Upload Module
│   ├── upload.controller.ts       # POST /upload (single file)
│   ├── upload.service.ts          # getFileUrl()
│   └── upload.module.ts
│
├── events/                       # Socket.IO Events Gateway
│   ├── events.gateway.ts          # productsUpdated, order_paid, new_order, ai_notification events
│   └── events.module.ts
│
├── ai/                           # AI Core Module
│   ├── ai.controller.ts          # POST /ai/chat, GET /ai/suggestions
│   ├── ai.service.ts             # Full AI chat logic — intent detection, prompt, LM Studio
│   ├── ai.module.ts
│   ├── ai-enhanced.service.ts    # Enhanced AI service
│   ├── ai-providers.module.ts    # AI provider module
│   ├── embedding.service.ts       # Text → embedding vector generation
│   ├── chat.dto.ts                # Chat DTOs
│   ├── prompts/
│   │   └── ai-prompts.ts         # AI prompt templates
│   ├── types/
│   │   └── ai.types.ts           # AI TypeScript types
│   ├── utils/
│   │   └── ai.utils.ts           # AI utility functions
│   ├── providers/
│   │   └── lmstudio.provider.ts   # LM Studio provider
│   ├── index.ts
│   ├── health/
│   │   ├── health.module.ts
│   │   ├── health-score.module.ts
│   │   ├── health-score.service.ts
│   │   └── index.ts
│   ├── customer-insights/
│   │   ├── customer-insights.module.ts
│   │   ├── customer-insights.service.ts
│   │   └── index.ts
│   ├── automation/
│   │   ├── automation.module.ts
│   │   ├── auto-restock.service.ts    # Auto restock recommendations
│   │   ├── dead-product.service.ts     # Dead product detection
│   │   ├── promotion-engine.service.ts # Smart promotion engine
│   │   └── index.ts
│   ├── autonomous/
│   │   ├── ai-autonomous.controller.ts
│   │   ├── ai-autonomous.module.ts
│   │   ├── ai-autonomous.service.ts
│   │   └── ai-autonomous-scheduler.service.ts
│   ├── admin/                    # AI Admin System (smart dashboard)
│   │   ├── ai-admin.controller.ts
│   │   ├── ai-admin.module.ts
│   │   ├── ai-admin.service.ts        # Central AI service using LM Studio
│   │   ├── ai-admin-analytics.service.ts  # Analytics data collection
│   │   ├── ai-admin-cache.service.ts     # In-memory TTL cache (5-min default)
│   │   ├── ai-admin-prediction.service.ts # Sales prediction
│   │   ├── ai-admin-prompt.ts           # Admin AI prompts
│   │   ├── ai-admin-scheduler.service.ts # Background jobs (stock alerts every 15min)
│   │   └── forecast/
│   │       ├── forecast.module.ts
│   │       ├── forecast-engine.service.ts
│   │       ├── risk-analysis.service.ts
│   │       ├── seasonality.service.ts
│   │       ├── trend-analysis.service.ts
│   │       └── index.ts
│   ├── alerts/
│   │   ├── ai-alert.module.ts
│   │   ├── ai-alert.service.ts
│   │   └── index.ts
│   ├── scheduler/
│   │   ├── ai-scheduler.module.ts
│   │   ├── bullmq-scheduler.provider.ts  # BullMQ scheduler
│   │   ├── native-scheduler.provider.ts  # Native Node.js scheduler
│   │   ├── scheduler.factory.ts
│   │   └── scheduler-provider.interface.ts
│   ├── rule-engine/
│   │   ├── ai-rule-engine.module.ts
│   │   ├── rule-engine.service.ts
│   │   ├── rule-registry.service.ts
│   │   └── rules.registry.ts
│   └── safety/
│       ├── ai-safety.module.ts
│       ├── circuit-breaker.controller.ts
│       ├── circuit-breaker.service.ts
│       ├── cooldown.service.ts
│       ├── cooldown.types.ts
│       └── risk-scoring.service.ts
│
├── ai-action-log/                # AI Action Logging
│   ├── ai-action-log.controller.ts
│   ├── ai-action-log.module.ts
│   ├── ai-action-log.schema.ts
│   └── ai-action-log.service.ts
│
├── ai-failsafe/                  # AI Failsafe System
│   ├── ai-failsafe.module.ts
│   ├── failsafe.service.ts
│   └── failsafe.types.ts
│
├── ai-incident/                  # AI Incident Tracking
│   ├── ai-incident.controller.ts
│   ├── ai-incident.module.ts
│   └── ai-incident.service.ts
│
├── ai-monitoring/                 # AI Monitoring
│   ├── ai-monitoring.controller.ts
│   └── ai-monitoring.module.ts
│
├── ai-policies/                  # AI Policies
│   ├── ai-policies.controller.ts
│   ├── ai-policies.module.ts
│   └── automation-policies.service.ts
│
├── favorites/                    # User Favorites/Wishlist Module
│   ├── favorites.controller.ts
│   ├── favorites.module.ts
│   └── favorites.service.ts
│
├── inventory-transactions/        # Inventory Transaction Log
│   ├── inventory-transaction.controller.ts
│   ├── inventory-transaction.module.ts
│   ├── inventory-transaction.schema.ts
│   └── inventory-transaction.service.ts
│
├── pending-approvals/             # Pending Approvals (AI autonomous actions)
│   ├── pending-approval.controller.ts
│   ├── pending-approval.module.ts
│   ├── pending-approval.schema.ts
│   ├── pending-approval.service.ts
│   └── pending-approval-scheduler.service.ts
│
├── address/                       # User Address Module
│   ├── address.controller.ts
│   ├── address.service.ts
│   └── address.module.ts
│
├── payment/                       # Sepay Payment Integration
│   ├── payment.controller.ts     # Create payment, verify callback
│   ├── payment.service.ts
│   ├── payment.module.ts
│   ├── sepay.controller.ts       # Sepay-specific controller
│   └── dto/
│       └── sepay-webhook.dto.ts
│
├── config/                        # Configuration & Constants
│   ├── database.ts               # MongoDB connection config
│   ├── constants/
│   │   └── category.ts           # CATEGORIES[], CATEGORY_LABELS, CATEGORY_LABELS_TO_VALUES, normalizeCategory()
│   └── dto/
│       └── pagination.ts          # PaginationQueryDto (page, limit, search)
│
├── seeder/                        # Database Seeder
│   ├── seeder.module.ts
│   └── seeder.service.ts
│
└── common/                        # Shared Utilities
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
    │   └── soft-delete.plugin.ts
    └── utils/
        └── order.utils.ts

uploads/                           # File storage directory (runtime)
dist/                              # Compiled JS output
chat_debug.json                    # AI chat debug log
check.js                           # Diagnostic script
diagnose_embedding.js              # Embedding diagnostic script
fix_embeddings.js                  # Embedding fix script
list_models.js                     # LM Studio model lister
reset-db.js                        # Database reset script
```

### Backend Key Modules

| Module | Purpose | Key Files |
|---|---|---|
| `admin/product` | Product CRUD + Excel import + stock | `product.controller.ts`, `product.service.ts` |
| `admin/order` | Order management + status flow | `admin-order.controller.ts`, `admin-order.service.ts` |
| `admin/dashboard` | Dashboard stats | `dashboard.controller.ts`, `dashboard.service.ts` |
| `auth` | JWT login, register, forgot password | `auth.service.ts`, `jwt.strategy.ts` |
| `ai` | AI chatbot with embedding search | `ai.service.ts`, `embedding.service.ts` |
| `ai/admin` | AI smart admin dashboard + analytics | `ai-admin.service.ts`, `ai-admin-analytics.service.ts`, `forecast/` |
| `ai/automation` | Auto restock, dead product, promotion engine | `auto-restock.service.ts`, `promotion-engine.service.ts` |
| `ai/autonomous` | Autonomous AI decision-making | `ai-autonomous.service.ts`, `ai-autonomous-scheduler.service.ts` |
| `ai/safety` | Circuit breaker, cooldown, risk scoring | `circuit-breaker.service.ts`, `risk-scoring.service.ts` |
| `ai/scheduler` | BullMQ + native schedulers | `bullmq-scheduler.provider.ts`, `scheduler.factory.ts` |
| `ai/rule-engine` | Rule registry + engine | `rule-engine.service.ts`, `rules.registry.ts` |
| `ai/health` | AI system health scoring | `health-score.service.ts` |
| `ai/customer-insights` | Customer behavior analysis | `customer-insights.service.ts` |
| `ai-failsafe` | AI fallback system | `failsafe.service.ts` |
| `ai-incident` | AI incident tracking | `ai-incident.service.ts` |
| `ai-action-log` | AI action audit log | `ai-action-log.service.ts` |
| `ai-monitoring` | AI monitoring endpoints | `ai-monitoring.controller.ts` |
| `ai-policies` | Automation policies | `automation-policies.service.ts` |
| `favorites` | User wishlist | `favorites.service.ts` |
| `inventory-transactions` | Inventory change log | `inventory-transaction.service.ts` |
| `pending-approvals` | AI autonomous action approvals | `pending-approval.service.ts` |
| `uploads` | File storage | `upload.controller.ts` |
| `events` | Socket.IO realtime | `events.gateway.ts` |
| `payment` | Sepay bank integration | `payment.controller.ts` |

---

## Admin Frontend — `market-admin/market-admin/`

```
app/
├── layout.tsx                    # Root layout with providers
├── page.tsx                      # Redirect to /admin
├── globals.css                   # Global styles + Tailwind
├── admin/
│   ├── layout.tsx                # Admin layout (sidebar + header)
│   ├── page.tsx                  # Admin dashboard (with AI insights)
│   ├── products/
│   │   ├── page.tsx              # Product list + card grid + CRUD modal
│   │   └── loading.tsx
│   ├── orders/
│   │   ├── page.tsx              # Order table + detail modal + status update
│   │   └── loading.tsx
│   ├── inventory/
│   │   ├── page.tsx              # Stock management table + inline edit
│   │   └── loading.tsx
│   ├── promotions/
│   │   └── page.tsx              # Promotion CRUD list
│   ├── users/
│   │   ├── page.tsx              # User list
│   │   └── loading.tsx
│   ├── settings/
│   │   └── page.tsx              # Admin settings
│   ├── ai-analytics/
│   │   └── page.tsx              # AI Analytics (Overview/Inventory/Customers/Prediction tabs)
│   ├── ai-chatbot/
│   │   └── page.tsx              # Admin AI chatbot with quick questions
│   ├── ai-actions/
│   │   ├── page.tsx              # AI Actions log
│   │   └── layout.tsx
│   └── ai-autonomous/
│       └── page.tsx              # AI Autonomous control panel
└── api/
    └── upload/
        └── route.ts              # Proxy to backend upload API

components/
├── ui/                           # shadcn/ui Component Library (~50 components)
│   ├── button.tsx
│   ├── input.tsx
│   ├── dialog.tsx
│   ├── select.tsx
│   ├── table.tsx
│   ├── badge.tsx
│   ├── card.tsx
│   ├── sheet.tsx
│   ├── drawer.tsx
│   ├── form.tsx
│   ├── accordion.tsx
│   ├── alert-dialog.tsx
│   ├── alert.tsx
│   ├── aspect-ratio.tsx
│   ├── avatar.tsx
│   ├── breadcrumb.tsx
│   ├── calendar.tsx
│   ├── carousel.tsx
│   ├── chart.tsx
│   ├── checkbox.tsx
│   ├── collapsible.tsx
│   ├── context-menu.tsx
│   ├── command.tsx
│   ├── dropdown-menu.tsx
│   ├── hover-card.tsx
│   ├── input-otp.tsx
│   ├── label.tsx
│   ├── menubar.tsx
│   ├── navigation-menu.tsx
│   ├── pagination.tsx
│   ├── popover.tsx
│   ├── progress.tsx
│   ├── radio-group.tsx
│   ├── resizable.tsx
│   ├── scroll-area.tsx
│   ├── separator.tsx
│   ├── skeleton.tsx
│   ├── slider.tsx
│   ├── sonner.tsx
│   ├── switch.tsx
│   ├── tabs.tsx
│   ├── textarea.tsx
│   ├── toast.tsx
│   ├── toaster.tsx
│   ├── toggle-group.tsx
│   ├── toggle.tsx
│   ├── tooltip.tsx
│   ├── sidebar.tsx               # Admin sidebar
│   ├── use-mobile.tsx
│   └── use-toast.ts
│
├── shared/                        # Shared Business Components
│   ├── pagination.tsx            # PaginationControls — reusable
│   ├── search-input.tsx          # SearchInput with debounce
│   ├── status-badge.tsx          # StockBadge, OrderStatusBadge, StatusBadge
│   ├── empty-state.tsx           # EmptyState — shown when list is empty
│   ├── confirm-dialog.tsx        # ConfirmDialog — delete confirmation
│   └── dashboard-card.tsx        # DashboardCard — stat cards
│
├── product-form.tsx              # Product create/edit form (full-screen modal, with AI assist)
├── promotion-form.tsx            # Promotion create/edit form
├── user-form.tsx                # User create/edit form
├── blog-form.tsx                # Blog form (legacy)
├── project-form.tsx             # Project form (legacy)
├── code-editor.tsx             # Code editor (legacy)
├── login-form.tsx              # Admin login form
├── admin-sidebar.tsx           # Admin sidebar navigation
├── auth-guard.tsx             # Auth guard HOC for protected routes
└── theme-provider.tsx          # Theme provider (next-themes)

lib/
├── api-services.ts              # All API service functions + TypeScript interfaces
├── axios.ts                     # Axios instance with request/response interceptors
├── auth.tsx                     # AuthContext provider (login, logout, user state)
├── socket.ts                    # Socket.IO client + useSocketClient hook
└── utils.ts                     # cn() utility (clsx + tailwind-merge)

constants/
├── lang/
│   ├── index.ts                 # Language system exports
│   ├── en.ts                    # English translations
│   └── vi.ts                    # Vietnamese translations
├── product-categories.ts         # 15 product categories constant
├── product-units.ts              # Product units constant
└── status.ts                    # Order status constants

hooks/
├── use-mobile.ts                # Mobile detection hook
└── use-toast.ts                 # Toast hook

styles/
└── globals.css                  # Global styles + Tailwind

scripts/
└── (build/generate scripts if any)

public/
└── (static assets)

.env                              # NEXT_PUBLIC_API_URL=http://10.15.77.137:5005
```

### Frontend Data Flow

```
User Action
    ↓
Component (page.tsx)
    ↓
API Service (lib/api-services.ts)
    ↓
Axios (lib/axios.ts) — auto-injects JWT token
    ↓
Backend API (http://10.15.77.137:5005)
    ↓
Response → Toast notification (via interceptors)
    ↓
State update → UI re-render
```

---

## Mobile App — `base-react-native/base-react-native/`

```
app/
├── _layout.tsx                   # Root layout with providers (QueryClient, Auth, Theme)
├── _auth.tsx                     # Auth layout (login/register screens)
├── auth.tsx                      # Auth entry screen
├── login.tsx                     # Login screen
├── register.tsx                  # Register screen
├── forgot-password.tsx           # Password reset screen
├── menu.tsx                      # Main menu / home screen
├── search.tsx                    # Search screen
├── modal.tsx                     # Modal overlay
├── checkout.tsx                  # Checkout screen
├── checkout-qr.tsx               # QR payment screen (Sepay)
├── account-profile.tsx           # User profile
├── account-address.tsx           # Address management
├── account-change-password.tsx    # Change password
├── favorites.tsx                 # Favorites/wishlist screen
├── orders/
│   └── [orderId].tsx             # Order detail screen
│
├── (tabs)/                       # Tab navigator
│   ├── _layout.tsx               # Tab layout
│   ├── index.tsx                 # Home tab (with banners, categories, products)
│   ├── chat.tsx                  # AI Chat tab
│   ├── order.tsx                 # Orders tab
│   ├── account.tsx               # Account tab
│   └── account.tsx               # Account tab (bottom navigation)
│
└── orders/
    └── [orderId].tsx             # Order detail

components/
├── external-link.tsx             # External link component
├── haptic-tab.tsx               # Haptic tab component
├── hello-wave.tsx               # Hello wave animation
├── parallax-scroll-view.tsx      # Parallax scroll view
├── themed-text.tsx               # Themed text
├── themed-view.tsx              # Themed view
└── ui/
    ├── EmptyState.tsx            # Empty state component
    ├── Skeleton.tsx              # Loading skeleton
    ├── Toast.tsx                 # Toast notification
    ├── collapsible.tsx           # Collapsible component
    ├── icon-symbol.tsx           # Icon symbols (iOS)
    └── icon-symbol.ios.tsx       # Icon symbols (iOS specific)

constants/
├── category.ts                   # 15 product categories (CATEGORIES array)
└── theme.ts                      # Theme colors and styles

elements/
├── index.ts
├── input/
│   ├── index.ts
│   ├── Input.tsx
│   ├── Textarera.tsx
│   └── items/
│       ├── index.ts
│       ├── input-error.tsx
│       └── input-label.tsx
└── icon/
    ├── index.ts
    ├── icon.tsx
    ├── icon.type.ts
    └── figma/
        ├── index.ts
        ├── cat-paw.tsx
        ├── circle-stack.tsx
        └── fillter.tsx

hooks/
├── use-color-scheme.ts           # Color scheme hook
├── use-color-scheme.web.ts       # Color scheme web hook
├── use-login.ts                 # Login hook
└── use-theme-color.ts           # Theme color hook

screens/                          # Screen components (organized subdirectories)
│   (see COMPONENT_MAP.md for full screen listing)

utils/                            # Utility functions

assets/
├── images/                       # App images (icons, logos, splash)
│   ├── icon.png
│   ├── favicon.png
│   ├── android-icon-*.png
│   └── partial-react-logo.png
└── photos/                       # App photos
    ├── banner1.jpg
    ├── banner2.jpg
    ├── banner3.jpg
    ├── banner4.png
    ├── logo.jpg
    └── QR.png

android/                          # Generated Android native project
app.json                          # Expo app config
```

### Mobile App Key Features

- User authentication (login, register, JWT)
- Product browsing with search + category filtering
- AI chatbot for product discovery (Google Gemini + React Native Voice)
- Cart management (add, update quantity, remove)
- Order creation + checkout with promotion codes
- Sepay QR payment
- Address management
- Favorites/wishlist
- Order history + detail
- Real-time order notifications via Socket.IO
- Toast notification system
- Skeleton loading states
- Empty state screens

---

## Data Flow Summary

```
┌─────────────────────────────────────────────────────────────┐
│  MOBILE APP (Expo)                                         │
│  Browse → Search/AI Chat → Favorites → Cart → Checkout → Order  │
└───────────────┬─────────────────────────────────────────────┘
                │ HTTP + Socket.IO
                ↓
┌─────────────────────────────────────────────────────────────┐
│  BACKEND (NestJS :5005)                                    │
│  Auth │ Products │ Cart │ Orders │ Promotions │ AI │ Payment │
│  Favorites │ Inventory │ AI Admin │ AI Automation │ AI Safety │
│  AI Autonomy │ AI Rule Engine │ Pending Approvals           │
└───────────────┬─────────────────────────────────────────────┘
                │ HTTP + Socket.IO
                ↓
┌─────────────────────────────────────────────────────────────┐
│  ADMIN PANEL (Next.js :3000)                               │
│  Dashboard │ Products │ Orders │ Inventory │ Users │ Settings│
│  AI Analytics │ AI Chatbot │ AI Actions │ AI Autonomous    │
└─────────────────────────────────────────────────────────────┘
                │
                ↓
          MongoDB
```

---

## Configuration Files

| File | Purpose |
|---|---|
| `market-be/.env` | MongoDB URI, JWT Secret, Sepay credentials, AI LM Studio config |
| `market-admin/.env` | `NEXT_PUBLIC_API_URL=http://10.15.77.137:5005` |
| `market-admin/next.config.mjs` | Next.js config |
| `market-be/nest-cli.json` | NestJS CLI config |
| `market-admin/tsconfig.json` | TypeScript config |
| `base-react-native/app.json` | Expo app config |
| `base-react-native/tsconfig.json` | TypeScript config |

---

## Category System

15 fixed categories in **kebab-case** (source of truth: `src/config/constants/category.ts`):

| Key | Label |
|---|---|
| `vegetable` | Rau, hoa, quả |
| `meat` | Thịt |
| `seafood` | Hải sản |
| `dry-food` | Đồ khô |
| `spice` | Gia vị |
| `beverage` | Đồ uống |
| `snack` | Bánh kẹo & Snack |
| `frozen-food` | Đồ đông lạnh |
| `instant-food` | Thực phẩm ăn liền |
| `dairy` | Sữa & sản phẩm từ sữa |
| `grain` | Gạo, ngũ cốc, mì |
| `houseware` | Đồ gia dụng |
| `personal-care` | Chăm sóc cá nhân |
| `cleaning` | Vệ sinh nhà cửa |
| `pet` | Đồ cho thú cưng |

---

## HOW TO CONTINUE PROJECT

> See `TASKS.md` for full workflow. Summary:
> 1. Read `AI_CONTEXT.md` → `TASKS.md` → `CURRENT_BUGS.md`
> 2. Check running services (backend port 5005, frontend port 3000, MongoDB, LM Studio)
> 3. Pick task from `IN_PROGRESS` or `NEXT` in TASKS.md
> 4. Update memory files after each change
