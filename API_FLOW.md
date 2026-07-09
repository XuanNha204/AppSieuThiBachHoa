# API Flow — Chợ Nhà Mình

> Complete API documentation with request/response flows.

---

## Base URL

| Environment | URL |
|---|---|
| Backend API | `http://10.15.77.137:5005` |
| Swagger Docs | `http://10.15.77.137:5005/api/docs` |

---

## Authentication APIs

### POST `/auth/local/login`
**Purpose:** Admin/user login with email + password

**Request:**
```json
{
  "email": "admin@gmail.com",
  "password": "admin@gmail.com"
}
```

**Response (200):**
```json
{
  "user": {
    "_id": "...",
    "name": "Admin",
    "email": "admin@gmail.com",
    "role": "admin"
  },
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Response (401):**
```json
{
  "message": "Sai email hoặc mật khẩu"
}
```

**Frontend:** Token stored in `localStorage.admin_user`. Axios interceptor auto-attaches to all requests as `Authorization: Bearer {token}`.

---

### POST `/auth/register`
**Purpose:** User registration

**Request:**
```json
{
  "name": "Nguyen Van A",
  "email": "user@example.com",
  "password": "password123",
  "phone": "0901234567"
}
```

**Response (201):**
```json
{
  "user": { ... },
  "accessToken": "..."
}
```

---

### POST `/auth/forgot-password`
**Purpose:** Send new password via email

**Request:**
```json
{ "email": "user@example.com" }
```

**Response:**
```json
{
  "success": true,
  "message": "Mật khẩu mới đã được gửi về email của bạn"
}
```

**Requires:** `MAIL_USER` + `MAIL_PASS` env vars configured.

---

### POST `/auth/change-password`
**Purpose:** Change password while logged in

**Request:**
```json
{ "oldPassword": "...", "newPassword": "..." }
```

**Headers:** `Authorization: Bearer {token}`

---

## Product APIs (Admin)

### GET `/admin/products`
**Purpose:** List products with pagination + search

**Headers:** `Authorization: Bearer {token}` (admin only)

**Query params:**
| Param | Type | Default | Description |
|---|---|---|---|
| page | number | 1 | Page number |
| limit | number | 100 | Items per page |
| search | string | — | Search by product name (regex, case-insensitive) |

**Response (200):**
```json
{
  "data": [
    {
      "_id": "...",
      "name": "Rau muống",
      "price": 15000,
      "stock": 50,
      "category": "vegetable",
      "unit": "kg",
      "images": ["rau-muong-1234567890.jpg"],
      "description": "Rau tươi",
      "createdAt": "2026-05-01T00:00:00.000Z"
    }
  ],
  "total": 150,
  "page": 1,
  "totalPages": 2
}
```

---

### GET `/admin/products/:id`
**Purpose:** Get single product by ID

**Response (200):** Full product object

**Response (404):**
```json
{ "message": "Không tìm thấy sản phẩm" }
```

---

### POST `/admin/products`
**Purpose:** Create new product

**Headers:** `Authorization: Bearer {token}`

**Request:**
```json
{
  "name": "Thịt bò",
  "price": 120000,
  "stock": 20,
  "category": "meat",
  "unit": "kg",
  "description": "Thịt bò tươi",
  "images": ["thit-bo.jpg"]
}
```

**Validation:**
- `name`: required, min 2 chars
- `price`: required, > 0
- `stock`: optional, >= 0
- `category`: optional, must be valid enum
- `images`: URLs starting with `http://` or `https://` are stripped out

**Side effects:**
- Generates embedding vector via `EmbeddingService`
- Emits `productsUpdated` socket event

---

### PUT `/admin/products/:id`
**Purpose:** Update product

**Request:** Same as create (partial update)

**Side effects:**
- Regenerates embedding
- Emits `productsUpdated`

---

### DELETE `/admin/products/:id`
**Purpose:** Delete product

**Side effects:**
- Emits `productsUpdated`

---

### PATCH `/admin/products/:id/stock`
**Purpose:** Set absolute stock value

**Request:**
```json
{ "stock": 100 }
```

**Validation:** stock >= 0, must be finite number

---

### PATCH `/admin/products/:id/stock-adjust`
**Purpose:** Adjust stock by delta (+/-)

