# 🛒 Chợ Nhà Mình (Cho Nha Minh)
### Hệ Thống Mua Sắm & Quản Lý Nông Sản Thông Minh Tích Hợp AI

> **Chợ Nhà Mình** là một hệ sinh thái thương mại điện tử chuyên biệt dành cho nông sản, thực phẩm tươi sống và hàng tiêu dùng gia đình. Hệ thống được tích hợp chatbot AI thông minh hỗ trợ tìm kiếm sản phẩm ngữ nghĩa, phân tích hành vi mua sắm cùng với hệ thống quản lý admin toàn diện và ứng dụng di động mượt mà cho khách hàng.

---

## 🏗️ Kiến Trúc Hệ Thống

Dự án là một Monorepo bao gồm 3 thành phần chính:

```
D:\DoAnNganh\
├── market-be/              # NestJS Backend API (Port 5005)
├── market-admin/           # Next.js Admin Panel (Port 3000)
└── base-react-native/       # Expo React Native App (Dành cho khách hàng)
```

Tài liệu bổ trợ phát triển trong thư mục gốc:
*   [AI_CONTEXT.md](file:///d:/DoAnNganh/AI_CONTEXT.md): Hệ thống bộ nhớ ngữ cảnh và quy tắc phát triển dành cho AI.
*   [PROJECT_STRUCTURE.md](file:///d:/DoAnNganh/PROJECT_STRUCTURE.md): Cấu trúc chi tiết tất cả các file và thư mục trong dự án.
*   [API_FLOW.md](file:///d:/DoAnNganh/API_FLOW.md): Danh sách và luồng gọi API giữa các dịch vụ.
*   [DATABASE_STRUCTURE.md](file:///d:/DoAnNganh/DATABASE_STRUCTURE.md): Chi tiết thiết kế các Collection trong MongoDB.
*   [TASKS.md](file:///d:/DoAnNganh/TASKS.md): Lịch trình, danh sách công việc đã làm và lộ trình tiếp theo.

---

## 🛠️ Công Nghệ Sử Dụng (Tech Stack)

### 1. Backend API (`market-be`)
*   **Framework:** NestJS 10 (TypeScript)
*   **Cơ sở dữ liệu:** MongoDB + Mongoose 8 (ODM)
*   **Xác thực:** JWT (Passport) + Bcrypt mã hóa mật khẩu
*   **Thời gian thực (Realtime):** Socket.IO (Thông báo đơn hàng, cập nhật kho)
*   **Tích hợp AI:** LM Studio (Local LLM `gemma-4-e2b`) + Similarity Search (Vector Embeddings)
*   **Thanh toán:** Tích hợp Webhook đồng bộ giao dịch ngân hàng qua cổng Sepay
*   **Các thư viện khác:** Multer (tải ảnh), ExcelJS (nhập danh sách sản phẩm từ file Excel), Nodemailer (SMTP gửi mail Gmail)

### 2. Web Admin (`market-admin`)
*   **Framework:** Next.js 15 (App Router, Tailwind CSS 4, Geist Font)
*   **UI Library:** shadcn/ui (Radix UI)
*   **Quản lý Form:** React Hook Form + Zod validation
*   **Kết nối API:** Axios + Socket.IO Client (nhận thông báo thời gian thực)
*   **Tính năng AI:** Tích hợp AI Chatbot tư vấn quản trị, AI gợi ý nhập kho, phân tích doanh thu & dự báo bán hàng

### 3. Mobile App (`base-react-native`)
*   **Framework:** Expo SDK 54 (React Native 0.81)
*   **Điều hướng (Navigation):** Expo Router + React Navigation 7
*   **Quản lý State & API:** TanStack Query + lưu trữ offline qua AsyncStorage
*   **Tính năng AI:** Trò chuyện tìm kiếm sản phẩm bằng giọng nói (React Native Voice) + Trợ lý tư vấn mua sắm
*   **Bản đồ & Định vị:** Expo Location + Geocoding lấy địa chỉ giao hàng
*   **Thanh toán:** Hiển thị mã QR động chuyển khoản ngân hàng qua Sepay

---

## 🚀 Hướng Dẫn Cài Đặt & Chạy Dự Án

### Yêu Cầu Hệ Thống (Prerequisites)
*   Đã cài đặt **Node.js** (Khuyên dùng v18 hoặc v20)
*   Đã cài đặt và khởi chạy **MongoDB** (chạy tại cổng mặc định `mongodb://localhost:27017`)
*   Đã cài đặt **LM Studio** (Nếu sử dụng chức năng AI Chatbot cục bộ)

---

### Bước 1: Khởi chạy Backend (`market-be`)

1.  Di chuyển vào thư mục backend:
    ```bash
    cd market-be/market-be
    ```
2.  Cài đặt các gói phụ thuộc:
    ```bash
    npm install
    ```
3.  Tạo file `.env` từ file mẫu:
    ```bash
    cp .env.example .env
    ```
    *Cấu hình lại các biến môi trường cần thiết trong file `.env` mới tạo (Xem thêm hướng dẫn thiết lập bảo mật).*
4.  Nạp dữ liệu mẫu ban đầu (Seeder sản phẩm, danh mục, tài khoản admin):
    ```bash
    npm run start -- src/seeder/seeder.service.ts
    # Hoặc chạy tập lệnh reset-db
    node reset-db.js
    ```
5.  Khởi chạy server ở chế độ phát triển:
    ```bash
    npm run start:dev
    ```
    *Server API sẽ chạy tại địa chỉ:* `http://localhost:5005`

---

### Bước 2: Khởi chạy Web Admin (`market-admin`)

1.  Di chuyển vào thư mục admin:
    ```bash
    cd market-admin/market-admin
    ```
2.  Cài đặt các gói phụ thuộc:
    ```bash
    npm install
    ```
3.  Tạo file `.env` cấu hình API:
    ```bash
    cp .env.example .env
    # Mặc định: NEXT_PUBLIC_API_URL=http://localhost:5005
    ```
4.  Khởi chạy trang quản trị ở chế độ phát triển:
    ```bash
    npm run dev
    ```
    *Trang quản trị sẽ chạy tại địa chỉ:* `http://localhost:3000` (đăng nhập bằng tài khoản admin mẫu `admin@gmail.com` / mật khẩu `admin@gmail.com`).

---

### Bước 3: Khởi chạy Mobile App (`base-react-native`)

1.  Di chuyển vào thư mục app:
    ```bash
    cd base-react-native/base-react-native
    ```
2.  Cài đặt các gói phụ thuộc:
    ```bash
    npm install
    ```
3.  Cấu hình IP máy tính chạy server backend tại file [config-api.ts](file:///d:/DoAnNganh/base-react-native/base-react-native/utils/api/config-api.ts#L11):
    ```typescript
    // Thay đổi địa chỉ IP phù hợp với mạng LAN hoặc Emulator của bạn
    export const BASE_URL_BE = "http://<IP-MAY-TINH-CUA-BAN>:5005";
    ```
4.  Khởi động ứng dụng Expo:
    ```bash
    npx expo start
    ```
    *Quét mã QR bằng ứng dụng Expo Go trên điện thoại (cùng mạng Wi-Fi) hoặc nhấn `a` để chạy trên máy ảo Android, `i` trên máy ảo iOS.*

---

## 🔒 Hướng Dẫn Cấu Hình Bảo Mật & Tích Hợp

Khi chuẩn bị đưa dự án lên môi trường thực tế, hãy lưu ý cấu hình các khóa bảo mật sau trong [market-be/market-be/.env](file:///d:/DoAnNganh/market-be/market-be/.env):

1.  **Thay đổi mật khẩu tài khoản Admin:** Thay đổi `ADMIN_EMAIL` và `ADMIN_PASSWORD` trong file `.env` trước khi chạy lệnh seed cơ sở dữ liệu.
2.  **Khóa mã hóa phiên làm việc JWT:** Thay đổi `JWT_SECRET=your_jwt_secret` bằng một chuỗi ký tự dài ngẫu nhiên và an toàn.
3.  **Xác thực hóa đơn thanh toán tự động (Sepay):**
    *   Khai báo `SEPAY_BANK_ID`, `SEPAY_ACCOUNT_NO`, và `SEPAY_ACCOUNT_NAME`.
    *   Điền khóa bí mật webhook tại `SEPAY_SECRET` để hệ thống tự động đối soát và kích hoạt trạng thái đơn hàng khi khách hàng chuyển khoản thành công.
4.  **Cấu hình Gửi Email Khôi phục Mật khẩu:** 
    *   Tính năng quên mật khẩu dùng dịch vụ SMTP Gmail. Bạn phải khai báo thêm 2 biến sau trong file `.env` để kích hoạt tính năng này:
        ```env
        MAIL_USER=email_cua_ban@gmail.com
        MAIL_PASS=mat_khau_ung_dung_gmail
        ```

---

## 🤖 Cấu Hình Trợ Lý Trí Tuệ Nhân Tạo (AI Assistant)

Hệ thống AI Chatbot và AI Analytics trong dự án được thiết kế để kết nối cục bộ với **LM Studio** giúp tiết kiệm chi phí API và bảo mật dữ liệu khách hàng.
*   **Phần mềm yêu cầu:** Tải và cài đặt [LM Studio](https://lmstudio.ai/).
*   **Model khuyến nghị:** Tải model `google/gemma-4-e2b` hoặc các model dạng GGUF tương đương.
*   **Cách chạy:** Mở tab **Local Server** trên LM Studio, chọn model đã tải, bật **Start Server** tại cổng `1234`.
*   **Cấu hình Backend:** Khai báo cấu hình kết nối trong `.env`:
    ```env
    AI_PROVIDER=lmstudio
    LMSTUDIO_BASE_URL=http://127.0.0.1:1234/v1
    LMSTUDIO_MODEL=google/gemma-4-e2b
    ```

---

## 📝 Bản quyền & Giấy phép
Dự án được xây dựng phục vụ cho mục đích Đồ Án Ngành. Nghiêm cấm sao chép hoặc thương mại hóa mã nguồn khi chưa được sự đồng ý của tác giả.
