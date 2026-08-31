# XuanNha Xanh

Hệ thống thương mại điện tử thực phẩm gồm ứng dụng di động cho khách hàng, trang quản trị web và backend NestJS. Dự án hỗ trợ mua hàng, thanh toán QR, cập nhật thời gian thực, xác thực Google/Facebook, giao diện Việt–Anh, AI shopping agent và đề xuất sản phẩm theo từng tài khoản.

## Thành phần hệ thống

| Thành phần | Công nghệ chính | Thư mục | Địa chỉ mặc định |
| --- | --- | --- | --- |
| Backend API | NestJS 10, MongoDB, Mongoose, Socket.IO | `market-be/market-be` | `http://localhost:5005` |
| Web Admin | Next.js 15, React 19, Tailwind CSS, Radix UI | `market-admin/market-admin` | `http://localhost:3000` |
| Mobile App | Expo SDK 54, React Native 0.81, Expo Router | `base-react-native/base-react-native` | Expo development server |

```mermaid
flowchart LR
    Mobile[Mobile App<br/>Expo / React Native]
    Admin[Web Admin<br/>Next.js]
    API[Backend API<br/>NestJS :5005]
    DB[(MongoDB)]
    AI[AI Providers<br/>B.AI / NVIDIA / OpenRouter]
    Payment[SePay]
    Mail[SMTP Gmail]

    Mobile <-->|REST + JWT + Socket.IO| API
    Admin <-->|REST + JWT + Socket.IO| API
    API <--> DB
    API --> AI
    API <--> Payment
    API --> Mail
```

## Tính năng chính

### Ứng dụng khách hàng

- Đăng ký và đăng nhập bằng email, Google hoặc Facebook.
- Kiểm tra email trùng không phân biệt chữ hoa/thường; số điện thoại đăng ký phải đủ 10 chữ số.
- Tiếng Việt là ngôn ngữ mặc định, có thể chuyển sang tiếng Anh từ màn hình đăng nhập hoặc trang tài khoản.
- Xem sản phẩm theo danh mục, tìm kiếm bằng văn bản hoặc giọng nói.
- Yêu thích sản phẩm tại Trang chủ, Danh mục, Tìm kiếm và trang Yêu thích.
- Giỏ hàng: thêm, tăng/giảm số lượng, xóa từng món hoặc xóa toàn bộ.
- Đặt hàng, áp dụng khuyến mãi, quản lý địa chỉ và theo dõi trạng thái đơn.
- Thanh toán COD hoặc chuyển khoản bằng mã VietQR/SePay.
- Nhận cập nhật tồn kho, đơn hàng và thanh toán qua Socket.IO.

### AI chatbot và shopping agent

- Chat tư vấn và tìm kiếm sản phẩm theo ngữ nghĩa.
- Nhận yêu cầu theo ngân sách, ví dụ: “Tôi có 400.000đ, hãy chọn nguyên liệu cho bữa tối”.
- Agent lập kế hoạch từ sản phẩm còn hàng, kiểm tra tổng tiền và tự thêm sản phẩm vào giỏ.
- Quyền của agent bị giới hạn ở `add_to_cart_only`: không được tạo đơn hoặc tự thanh toán.
- Tự chuyển model khi hết quota, rate limit, timeout, model không khả dụng hoặc lỗi máy chủ.
- Tự chuyển tiếp sang nhà cung cấp AI khác nếu toàn bộ model của nhà cung cấp hiện tại đều lỗi.

### Đề xuất cá nhân hóa

Sản phẩm và danh mục được xếp hạng riêng cho từng tài khoản dựa trên:

- 50% tần suất mua theo danh mục.
- 24% tần suất mua lại sản phẩm.
- 20% tín hiệu yêu thích sản phẩm và danh mục.
- 5% lượt mua phổ biến toàn hệ thống trong 180 ngày gần nhất.
- 1% độ mới của sản phẩm.

Chỉ các đơn `paid`, `shipping`, `completed` hoặc đơn `pending` đã xác nhận thanh toán mới được tính. Sản phẩm hết hàng không được đưa vào danh sách đề xuất. Tài khoản mới chưa có lịch sử sẽ dùng độ phổ biến toàn hệ thống làm phương án mặc định.

### Trang quản trị

