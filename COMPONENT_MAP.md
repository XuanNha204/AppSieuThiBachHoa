# Component Map — Chợ Nhà Mình

> Frontend component inventory with location and dependencies.

---

## Admin Panel Components

### Layout Components

| Component | File | Purpose | Dependencies |
|---|---|---|---|
| AdminLayout | `app/admin/layout.tsx` | Root layout with sidebar | `AdminSidebar`, `AuthGuard` |
| AdminSidebar | `components/admin-sidebar.tsx` | Left navigation sidebar | Radix `*` components |
| ThemeProvider | `components/theme-provider.tsx` | Next-themes provider | `next-themes` |

---

### Page Components

| Component | File | Key Sub-components | State Management |
|---|---|---|---|
| ProductsPage | `app/admin/products/page.tsx` | `ProductCard`, `ProductForm`, `ConfirmDialog`, `EmptyState`, `SearchInput`, `PaginationControls` | `useState`, `useCallback` |
| OrdersPage | `app/admin/orders/page.tsx` | `OrderDetailModal`, `OrderStatusBadge`, `EmptyState`, `SearchInput`, `Table` | `useState`, `useCallback` |
| InventoryPage | `app/admin/inventory/page.tsx` | `StockBadge`, `EmptyState`, `SearchInput`, `Table` | `useState`, `useCallback` |
| PromotionsPage | `app/admin/promotions/page.tsx` | `PromotionForm`, `EmptyState` | `useState` |
| UsersPage | `app/admin/users/page.tsx` | `UserForm`, `EmptyState` | `useState` |
| SettingsPage | `app/admin/settings/page.tsx` | — | `useState` |

---

### Form Components

| Component | File | Props | Description |
|---|---|---|---|
| ProductForm | `components/product-form.tsx` | `product?: Product`, `onSubmit`, `onCancel` | Full-screen modal for create/edit. Uploads images, validates fields. |
| PromotionForm | `components/promotion-form.tsx` | `promotion?: Promotion`, `onSubmit`, `onCancel` | Promotion create/edit modal |
| UserForm | `components/user-form.tsx` | `user?: User`, `onSubmit`, `onCancel` | User create/edit modal |
| LoginForm | `components/login-form.tsx` | `onSuccess` | Admin login form |

---

### Shared / Reusable Components

| Component | File | Used In | Description |
|---|---|---|---|
| PaginationControls | `components/shared/pagination.tsx` | ProductsPage, OrdersPage, InventoryPage | Page navigation controls |
| SearchInput | `components/shared/search-input.tsx` | ProductsPage, OrdersPage, InventoryPage | Debounced search input |
| StockBadge | `components/shared/status-badge.tsx` | ProductsPage, InventoryPage | Shows "Hết hàng" / "Sắp hết" / "Còn hàng" |
| OrderStatusBadge | `components/shared/status-badge.tsx` | OrdersPage | Shows order status with color |
| StatusBadge | `components/shared/status-badge.tsx` | General use | Generic status badge |
| EmptyState | `components/shared/empty-state.tsx` | All list pages | Empty state with icon + action |
| ConfirmDialog | `components/shared/confirm-dialog.tsx` | ProductsPage, OrdersPage | Delete confirmation modal |
| DashboardCard | `components/shared/dashboard-card.tsx` | SettingsPage | Stat card |
| AuthGuard | `components/auth-guard.tsx` | AdminLayout | Redirects if not logged in |

---

### Inline Components (defined inside page files)

| Component | File | Type | Description |
|---|---|---|---|
| ProductCard | `app/admin/products/page.tsx` | `memo()` component | Grid card showing product image, name, price, stock badge, edit/delete buttons |
| OrderDetailModal | `app/admin/orders/page.tsx` | inside `OrdersPage` | Dialog showing order items, status timeline, status selector |
| StockBadge | `app/admin/inventory/page.tsx` | local function | Badge variant for inventory table |
| OrderStatusIcon | `app/admin/orders/page.tsx` | local function | Lucide icon per status |

---

## UI Component Library (shadcn/ui)

Located at `components/ui/`. ~50 components from Radix UI + Tailwind.

