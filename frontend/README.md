# Touchline Frontend

Giao diện scouting kết nối backend Football Transfer System qua REST API.

## Chạy demo local

### 1. Khởi động backend

Mở terminal ở `backend/` và làm theo mục *Chạy backend* trong [README gốc](../README.md#chạy-backend):

```sh
npm install
npm run db:setup   # lần đầu: tạo bảng + nạp dữ liệu thật
npm run dev
```

Đăng nhập bằng `admin@football.local` / `Admin@12345` hoặc `scout@football.local` / `Scout@12345`.

### 2. Khởi động FE

Mở terminal thứ hai:

```sh
cd frontend
npm install
npm run dev
```

Mở URL Vite in ra, mặc định `http://localhost:5173`, rồi đăng nhập bằng tài khoản backend. Mặc định FE gọi `http://localhost:3000/api`, không cần `.env`. Chỉ khi backend dùng host/cổng khác mới tạo `frontend/.env` từ `.env.example` và sửa `VITE_API_BASE_URL`. Giữ cả hai terminal chạy trong lúc demo.

## Build và preview

```powershell
npm run build
npm run preview
```

Build tạo `frontend/dist/`; preview phục vụ bản build mặc định tại `http://localhost:4173`. Build không cần database, nhưng đăng nhập và các luồng dữ liệu yêu cầu backend đang chạy.

## Phạm vi hiện tại

- Đăng nhập/đăng xuất và hết hạn phiên qua `/auth/login`, `/auth/logout`.
- Dashboard đọc nhu cầu CLB, shortlist, danh sách CLB và template Matching V3.
- Tạo nhu cầu, tìm ứng viên theo mùa/vai trò/chiến lược/chế độ dữ liệu.
- Hiển thị riêng nhóm ranked, incomplete, excluded; mở đánh giá cầu thủ và lưu kết quả COMPLETE.
- Thêm cầu thủ vào shortlist, đọc danh sách theo dõi.

Giao diện không tự sinh dữ liệu; trạng thái API/database lấy từ `GET /health` và lỗi hiển thị theo phản hồi backend.