- Dashboard doanh thu, đơn hàng, khách hàng và sản phẩm.
- Quản lý sản phẩm, danh mục, hình ảnh, tồn kho và nhập dữ liệu Excel.
- Quản lý đơn hàng, trạng thái thanh toán và lịch sử thay đổi.
- Quản lý người dùng và chương trình khuyến mãi.
- AI chatbot dành cho quản trị viên.
- AI Analytics cho doanh thu, tồn kho, khách hàng và dự báo.
- Cập nhật dữ liệu thời gian thực qua Socket.IO.

## Yêu cầu môi trường

- Node.js 20 trở lên.
- npm 10 trở lên.
- MongoDB chạy local hoặc MongoDB Atlas.
- Android Studio nếu chạy máy ảo/build Android.
- Xcode nếu build iOS (chỉ trên macOS).
- Điện thoại và máy phát triển cùng mạng Wi-Fi nếu chạy ứng dụng trên thiết bị thật qua LAN.

Các tích hợp AI, OAuth, SMTP và SePay là tùy chọn khi phát triển từng phần, nhưng phải có thông tin cấu hình hợp lệ để sử dụng đầy đủ tính năng tương ứng.

## Khởi động nhanh

### 1. Backend

Mở PowerShell tại thư mục gốc dự án:

```powershell
cd market-be\market-be
npm install
Copy-Item .env.example .env
```

Mở `.env` và tối thiểu cấu hình:

```env
MONGO_URI=mongodb://localhost:27017/market_db
PORT=5005
JWT_SECRET=thay_bang_chuoi_bi_mat_dai_va_ngau_nhien
```

Khởi động backend:

```powershell
npm run start:dev
```

Backend lắng nghe trên mọi card mạng tại `0.0.0.0:5005`. Seeder được gọi khi ứng dụng khởi động và chỉ bổ sung dữ liệu cần thiết theo logic hiện có.

Kiểm tra:

- API: `http://localhost:5005`
- Swagger: `http://localhost:5005/api-docs`

### 2. Web Admin

Mở terminal thứ hai:

```powershell
cd market-admin\market-admin
npm install
```

Tạo file `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5005
```

Khởi động:

```powershell
npm run dev
```

Truy cập `http://localhost:3000`. Tài khoản quản trị được tạo từ `ADMIN_EMAIL`, `ADMIN_NAME` và `ADMIN_PASSWORD` trong `.env` của backend. Hãy đổi thông tin mặc định trước khi triển khai.

### 3. Mobile App

Mở terminal thứ ba:

```powershell
cd base-react-native\base-react-native
npm install
Copy-Item .env.example .env
```

Cấu hình địa chỉ backend trong `utils/api/config-api.ts`:

```ts
export const BASE_URL_BE = "http://<DIA_CHI_BACKEND>:5005";
```

Chọn địa chỉ phù hợp:

| Môi trường chạy app | Địa chỉ backend |
| --- | --- |
| Android Emulator | `http://10.0.2.2:5005` |
| iOS Simulator | `http://localhost:5005` |
| Thiết bị thật cùng Wi-Fi | `http://<IPv4-của-máy-tính>:5005` |
| Backend HTTPS công khai | URL HTTPS của backend/tunnel |

Khởi động Expo:

```powershell
npx expo start --lan --clear
```

Với OAuth native hoặc module native, nên dùng development build:

```powershell
npx expo run:android
```

## Cấu hình backend

File mẫu đầy đủ nằm tại `market-be/market-be/.env.example`.

### Cấu hình cơ bản

| Biến | Mục đích |
| --- | --- |
| `MONGO_URI` | Chuỗi kết nối MongoDB |
| `PORT` | Cổng backend, mặc định `5005` |
| `JWT_SECRET` | Khóa ký JWT |
| `ADMIN_EMAIL` | Email tài khoản quản trị được seed |
| `ADMIN_NAME` | Tên tài khoản quản trị |
| `ADMIN_PASSWORD` | Mật khẩu quản trị ban đầu |
| `MAIL_USER` | Tài khoản Gmail gửi email khôi phục mật khẩu |
| `MAIL_PASS` | Google App Password, không dùng mật khẩu Gmail thông thường |

### Google và Facebook

Backend:

