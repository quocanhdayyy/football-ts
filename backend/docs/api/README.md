# API backend

Chọn mục để đọc đúng phần cần dùng:

- [Xác thực và phân quyền](#access)
- [API quản lý thực thể](#entities)
- [Matching V3 — F/S/R, xếp hạng và lịch sử](#matching-v3)
- [Bàn giao FE, OpenAPI và thứ tự gọi](#fe-handoff)
- [Chạy thử và kiểm thử](#testing)

## Access

Xác thực và phân quyền.

Đăng nhập bằng `POST /api/auth/login` với `{ "email": "...", "password": "..." }`.
Gửi `Authorization: Bearer <accessToken>` cho mọi API dữ liệu. Token có hiệu lực 8 giờ.
`GET /api/auth/me` trả tài khoản; `POST /api/auth/logout` hủy token.
`GET /api/health`, đăng nhập và đăng ký không cần token.

Đăng ký công khai bằng `POST /api/auth/register` với `{ "username": "...", "email": "...", "password": "..." }`: username 3–50 ký tự (chữ không dấu, số, `_`, lưu chữ thường), email ≤ 100 ký tự, mật khẩu 8–128 ký tự. Tài khoản mới **luôn là SCOUT**; gửi thêm `role` hoặc trường lạ trả 400. Thành công trả 201 cùng phiên giống đăng nhập (`accessToken`, `expiresAt`, `user`) nên FE không cần gọi login lại. Trùng username/email trả 409. Giới hạn 10 lần/giờ/IP, đếm riêng với đăng nhập; vượt trả 429 kèm `Retry-After`. Quyền ADMIN chỉ do Admin cấp qua `/api/users`.

| Nhóm API | SCOUT | ADMIN |
| --- | --- | --- |
| clubs, players, contracts, player-stats, injury-history | Chỉ GET | CRUD |
| users | Không truy cập; dùng auth/me xem mình | CRUD |
| club-requirements, shortlist-lists, shortlist-items | CRUD dữ liệu của mình | CRUD tất cả |

POST nhu cầu và Shortlist tự lấy chủ sở hữu từ token, kể cả khi Admin tạo mới.
**Không gửi `userId` trong body**. Nếu gửi, API trả 400.
PATCH không đổi chủ sở hữu. API danh sách của Scout chỉ trả dữ liệu của Scout đó.
ID cá nhân của người khác trả 404 để không tiết lộ sự tồn tại của dữ liệu.
401 = thiếu/sai token; 403 = không có quyền; 404 = không tìm thấy bản ghi trong phạm vi được phép.

API `/api/player-stats/:id` dùng **ID thống kê**, trả `playerId` và `playerName` để nhận diện cầu thủ. Thống kê quan sát giữ nguyên; `estimate` chứa ước tính cơ bản cũ và `metrics` chứa [đầu vào V3](../data.md#v3-metrics). Mỗi `metrics.values.<chỉ_số>` có `value`, `unit`, `status`, `basis` và căn cứ. `metrics.stale=true` khi hồ sơ/thống kê nền thay đổi; cần chạy lại bước chuẩn bị trước khi dùng. Sửa thống kê qua API xóa cả hai bộ suy luận cũ. Engine V3 dùng metrics còn hợp lệ theo chế độ dữ liệu đã chọn.

API danh sách `/api/player-stats` giữ dữ liệu cơ bản và `estimate`; phần `metrics` chỉ trả trong API chi tiết để tránh tải bằng chứng của toàn bộ cầu thủ cùng lúc.

V3 có namespace riêng `/api/matching/v3`; template hiện trả `implementationStage:4`, `scoringAvailable:true`, `roleScoringAvailable:true`. [Hợp đồng V3](#matching-v3) bên dưới. Admin có thể nhập `positionMinutes` kèm `positionMinutesSource` qua CRUD thống kê, và `bodyRegion` qua `/api/injury-history`. Chỉ sửa phút theo vị trí không xóa metrics; sửa thống kê nền sẽ xóa bộ suy luận. Engine V1 đã được gỡ; endpoint Matching duy nhất là `/api/matching/v3/*`. URL cũ trả 404.

### Admin đầu tiên

Trong thư mục backend chạy `npm run admin:create`, nhập username, email và mật khẩu.
Mật khẩu không hiển thị trên Terminal. Lệnh chỉ tạo Admin đầu tiên và không sửa tài khoản có sẵn.
Sau đó Admin có thể tạo tài khoản khác qua POST /api/users.

### Bảo vệ tài khoản quản trị

PATCH `/api/users/:id` và DELETE `/api/users/:id` trả HTTP 409 nếu thao tác xóa/hạ quyền Admin cuối cùng. Admin cũng không được tự xóa hoặc tự hạ quyền ngay cả khi còn admin khác. Sửa username/email/password của chính mình và gửi role ADMIN để giữ nguyên quyền vẫn được phép.

Các thao tác ghi qua API quản lý user lấy khóa transaction chung trong PostgreSQL, sau đó đọc lại role của người thao tác và đếm admin trên dữ liệu vừa commit. Hai admin đồng thời hạ quyền/xóa nhau không thể cùng làm mất quyền quản trị: sau thao tác đầu, người đã bị hạ quyền hoặc xóa sẽ bị từ chối với 403 khi request đang chờ tiếp tục. Đây là kiểm tra quyền trong transaction, ngoài middleware xác thực.

Bootstrap `npm run admin:create` vẫn tạo admin đầu tiên khi chưa có admin. Các lỗi 404 (không có user), 409 (email/username trùng hoặc user còn được tham chiếu) giữ nguyên. Response không trả passwordHash.


### Ví dụ body mới

POST /api/club-requirements:
```json
{"clubId":1,"position":"CM","minAge":18,"maxAge":25,"budget":"30000000","salaryLimit":"2000000","priority":1}
```

POST /api/shortlist-items:
```json
{"playerId":4,"requirementId":3,"note":"Theo dõi"}
```

Phải dùng nhu cầu thuộc cùng chủ sở hữu Shortlist. Frontend chỉ hiển thị chức năng theo role;
backend luôn kiểm tra quyền, không dựa vào việc frontend ẩn nút.


### API mở rộng

- /api/transfers: Scout đọc; Admin CRUD.
- /api/shortlist-lists: quản lý danh sách có tên theo chủ sở hữu.
- /api/shortlist-items: quản lý cầu thủ trong danh sách, hỗ trợ chọn shortlistId khi tạo.
- /api/notifications: chủ sở hữu đọc/đánh dấu đã đọc/xóa; Admin được tạo.
- /api/scoring-configs: Admin quản lý; Scout đọc cấu hình active.
- /api/match-results: đọc/xóa lịch sử theo chủ sở hữu, không tự nhập điểm.
- /api/audit-logs: chỉ Admin đọc.
- /api/market-value-history: Scout đọc; Admin CRUD lịch sử định giá.
- /api/matching-inputs: Scout CRUD theo chủ yêu cầu CLB; Admin quản lý tất cả. Chủ dữ liệu lấy từ yêu cầu, không nhận userId trong body.
- /api/player-data-verifications: Scout đọc; Admin PATCH tạo/cập nhật hoặc DELETE xác minh, ID trên đường dẫn là ID cầu thủ.
- /api/players: Admin có thể tạo/sửa thêm secondaryPositions; body cũ vẫn tương thích.

Chi tiết request/response và giới hạn ở [API các thực thể](README.md#entities).

- POST /api/matching/v3/search: tự lấy ứng viên import trong phạm vi 5 giải của mùa, chấm và phân trang. Không yêu cầu playerIds, không lưu lịch sử; áp dụng điều kiện vị trí, số phút, điểm vai trò và dung sai phí/lương; tuổi/chân thuận/giải là tùy chọn. Xem [hướng dẫn V3](README.md#matching-v3).

## Entities

API quản lý thực thể.

Tất cả endpoint cần `Authorization: Bearer <accessToken>` từ POST /api/auth/login.
Response thành công: `{ "status": "success", "data": ... }`.
Tất cả GET danh sách có `meta: { page, pageSize, total }`, page mặc định 1, pageSize mặc định 20/tối đa 100. Trang vượt tổng trả data rỗng và giữ meta.total. Query không hỗ trợ trả 400; xem bảng bộ lọc ở phần bàn giao FE.
401 thiếu/sai token; 403 sai role; 404 không có dữ liệu trong phạm vi được phép;
400 sai đầu vào; 409 trùng, tham chiếu sai hoặc thao tác xung đột.
Các example là dữ liệu minh họa, phải dùng ID có thật.

### Transfer

GET /api/transfers — Scout/Admin, lọc playerId, clubId, page, pageSize.
GET /api/transfers/:id — Scout/Admin.
POST /api/transfers — Admin.
PATCH /api/transfers/:id — Admin, chỉ gửi trường cần sửa.
DELETE /api/transfers/:id — Admin, trả 204.

```json
{
  "playerId": 4,
  "fromClubId": null,
  "toClubId": 1,
  "transferDate": "2026-07-01",
  "type": "FREE",
  "fee": "0",
  "reliability": "OFFICIAL",
  "source": "Nguồn xác nhận thương vụ"
}
```

- type: PERMANENT, LOAN, FREE. CLB đi có thể null, CLB đến bắt buộc.
- fee: chuỗi/số không âm, tối đa 2 số thập phân, đơn vị EUR; null = chưa biết.
- Có fee thì phải có source và reliability khác UNKNOWN.
- reliability: UNKNOWN, RUMOR, REPUTABLE_PRESS, OFFICIAL, FINANCIAL_REPORT.
- FREE không có fee dương; CLB đi/đến không được giống nhau.
- Ngày YYYY-MM-DD. Tạo Transfer chưa tự sửa Contract/Player hay phát thông báo.

### Shortlist và ShortlistItem

GET /api/shortlist-lists — danh sách có tên, kèm _count.items.
GET /api/shortlist-lists/:id — thông tin danh sách.
GET /api/shortlist-lists/:id/items — các mục, phân trang và sắp ưu tiên tăng dần.
POST /api/shortlist-lists — `{ "name": "Tiền vệ hè 2027" }`.
PATCH /api/shortlist-lists/:id — `{ "name": "Tên mới" }`.
DELETE /api/shortlist-lists/:id — chỉ xóa khi không còn mục; còn mục trả 409.

Scout chỉ truy cập danh sách của mình, Admin truy cập tất cả; POST luôn tạo cho User từ token.

API các mục: /api/shortlist-items có GET danh sách, GET /:id, POST, PATCH /:id, DELETE /:id.
Alias cũ `/api/shortlists` đã gỡ và trả 404; chỉ dùng `/api/shortlist-items`. GET danh sách item có phân trang và lọc playerId, requirementId, shortlistId; meta.total luôn được tính trong phạm vi sở hữu. GET /api/shortlist-lists/:id/items cũng có phân trang, sắp theo priority rồi ID.

POST item:
```json
{"shortlistId": 1, "playerId": 4, "requirementId": 3, "note": "Theo dõi", "priority": 1}
```

Không gửi userId. Bỏ shortlistId thì dùng danh sách mặc định. priority >= 1,
số nhỏ hơn có ưu tiên trước; note tối đa 255 ký tự, cho phép null.
requirementId có thể null; nếu có phải thuộc cùng chủ sở hữu.
Không trùng cầu thủ/nhu cầu trong cùng danh sách; cùng cầu thủ có thể nằm ở các danh sách khác.
PATCH item chỉ nhận note, priority, requirementId, không đổi danh sách/cầu thủ/chủ sở hữu.

### Notification

GET /api/notifications — danh sách của mình; Admin xem tất cả. Lọc unread=true/false, page, pageSize.
GET /api/notifications/:id — trong phạm vi sở hữu hoặc Admin.
POST /api/notifications — chỉ Admin tạo thủ công.
PATCH /api/notifications/:id — `{ "isRead": true }` hoặc false.
DELETE /api/notifications/:id — chủ sở hữu/Admin, trả 204.

```json
{"userId":6,"playerId":4,"type":"CONTRACT_EXPIRING","title":"Hợp đồng sắp hết hạn","content":"Thông báo mẫu","eventKey":"contract:123:6months"}
```

Các type: CONTRACT_RENEWED, CONTRACT_TERMINATED, CONTRACT_EXPIRING,
MARKET_VALUE_CHANGED, RELEASE_CLAUSE_CHANGED, INJURY_RECORDED.
eventKey bắt buộc; cùng User/eventKey không được tạo hai lần. playerId có thể null.
Không cho client tự sửa nội dung/người nhận/ngày gửi. Chưa có Scheduler, FCM hoặc APNs.

### ScoringConfig

GET /api/scoring-configs/active — Scout/Admin, 404 khi chưa kích hoạt cấu hình.
Các endpoint sau chỉ Admin:
- GET /api/scoring-configs — phân trang.
- GET /api/scoring-configs/:id.
- POST /api/scoring-configs.
- PATCH /api/scoring-configs/:id — sửa bản chưa có kết quả.
- POST /api/scoring-configs/:id/activate — chuyển active trong transaction.
- DELETE /api/scoring-configs/:id — chỉ khi không active và không có kết quả.

Tạo cấu hình từ `data.config` của GET `/api/matching/v3/template`, đổi name/version rồi POST. Chỉ nhận `parameters.engineVersion = "matching-v3.0.0"` và ma trận hiện hành. Cấu hình unversioned/V1 bị từ chối. Trọng số S dùng `{ "role": 1 }`; các quy tắc V3 được kiểm tra đầy đủ trước khi lưu/kích hoạt.

Controller chỉ nhận tiêu chí F `fee/salary/contract`, S `role`, R `injury/resale`, đủ khóa và tổng từng nhóm bằng 1. PATCH không chuyển cấu hình V1 thành V3; muốn thêm cấu hình V3 thì tạo phiên bản mới từ template.

Không gửi isActive; dùng endpoint activate. Chỉ một cấu hình V3 được active; endpoint danh sách/chi tiết/active chỉ trả V3. Cấu hình cũ được giữ nếu cần đọc snapshot lịch sử nhưng không thể kích hoạt lại. Phiên bản đã có MatchResult không được sửa; tạo version mới thay vì ghi đè.

### MatchResult

GET /api/match-results — lịch sử của mình, Admin xem tất cả; lọc playerId, requirementId, page, pageSize.
GET /api/match-results/:id — chủ sở hữu/Admin.
DELETE /api/match-results/:id — chủ sở hữu/Admin, trả 204.
POST/PATCH không hỗ trợ, trả 405. Không cho client nhập/sửa điểm.
Engine tạo kết quả qua POST /api/matching/v3/evaluate khi gửi save=true và đủ dữ liệu. Danh sách vẫn rỗng nếu chưa có lần chấm đủ điểm được lưu.

### AuditLog

Chỉ Admin:
GET /api/audit-logs — lọc entityType, entityId, actorId, from, to, page, pageSize.
GET /api/audit-logs/:id.
from/to là YYYY-MM-DD, bao gồm cả ngày to, thời gian lọc chuẩn UTC.
Không có API tạo/sửa/xóa log; các method đó trả 405.

Hiện tự ghi log nguyên tử với thay đổi Transfer, Shortlist (danh sách có tên), ScoringConfig,
Player qua API và ba nhóm dữ liệu Matching bên dưới.
Chưa gắn Audit vào toàn bộ các API master cũ hoặc các mục ShortlistItem.
Chưa chuyển các thao tác DELETE hiện có sang xóa mềm.
Không ghi mật khẩu/token vào log.

### Vị trí phụ của cầu thủ

API `/api/players` hiện nhận thêm `secondaryPositions`, không bắt buộc khi tạo.
Scout đọc; chỉ Admin tạo/sửa/xóa như trước.

PATCH /api/players/4:

```json
{"secondaryPositions":["CDM","CAM"]}
```

- Bỏ trường khi POST thì mặc định `[]`; PATCH gửi `[]` để xóa toàn bộ vị trí phụ.
- Mã được trim và chuyển thành chữ hoa; không được trùng nhau hoặc vị trí chính.
- Khi đổi vị trí chính sang vị trí đang nằm trong danh sách phụ, gửi cả hai trường trong một PATCH, ví dụ `{"position":"CDM","secondaryPositions":["CM"]}`.
- Không mặc định cầu thủ đá được các vị trí khác chỉ vì cùng nhóm.
- GET danh sách/chi tiết trả thêm mảng vị trí phụ. Body cũ không có trường này vẫn dùng được.

### Lịch sử giá trị thị trường

GET /api/market-value-history — Scout/Admin, lọc playerId, page, pageSize.
GET /api/market-value-history/:id — Scout/Admin.
POST /api/market-value-history — Admin.
PATCH /api/market-value-history/:id — Admin.
DELETE /api/market-value-history/:id — Admin, trả 204.

POST example:

```json
{
  "playerId":4,
  "valuedAt":"2025-10-01",
  "marketValue":"20000000",
  "source":"Dữ liệu mô phỏng phục vụ đồ án",
  "reliability":"UNKNOWN"
}
```

- Giá trị EUR không âm, tối đa 2 số thập phân; source bắt buộc, tối đa 255 ký tự.
- valuedAt là YYYY-MM-DD hợp lệ, không nằm trong tương lai.
- reliability nhận cùng enum với Transfer; có thể bỏ qua để mặc định UNKNOWN, không tự coi là nguồn đã kiểm chứng.
- Không trùng playerId/valuedAt/source; cùng ngày nhưng nguồn khác được lưu riêng.
- PATCH không đổi playerId/recordedAt; ngày sửa không được sau ngày ghi nhận ban đầu. Lần định giá mới phải POST một bản ghi mới.
- Không tự sửa `Player.marketValue`, chọn giá dùng cho Matching hoặc gửi thông báo. Cần quy tắc chọn nguồn/ngày đối chiếu trước khi triển khai Engine.

### Phí và lương dự kiến cho Matching

GET /api/matching-inputs — lọc playerId, requirementId, page, pageSize.
GET /api/matching-inputs/:id.
POST /api/matching-inputs.
PATCH /api/matching-inputs/:id.
DELETE /api/matching-inputs/:id — trả 204.

Scout chỉ truy cập dữ liệu thuộc yêu cầu CLB của mình. Admin được quản lý tất cả.
Khi Admin tạo cho một yêu cầu, chủ dữ liệu là chủ yêu cầu lấy từ DB, không phải tự gán cho Admin.
Không gửi userId trong body. ID ngoài phạm vi Scout trả 404.

POST example, dùng requirementId thuộc tài khoản đang đăng nhập hoặc Admin:

```json
{
  "playerId":4,
  "requirementId":3,
  "estimatedFee":"70000000",
  "feeSource":"Ước tính mô phỏng cho thương vụ",
  "expectedSalaryPerYear":"11000000",
  "salarySource":"Yêu cầu lương mô phỏng"
}
```

- Phí là EUR; lương là EUR/năm; không âm, tối đa 2 số thập phân.
- Phải biết ít nhất phí hoặc lương. Khoản đã biết phải có nguồn tương ứng không rỗng, tối đa 255 ký tự.
- `0` là đã ước tính bằng 0; `null` là chưa biết. Không tự thay null bằng lương hiện tại hoặc giá trị thị trường.
- Vượt budget/salaryLimit vẫn được lưu để Engine chấm theo công thức đã bàn.
- Duy nhất một bản ghi cho mỗi cặp requirementId/playerId; tạo trùng trả 409.
- PATCH chỉ sửa số tiền/nguồn; không đổi cầu thủ, yêu cầu hoặc chủ sở hữu.
- Khi xóa một khoản, gửi cả khoản đó và nguồn bằng null; nếu xóa cả hai khoản thì dùng DELETE.
- updatedAt do server quản lý. Các lần sửa ghi audit; đây chưa phải kết quả chấm điểm.

Ví dụ bỏ phí, giữ lương đã có:

```json
{"estimatedFee":null,"feeSource":null}
```

### Xác minh hồ sơ cầu thủ

GET /api/player-data-verifications — Scout/Admin, lọc playerId, page, pageSize.
GET /api/player-data-verifications/:playerId — Scout/Admin; chưa có hồ sơ trả 404.
PATCH /api/player-data-verifications/:playerId — Admin, tạo nếu chưa có hoặc cập nhật hồ sơ.
DELETE /api/player-data-verifications/:playerId — Admin, xóa xác minh, trả 204.

ID trên đường dẫn là **ID cầu thủ**, không phải một ID xác minh riêng.
PATCH trả 200. Mỗi phần được gửi phải đầy đủ; phần bỏ qua giữ nguyên. Không gửi body rỗng.

```json
{
  "injuryHistory":{
    "coveredFrom":"2024-10-01",
    "coveredThrough":"2026-10-01",
    "source":"Hồ sơ đã đối chiếu; ví dụ minh họa"
  },
  "registration":{
    "status":"CONTRACTED",
    "asOf":"2026-10-01",
    "source":"Xác nhận hợp đồng; ví dụ minh họa"
  }
}
```

- injuryHistory xác nhận dữ liệu đầy đủ trong khoảng coveredFrom–coveredThrough, không khẳng định cầu thủ không từng chấn thương. Các đợt nghỉ vẫn nằm trong InjuryHistory.
- registration nhận CONTRACTED hoặc FREE_AGENT tại ngày asOf. Không gửi UNKNOWN; dùng `registration: null` để xóa xác nhận và về UNKNOWN.
- `injuryHistory: null` xóa riêng xác minh lịch sử chấn thương.
- Ngày phải tồn tại, không nằm trong tương lai hoặc trước ngày sinh; coveredThrough không trước coveredFrom.
- Người xác minh và thời điểm xác minh do server lấy từ Admin/token và thời gian hiện tại; client không được gán.
- FREE_AGENT xung đột hợp đồng ACTIVE có khoảng ngày bao phủ asOf trả 409, không tự xóa hay chấm dứt hợp đồng để hợp thức hóa xác nhận.
- Không tự sửa Contract, tạo InjuryHistory, thay đổi trạng thái tương lai hoặc sinh điểm Matching.
- Xác nhận cũ không bảo đảm tình trạng vẫn đúng sau này. Engine cần xét ngày xác nhận, hợp đồng và phạm vi hồ sơ khi sử dụng.

### Thử và kiểm tra

Dùng Postman/curl để gọi API với Bearer token từ `POST /api/auth/login`; xem [hướng dẫn](#testing). UI test `/login` đã gỡ.
API `/api/player-data-verifications/:playerId` dùng ID cầu thủ. Danh sách rỗng là chưa có dữ liệu, không phải lỗi.

Trong thư mục backend, `npm run test:matching-api` kiểm tra các endpoint mới bằng tài khoản và dữ liệu tạm, rồi dọn fixture.
`npm run test:matching-data` kiểm tra ràng buộc database bằng transaction rollback.

<a id="matching-v3"></a>

## Matching V3 — giai đoạn 3

Tất cả cần `Authorization: Bearer <accessToken>`; dùng ID cầu thủ, không dùng ID thống kê. [Công thức, chính sách thiếu dữ liệu và snapshot](../data.md#v3-stage-3).

| Endpoint | Công dụng |
| --- | --- |
| GET `/api/matching/v3/template` | Cấu hình mẫu, 35 roleIds, bốn chiến lược, options mặc định |
| POST `/api/matching/v3/squad/preview` | Điểm vai trò riêng; không cần nhu cầu CLB |
| POST `/api/matching/v3/roles/rebuild` | Admin xây cache vai trò theo mùa |
| POST `/api/matching/v3/evaluate` | F/S/R một cầu thủ, tùy chọn lưu lịch sử |
| POST `/api/matching/v3/rank` | Xếp hạng danh sách 1–100 ID |
| POST `/api/matching/v3/search` | Tự tìm ứng viên import top 5 trong mùa |

Body evaluate mẫu (thay requirementId bằng nhu cầu ST thuộc quyền mình):

```json
{
  "playerId": 1700,
  "requirementId": 42,
  "season": "2025/2026",
  "roleIds": ["POACHER"],
  "strategy": "BALANCED",
  "options": {
    "dataMode": "PROTOTYPE",
    "feeTolerance": 0.2,
    "wageTolerance": 0.5,
    "minMinutes": 900,
    "minimumRoleScore": 70
  },
  "save": false
}
```

`season` bắt buộc là YYYY/YYYY liên tiếp đã kết thúc. `roleIds` bắt buộc, lấy mã từ template và thuộc nhóm vị trí của nhu cầu. Có thể thêm `configId`, `valuationSource`; bỏ configId dùng cấu hình V3 active nếu có, nếu không dùng mặc định đã công bố. Admin được thử cấu hình V3 riêng, Scout dùng cấu hình active hoặc bản mặc định đúng template. Lưu lịch sử cần cấu hình đã tồn tại trong DB; chuẩn bị bằng `npm run matching:v3:prepare -- --actor-id <ADMIN_ID>` nếu chưa có. Không tự kích hoạt cấu hình.

Chọn `MONEYBALL`, `BALANCED`, `LONG_TERM`, `IMMEDIATE_ROLE`; hoặc bỏ strategy và gửi `pillarWeights:{"financial":30,"squad":50,"risk":20}`. Backend chuẩn hóa về tổng 1. Không gửi cả hai; bỏ cả hai dùng trọng số cấu hình. Không gửi `userId`.

Các options còn lại (không gửi thì dùng mặc định): `allowPositionShift:false`, `contractMinYears:2`, `contractMaxYears:4`, `holdingYears:3`, `minimumAge:null`, `maximumAge:null` (luôn lọc theo minAge/maxAge của nhu cầu; hai option này chỉ thu hẹp thêm), `preferredFoot:null`, `leagues:[]`, `topN:10`. Giải nhận đúng tên Premier League, La Liga, Bundesliga, Serie A, Ligue 1. Tuổi chỉ lọc khi gửi options tương ứng. Dung sai dùng tỷ lệ: 0.2 = 20%, không phải 20.

Rank dùng body chung nhưng bỏ `playerId`/`save`, thêm `playerIds:[1700,369]`, `page:1`, `pageSize:20` (tối đa 100). Search bỏ thêm `playerIds`; chỉ tìm trong cohort import của mùa. Không lọc lại tập percentile theo danh sách ID hay options giải. Rank/search không nhận save.

Response có envelope `{status:"success",data:...}`. Evaluate trả `status` COMPLETE/INCOMPLETE/EXCLUDED, `player` (ID/tên/vị trí/tuổi), điểm F/S/R/tổng, `precision`, `criteria`, `missing`, `excluded`, `prosCons`, `saved`, `resultId`; kèm config/weights/options/reference hash. Thiếu dữ liệu hoặc bị loại vẫn HTTP 200, tổng null, không lưu.

Rank/search trả `ranked`, `incomplete`, `excluded`, `meta`. Xếp hạng toàn bộ rồi mới giới hạn topN và phân trang độc lập bằng `pagination` (xem bên dưới). `meta.rankedCount` là tổng người đủ điểm trước topN; `meta.totalCandidates` là số ứng viên được xét. Mở chi tiết từng người để giải thích thiếu/loại, không coi null là 0.

`save:true` chỉ lưu COMPLETE vào MatchResult + AuditLog; đọc lại qua GET `/api/match-results/:id` theo phân quyền hiện có. Snapshot có `engineVersion`, nguồn, cấu hình và trọng số thực của lần tính. Thay dữ liệu hiện tại không sửa lịch sử cũ. Không tự thêm shortlist. UI test `/login` đã gỡ; gọi API bằng HTTP client hoặc từ FE.


<a id="fe-handoff"></a>

## Bàn giao FE — giai đoạn 4

Hợp đồng máy đọc: [matching-v3.openapi.json](matching-v3.openapi.json). File hiện bao phủ **toàn bộ 94 thao tác trên 49 đường dẫn** của BE: health, auth, catalog, tuyển trạch, quản trị và Matching V3. Giữ tên file cũ để không làm hỏng đường dẫn import. Import vào Postman hoặc công cụ hỗ trợ OpenAPI 3.0; đổi server URL thành backend đang chạy.

Request và response có schema riêng: phân biệt Decimal string với number, giá trị null, trường bắt buộc/tùy chọn, body PATCH, response 204 không có body, giới hạn đăng nhập 429 và quyền Admin/Scout. `x-roles` mô tả quyền; `x-ownership` mô tả phạm vi sở hữu. Schema `User` không chứa passwordHash. Các trường evidence/snapshot/JSON lịch sử được giữ mở khi cấu trúc phụ thuộc nguồn hoặc phiên bản; đây là JSON cần kiểm tra trước khi dùng, không phải `any` cho toàn bộ response.

### Sinh type cho FE

Type được sinh từ hợp đồng đã đối chiếu với controller/service; không suy ra response HTTP chỉ từ schema database. Trong `backend`, sau khi đã có `frontend/src/api/`:

```sh
npm run matching:v3:openapi
npx openapi-typescript docs/api/matching-v3.openapi.json -o ../frontend/src/api/generated.d.ts
```

FE import `paths`, `components`, `operations` từ file sinh; `types.ts` chỉ cần re-export và bổ sung kiểu UI. Không chỉnh tay `generated.d.ts`. Lệnh trên chỉ là hướng dẫn, chưa tạo mã FE. Test hợp đồng so sánh danh sách phương thức/đường dẫn với tất cả router thực tế; thêm/bỏ endpoint mà quên cập nhật OpenAPI sẽ làm test thất bại.

### Phân trang và bộ lọc theo đúng API hiện tại

Tất cả **18 GET danh sách** hiện dùng `x-pagination: page`, response `{status:"success",data:[...],meta:{page,pageSize,total}}`. `page` mặc định 1; `pageSize` mặc định 20, tối đa 100. Query ngoài bảng, query lặp, sai kiểu, ID không dương hoặc phân trang vượt giới hạn trả HTTP 400. q rỗng hoặc chỉ khoảng trắng nghĩa là không tìm theo tên. Các bộ lọc kết hợp bằng AND và được áp dụng trước phân trang/count.

| GET danh sách | Bộ lọc ngoài page/pageSize |
| --- | --- |
| clubs | q (một phần tên), country, league (khớp đúng, không phân biệt hoa thường) |
| players | q (một phần tên, không phân biệt hoa thường), position (vị trí chính), league (khi không gửi season thì tính thêm hợp đồng ACTIVE với CLB thuộc giải), clubId (CLB đã thi đấu trong mùa; khi không gửi season thì tính thêm cầu thủ đang có hợp đồng ACTIVE với CLB), season |
| player-stats | playerId, season |
| contracts | playerId, clubId, status=ACTIVE/EXPIRED/TERMINATED |
| injury-history | playerId |
| users (Admin) | q (username hoặc email), role=SCOUT/ADMIN |
| club-requirements | clubId, position |
| shortlist-items | playerId, requirementId, shortlistId |
| transfers | playerId, clubId (đi hoặc đến) |
| market-value-history, player-data-verifications | playerId |
| matching-inputs, match-results | playerId, requirementId |
| shortlist-lists, shortlist-lists/:id/items, scoring-configs | Không |
| notifications | unread=true/false |
| audit-logs | entityType, entityId, actorId, from, to |

**Thay đổi so với bản trước:** các danh sách cũ không còn trả toàn bộ dữ liệu mặc định. FE dùng meta.total để tính số trang và phải đọc các trang tiếp theo khi cần lấy đủ. Form chọn CLB có thể dùng pageSize=100 rồi lấy tiếp nếu còn trang; không coi trang đầu là toàn bộ danh sách. Khi đổi bộ lọc, FE đưa page về 1. Chưa có FE cũ trong repo cần chuyển đổi.

league ở GET players dùng `metrics.evidence.leagues` của mùa thống kê; **không khẳng định CLB hiện tại**. `clubId` dùng CLB cầu thủ đã thi đấu trong mùa đó theo dữ liệu trận đấu; một cầu thủ chuyển CLB giữa mùa có thể khớp nhiều CLB. Có league hoặc clubId mà bỏ season thì dùng 2025/2026; có season thì lọc đúng mùa. Cầu thủ chưa có bằng chứng giải không xuất hiện khi lọc league; chưa có quan hệ CLB theo mùa không xuất hiện khi lọc clubId. Chỉ nhận Premier League, La Liga, Bundesliga, Serie A, Ligue 1; gửi tên có khoảng trắng phải encode URL. position chấp nhận quy đổi alias như các API ghi. season phải YYYY/YYYY với hai năm liên tiếp; GET thống kê không bắt buộc mùa đã kết thúc, còn Matching có điều kiện đó.

Ví dụ:

```text
GET /api/players?q=Haaland&position=ST&page=1&pageSize=20
GET /api/players?league=Premier%20League&season=2025%2F2026&page=1
GET /api/players?clubId=123&season=2025%2F2026&page=1
GET /api/player-stats?playerId=1700&season=2025%2F2026
GET /api/contracts?playerId=1700&status=ACTIVE
GET /api/injury-history?playerId=1700
GET /api/shortlist-items?requirementId=42&pageSize=20
```

ID chỉ minh họa; tra ID trên DB đang chạy. Bộ lọc không đổi quyền truy cập: Scout chỉ thấy/count nhu cầu, shortlist, báo giá, lịch sử của mình; Admin có phạm vi toàn bộ. Không nhận userId làm query để đổi chủ sở hữu. Mọi danh sách có thứ tự ổn định theo ID; các danh sách có thứ tự nghiệp vụ (ngày/priority) giữ ID làm khóa phụ.

### Phân trang độc lập ba tab Matching

POST `/api/matching/v3/search` và `/api/matching/v3/rank` nhận thêm `pagination`. Mỗi nhóm có page/pageSize riêng:

```json
{
  "requirementId": 42,
  "season": "2025/2026",
  "roleIds": ["POACHER"],
  "strategy": "BALANCED",
  "page": 1,
  "pageSize": 20,
  "pagination": {
    "ranked": { "page": 1, "pageSize": 10 },
    "incomplete": { "page": 2, "pageSize": 20 },
    "excluded": { "page": 3, "pageSize": 10 }
  }
}
```

Ví dụ trên dành cho search; rank gửi thêm playerIds. `pagination` và từng nhóm đều tùy chọn. Trường page/pageSize nào bỏ qua thì lấy trường tương ứng ở mức chung; mức chung mặc định 1/20. Ví dụ `page:2,pageSize:10,pagination:{ranked:{page:1}}` trả ranked ở trang 1/10 dòng, hai nhóm còn lại ở trang 2/10 dòng. Gửi `{}` là không ghi đè. null, mảng, tên nhóm/trường lạ, số không nguyên, số dạng chuỗi, page < 1, pageSize ngoài 1–100 hoặc offset vượt 2147483647 đều trả 400. Evaluate không nhận pagination.

FE điều khiển pager bằng `meta.pagination.<nhóm>`, mỗi nhóm gồm:

```json
{ "page": 2, "pageSize": 10, "total": 24, "totalPages": 3 }
```

`ranked.total` tính sau giới hạn topN, còn `meta.rankedCount` vẫn đếm tất cả người đủ điểm trước topN. Hạng trong ranked là hạng toàn cục, không bắt đầu lại từ 1 ở mỗi trang. Nhóm rỗng có total=0/totalPages=0; trang vượt tổng trả mảng rỗng nhưng giữ tổng. Chấm điểm và sắp xếp chỉ làm một lần cho batch rồi cắt riêng ba nhóm; không thay công thức hay tự lưu lịch sử.

Request cũ chỉ có page/pageSize vẫn hoạt động và trả cùng cách cắt trang cũ. `meta.page/pageSize` giữ giá trị mặc định chung để tương thích; `meta.rankedPages` là số trang ranked, `meta.totalPages` là số trang lớn nhất của ba nhóm theo kích thước hiệu lực. FE mới dùng metadata riêng, không dùng hai trường tổng này để điều khiển cả ba tab.

API không lưu trạng thái tab trong phiên. FE giữ ba trạng thái trang và gửi lại pagination đầy đủ: khi đổi trang incomplete thì giữ nguyên ranked/excluded. Khi thay nhu cầu, vai trò, chiến lược hoặc bộ lọc, FE đặt cả ba page về 1 rồi tìm lại.


`GET /api/matching/v3/openapi` cũng trả cùng tài liệu JSON nguyên bản, không có envelope `status/data`, cần Bearer token như các route V3 khác. File không chứa mật khẩu/token. Sinh lại bằng `npm run matching:v3:openapi`; kiểm tra file không bị cũ bằng `npm run matching:v3:openapi -- --check`. Registry vai trò, chiến lược và phiên bản lấy từ mã nguồn; kiểm thử kiểm tra file export khớp route thực.

### Thứ tự gọi trong ứng dụng FE

| Bước | API | ID cần giữ / cách xử lý |
| --- | --- | --- |
| 1. Đăng nhập | POST `/api/auth/login` | Giữ accessToken và expiresAt; token là chuỗi opaque, không giải mã JWT |
| 2. Nạp form | GET `/api/clubs`, GET `/api/matching/v3/template` | Chọn clubId, vị trí, roleIds và chiến lược |
| 3. Lưu nhu cầu | POST `/api/club-requirements` | Lấy `data.id` làm **requirementId**; owner lấy từ token |
| 4. Báo giá, nếu đã có | POST `/api/matching-inputs` | Gắn requirementId + playerId; giữ ID báo giá để PATCH |
| 5. Tìm ứng viên | POST `/api/matching/v3/search` | Gửi requirementId, season, roleIds, strategy/options; hiển thị ba nhóm ranked/incomplete/excluded |
| 6. Xem/chấm riêng | POST `/api/matching/v3/evaluate` | Gửi playerId; xem điểm, tiêu chí, cảnh báo và phần thiếu |
| 7. Lưu lần tính | evaluate với save:true | Chỉ COMPLETE mới saved:true và có resultId; không tự thêm shortlist |
| 8. Chọn cầu thủ | POST `/api/shortlist-items` | user chọn thì gửi playerId, requirementId, note; trùng cùng danh sách trả 409 |
| 9. Xem lại | GET `/api/match-results/:id`, GET `/api/shortlist-items` | Snapshot giữ đầu vào cũ. Sửa nhu cầu hoặc báo giá phải gọi Matching lại |

Các API CRUD dùng envelope `{status:"success",data:...}`. Live Matching trả điểm number/null; lịch sử và các trường tiền của Prisma Decimal trả chuỗi. Không dùng `Number(null)` để hiển thị điểm vì sẽ thành 0. HTTP 200 chưa chắc đủ điểm: kiểm tra `data.status`, `complete`, `missing`, `excluded` và `saved`.

**Không nhầm các ID:** `/players/:id` nhận playerId; `/player-stats/:id` nhận ID thống kê; requirementId là ID nhu cầu, không phải clubId. Ví dụ Haaland playerId 1700, ID thống kê 1621 trong dữ liệu local này; máy khác cần tra theo response, không hardcode ID vào FE.

Khi tạo nhu cầu, gửi đủ clubId/position/minAge/maxAge/budget/salaryLimit/priority. `clubId` là **CLB cần tuyển**, không phải bộ lọc CLB đang sở hữu cầu thủ. Người dùng nhập ngân sách phí và trần lương của CLB cần tuyển; Matching tìm ứng viên từ mọi CLB có cầu thủ thuộc tập dữ liệu 5 giải của mùa được chọn. Chỉ `options.leagues` mới giới hạn giải đấu của ứng viên. Với V3, bộ lọc tuổi chỉ bật khi gửi thêm options.minimumAge/maximumAge khi gọi Matching; FE có thể chuyển hai giá trị người dùng nhập sang options nếu muốn lọc cứng. Các vai trò phải thuộc nhóm vị trí cần: CB → CB; RB/LB → FULLBACK; CM/CDM → MIDFIELD; CAM → CAM; LW/RW → WING; ST → ST; GK → GK. Lọc menu vai trò từ `template.roles` theo nhóm này.

Báo giá phải biết ít nhất phí hoặc lương dự kiến và **mỗi số tiền phải có nguồn đi kèm**. Ví dụ:

```json
{
  "playerId": 1700,
  "requirementId": 42,
  "estimatedFee": "60000000",
  "feeSource": "Báo giá do scout cung cấp",
  "expectedSalaryPerYear": "10000000",
  "salarySource": "Yêu cầu lương do scout cung cấp"
}
```

Các con số trên chỉ minh họa payload, không phải dữ liệu thật của Haaland. Khi bỏ lương ở PATCH, gửi cả `expectedSalaryPerYear:null` và `salarySource:null`; không thể bỏ cả phí và lương cùng lúc (muốn bỏ cả bản ghi dùng DELETE matching-inputs/:id). Đây là đầu vào do người dùng cung cấp, không tự được xác minh bởi engine.

### Gọi API từ FE

Ví dụ helper tối thiểu (truyền token từ state phiên của ứng dụng):

```js
import { env } from "../config/env";
const API_BASE = env.apiBase;
async function api(path, { token, method = "GET", body } = {}) {
  const response = await fetch(API_BASE + path, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (response.status === 204) return null;
  const payload = await response.json();
  if (!response.ok) {
    const error = new Error(payload.message || "Không gọi được API");
    error.status = response.status;
    throw error;
  }
  return payload.data;
}
```

Helper này dùng cho API envelope, không dùng cho route OpenAPI trả JSON nguyên bản. 401: xóa phiên trong FE và về đăng nhập; 403: thiếu quyền; 404: ID không tồn tại hoặc ngoài phạm vi; 409: cấu hình/xung đột cần xử lý theo message. INCOMPLETE/EXCLUDED là kết quả nghiệp vụ HTTP 200, không phải lỗi mạng. Lịch sử chỉ giữ khi saved:true. Khi chuyển trang search/rank, giữ nguyên điều kiện và gửi pagination của ba tab; đọc meta.pagination riêng cho tab đang xem. Request chỉ dùng page/pageSize vẫn tương thích cách cũ.

Các mã thường gặp: `wageForEligibility`/`financial.salary` = thiếu lương dự kiến; `financial.contract` = thiếu thời hạn hợp đồng hợp lệ; `risk.injuryCoverage24Months` = chưa xác minh đủ lịch sử; `feeAboveTolerance`/`wageAboveTolerance` = vượt dung sai; `positionNotEligible` = không đủ điều kiện chuyển nhóm; `roleScoreBelowMinimum` = điểm vai trò thấp hơn ngưỡng. Mã `squad.<role>.<metric>:<reason>` nêu chỉ số và lý do cụ thể; FE giữ chi tiết/cảnh báo, không thay dữ liệu thiếu bằng 0.

FE ở máy khác cần một backend URL truy cập được hoặc database/dữ liệu của riêng máy đó. Clone Git chỉ lấy mã nguồn/migration, không mang PostgreSQL trên máy tác giả theo. Không cần FE kết nối thẳng vào database; FE gọi backend API.


### Chuyển từ backend cũ sang chỉ dùng V3

Chạy `npx prisma migrate deploy --config prisma7.config.ts` rồi khởi động lại backend. Migration `20261118090000_retire_matching_v1` tắt active của cấu hình cũ, giữ V3 active nếu đã có; nếu chưa có thì tạo/chọn cấu hình mặc định V3 trong DB. CHECK `scoring_configs_active_v3_only` chặn kích hoạt engine khác qua SQL. Unique index hiện tại tiếp tục bảo đảm một active duy nhất.

Đã xóa engine, preview/demo, route, form và test tính điểm V1. FE gọi các API V3 trong OpenAPI; không có alias âm thầm chuyển payload V1 sang V3. Lịch sử MatchResult/snapshot cũ và các migration đã chạy vẫn giữ nguyên; không tính lại hay đổi nghĩa điểm lịch sử.

Migration `20261126090000_remove_unused_legacy_scoring_configs` xóa cấu hình không phải V3 nếu đã tắt và không có MatchResult tham chiếu. Cấu hình V3 và cấu hình cũ đang được lịch sử sử dụng được giữ nguyên.

<a id="testing"></a>

## Thử backend Matching V3

Backend chỉ phục vụ API. UI test `/login` và `/login-assets/*` đã gỡ, trả 404. API đăng nhập `/api/auth/login` vẫn hoạt động. Dùng Postman/curl cho đến khi có giao diện mới.

<a id="v3-strategies"></a>

### Chạy và đăng nhập

Trong `backend`, chuẩn bị `.env` có `DATABASE_URL`, rồi chạy:

```bash
npx prisma migrate deploy --config prisma7.config.ts
PORT=3001 npm run dev
```

Ví dụ dùng cổng 3001 để tránh trùng ứng dụng khác; mặc định vẫn là 3000 nếu không đặt `PORT`. Trong Postman đặt `baseUrl = http://localhost:3001/api`.

1. `GET {{baseUrl}}/health`: kiểm tra server đang phản hồi; endpoint này chưa kiểm tra kết nối database.
2. `POST {{baseUrl}}/auth/login`, body JSON `{"email":"<email tài khoản>","password":"<mật khẩu>"}`. Dùng tài khoản đã được cấp, hoặc tạo tài khoản SCOUT bằng `POST {{baseUrl}}/auth/register`; repo không chứa mật khẩu thật.
3. Lấy `data.accessToken`, đặt Authorization → Bearer Token cho các request tiếp theo. `GET {{baseUrl}}/auth/me` kiểm tra phiên, `POST {{baseUrl}}/auth/logout` hủy phiên.

Migration tạo cấu hình V3 mặc định trong DB và kích hoạt nếu chưa có cấu hình V3 active. Nếu chưa có Admin, chạy `npm run admin:create`. Không cần tạo lại tài khoản mỗi lần test.

### Thử chiến lược và Matching

Import [OpenAPI JSON](matching-v3.openapi.json) vào Postman. File mô tả luồng Matching và các API liên quan, chưa bao phủ toàn bộ CRUD. Xem [hợp đồng và thứ tự gọi từ FE](#fe-handoff).

1. `GET {{baseUrl}}/matching/v3/template`: xem vai trò, cấu hình và chiến lược. Moneyball 50/30/20, Cân bằng 30/50/20, Dài hạn 20/30/50, Cần ngay vai trò 20/70/10 (F/S/R).
2. `GET {{baseUrl}}/players` và `GET {{baseUrl}}/club-requirements`: chọn ID cầu thủ và ID nhu cầu đã tồn tại, thuộc phạm vi tài khoản. `requirementId` khác `clubId` và `playerId`.
3. `POST {{baseUrl}}/matching/v3/evaluate`: dùng body theo OpenAPI, chọn mùa đã kết thúc, roleIds thuộc nhóm vị trí nhu cầu, strategy và options. `PROTOTYPE` cho phép metrics có nhãn ước tính; `OBSERVED_ONLY` loại các ước tính.
4. Xem F/S/R, contributions, missing, excluded và warnings. Đổi strategy rồi gửi lại để so đóng góp trọng số với cùng đầu vào.
5. `POST {{baseUrl}}/matching/v3/search`: cùng nhu cầu, mùa và vai trò; không gửi playerIds/save. Xét cohort import và trả riêng ranked/incomplete/excluded với meta phân trang. Tìm kiếm không tự lưu.
6. Chỉ gửi `save:true` khi muốn lưu một lần evaluate. COMPLETE mới có `saved:true`/resultId; snapshot giữ nguyên khi sửa nhu cầu rồi tính lại.

### Thử riêng điểm vai trò

Gọi `POST {{baseUrl}}/matching/v3/squad/preview` với body tối thiểu:

```json
{"playerId":1700,"season":"2025/2026","options":{"dataMode":"PROTOTYPE"}}
```

ID trên chỉ là ví dụ local của Haaland; máy khác cần tra ID từ API. Xem Q chuyên môn, điểm phút, trần điểm, percentile và tỷ trọng ước tính. API này có thể ghi cache vai trò, không ghép F/R hoặc lưu MatchResult. Xem schema OpenAPI nếu muốn chỉ định roleIds/configId/allowPositionShift.

### Đọc kết quả

- COMPLETE: đủ dữ liệu có trọng số và qua bộ lọc.
- INCOMPLETE: tổng null, xem missing; không thay null bằng 0.
- EXCLUDED: xem excluded; vẫn có thể kèm dữ liệu thiếu.
- 401: phiên hết hạn/sai token; 403: thiếu quyền; 404: ID ngoài phạm vi hoặc URL đã gỡ; 409: cấu hình chưa dùng được/xung đột.

Dữ liệu thực còn thiếu báo giá/lương dự kiến, hợp đồng và xác minh chấn thương. Có thống kê không đồng nghĩa đủ tổng F/S/R. Muốn kiểm chứng công thức toàn luồng bằng fixture tự dọn, chạy test engine; không điền ngẫu nhiên vào hồ sơ thật để làm tổng hiện lên.

### Kiểm thử

Test được chia thành `tests/unit/` (công thức, chuẩn bị dữ liệu), `tests/integration/` (HTTP và ràng buộc DB), `tests/helpers/` (mở/đóng server và gửi request dùng chung). Có 21 nhóm npm test, gồm test:lists kiểm tra phân trang/bộ lọc/quyền sở hữu và test:register kiểm tra đăng ký công khai; runner đọc danh sách từ package.json, không cần duy trì thêm danh sách tên trùng.

`npm run test:unit` không kết nối PostgreSQL. Với integration, nhóm V3 có API hoặc toàn bộ npm test, dùng database test riêng đã migrate. Bộ test hiện chưa tự ép TEST_DATABASE_URL hay tạo DB tạm; cần đặt DATABASE_URL của tiến trình test đúng database riêng trước khi chạy.

```bash
npm run test:unit
npm run test:integration
npm test
npm run test:matching-v3:all
npm run test:matching-v3-engine-api
```

Các suite chạy tuần tự, tạo fixture TEST riêng và dọn sau test; không chạy các suite API đồng thời vì chúng tạm thay cấu hình active. Test V3 kiểm tra API cũ trả 404, cấu hình cũ bị chặn, không còn fallback ID null, lưu kết quả qua cấu hình V3 active và đọc lịch sử cũ theo owner. Test matching-api kiểm tra UI cũ trả 404 trong khi API dữ liệu và đăng nhập vẫn hoạt động.

### Audit và bàn giao FE

```bash
npm run matching:v3:audit -- --season 2025/2026
npm run matching:v3:openapi -- --check
```

Audit chỉ đọc PostgreSQL, không seed hoặc đổi cache/cấu hình/kết quả; xuất báo cáo local được gitignore. [Độ phủ và công thức](../data.md#v3-stage-4). [OpenAPI để import Postman](matching-v3.openapi.json) và [thứ tự gọi từ FE](#fe-handoff).

Các script đang dùng được chia thành `scripts/data/` và `scripts/matching/`. Công cụ sửa mẫu/chuyển phạm vi và nhóm `verify:*` theo snapshot cũ đã gỡ. Các test prepare/plan trong `npm test` vẫn kiểm tra fill NULL, giữ số 0 và provenance; audit V3 đọc độ phủ hiện tại.

### Kiểm tra bảo vệ admin

Trong database test riêng đã migrate và chưa có tài khoản, chạy `npm run test:admin-protection`. Suite này cũng được gọi đầu tiên trong `npm test`; nó từ chối chạy nếu bảng users đã có dữ liệu, không xóa hoặc hạ quyền tài khoản sẵn có để tạo tình huống kiểm thử.

Test kiểm tra admin cuối cùng, tự xóa/tự hạ quyền, rollback, sửa hồ sơ/quản lý user hợp lệ và quyền cũ sau thay role. Các test đồng thời chờ cả hai HTTP request tới khóa trong transaction rồi mới thả khóa; chỉ một thao tác thành công và vẫn còn một admin. Fixture được dọn sau test.
