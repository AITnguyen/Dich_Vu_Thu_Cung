# PetCare — Hệ thống Quản lý & Đặt lịch Dịch vụ Thú cưng

**Thông tin đồ án:** Niên luận cơ sở ngành  
**Sinh viên thực hiện:** Nguyễn Tuấn Anh — MSSV: `B2410705`  
**Trang chủ (Demo):** https://petcarevn.vercel.app/

---

## Giới thiệu

**PetCare** là ứng dụng web hỗ trợ đặt lịch dịch vụ chăm sóc và lưu trú cho thú cưng, đồng thời cung cấp trang quản trị cho cửa hàng quản lý dịch vụ, phòng lưu trú, thú nuôi và đơn đặt lịch.

### Chức năng chính

- **Khách hàng (Client):**
  - Xem trang chủ, thông tin giới thiệu (`/about`), danh sách dịch vụ (`/services`) và phòng lưu trú (`/rooms`).
  - Đăng ký, đăng nhập, xác thực OTP qua email (`/auth`) và tích hợp Keycloak.
  - Quản lý thông tin tài khoản cá nhân và hồ sơ thú cưng (`/user`).
  - Đặt lịch dịch vụ / phòng lưu trú và thanh toán trực tuyến qua SePay (`/booking`).
- **Quản trị viên (Admin — `/admin`):**
  - Đăng nhập hệ thống quản trị (`/admin/auth`).
  - Bảng điều khiển tổng quan (`/admin/dashboard`).
  - Quản lý dịch vụ (`/admin/services`), phòng lưu trú (`/admin/rooms`), thú nuôi (`/admin/pets`), đơn đặt lịch (`/admin/bookings`) và cài đặt hệ thống (`/admin/settings`).

---

## Công nghệ sử dụng

- **Backend:** Node.js, Express 5 (`express`), Pug (`pug`)
- **Giao diện:** Tailwind CSS v4 (`@tailwindcss/cli`, `tailwindcss`)
- **Cơ sở dữ liệu:**
  - **MySQL** (`mysql2`) — lưu trữ dữ liệu nghiệp vụ (tự động khởi tạo bảng khi chạy ứng dụng).
  - **MongoDB** (`mongoose`, `connect-mongo`) — lưu trữ dữ liệu phụ trợ và session store.
- **Xác thực & Bảo mật:** `express-session`, `keycloak-connect`, `helmet`, `express-rate-limit`, `nodemailer` (gửi OTP/email).
- **Lưu trữ & Thanh toán:** Cloudinary (`cloudinary`, `multer`), SePay (webhook IPN).
- **Triển khai:** Vercel (`vercel.json`).

---

## Cấu trúc thư mục

```text
Dich_Vu_Thu_Cung/
├── api/            # Entry point cho môi trường serverless (Vercel)
├── config/         # Cấu hình MySQL, MongoDB, Keycloak, hệ thống
├── controller/     # Xử lý logic cho các route client & admin
├── helper/         # Các hàm tiện ích dùng chung
├── middleware/     # Middleware xác thực, phân quyền, upload file
├── models/         # Khởi tạo bảng và truy vấn dữ liệu (MySQL / MongoDB)
├── public/         # Tài nguyên tĩnh (CSS, JS, hình ảnh)
├── routes/         # Định tuyến cho client và admin
├── server/         # Thành phần cấu hình phía server
├── views/          # Giao diện Pug (client & admin)
├── index.js        # Điểm khởi chạy chính của ứng dụng Express
├── package.json    # Khai báo thư viện và scripts
└── vercel.json     # Cấu hình build & rewrite trên Vercel
```

---

## Yêu cầu trước khi cài đặt

- **Node.js** (khuyến nghị phiên bản LTS 18 trở lên) và **npm**
- **MySQL Server** (đã tạo sẵn một database trống)
- **MongoDB** (cài đặt local hoặc dùng MongoDB Atlas)
- Tài khoản dịch vụ ngoài (cần thiết khi sử dụng đầy đủ tính năng):
  - **Cloudinary** (tải lên hình ảnh)
  - **Gmail / SMTP** (gửi email xác thực OTP)
  - **Keycloak** (nếu dùng đăng nhập SSO qua Keycloak)
  - **SePay** (nếu dùng thanh toán trực tuyến)

---

## Hướng dẫn cài đặt và chạy dự án

### 1. Clone mã nguồn

```bash
git clone https://github.com/AITnguyen/Dich_Vu_Thu_Cung.git
cd Dich_Vu_Thu_Cung
```

### 2. Cài đặt các gói phụ thuộc

```bash
npm install
```

### 3. Tạo cơ sở dữ liệu MySQL

Đăng nhập MySQL và tạo sẵn một database trống (các bảng và dữ liệu chức vụ mặc định sẽ được tự động tạo khi khởi chạy ứng dụng lần đầu):

```sql
CREATE DATABASE petcare CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 4. Cấu hình Keycloak (bắt buộc để đăng nhập Client & Admin)

1. Tạo một **Realm** mới (ví dụ: `petcare`).
2. Tạo một **Client** (ví dụ: `petcare-app`), bật các tùy chọn:
   - **Client authentication**
   - **Direct access grants**
   - **Service accounts roles**
3. Vào tab **Service accounts roles** của client vừa tạo, gán các quyền thuộc `realm-management`: `manage-users`, `view-users`, `view-realm`.
4. Tạo các **Realm roles**: `ADMIN`, `NHAN_VIEN`, và `KHACH_HANG` (khớp với giá trị khai báo trong `.env`).

### 5. Cấu hình biến môi trường

Tạo file `.env` tại thư mục gốc của dự án và điền các giá trị phù hợp:

```env
# Cấu hình chung
PORT=3000
NODE_ENV=development
APP_BASE_URL=http://localhost:3000
SESSION_SECRET=thay_bang_chuoi_bi_mat_cua_ban
COOKIE_SECRET=thay_bang_chuoi_bi_mat_cookie
OTP_SECRET=thay_bang_chuoi_bi_mat_otp

