# Football Transfer System

Backend quản lý hồ sơ cầu thủ, nhu cầu CLB, shortlist và Matching Engine F/S/R. Dữ liệu nguồn hiện giới hạn ở 5 giải VĐQG, mùa 2025/2026; thiếu dữ liệu vẫn giữ `null`.

## Bắt đầu từ đâu?

- [API và hướng dẫn test](backend/docs/api/README.md): xác thực, payload và bàn giao FE.
- [ERD](backend/docs/erd.md): sơ đồ và ràng buộc database.
- [Công thức Matching V3 đang triển khai](backend/docs/data.md#v3-stage-3).
- [Phạm vi và mức đầy đủ của dữ liệu](backend/docs/data.md#overview).

## Git dùng chung cho BE và FE

Gốc Git nằm ở `football-ts/`, chứa cả `backend/` và `frontend/`. Chạy `git status`, `git commit` và `git push` từ thư mục này; vẫn chạy các lệnh npm của backend bên trong `backend/`.

```sh
# Trong football-ts:
git status
git push
```

## Chạy backend

Chạy các lệnh trong thư mục `backend`. Cần Node.js tương thích các dependency trong `package-lock.json`, PostgreSQL và `.env` có `DATABASE_URL`; `PORT` mặc định 3000. Máy mới tạo `.env` từ [mẫu cấu hình](backend/.env.example) rồi điền kết nối của mình. Không đưa `.env` lên Git.

Máy mới (đã cài PostgreSQL và tạo một database trống, ví dụ `football_transfer`):

```sh
cd backend
cp .env.example .env        # Windows: Copy-Item .env.example .env — rồi sửa DATABASE_URL
npm install                 # tự sinh Prisma Client
npm run db:setup            # tạo bảng + nạp dữ liệu thật từ backend/seed/
npm run dev
```

Kiểm tra: mở `http://localhost:3000/api/health`, phải thấy `"database":"up"`. FE báo "API disconnected" nghĩa là backend chưa chạy (xem lỗi ở terminal backend); báo database lỗi nghĩa là `DATABASE_URL` sai hoặc PostgreSQL chưa bật.

`db:setup` = `prisma migrate deploy` + `db:restore`. `db:restore` đọc `backend/seed/football_transfer.dump` bằng `pg_restore` (cần thư mục `bin` của PostgreSQL trong PATH; Windows: `$env:Path += ";C:\Program Files\PostgreSQL\18\bin"`). Database đã có dữ liệu thì lệnh từ chối; `npm run db:restore -- --force` sẽ **xóa toàn bộ** dữ liệu hiện có rồi nạp lại. Mỗi lần `npm run dev`/`npm start`, backend tự làm mới phạm vi dữ liệu chấn thương *suy luận* về hôm nay (Matching V3 yêu cầu xác minh đến ngày chạy); dữ liệu xác minh thật không bị đổi. Tài khoản đi kèm bản dump:

| Email | Mật khẩu | Vai trò |
|---|---|---|
| admin@football.local | Admin@12345 | ADMIN |
| scout@football.local | Scout@12345 | SCOUT |
| scout_demo@football.local | Scout@12345 | SCOUT |

Đây là mật khẩu demo công khai, không dùng cho môi trường thật. Muốn tự nhập lại dữ liệu từ nguồn, đọc [quy trình nhập](backend/docs/data.md#overview). Database trống thì tạo admin bằng `npm run admin:create`.

API mặc định tại `http://localhost:3000/api`. `GET /api/health` trả trạng thái API kèm `database: "up" | "down"`; trả 503 khi không kết nối được PostgreSQL. Backend chỉ phục vụ API; UI test `/login` đã gỡ. Thử bằng Postman/curl theo [hướng dẫn](backend/docs/api/README.md#testing); giao diện sản phẩm do FE phát triển riêng. Nếu cổng 3000 đang dùng cho ứng dụng khác, chạy `PORT=3001 npm run dev` và đặt base URL FE là `http://localhost:3001/api`.

```sh
npm run build
npm start
```

Build tự sinh lại Prisma Client theo `prisma/schema.prisma`, xóa bản `dist` cũ rồi biên dịch. Có thể xóa riêng bản build bằng `npm run clean`.

## Chạy và build FE để demo

Làm theo mục [Chạy backend](#chạy-backend) ở terminal thứ nhất (khuyến nghị `npm run db:restore` để có dữ liệu thật). Nếu thay vào đó muốn database demo tổng hợp nhỏ:

```powershell
cd backend
npm run admin:create
npm run demo:seed
npm run dev
```

`demo:seed` chỉ dành cho database demo: tạo 16 cầu thủ, 6 CLB, nhu cầu, shortlist và lịch sử giá với nhãn `DEMO_SEED` / `DEMO_SYNTHETIC_FIXTURE_V1`. Đây là dữ liệu tổng hợp để thử luồng API, không phải thống kê thật và không dùng để đánh giá tuyển trạch. Script tự bỏ qua nếu dữ liệu demo đã tồn tại.

Mở terminal thứ hai ở `frontend/`:

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Mở URL Vite in ra (mặc định `http://localhost:5173`), đăng nhập bằng tài khoản đã tạo trong backend. `frontend/.env` mặc định gọi `http://localhost:3000/api`; sửa `VITE_API_BASE_URL` nếu backend ở host/cổng khác. Để tạo tài khoản đầu tiên, dùng `npm run admin:create` trong `backend/`.

Build bản demo tĩnh:

```powershell
cd frontend
npm run build
npm run preview
```

Vite tạo bản build trong `frontend/dist/`; `npm run preview` phục vụ bản build local (mặc định cổng 4173). Build FE chỉ biên dịch giao diện, không cần truy cập database; các luồng đăng nhập, nhu cầu CLB và Matching cần backend cùng dữ liệu đã chuẩn bị.

## Cấu trúc

| Thư mục | Vai trò |
|---|---|
| `backend/src/` | API, nghiệp vụ, tính điểm và cấu hình |
| `backend/src/routes/` | 6 file: index, auth, catalog, scouting, admin và matching-v3; giữ phân quyền riêng cho từng tài nguyên |
| `backend/src/services/matching/` | Engine F/S/R, công thức, cấu hình, dữ liệu đầu vào và kết quả Matching |
| `backend/prisma/` | Schema và lịch sử migration cần giữ |
| `backend/scripts/` | Lệnh chung: tạo admin, seed dữ liệu demo và chạy test |
| `backend/scripts/data/` | 4 nhóm: transfermarkt/ (hồ sơ), stats/ (thống kê), estimation/ (ước tính), metrics/ (chỉ số V3) |
| `backend/scripts/matching/` | Cấu hình V3, ma trận, cache vai trò, OpenAPI và kiểm kê |
| `backend/tests/` | unit/ kiểm tra công thức và chuẩn bị dữ liệu; integration/ kiểm tra API/DB; helpers/ dùng chung |
| `backend/docs/` | API kèm hướng dẫn test, dữ liệu, ERD, OpenAPI và báo cáo V3 |
| `backend/data/` | Dữ liệu nguồn/cache/checkpoint và bản sao lưu cục bộ, đã ignore |
| `frontend/` | Giao diện scouting Vite + React, gọi API qua `VITE_API_BASE_URL` |

`node_modules/`, `dist/` và Prisma Client sinh trong `src/generated/prisma/` không đưa lên Git. `generated/prisma/` là đầu ra của generator, không chỉnh hoặc xóa lẻ file bên trong; dùng `npm run prisma:generate` để sinh lại sau khi đổi schema. Các thư mục `models/`, `internal/` và các entry point đều do Prisma quản lý. Dữ liệu PostgreSQL nằm ngoài mã nguồn; xóa cache tải về không đồng nghĩa xóa dữ liệu trong PostgreSQL, nhưng có thể làm mất khả năng nhập lại và đối chiếu nguồn. Giữ bản sao lưu trước khi dọn dữ liệu nguồn.

Trong `src/`, route khai báo đường dẫn API, controller kiểm tra request/quyền truy cập, service xử lý nghiệp vụ. Matching chỉ còn V3, các module nằm trực tiếp trong `services/matching/`, không còn lớp thư mục `v3/` lồng bên trong. `engine.ts` điều phối; `financial.ts`, `performance.ts`/`squad.service.ts`, `risk.ts` tính F/S/R; `config.ts` quản lý template và kiểm tra cấu hình. Danh sách shortlist và các mục cầu thủ dùng chung `shortlist.controller.ts` và `shortlist.service.ts`. Script lấy/nhập dữ liệu nằm trong bốn nhóm của `scripts/data/`, không trộn vào luồng request API. Các lệnh nhập dữ liệu và Matching V3 giữ tên npm hiện có; công cụ sửa mẫu, đổi phạm vi tám về năm giải, đổi vị trí hàng loạt và `verify:*` theo checkpoint cũ đã gỡ.

Chạy `npm run` trong backend để xem các lệnh còn hỗ trợ. `npm run matching:v3:matrix -- /path/to/weights.xlsx` tạo lại registry từ workbook đã duyệt; không cần chạy khi chỉ khởi động API. Các thao tác nhập/ước tính vẫn mặc định dry-run ở những lệnh có `--apply`, không tự ghi DB chỉ vì sắp xếp lại script.

Các API được mount tại `src/routes/index.ts`; Matching chỉ dùng `/api/matching/v3/*`. Các mục shortlist dùng `/api/shortlist-items`, alias cũ `/api/shortlists` đã gỡ. Engine V1 và UI test cũ đã gỡ. Ngoài README này, chỉ giữ ba file Markdown: `backend/docs/api/README.md` (API và test), `backend/docs/data.md` (dữ liệu và công thức) và `backend/docs/erd.md` (database).


## Bàn giao Matching V3

- [Thứ tự kết nối FE và payload](backend/docs/api/README.md#fe-handoff).
- [OpenAPI JSON để import Postman](backend/docs/api/matching-v3.openapi.json).
- Trong backend: `npm run test:unit` chạy nhanh công thức/chuẩn bị dữ liệu, không kết nối PostgreSQL. `npm run test:integration` kiểm tra API/DB; `npm test` chạy đủ 21 nhóm; `npm run test:matching-v3:all` chạy nhóm V3 gồm cả API. Các lệnh có integration cần `DATABASE_URL` trỏ database test riêng đã migrate, chưa tự tạo DB tạm. `npm run matching:v3:audit` kiểm kê dữ liệu local chỉ đọc.

Bốn giai đoạn kỹ thuật V3 đã có; dữ liệu ước tính vẫn được gắn nhãn. Lương/hợp đồng/chấn thương thiếu sẽ làm tổng chưa tính được, không tự thay bằng số giả. [Độ phủ và giới hạn kiểm chứng](backend/docs/data.md#v3-stage-4).