**Request:**
```json
{ "delta": 50 }   // add 50
{ "delta": -10 }  // subtract 10
```

**Validation:** delta != 0, must be finite

**Note:** Subtraction fails if `stock < |delta|` (returns 409 Conflict).

---

### POST `/admin/products/upload`
**Purpose:** Import products from Excel file

**Headers:** `Authorization: Bearer {token}`, `Content-Type: multipart/form-data`

**Body:** `file` — Excel `.xlsx` file

**Excel Format (columns):**
| Col 1 | Col 2 | Col 3 | Col 4 | Col 5 | Col 6 | Col 7 |
|---|---|---|---|---|---|---|
| name | unit | description | price | stock | category | images |

- Row 1 = header (skipped)
- Category accepts English key (`beverage`) or Vietnamese label (`Đồ uống`)
- Images: comma-separated URLs with `http://` or `https://`

**Response:**
```json
{
  "message": "Nhập dữ liệu hoàn tất. Thành công: 50/55",
  "successCount": 50,
  "totalRows": 55,
  "errors": [
    { "row": 12, "error": "Giá phải lớn hơn 0" }
  ]
}
```

**Logic:** If product with same name exists → update; otherwise → create new.

---

## Order APIs (Admin)

### GET `/admin/orders`
**Purpose:** List orders with pagination

**Headers:** `Authorization: Bearer {token}`

**Query params:**
| Param | Type | Description |
|---|---|---|
| page | number | Page number |
| limit | number | Items per page |
| search | string | Search by user/order info |

**Response (200):**
```json
{
  "data": [
    {
      "_id": "...",
      "userId": { "_id": "...", "name": "Nguyen Van A", "email": "..." },
      "items": [
        { "productId": { "_id": "...", "name": "Rau muống" }, "quantity": 2, "price": 15000, "total": 30000 }
      ],
      "subtotal": 30000,
      "discountAmount": 0,
      "total": 30000,
      "status": "pending",
      "paymentMethod": "COD",
      "address": "123 Đường ABC, TP.HCM",
      "phone": "0901234567",
      "createdAt": "..."
    }
  ],
  "total": 25,
  "page": 1,
  "totalPages": 3
}
```

---

### GET `/admin/orders/:id`
**Purpose:** Get order detail

**Response:** Full order object with populated `userId` and `items[].productId`

---

### PATCH `/admin/orders/:id/status`
**Purpose:** Update order status

**Request:**
```json
{ "status": "paid" }
```

**Valid statuses:** `pending` | `paid` | `shipping` | `completed` | `cancelled`

**Side effects:**
- Creates `OrderStatusLog` entry
- Emits `order_paid` if status changed to `paid`
- Adjusts product stock (decreases on order, restores on cancel)

---

## Promotion APIs (Admin)

### GET `/admin/promotions`
**Purpose:** List promotions

**Query params:** `page`, `limit`, `search`

---

### GET `/admin/promotions/:id`
**Purpose:** Get single promotion

---

### POST `/admin/promotions`
**Purpose:** Create promotion

**Request:**
```json
{
  "code": "WELCOME10",
  "discountType": "percent",
  "discountValue": 10,
  "quantity": 100,
  "startAt": "2026-05-01T00:00:00.000Z",
  "endAt": "2026-06-01T00:00:00.000Z",
  "minOrderAmount": 50000,
  "userCondition": "Áp dụng cho đơn từ 50,000đ"
}
```

---

### PUT `/admin/promotions/:id`
**Purpose:** Update promotion

---

### DELETE `/admin/promotions/:id`
**Purpose:** Delete promotion

---

## User APIs (Admin)

### GET `/admin/users`
**Purpose:** List all users (admin + regular users)

**Headers:** `Authorization: Bearer {token}`

---

### GET `/admin/users/:id`
**Purpose:** Get single user

---

### POST `/admin/users`
**Purpose:** Create user (admin creates user account)

---

### PUT `/admin/users/:id`
**Purpose:** Update user

---

### DELETE `/admin/users/:id`
**Purpose:** Delete user

---

## Upload APIs

### POST `/upload`
**Purpose:** Upload single file

**Headers:** `Content-Type: multipart/form-data`

