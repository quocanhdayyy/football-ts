# Football Transfer System

Hệ thống hỗ trợ tuyển trạch: quản lý hồ sơ cầu thủ, nhu cầu CLB, shortlist và Matching Engine chấm điểm F/S/R (Tài chính / Chuyên môn / Rủi ro). Dữ liệu gồm 2.686 cầu thủ của 5 giải VĐQG châu Âu, mùa 2025/2026.

- `backend/`: API Node.js + Express + Prisma, dùng PostgreSQL.
- `frontend/`: giao diện React (Vite).

---

## Hướng dẫn chạy trên máy mới

Làm lần lượt từ bước 1 đến bước 6. Lần sau chỉ cần làm [mục "Những lần chạy sau"](#những-lần-chạy-sau).

### Bước 1. Cài phần mềm cần có

| Phần mềm | Ghi chú |
|---|---|
| [Node.js](https://nodejs.org) 22 LTS | Kiểm tra: `node -v` |
| [PostgreSQL](https://www.postgresql.org/download/) 16 trở lên | Khi cài, **ghi nhớ mật khẩu** đặt cho user `postgres` |
| [Git](https://git-scm.com) | Để tải code |

### Bước 2. Tải code

```sh
git clone https://github.com/quocanhdayyy/football-ts.git
cd football-ts
```

Đã clone từ trước thì chỉ cần `git pull` trong thư mục `football-ts`.

### Bước 3. Tạo database trống

Code trên Git **đã chứa sẵn dữ liệu** (file `backend/seed/football_transfer.dump`), nhưng PostgreSQL trên máy bạn cần có một database trống để nạp vào.

Cách dễ nhất: mở **pgAdmin** (cài kèm PostgreSQL) → chuột phải *Databases* → *Create* → *Database...* → đặt tên `football_transfer` → *Save*.

Hoặc dùng dòng lệnh:

```sh
psql -U postgres -c "CREATE DATABASE football_transfer;"
```

### Bước 4. Khai báo kết nối database

Tạo file `backend/.env` từ file mẫu:

```sh
cd backend
cp .env.example .env              # macOS / Linux
Copy-Item .env.example .env       # Windows PowerShell
```

Mở `backend/.env` và sửa dòng `DATABASE_URL`. Thay `MAT_KHAU` bằng mật khẩu `postgres` đã đặt ở bước 1:

```env
DATABASE_URL="postgresql://postgres:MAT_KHAU@localhost:5432/football_transfer?schema=public"
PORT=3000
```

> Nếu mật khẩu có ký tự đặc biệt như `@ # / :`, hãy đổi chúng sang dạng mã hóa URL (ví dụ `@` thành `%40`).

### Bước 5. Cài đặt và nạp dữ liệu cho backend (chỉ làm lần đầu)

Vẫn đứng trong thư mục `backend/`:

```sh
npm install
npm run db:setup
```

- `npm install`: cài thư viện và tự sinh Prisma Client.
- `npm run db:setup`: tạo bảng, rồi nạp toàn bộ dữ liệu (2.686 cầu thủ, 96 CLB, thống kê, lịch sử giá, nhu cầu CLB, shortlist).

Nếu thấy dòng `Đã nạp dữ liệu mẫu...` là thành công.

**Windows:** nếu báo không tìm thấy `pg_restore`, thêm thư mục PostgreSQL vào PATH rồi chạy lại `npm run db:setup` (đổi `18` theo phiên bản đã cài):

```powershell
$env:Path += ";C:\Program Files\PostgreSQL\18\bin"
```

### Bước 6. Chạy backend và frontend

Mở **hai terminal**, giữ cả hai chạy trong lúc dùng.

**Terminal 1 – backend:**

```sh
cd backend
npm run dev
```

Kiểm tra: mở <http://localhost:3000/api/health>, phải thấy `"database":"up"`.

**Terminal 2 – frontend:**

```sh
cd frontend
npm install
npm run dev
```

Mở <http://localhost:5173> và đăng nhập:

| Email | Mật khẩu | Vai trò |
|---|---|---|
| admin@football.local | Admin@12345 | ADMIN – xem và quản lý toàn bộ |
| scout@football.local | Scout@12345 | SCOUT – chủ 5 nhu cầu CLB có sẵn (Arsenal, Bayern, Köln, Gladbach) |

Muốn thử Matching thì đăng nhập bằng tài khoản **scout**, vì các nhu cầu CLB có sẵn thuộc về tài khoản này. Đây là mật khẩu demo công khai, không dùng cho môi trường thật.

---

## Những lần chạy sau

```sh
git pull                  # lấy code mới (nếu có)
cd backend && npm install && npm run dev      # terminal 1
cd frontend && npm install && npm run dev     # terminal 2
```

Không cần chạy lại `db:setup`. Chỉ chạy lại khi muốn đưa database về đúng bản dữ liệu gốc: `npm run db:restore -- --force`. Lệnh này **xóa toàn bộ dữ liệu hiện có** trong database rồi nạp lại.

## Gặp lỗi?

| Hiện tượng | Nguyên nhân và cách xử lý |
|---|---|
| Frontend báo **API disconnected** | Backend chưa chạy hoặc đã dừng. Xem lỗi ở terminal 1 và chạy lại `npm run dev` trong `backend/`. |
| Frontend báo lỗi database, hoặc `/api/health` trả `"database":"down"` | Sai `DATABASE_URL` trong `backend/.env` (mật khẩu, tên database) hoặc PostgreSQL chưa bật. |
| `Thiếu DATABASE_URL` | Chưa tạo file `backend/.env` (bước 4). |
| `Cannot find module '../generated/prisma/client'` | Chạy `npm install` trong `backend/`. |
| `db:restore` báo **Database đã có dữ liệu** | Database đã nạp rồi, chỉ cần `npm run dev`. Muốn nạp lại từ đầu: `npm run db:restore -- --force`. |
| Không tìm thấy `pg_restore` | Thêm thư mục `bin` của PostgreSQL vào PATH (xem bước 5). |
| `npm ci` báo thiếu `package-lock.json` | Đang đứng sai thư mục: phải `cd backend` hoặc `cd frontend` trước. |
| Cổng 3000 đã bị dùng | Chạy backend bằng `PORT=3001 npm run dev` (Windows PowerShell: `$env:PORT=3001; npm run dev`), tạo `frontend/.env` với `VITE_API_BASE_URL=http://localhost:3001/api`. |
| Matching không có cầu thủ nào được xếp hạng | Khởi động lại backend bằng `npm run dev`; mỗi lần khởi động, backend tự cập nhật mốc dữ liệu chấn thương suy luận về ngày hiện tại. |

**Lưu ý:** mỗi máy có database riêng. Dữ liệu sửa trên máy này không tự xuất hiện trên máy khác; muốn dùng chung thì cần đưa database lên một máy chủ PostgreSQL chung.

---

## Dành cho nhóm phát triển

### Tài liệu

- [API và hướng dẫn test](backend/docs/api/README.md): xác thực, payload và bàn giao FE.
- [ERD](backend/docs/erd.md): sơ đồ và ràng buộc database.
- [Công thức Matching V3](backend/docs/data.md#v3-stage-3).
- [Phạm vi và mức đầy đủ của dữ liệu](backend/docs/data.md#overview).
- [Dữ liệu suy luận INFERRED_V1 cho điểm F và R](backend/docs/data.md#inferred).

### Git

Gốc Git là thư mục `football-ts/`, chứa cả `backend/` và `frontend/`. Chạy `git status`, `git commit`, `git push` ở thư mục gốc; chạy lệnh npm bên trong `backend/` hoặc `frontend/`. Không đưa `.env` lên Git.

### Dữ liệu

- `npm run db:setup` = `prisma migrate deploy` + `npm run db:restore`.
- File dump chỉ chứa dữ liệu (không chứa cấu trúc bảng); cấu trúc bảng do migration tạo.
- Mỗi lần `npm run dev` / `npm start`, backend chạy `data:refresh-coverage`: Matching V3 yêu cầu dữ liệu chấn thương được xác minh đến ngày chạy, nên các dòng *suy luận* (`INFERRED_V1`, `DEMO_SEED`) được dời mốc về hôm nay. Dữ liệu xác minh thật không bị đổi. Nếu bước này lỗi (ví dụ chưa bật PostgreSQL) thì chỉ cảnh báo, server vẫn khởi động.
- Database trống, không muốn nạp dump: tạo admin bằng `npm run admin:create`; `npm run demo:seed` tạo một bộ nhỏ dữ liệu tổng hợp có nhãn `DEMO_SEED` (không phải thống kê thật).
- Tự nhập lại dữ liệu từ nguồn: đọc [quy trình nhập](backend/docs/data.md#overview).

### Build

```sh
cd backend && npm run build && npm start        # API tại http://localhost:3000/api
cd frontend && npm run build && npm run preview # FE tại http://localhost:4173
```

Build backend tự sinh lại Prisma Client, xóa `dist` cũ rồi biên dịch. Build FE chỉ biên dịch giao diện, không cần database.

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