```env
GOOGLE_CLIENT_IDS=android-client-id,ios-client-id,web-client-id
FACEBOOK_APP_ID=
FACEBOOK_APP_SECRET=
FACEBOOK_GRAPH_VERSION=v26.0
```

Mobile:

```env
EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=
EXPO_PUBLIC_FACEBOOK_APP_ID=
```

Không đặt Google client secret hoặc `FACEBOOK_APP_SECRET` trong ứng dụng mobile. Backend luôn xác minh token xã hội trước khi cấp JWT. Hướng dẫn chi tiết nằm trong [`SOCIAL_AUTH_SETUP.txt`](./SOCIAL_AUTH_SETUP.txt).

### SePay và VietQR

```env
SEPAY_BANK_ID=mb
SEPAY_ACCOUNT_NO=
SEPAY_ACCOUNT_NAME=
SEPAY_SECRET=
```

`SEPAY_SECRET` dùng để xác thực webhook thanh toán. Không bật sandbox webhook hoặc công khai secret trong môi trường production.

## Cấu hình AI

Tất cả API key AI chỉ được lưu ở backend. Thứ tự provider mặc định:

```text
B.AI → NVIDIA NIM → OpenRouter
```

Nếu một provider không có key, gateway bỏ qua provider đó và tiếp tục với provider đã cấu hình.

### B.AI — ưu tiên đầu tiên

```env
BAI_BASE_URL=https://api.b.ai/v1
BAI_API_KEY=
BAI_MODELS=deepseek-v4-flash,deepseek-v4-flash-vision-exp,hy3,mimo-v2.5
BAI_TIMEOUT_MS=60000
BAI_MODEL_COOLDOWN_MS=300000
```

`BAI_API_KEY` được để trống trong file mẫu. Nếu B.AI thay đổi model slug, chỉ cần cập nhật `BAI_MODELS`, không phải sửa mã nguồn.

### NVIDIA NIM

```env
AI_PROVIDER=nvidia-nim
AI_BASE_URL=https://integrate.api.nvidia.com/v1
AI_API_KEY=
AI_MODELS=deepseek-ai/deepseek-v4-flash-0731,moonshotai/kimi-k3,deepseek-ai/deepseek-v4-pro-0813,nvidia/nemotron-3.5-lightning-30b-a3b,meta/muse-glimmer-30b,nvidia/nemotron-3-ultra-550b-a55b
AI_THINKING=false
AI_TIMEOUT_MS=60000
AI_MODEL_COOLDOWN_MS=300000
```