| Component | File | Used By |
|---|---|---|
| Button | `button.tsx` | All pages |
| Input | `input.tsx` | Forms, search |
| Card | `card.tsx`, `card-content.tsx`, `card-header.tsx`, `card-title.tsx`, `card-description.tsx` | Product cards, forms |
| Dialog | `dialog.tsx`, `dialog-content.tsx`, `dialog-header.tsx`, `dialog-title.tsx` | Modals |
| Select | `select.tsx`, `select-content.tsx`, `select-item.tsx`, `select-trigger.tsx`, `select-value.tsx` | Dropdowns |
| Table | `table.tsx`, `table-body.tsx`, `table-head.tsx`, `table-header.tsx`, `table-row.tsx`, `table-cell.tsx` | Orders, Inventory |
| Badge | `badge.tsx` | Category tags, stock status |
| Skeleton | `skeleton.tsx` | Loading states |
| Separator | `separator.tsx` | Form sections |
| Toast | `toast.tsx`, `toaster.tsx` | Notifications |
| Sonner | `sonner.tsx` | Toast alternative |
| Textarea | `textarea.tsx` | Product description |
| Label | `label.tsx` | Form labels |
| Alert | `alert.tsx` | Error displays |
| Progress | `progress.tsx` | Upload progress |
| Accordion | `accordion.tsx` | Optional |
| AlertDialog | `alert-dialog.tsx` | Confirmations |
| AspectRatio | `aspect-ratio.tsx` | Image containers |
| Avatar | `avatar.tsx` | User avatars |
| Breadcrumb | `breadcrumb.tsx` | Navigation |
| Calendar | `calendar.tsx` | Date picking |
| Carousel | `carousel.tsx` | Image sliders |
| Chart | `chart.tsx` | Analytics |
| Checkbox | `checkbox.tsx` | Form inputs |
| Collapsible | `collapsible.tsx` | Accordion-like |
| ContextMenu | `context-menu.tsx` | Right-click menus |
| DropdownMenu | `dropdown-menu.tsx` | Dropdown buttons |
| HoverCard | `hover-card.tsx` | Hover popups |
| InputOtp | `input-otp.tsx` | OTP input |
| Menubar | `menubar.tsx` | Menu bar |
| NavigationMenu | `navigation-menu.tsx` | Navigation |
| Popover | `popover.tsx` | Popover |
| RadioGroup | `radio-group.tsx` | Radio buttons |
| Resizable | `resizable.tsx` | Resizable panels |
| ScrollArea | `scroll-area.tsx` | Scrollable areas |
| Sheet | `sheet.tsx` | Side panels |
| Slider | `slider.tsx` | Range slider |
| Switch | `switch.tsx` | Toggle |
| Tabs | `tabs.tsx` | Tab panels |
| Toggle | `toggle.tsx` | Toggle button |
| ToggleGroup | `toggle-group.tsx` | Button group |
| Tooltip | `tooltip.tsx` | Hover tooltips |
| useMobile | `use-mobile.tsx` | Mobile detection hook |
| useToast | `use-toast.ts` | Toast hook |

---

## Library / Hook Components

| Component | File | Type | Description |
|---|---|---|---|
| AuthProvider | `lib/auth.tsx` | Context Provider | Auth state, login/logout, localStorage |
| useAuth | `lib/auth.tsx` | Hook | Access auth context |
| apiClient | `lib/axios.ts` | Axios wrapper | HTTP methods + interceptors |
| getSocket | `lib/socket.ts` | Function | Get/create Socket.IO singleton |
| useSocketClient | `lib/socket.ts` | Hook | Subscribe to socket events |
| cn | `lib/utils.ts` | Utility | clsx + tailwind-merge |
| getImageUrl | `lib/api-services.ts` | Utility | Resolve image filename to full URL |
| isValidImageUrl | `lib/api-services.ts` | Utility | Check if URL is valid http(s) |

---

## React Native Mobile App Components

_(Mobile app components still need to be fully mapped. Add entries as implementation progresses.)_

### App Screens (Expo Router)

| Screen | File | Description |
|---|---|---|
| AuthLayout | `app/_auth.tsx` | Auth screens layout |
| Login | `app/login.tsx` | Login screen |
| Register | `app/register.tsx` | Register screen |
| ForgotPassword | `app/forgot-password.tsx` | Password reset |
| Menu | `app/menu.tsx` | Main menu |
| Search | `app/search.tsx` | Search screen |
| Checkout | `app/checkout.tsx` | Checkout screen |
| CheckoutQR | `app/checkout-qr.tsx` | Sepay QR payment |
| AccountProfile | `app/account-profile.tsx` | User profile |
| AccountAddress | `app/account-address.tsx` | Address management |
| AccountChangePassword | `app/account-change-password.tsx` | Change password |
| Orders | `app/orders/index.tsx` | Order history |

### Tab Screens

| Screen | File | Description |
|---|---|---|
| Home | `app/(tabs)/index.tsx` | Home tab |
| SearchTab | `app/(tabs)/search.tsx` | Search tab |
| CartTab | `app/(tabs)/cart.tsx` | Cart tab |
| AccountTab | `app/(tabs)/account.tsx` | Account tab |

---

## Component Dependency Tree

```
ProductsPage
├── SearchInput (shared)
├── PaginationControls (shared)
├── ProductCard (memo, inline)
│   ├── StockBadge (shared)
│   └── img → getImageUrl()
├── ProductForm (modal)
│   ├── uploadService.uploadFile()
│   ├── getImageUrl()
│   └── Image preview grid
├── ConfirmDialog (shared)
└── useSocketClient
    └── socket → productsUpdated event

OrdersPage
├── SearchInput (shared)
├── PaginationControls (shared)
├── Table
├── OrderDetailModal (inline)
│   ├── ORDER_STATUSES timeline
│   └── Select → updateStatus
├── OrderStatusBadge (shared)
└── useSocketClient
    └── socket → new_order, order_paid events

InventoryPage
├── SearchInput (shared)
├── PaginationControls (shared)
├── Table
├── StockBadge (local function)
└── Input → productService.setStock()

AuthProvider (root context)
├── useAuth hook
└── localStorage.admin_user

AdminLayout
├── AdminSidebar
├── AuthGuard
└── children (page content)
```

---

# HOW TO CONTINUE PROJECT

> See `TASKS.md` for full workflow. Summary:
> 1. Read `AI_CONTEXT.md` → `TASKS.md` → `CURRENT_BUGS.md`
> 2. Check running services (backend port 5005, frontend port 3000, MongoDB, LM Studio)
> 3. Pick task from `IN_PROGRESS` or `NEXT` in TASKS.md
> 4. Update memory files after each change
