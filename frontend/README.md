# Touchline Frontend

Giao diện scouting kết nối backend Football Transfer System qua REST API.

## Chạy demo local

### 1. Khởi động backend

Mở terminal ở `backend/`, cấu hình `.env` trỏ tới PostgreSQL local/test đã migrate và có tài khoản/dữ liệu demo, sau đó chạy:

```powershell
npm ci
npm run prisma:generate
npx prisma migrate deploy --config prisma7.config.ts
npm run admin:create
npm run demo:seed
npm run dev
```

Nếu đây là database mới, `npm run admin:create` tạo Admin đầu tiên; `npm run demo:seed` tạo dữ liệu tổng hợp có nhãn `DEMO_SEED` (16 cầu thủ, 6 CLB, nhu cầu và shortlist) để thử Matching V3. Không dùng dữ liệu này để đánh giá tuyển trạch thật.

### 2. Khởi động FE

Mở terminal thứ hai:

```sh
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Mở URL Vite in ra, mặc định `http://localhost:5173`, rồi đăng nhập bằng tài khoản backend. Mặc định FE gọi `http://localhost:3000/api`; đổi `VITE_API_BASE_URL` trong `frontend/.env` khi backend dùng host/cổng khác. Giữ cả hai terminal chạy trong lúc demo.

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