**Body:** `file` — image file (jpg, png, webp, etc.)

**Storage:** `./uploads/` directory on server with random filename

**Response:**
```json
{
  "filename": "rau-muong-1746634200000-1234567890.jpg",
  "originalname": "rau-muong.jpg",
  "path": "rau-muong-1746634200000-1234567890.jpg"
}
```

**Note:** `path` is just the filename. Frontend must resolve via `getImageUrl()`.

---

## AI Chat APIs

### POST `/ai/chat`
**Purpose:** AI-powered product chat

**Headers:** `Authorization: Bearer {token}` (optional — mobile app uses this)

**Request:**
```json
{
  "message": "Có thịt bò gì ngon không?"
}
```

**Response:**
```json
{
  "reply": "Dạ, bên em có Thịt bò Mỹ giá 350,000đ/kg (còn hàng) ạ. Anh/chị có muốn đặt không? 😊",
  "products": [
    {
      "_id": "...",
      "name": "Thịt bò Mỹ",
      "price": 350000,
      "stock": 15,
      "unit": "kg",
      "category": "meat",
      "images": ["..."],
      "lowStock": false,
      "outOfStock": false
    }
  ]
}
```

**Search Strategy:**
1. Token-based keyword matching
2. Cosine similarity on embedding vectors (threshold: 0.4)
3. Intent detection (greeting, price_inquiry, stock_inquiry, meal_suggestion, etc.)

**AI Backend:** LM Studio at `http://127.0.0.1:1234/v1`

**Fallback:** If AI fails, returns template-based reply.

---

### GET `/ai/suggestions`
**Purpose:** Get quick suggestion prompts

**Response:**
```json
["Đồ uống có gì?", "Thịt có những loại nào?", "Gợi ý bữa tối cho 3 người", "Có rau củ gì tươi không?"]
```

---

## Address APIs

### GET `/address`
### POST `/address`
### PUT `/address/:id`
### DELETE `/address/:id`

**Purpose:** User address CRUD

**Headers:** `Authorization: Bearer {token}`

---

## Payment APIs

### POST `/payment/create`
**Purpose:** Create Sepay bank transfer payment

**Headers:** `Authorization: Bearer {token}`

**Request:**
```json
{
  "orderId": "...",
  "amount": 350000
}
```

**Response:** QR code URL or payment link

---

## Socket.IO Events

### Server → Client Events

| Event | Payload | Trigger |
|---|---|---|
| `productsUpdated` | — | Any product create/update/delete |
| `order_paid` | `Order` object | Order status changed to `paid` |
| `new_order` | `Order` object | New order created |

### Client → Server

No specific client → server events currently defined.

---

## Error Handling Flow

```
Frontend sends request
        ↓
    Axios Interceptor
        ↓
Backend validates JWT → 401 if invalid
        ↓
Guard checks role → 403 if not admin
        ↓
Controller validates DTO → 400 if invalid
        ↓
Service throws exception → NestJS maps to HTTP status
        ↓
Axios Response Interceptor catches error
        ↓
Toast notification displayed
        ↓
401 → redirect to /admin
```

---

## API Dependencies

```
Admin Product Create
    → EmbeddingService.generateEmbedding()
        → LM Studio API (http://127.0.0.1:1234/v1)
    → EventsGateway.emitProductUpdate()
        → Socket.IO broadcast

Admin Order Status Update
    → OrderService.updateStatus()
        → Stock deduction (ProductService.decreaseStockAtomic)
        → OrderStatusLog creation
    → EventsGateway.emitOrderPaid()
        → Socket.IO broadcast

Excel Import
    → ExcelJS workbook parsing
    → Category mapping (CATEGORY_LABELS_TO_VALUES)
    → Product upsert (findOne → update or create)
    → Embedding generation per product
    → EventsGateway.emitProductUpdate()
```

---

# HOW TO CONTINUE PROJECT

> See `TASKS.md` for full workflow. Summary:
> 1. Read `AI_CONTEXT.md` → `TASKS.md` → `CURRENT_BUGS.md`
> 2. Check running services (backend port 5005, frontend port 3000, MongoDB, LM Studio)
> 3. Pick task from `IN_PROGRESS` or `NEXT` in TASKS.md
> 4. Update memory files after each change
