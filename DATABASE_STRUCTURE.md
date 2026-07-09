# Database Structure — Chợ Nhà Mình

> MongoDB schemas with field definitions, relationships, validations, and enums.

---

## Connection

```javascript
MongoDB URI: mongodb://localhost:27017/market_db
ORM: Mongoose 8
Port: 5005
```

---

## Collections

---

### 1. Product

**File:** `src/schemas/product.schema.ts`

```javascript
{
  _id: ObjectId,
  name: String,          // required
  description: String,    // optional
  price: Number,         // required
  stock: Number,         // required, default: 0, min: 0
  category: String,       // English key, e.g. "vegetable", "meat"
  unit: String,          // Display unit: "kg", "cái", "gói"...
  images: [String],       // Filenames only (no http/https URLs)
  embedding: [Number],    // AI vector for semantic search
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes:**
- `name` (text search via regex)
- `category` (filtering)
- `stock` (inventory queries)

**Validations:**
- `price > 0`
- `stock >= 0`
- `category` must be one of: `vegetable`, `meat`, `seafood`, `dry_food`, `spices`, `beverage`, `snacks`, `frozen`, `instant`, `dairy`, `grain`, `household`, `personal_care`, `cleaning`, `pet`

**Important:** HTTP URLs in `images` array are stripped on create/update. Store filenames only.

---

### 2. User

**File:** `src/schemas/user.schema.ts`

```javascript
{
  _id: ObjectId,
  name: String,          // required
  email: String,         // required, unique
  password: String,      // required, bcrypt hashed
  phone: String,         // optional
  avatar: String,        // optional, URL
  role: String,          // enum: "admin" | "user", default: "user"
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes:**
- `email` (unique)

**Validations:**
- `email` must be unique
- `password` hashed with bcrypt (10 rounds)

---

### 3. Order

**File:** `src/schemas/order.schema.ts`

```javascript
{
  _id: ObjectId,
  userId: ObjectId,          // ref: User, required
  items: [{
    productId: ObjectId,      // ref: Product, required
    quantity: Number,         // required
    price: Number,            // price at time of order
    total: Number             // quantity * price
  }],
  promotionId: ObjectId,      // ref: Promotion, optional
  discountAmount: Number,     // default: 0
  subtotal: Number,          // required, sum of items totals
  total: Number,             // required, subtotal - discountAmount
  status: String,            // enum, default: "pending"
  address: String,           // required
  phone: String,             // required
  note: String,              // optional
  paymentMethod: String,     // enum: "COD" | "BANK_TRANSFER", default: "COD"
  paymentCode: String,       // VD: "ORDER_12345"
  payment: {
    status: String,          // "unpaid" | "paid", default: "unpaid"
    method: String,         // "COD" | "BANK_TRANSFER"
    paidAt: Date
  },
  sepayTransactionId: String, // Sepay transaction reference
  createdAt: Date,
  updatedAt: Date
}
```

**Status Enum:**
```
pending → paid → shipping → completed
  ↓
cancelled
```

**Payment Method Enum:**
```
COD            // Cash on delivery
BANK_TRANSFER  // Sepay bank transfer
```

**Indexes:**
- `userId` (user's orders)
- `status` (filter by status)
- `createdAt` (sorting)

**Relationships:**
- `items[].productId` → `Product._id`
- `userId` → `User._id`
- `promotionId` → `Promotion._id` (optional)

---

### 4. Cart

**File:** `src/schemas/cart.schema.ts`

```javascript
{
  _id: ObjectId,
  userId: ObjectId,          // ref: User, required, unique
  items: [{
    productId: ObjectId,     // ref: Product, required
    quantity: Number         // required
  }],
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes:**
- `userId` (unique — one cart per user)

**Note:** Each user has exactly one cart. Adding items updates the existing cart.

---

### 5. Promotion

**File:** `src/schemas/promotion.schema.ts`

```javascript
{
  _id: ObjectId,
  code: String,              // required, unique, e.g. "WELCOME10"
  discountType: String,      // enum: "percent" | "fixed", required
  discountValue: Number,     // required, e.g. 10 (means 10% or 10 VND)
  active: Boolean,           // default: true
  quantity: Number,          // default: 0, number of uses remaining
  startAt: Date,             // optional, promotion start date
  endAt: Date,              // optional, promotion end date
  userCondition: String,     // optional, display note for users
  adminCondition: String,    // optional, internal admin note
  minOrderAmount: Number,    // default: 0, minimum order to apply
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes:**
- `code` (unique)
- `active` (filter active promotions)

**Discount Calculation:**
```javascript
if (discountType === "percent") {
  discount = subtotal * (discountValue / 100)
} else {
  discount = discountValue
}
// Applied only if: subtotal >= minOrderAmount
```

**Example Promotions:**
```javascript
// 10% off, max 50,000đ, min order 100,000đ
{ code: "WELCOME10", discountType: "percent", discountValue: 10, minOrderAmount: 100000 }

// Fixed 20,000đ off
{ code: "GIAM20K", discountType: "fixed", discountValue: 20000, minOrderAmount: 0 }
```

---

### 6. OrderStatusLog

**File:** `src/schemas/order-status-log.schema.ts`

```javascript
{
  _id: ObjectId,
  orderId: ObjectId,         // ref: Order, required
  oldStatus: String,         // required
  newStatus: String,         // required
  updatedBy: ObjectId,       // ref: User (admin who made the change), required
  createdAt: Date,
  updatedAt: Date
}
```

**Purpose:** Audit trail for all order status changes. Created automatically when `OrderService.updateStatus()` is called.

---

## Relationships Diagram

```
User (1)
  ├── Cart (1) ─── CartItem (N) ─── Product
  ├── Order (N) ─── OrderItem (N) ─── Product
  │                  └─── Promotion (0..1)
  └── OrderStatusLog (N) ← Order

Product ─── embedding: [Number]  ←── Used for AI semantic search
```

---

## Category Reference

| Key (stored in DB) | Label (displayed in UI) |
|---|---|
| `vegetable` | Rau, hoa, quả |
| `meat` | Thịt |
| `seafood` | Hải sản |
| `dry_food` | Đồ khô |
| `spices` | Gia vị |
| `beverage` | Đồ uống |
| `snacks` | Bánh kẹo & Snack |
| `frozen` | Đồ đông lạnh |
| `instant` | Thực phẩm ăn liền |
| `dairy` | Sữa & sản phẩm từ sữa |
| `grain` | Gạo, ngũ cốc, mì |
| `household` | Đồ gia dụng |
| `personal_care` | Chăm sóc cá nhân |
| `cleaning` | Vệ sinh nhà cửa |
| `pet` | Đồ cho thú cưng |

**Source of truth:** `src/config/constants/category.ts`

---

## Seeded Admin Account

```javascript
email: admin@gmail.com
password: admin@gmail.com  // bcrypt hashed
role: admin
```

**Note:** Admin account is seeded on first run. Check `src/seeder/` module for details.

---

## Schema Design Notes

1. **Timestamps:** All schemas use `@Schema({ timestamps: true })` for automatic `createdAt`/`updatedAt`.

2. **ObjectId References:** Use `Types.ObjectId` from mongoose for all ref fields.

3. **Embedded Documents:** `OrderItem` and `CartItem` are embedded (not separate collections) since they are owned 1-to-1 by their parent order/cart.

4. **Price Snapshotting:** `items[].price` and `items[].total` are snapshot values captured at order time — not live references. This prevents price changes from affecting historical orders.

5. **Embedding Vector:** `Product.embedding` stores a float array. Length depends on embedding model dimension (typically 384 or 768). Regenerated on every product create/update/import.

6. **Stock Validation:** Stock is always validated >= 0 at the service layer. The `min: 0` on the schema is a defensive measure; primary validation happens in service methods.

---

# HOW TO CONTINUE PROJECT

> See `TASKS.md` for full workflow. Summary:
> 1. Read `AI_CONTEXT.md` → `TASKS.md` → `CURRENT_BUGS.md`
> 2. Check running services (backend port 5005, frontend port 3000, MongoDB, LM Studio)
> 3. Pick task from `IN_PROGRESS` or `NEXT` in TASKS.md
> 4. Update memory files after each change