Có thể tạo key NVIDIA tại [build.nvidia.com/models](https://build.nvidia.com/models).

### OpenRouter

```env
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
OPENROUTER_API_KEY=
OPENROUTER_MODELS=openrouter/free
OPENROUTER_TIMEOUT_MS=60000
OPENROUTER_MODEL_COOLDOWN_MS=300000
OPENROUTER_SITE_URL=
OPENROUTER_APP_NAME=XuanNha Xanh
```

Có thể thay `openrouter/free` bằng một hoặc nhiều model ID, phân cách bằng dấu phẩy.

### Thay đổi thứ tự provider

```env
AI_PROVIDER_ORDER=bai,nvidia-nim,openrouter
```

Mỗi provider thử các model theo đúng thứ tự trong biến `*_MODELS`. Model lỗi tạm thời được đưa vào cooldown trước khi thử lại.

## Socket.IO và chạy qua mạng LAN

Mobile và Admin dùng cùng URL backend cho cả REST API và Socket.IO. Nếu REST trên máy tính hoạt động nhưng app báo `websocket error`, kiểm tra theo thứ tự:

1. Không dùng `localhost` trên điện thoại thật; dùng IPv4 của máy đang chạy backend.
2. Đảm bảo điện thoại và máy tính cùng Wi-Fi, không bật client isolation hoặc VPN khác mạng.
3. Mở `http://<IPv4-máy-tính>:5005` bằng trình duyệt trên điện thoại. Nếu không truy cập được, lỗi nằm ở mạng hoặc firewall, chưa phải Socket.IO.
4. Cho phép Node.js hoặc TCP port `5005` qua Windows Defender Firewall cho mạng Private.
5. Kiểm tra `BASE_URL_BE` trong `base-react-native/base-react-native/utils/api/config-api.ts`.
6. Khởi động lại Expo bằng `npx expo start --lan --clear` sau khi đổi IP.
7. Kiểm tra backend hiển thị log `Server listening on 0.0.0.0:5005`.

Android đã bật `usesCleartextTraffic` cho môi trường phát triển HTTP. Khi triển khai thật, nên dùng HTTPS/WSS.

## Cấu trúc thư mục

```text
XuanNhaXanhMobiApp/
├── market-be/
│   └── market-be/                 # NestJS API, MongoDB, AI, Socket.IO
├── market-admin/
│   └── market-admin/              # Next.js Admin
├── base-react-native/
│   └── base-react-native/         # Expo mobile app
├── README.md
├── SOCIAL_AUTH_SETUP.txt
├── API_FLOW.md
├── DATABASE_STRUCTURE.md
└── PROJECT_STRUCTURE.md
```

Các thư mục backend quan trọng:

| Thư mục | Vai trò |
| --- | --- |
| `src/auth` | Đăng nhập local, Google, Facebook và JWT |
| `src/users` | Hồ sơ, sản phẩm, giỏ hàng và đơn hàng khách hàng |
| `src/favorites` | Yêu thích và đề xuất cá nhân hóa |
| `src/ai` | Chatbot, shopping agent, analytics và AI providers |
| `src/payment` | QR và webhook thanh toán |
| `src/events` | Socket.IO gateway |
| `src/admin` | API quản trị sản phẩm, đơn, người dùng, tồn kho |
| `src/schemas` | Mongoose schemas và indexes |

## API và định dạng phản hồi

Swagger cung cấp danh sách endpoint tại `/api-docs`. Các response thông thường được backend chuẩn hóa:

```json
{
  "success": true,
  "data": {}
}
```

Các nhóm route chính:

- `/auth`: đăng ký, đăng nhập, OAuth và quên mật khẩu.
- `/users`: hồ sơ, sản phẩm, giỏ hàng, đơn hàng và khuyến mãi.
- `/favorites`: yêu thích và đề xuất cá nhân hóa.
- `/ai`: chatbot và shopping agent.
- `/payment`: QR, trạng thái và webhook thanh toán.
- `/admin`: dashboard và nghiệp vụ quản trị.

## Kiểm tra mã nguồn

Backend:

```powershell
cd market-be\market-be
npm run build
npm test -- --runInBand
npm run lint
```

Mobile:

```powershell
cd base-react-native\base-react-native
npx tsc --noEmit
npm run lint
npx expo export --platform android
```

Admin:

```powershell
cd market-admin\market-admin
npm run build
```

## Bảo mật khi triển khai

- Không commit `.env`, API key, JWT secret, mật khẩu SMTP hoặc secret webhook.
- Thay `JWT_SECRET` và tài khoản admin mặc định trước khi đưa hệ thống lên Internet.
- Chỉ đặt OAuth client ID công khai ở mobile; mọi client secret phải nằm ở backend.
- Dùng HTTPS/WSS cho backend production.
- Giới hạn CORS theo domain thực tế thay vì cho phép toàn bộ origin.
- Tắt hoặc bảo vệ các endpoint sandbox/debug trước khi phát hành.
- Theo dõi quota AI và log failover để phát hiện provider/model không còn hoạt động.

## Tài liệu bổ sung

- [`SOCIAL_AUTH_SETUP.txt`](./SOCIAL_AUTH_SETUP.txt): thiết lập Google và Facebook.
- [`API_FLOW.md`](./API_FLOW.md): luồng API giữa các thành phần.
- [`DATABASE_STRUCTURE.md`](./DATABASE_STRUCTURE.md): cấu trúc MongoDB.
- [`PROJECT_STRUCTURE.md`](./PROJECT_STRUCTURE.md): bản đồ mã nguồn chi tiết.
- [`COMPONENT_MAP.md`](./COMPONENT_MAP.md): danh sách màn hình và component.
- [`DEMO_STARTUP.md`](./DEMO_STARTUP.md): quy trình khởi động demo qua LAN.

## Trạng thái kiểm thử gần nhất

- Backend build thành công.
- Backend: 42/42 unit tests đạt.
- Mobile TypeScript và ESLint đạt.
- Android Metro bundle thành công.