# Kết nối MongoDB (bắt buộc)
MONGODB=mongodb://127.0.0.1:27017/petcare

# Kết nối MySQL (bắt buộc - dùng bộ MYSQL_* hoặc HOST/USER/PASS/DATABASE/PORT_MYSQL)
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=mat_khau_mysql
MYSQL_DATABASE=petcare
MYSQL_SSL=false
MYSQL_SSL_REJECT_UNAUTHORIZED=true
# SKIP_DB_INIT=true   # Bật nếu muốn bỏ qua bước tự động tạo bảng khi khởi động

# Cloudinary (upload ảnh)
CLOUD_NAME=
CLOUD_KEY=
CLOUD_SECRET=

# Email (gửi OTP / thông báo)
MAIL_SERVICE=gmail
MAIL_USER=
MAIL_APP_PASSWORD=
MAIL_FROM=

# Keycloak (bắt buộc để đăng nhập Client & Admin)
KEYCLOAK_URL=http://localhost:8080
KEYCLOAK_REALM=petcare
KEYCLOAK_CLIENT_ID=petcare-app
KEYCLOAK_CLIENT_SECRET=
KEYCLOAK_ROLE_CUSTOMER=KHACH_HANG
KEYCLOAK_ROLE_ADMIN=ADMIN
KEYCLOAK_ROLE_STAFF=NHAN_VIEN

# Thanh toán SePay (tùy chọn)
SEPAY_MERCHANT_ID=
SEPAY_SECRET_KEY=
SEPAY_IPN_SECRET=
SEPAY_CHECKOUT_URL=
```

> **Lưu ý:** Để server khởi động được, bắt buộc phải có `SESSION_SECRET`, `MONGODB` và thông tin **MySQL**. Để đăng ký/đăng nhập (Client & Admin), cần cấu hình đầy đủ bộ biến **Keycloak**.

### 6. Build CSS (Tailwind CSS)

Biên dịch file CSS từ `./public/css/style.css` ra `./public/css/output.css`:

```bash
npm run build
```

*(Hoặc chạy `npm run dev` ở một terminal riêng nếu muốn tự động biên dịch lại CSS khi chỉnh sửa giao diện.)*

### 7. Khởi chạy ứng dụng

- **Chế độ phát triển (tự động reload với nodemon):**

```bash
npm start
```

- **Chế độ production:**

```bash
npm run start:prod
```

Sau khi khởi động thành công, terminal sẽ hiển thị `PetCare đang chạy tại cổng 3000`. Khi chạy lần đầu, hệ thống sẽ tự động tạo toàn bộ bảng MySQL và 2 chức vụ mặc định trong `CHUC_VU` (`Quản trị viên` - level `1`, `Nhân viên` - level `2`).

- Trang khách hàng: `http://localhost:3000`
- Trang đăng nhập quản trị: `http://localhost:3000/admin/auth/signin`

### 8. Tạo tài khoản Quản trị viên (Admin) đầu tiên

Sau khi ứng dụng đã khởi chạy lần đầu (đã có bảng `CHUC_VU` và `NHAN_VIEN` trong MySQL):

1. Trong **Keycloak**, tạo một user mới (`username` = email, điền `Email`, `First name`, `Last name`), bật **Email verified**, đặt mật khẩu ở tab **Credentials** (tắt **Temporary**), rồi vào tab **Role mapping** gán realm role **`ADMIN`**.
2. Sao chép **ID** (UUID) của user đó trên Keycloak, rồi chạy câu lệnh SQL sau trên MySQL:

```sql
INSERT INTO NHAN_VIEN (NV_HOTEN, NV_SDT, NV_EMAIL, NV_KEYCLOAK, CV_ID, NV_TRANGTHAI)
VALUES (
  'Quản trị viên',
  '0900000000',
  'admin@example.com',
  'ID_KEYCLOAK_CUA_BAN',
  (SELECT CV_ID FROM CHUC_VU WHERE CV_LEVEL = 1 LIMIT 1),
  'active'
);
```

*(Thay `admin@example.com` và `ID_KEYCLOAK_CUA_BAN` bằng đúng email và UUID user vừa tạo trên Keycloak. Sau đó đăng nhập tại `http://localhost:3000/admin/auth/signin`.)*

### 9. Thanh toán SePay (nếu sử dụng)

Cấu hình URL nhận IPN trên SePay trỏ về:

```text
https://<ten-mien-cong-khai>/booking/sepay/ipn
```

*(Khi test trên máy cá nhân có thể dùng `ngrok` để tạo tên miền công khai HTTPS và cập nhật `APP_BASE_URL` tương ứng.)*

---

## Các lệnh script có sẵn

| Lệnh | Mô tả |
| --- | --- |
| `npm run build` | Biên dịch Tailwind CSS ra `public/css/output.css` |
| `npm run dev` | Chạy Tailwind CSS ở chế độ `--watch` |
| `npm start` | Chạy server bằng `nodemon --inspect index.js` |
| `npm run start:prod` | Chạy server bằng `node index.js` |
