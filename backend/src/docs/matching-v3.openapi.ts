import { ContractStatus, UserRole, TransferType, DataReliability, PlayerRegistrationStatus, NotificationType, AuditAction } from "../generated/prisma/enums";
import { ENGINE_VERSION, IMPLEMENTATION_STAGE, roles, strategies, leagueNames, defaultOptions, matrixVersion } from "../services/matching/config";

type Schema = Record<string, unknown>;
const ref = (name: string): Schema => ({ $ref: `#/components/schemas/${name}` });
const obj = (properties: Record<string, Schema>, required = Object.keys(properties), closed = false): Schema => ({ type: "object", properties, ...(required.length ? { required } : {}), additionalProperties: !closed });
const text: Schema = { type: "string" }, integer: Schema = { type: "integer", minimum: 0 };
const id: Schema = { type: "integer", minimum: 1, maximum: 2147483647 };
const nullableScore: Schema = { type: "number", minimum: 0, maximum: 100, nullable: true };
const strings: Schema = { type: "array", items: text };
const json: Schema = { type: "object", additionalProperties: true };
const ids: Schema = { type: "array", items: id, minItems: 1, maxItems: 100, uniqueItems: true };
const date: Schema = { type: "string", format: "date-time" };
const season: Schema = { type: "string", pattern: "^[0-9]{4}/[0-9]{4}$", description: "Hai năm liên tiếp, mùa đã kết thúc; backend kiểm tra cả hai điều kiện.", example: "2025/2026" };
const roleIds: Schema = { type: "array", minItems: 1, maxItems: 35, uniqueItems: true, items: { type: "string", enum: roles.map(r => r.id) }, description: "Các vai trò phải cùng nhóm vị trí nhu cầu CLB; đọc mã từ template." };
const money: Schema = { oneOf: [{ type: "number", minimum: 0 }, { type: "string", pattern: "^[0-9]+(\\.[0-9]{1,2})?$" }], description: "Số tiền không âm, tối đa 13 chữ số nguyên và 2 số thập phân; cùng tiền tệ giữa các đầu vào. Decimal trả trong CRUD/lịch sử là chuỗi." };
const nullableMoney: Schema = { anyOf: [{ type: "number", minimum: 0, nullable: true }, { type: "string", pattern: "^[0-9]{1,13}(\\.[0-9]{1,2})?$" }] };
const envelope = (data: Schema) => obj({ status: { type: "string", enum: ["success"] }, data });
const response = (schema: Schema, description = "Thành công") => ({ description, content: { "application/json": { schema } } });
const errorDescriptions: Record<number, string> = {400:"Body/query không hợp lệ",401:"Token thiếu, sai hoặc hết hạn",403:"Cần quyền Admin",404:"Không có bản ghi trong phạm vi được phép",409:"Cấu hình/xung đột dữ liệu",413:"Body quá lớn",500:"Lỗi server"};
const errorResponses = Object.fromEntries(Object.entries(errorDescriptions).map(([code, description]) => [`Error${code}`, response(ref("Error"), description)]));
const errors = Object.fromEntries(Object.keys(errorDescriptions).map(code => [code, { $ref: `#/components/responses/Error${code}` }]));
const operation = (operationId: string, summary: string, schema: Schema, body?: Schema, status = 200) => ({
  operationId, summary, tags: ["Matching V3"], responses: { [status]: response(schema), ...errors },
  ...(body ? { requestBody: { required: true, content: { "application/json": { schema: body } } } } : {}),
});
const quotePolicy = "Cần ít nhất phí hoặc lương dự kiến. Mỗi khoản có số tiền phải kèm nguồn không rỗng; bỏ khoản phải gửi cả giá trị và nguồn = null. PATCH kiểm tra trạng thái sau khi ghép với bản cũ.";
const pathId = { name: "id", in: "path", required: true, schema: id };
const paging = [{ name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } }, { name: "pageSize", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } }];
const batchPaging = {
  page: { type: "integer", minimum: 1, maximum: 2147483647, default: 1, description: "Trang mặc định cho nhóm không ghi đè trong pagination." },
  pageSize: { type: "integer", minimum: 1, maximum: 100, default: 20, description: "Kích thước mặc định cho nhóm không ghi đè trong pagination." },
  pagination: ref("MatchingPagination"),
};
const common = {
  requirementId: id, season, roleIds, configId: id, valuationSource: { ...text, maxLength: 255 },
  strategy: { type: "string", enum: Object.keys(strategies) }, pillarWeights: ref("Weights"), options: ref("Options"),
};
const body = (extra: Record<string, Schema>, required: string[]) => ({ ...obj({ ...common, ...extra }, ["requirementId", "season", "roleIds", ...required], true),
  not: { required: ["strategy", "pillarWeights"] }, description: "Không gửi đồng thời strategy và pillarWeights. Bỏ cả hai dùng cấu hình. Không gửi userId. Dữ liệu thiếu trả HTTP 200 với tổng null." });
const baseResult = {
  player: obj({ id, name: text, position: text, age: { type: "number", nullable: true }, currentClubId: { ...id, nullable: true, description: "CLB hiện tại theo hợp đồng ACTIVE duy nhất; null nếu tự do, chưa rõ hoặc hợp đồng chồng lấn. Không giới hạn tìm kiếm theo CLB của nhu cầu." },
    height: { type: "integer", nullable: true, description: "Chiều cao (cm)." }, preferredFoot: { ...text, nullable: true }, nationality: { ...text, nullable: true },
    dateOfBirth: { type: "string", format: "date-time" }, marketValue: { type: "number", nullable: true, description: "Giá trị thị trường trong hồ sơ cầu thủ (EUR)." },
    currentClub: { ...obj({ id, name: text, league: text, country: text }), nullable: true, description: "CLB của hợp đồng ACTIVE duy nhất; null nếu chưa rõ." },
    contractEndsOn: { type: "string", format: "date-time", nullable: true },
    seasonStats: { ...obj({ season: text, appearances: { type: "integer" }, minutesPlayed: { type: "integer" }, goals: { type: "integer" }, assists: { type: "integer" }, yellowCards: { type: "integer" }, redCards: { type: "integer" } }), nullable: true, description: "Thống kê cơ bản của mùa được tính." },
    highlights: { type: "array", maxItems: 5, description: "Chỉ số đặc trưng: các chỉ số có trọng số của vai trò được chọn (hoặc vai trò tốt nhất), percentile cao trước. percentile null khi cầu thủ không thuộc nhóm vị trí của nhu cầu; estimated=true là giá trị ước tính.",
      items: obj({ key: text, label: text, unit: { type: "string", enum: ["PER_90", "PERCENT"] }, value: { type: "number" }, percentile: { type: "number", nullable: true }, estimated: { type: "boolean" } }) },
    radar: { ...obj({ roleId: text, roleName: text, metrics: { type: "array", description: "Mọi chỉ số có trọng số của vai trò, theo thứ tự trọng số cố định để hình radar so sánh được giữa các cầu thủ.",
      items: obj({ key: text, label: text, unit: { type: "string", enum: ["PER_90", "PERCENT"] }, value: { type: "number" }, percentile: { type: "number", nullable: true }, estimated: { type: "boolean" } }) } }), nullable: true,
      description: "Dữ liệu biểu đồ radar của vai trò được chọn (hoặc vai trò tốt nhất); null khi cầu thủ không có percentile cho nhóm vị trí của nhu cầu." } }), complete: { type: "boolean" },
  status: { type: "string", enum: ["COMPLETE", "INCOMPLETE", "EXCLUDED"] },
  totalScore: nullableScore, financialScore: nullableScore, squadScore: nullableScore, riskScore: nullableScore,
  precision: obj({ total: nullableScore, financial: nullableScore, squad: nullableScore, risk: nullableScore, fee: { type: "number", nullable: true, minimum: 0 } }),
  criteria: obj({ financial: json, squad: json, risk: json, contributions: json }),
  missing: strings, excluded: strings, prosCons: obj({ pros: strings, cons: strings, warnings: strings }),
  saved: { type: "boolean" }, resultId: { ...id, nullable: true },
};
const metaResult = {
  engineVersion: { type: "string", enum: [ENGINE_VERSION] }, implementationStage: { type: "integer", enum: [IMPLEMENTATION_STAGE] },
  requirementId: id, season, evaluatedAt: date,
  config: obj({ id, name: text, version: integer, hash: text, pillarWeights: ref("Weights") }),
  options: ref("Options"), reference: obj({ datasetHash: text, configHash: text, count: integer }),
};
const exampleRequest = { playerId: 1700, requirementId: 42, season: "2025/2026", roleIds: ["POACHER"], strategy: "BALANCED", options: { dataMode: "PROTOTYPE", feeTolerance: .2, wageTolerance: .5 }, save: false };
const schemas: Record<string, Schema> = {
  Error: obj({ status: { type: "string", enum: ["error"] }, message: text }),
  Weights: { ...obj({ financial: { type: "number", minimum: 0 }, squad: { type: "number", minimum: 0 }, risk: { type: "number", minimum: 0 } }, undefined, true), description: "Tổng phải dương; backend chuẩn hóa về 1 và trả trọng số thực trong data.config.pillarWeights." },
  Options: { ...obj({
    dataMode: { type: "string", enum: ["PROTOTYPE", "OBSERVED_ONLY"] },
    minMinutes: { type: "integer", minimum: 0 }, minimumRoleScore: { type: "number", minimum: 0, maximum: 100 },
    allowPositionShift: { type: "boolean" }, feeTolerance: { type: "number", minimum: 0, maximum: 10, description: "0.2 = 20%; đúng giới hạn vẫn đủ điều kiện với điểm phí 0." },
    wageTolerance: { type: "number", minimum: 0, maximum: 10 }, contractMinYears: { type: "number", minimum: 0 }, contractMaxYears: { type: "number", minimum: 0, maximum: 30 },
    holdingYears: { type: "number", minimum: 0, maximum: 30 }, minimumAge: { type: "number", minimum: 0, maximum: 100, nullable: true }, maximumAge: { type: "number", minimum: 0, maximum: 100, nullable: true },
    preferredFoot: { type: "string", enum: ["LEFT", "RIGHT", "BOTH", null], nullable: true }, leagues: { type: "array", uniqueItems: true, items: { type: "string", enum: leagueNames } }, topN: { type: "integer", minimum: 1, maximum: 100 },
  }, [], true), default: defaultOptions, description: "Luôn lọc theo minAge/maxAge của nhu cầu; minimumAge/maximumAge trong options chỉ thu hẹp thêm khoảng đó. contractMinYears ≤ contractMaxYears; minimumAge ≤ maximumAge. Trần điểm tại 900 phút là 65, có thể không qua minimumRoleScore mặc định 70." },
  EvaluateRequest: { ...body({ playerId: id, save: { type: "boolean", default: false } }, ["playerId"]), example: exampleRequest },
  RankRequest: body({ playerIds: ids, ...batchPaging }, ["playerIds"]),
  SearchRequest: body(batchPaging, []),
  MatchingPageOverride: { ...obj({ page: { type: "integer", minimum: 1, maximum: 2147483647 }, pageSize: { type: "integer", minimum: 1, maximum: 100 } }, [], true), description: "Chỉ ghi đè trường gửi lên; trường bỏ qua lấy page/pageSize chung. Offset phải không vượt 2147483647." },
  MatchingPagination: obj({ ranked: ref("MatchingPageOverride"), incomplete: ref("MatchingPageOverride"), excluded: ref("MatchingPageOverride") }, [], true),
  MatchingGroupMeta: obj({ page: { type: "integer", minimum: 1 }, pageSize: { type: "integer", minimum: 1, maximum: 100 }, total: integer, totalPages: integer }),
  CandidateResult: obj(baseResult),
  Evaluation: obj({ ...metaResult, ...baseResult }),
  Ranking: obj({ ...metaResult, saved: { type: "boolean", enum: [false] },
    ranked: { type: "array", items: { allOf: [ref("CandidateResult"), obj({ rank: { type: "integer", minimum: 1 } })] } },
    incomplete: { type: "array", items: ref("CandidateResult") }, excluded: { type: "array", items: ref("CandidateResult") },
    meta: obj({ page: integer, pageSize: integer, topN: integer, totalCandidates: integer, rankedCount: integer, incompleteCount: integer, excludedCount: integer, rankedPages: integer, totalPages: integer, pagination: obj({ ranked: ref("MatchingGroupMeta"), incomplete: ref("MatchingGroupMeta"), excluded: ref("MatchingGroupMeta") }) }),
  }),
  SquadRequest: obj({ playerId: id, season, configId: id, roleIds, options: obj({ dataMode: { type: "string", enum: ["PROTOTYPE", "OBSERVED_ONLY"] }, allowPositionShift: { type: "boolean" } }, [], true) }, ["playerId", "season"], true),
  RebuildRequest: obj({ season, configId: id, dataMode: { type: "string", enum: ["PROTOTYPE", "OBSERVED_ONLY"] } }, ["season"], true),
  Template: obj({ engineVersion: text, implementationStage: integer, scoringAvailable: { type: "boolean" }, roleScoringAvailable: { type: "boolean" }, matrixVersion: text, config: json, options: ref("Options"), roles: { type: "array", items: obj({ id: text, name: text, description: text, group: text, weights: json }) }, strategies: json, inputMetrics: json, policies: strings }),
  RequirementInput: obj({ clubId: id, position: { type: "string", enum: ["ST","LW","RW","CAM","CDM","CM","CB","RB","LB","GK"] }, minAge: integer, maxAge: integer, budget: money, salaryLimit: money, priority: { type: "integer", minimum: 1 } }, undefined, true),
  QuoteInput: { description: quotePolicy, ...obj({ playerId: id, requirementId: id, estimatedFee: nullableMoney, expectedSalaryPerYear: nullableMoney, feeSource: { ...text, maxLength: 255, nullable: true }, salarySource: { ...text, maxLength: 255, nullable: true } }, ["playerId", "requirementId"], true), anyOf: [
    { required: ["estimatedFee", "feeSource"], properties: { estimatedFee: money, feeSource: { type: "string", minLength: 1, maxLength: 255 } } },
    { required: ["expectedSalaryPerYear", "salarySource"], properties: { expectedSalaryPerYear: money, salarySource: { type: "string", minLength: 1, maxLength: 255 } } },
  ] },
  ShortlistInput: obj({ playerId: id, requirementId: { ...id, nullable: true }, shortlistId: id, priority: { type: "integer", minimum: 1 }, note: { ...text, maxLength: 255, nullable: true } }, ["playerId"], true),
};
const paths: Record<string, unknown> = {
  "/matching/v3/openapi": { get: operation("matchingV3OpenApi", "Hợp đồng OpenAPI JSON nguyên bản, không có envelope", json) },
  "/matching/v3/template": { get: operation("matchingV3Template", "Đọc cấu hình, roleIds và chiến lược", envelope(ref("Template"))) },
  "/matching/v3/squad/preview": { post: operation("matchingV3SquadPreview", "Thử điểm vai trò; không tạo MatchResult", envelope(json), ref("SquadRequest")) },
  "/matching/v3/roles/rebuild": { post: { ...operation("matchingV3Rebuild", "Admin xây cache vai trò; không lưu lịch sử Matching", envelope(json), ref("RebuildRequest")), "x-roles": ["ADMIN"] } },
  "/matching/v3/evaluate": { post: operation("matchingV3Evaluate", "Tính một cầu thủ; save=true chỉ lưu COMPLETE", envelope(ref("Evaluation")), ref("EvaluateRequest")) },
  "/matching/v3/rank": { post: operation("matchingV3Rank", "Xếp hạng 1–100 ID với tập tham chiếu cố định; không lưu", envelope(ref("Ranking")), ref("RankRequest")) },
  "/matching/v3/search": { post: operation("matchingV3Search", "Tự tìm cohort top 5 của mùa; không lưu", envelope(ref("Ranking")), ref("SearchRequest")) },

};

// Schemas for HTTP payloads (not ORM relations). Dates returned by Prisma are ISO
// strings; Decimal responses are strings even when the corresponding input accepts numbers.
const arrayOf = (items: Schema): Schema => ({ type: "array", items });
const nullable = (schema: Schema): Schema => ({ ...schema, nullable: true });
const nullableRef = (name: string): Schema => ({ anyOf: [ref(name), { type: "object", nullable: true, enum: [null] }] });
const enumOf = (values: readonly string[]): Schema => ({ type: "string", enum: values });
const inputText = (max: number): Schema => ({ type: "string", minLength: 1, maxLength: max });
const inputDate: Schema = { type: "string", format: "date", description: "YYYY-MM-DD; backend kiểm tra ngày có thật." };
const decimal: Schema = { type: "string", pattern: "^-?[0-9]+(\\.[0-9]+)?$", description: "Prisma Decimal được trả dưới dạng string; không ép null thành 0." };
const nullableDecimal = nullable(decimal);
const count: Schema = { type: "integer", minimum: 0, maximum: 2147483647 };
const positive: Schema = { ...count, minimum: 1 };
const statsSeason: Schema = { type: "string", pattern: "^[0-9]{4}/[0-9]{4}$", description: "Hai năm liên tiếp. CRUD thống kê không bắt buộc mùa đã kết thúc; Matching thì có." };
const positionInput: Schema = { ...inputText(50), description: "Mã chuẩn ST,LW,RW,CDM,CAM,CM,CB,RB,LB,GK. Có quy đổi CF/SS→ST, RWB→RB, LWB→LB, RCM/LCM→CM, LM→LW, RM→RW; không phân biệt hoa thường." };
const foot: Schema = { type: "string", enum: ["LEFT", "RIGHT", "BOTH", null], nullable: true };
const patch = (properties: Record<string, Schema>, description?: string): Schema => ({
  ...obj(properties, [], true), minProperties: 1, ...(description ? { description } : {}),
});
const paged = (items: Schema): Schema => obj({ status: { type: "string", enum: ["success"] }, data: arrayOf(items), meta: ref("PageMeta") });
const query = (name: string, schema: Schema, description?: string) => ({ name, in: "query", schema, ...(description ? { description } : {}) });
const playerParam = { name: "playerId", in: "path", required: true, schema: id };
const admin = { "x-roles": ["ADMIN"], description: "Chỉ Admin. Backend kiểm tra quyền; ẩn nút trên FE không thay thế kiểm tra này." };
const ownerDescription = "Scout chỉ truy cập dữ liệu của mình; Admin truy cập tất cả. Bản ghi ngoài phạm vi trả 404. Chủ sở hữu do backend xác định.";
const removal = (operationId: string, summary: string, restricted = false) => ({
  operationId, summary, ...(restricted ? admin : {}),
  responses: { "204": { description: "Thành công, không có response body; không gọi response.json()." }, ...errors },
});
const getList = (operationId: string, item: string, parameters: object[] = paging, restricted = false) => ({
  ...operation(operationId, `Danh sách ${item}`, paged(ref(item))),
  parameters, "x-pagination": "page", "x-unsupported-query": 400,
  ...(restricted ? admin : {}),
});
function crud(path: string, name: string, item: string, create: string, update: string, catalog = true, parameters: object[] = paging) {
  paths[path] = {
    get: getList(`list${name}`, item, parameters),
    post: { ...operation(`create${name}`, `Tạo ${item}`, envelope(ref(item)), ref(create), 201), ...(catalog ? admin : { description: ownerDescription }) },
  };
  paths[`${path}/{id}`] = { parameters: [pathId],
    get: operation(`get${name}`, `Chi tiết ${item}`, envelope(ref(item))),
    patch: { ...operation(`update${name}`, `Sửa ${item}`, envelope(ref(item)), ref(update)), ...(catalog ? admin : { description: ownerDescription }) },
    delete: removal(`delete${name}`, `Xóa ${item}`, catalog),
  };
}

const clubFields = { name: inputText(100), country: inputText(100), league: inputText(100), foundedYear: nullable({ ...positive, description: "Từ 1 đến năm hiện tại hoặc null." }) };
const playerFields = {
  name: inputText(100), dateOfBirth: { ...inputDate, description: "Ngày sinh không được nằm trong tương lai." },
  nationality: inputText(100), position: positionInput, marketValue: nullableMoney,
  height: nullable(positive), preferredFoot: foot,
  secondaryPositions: { ...arrayOf(positionInput), uniqueItems: true, description: "Không trùng sau quy đổi và không trùng vị trí chính." },
};
const statCounts = Object.fromEntries(["appearances", "minutesPlayed", "goals", "assists", "yellowCards", "redCards"].map(key => [key, count]));
const statOptional = Object.fromEntries(["tacklesWon", "interceptions", "keyPasses", "passesCompleted", "passesAttempted"].map(key => [key, nullable(count)]));
const statFields = {
  ...statCounts, ...statOptional,
  positionMinutes: nullable({ type: "object", additionalProperties: count, description: "Số phút theo mã vị trí chuẩn; tổng không vượt minutesPlayed. Có phút phải có nguồn." }),
  positionMinutesSource: nullable(inputText(255)),
};
const numericIdInput: Schema = { oneOf: [id, { type: "string", pattern: "^[0-9]+$" }], description: "Contract CRUD nhận ID số hoặc chuỗi số nguyên trong phạm vi 1..2147483647." };
const contractFields = { playerId: numericIdInput, clubId: numericIdInput, startDate: inputDate, endDate: inputDate, salaryPerYear: money, releaseClause: nullableMoney, status: enumOf(Object.values(ContractStatus)) };
const injuryFields = { injuryType: inputText(100), bodyRegion: nullable(inputText(50)), startDate: inputDate, endDate: nullable(inputDate) };
const userFields = {
  username: { type: "string", pattern: "^[a-zA-Z0-9_]{3,50}$", description: "Trim rồi lưu chữ thường." },
  email: { type: "string", format: "email", maxLength: 100 }, password: { type: "string", minLength: 8, maxLength: 128, writeOnly: true }, role: enumOf(Object.values(UserRole)),
};
const transferFields = { playerId: id, fromClubId: nullable(id), toClubId: id, transferDate: inputDate, type: enumOf(Object.values(TransferType)), fee: nullableMoney, reliability: enumOf(Object.values(DataReliability)), source: nullable(inputText(2000)) };
const valuationFields = { valuedAt: { ...inputDate, description: "Không được ở tương lai." }, marketValue: money, source: inputText(255), reliability: enumOf(Object.values(DataReliability)) };
const quoteFields = { estimatedFee: nullableMoney, expectedSalaryPerYear: nullableMoney, feeSource: nullable(inputText(255)), salarySource: nullable(inputText(255)) };
const weightInput: Schema = { oneOf: [{ type: "number", minimum: 0, maximum: 1, multipleOf: .0001 }, { type: "string", pattern: "^(0(\\.[0-9]{1,4})?|1(\\.0{1,4})?)$" }] };
const childWeight: Schema = { type: "number", minimum: 0, maximum: 1, multipleOf: .0001 };
const configFields = { name: inputText(100), version: positive, financialWeight: weightInput, squadWeight: weightInput, riskWeight: weightInput, criteriaWeights: ref("CriteriaWeights"), parameters: ref("ConfigParameters") };

Object.assign(schemas, {
  PageMeta: obj({ page: positive, pageSize: { ...positive, maximum: 100 }, total: integer }),
  User: obj({ id, username: text, email: { type: "string", format: "email" }, role: enumOf(Object.values(UserRole)), createdAt: date }),
  LoginSession: obj({ accessToken: { type: "string", pattern: "^[a-f0-9]{64}$" }, tokenType: { type: "string", enum: ["Bearer"] }, expiresAt: date, user: ref("User") }),
  Club: obj({ id, transfermarktId: nullable(id), name: text, country: text, league: text, foundedYear: nullable(positive) }),
  Player: obj({ id, transfermarktId: nullable(id), name: text, dateOfBirth: date, nationality: text, position: text, marketValue: nullableDecimal, height: nullable(positive), preferredFoot: foot, secondaryPositions: strings }),
  ClubCreateInput: obj(clubFields, ["name", "country", "league"]), // POST historically ignores extra keys; PATCH rejects them.
  ClubUpdateInput: patch(clubFields),
  PlayerCreateInput: obj(playerFields, ["name", "dateOfBirth", "nationality", "position", "marketValue", "height", "preferredFoot"], true),
  PlayerUpdateInput: patch(playerFields),
  StatsEstimate: obj({ statsId: id, method: text, values: json, evidence: json, generatedAt: date }),
  MetricValue: obj({ value: nullable({ type: "number" }), unit: enumOf(["PER_90", "PERCENT"]), status: enumOf(["OBSERVED", "DERIVED", "ESTIMATED", "MISSING"]), basis: text }),
  StatsMetrics: obj({ statsId: id, method: text, inputHash: text, sourceHash: text, values: { type: "object", additionalProperties: ref("MetricValue") }, evidence: json, generatedAt: date, stale: { type: "boolean" } }),
  PlayerStats: obj({ id, playerId: id, season: statsSeason, ...statFields, estimate: nullableRef("StatsEstimate"), playerName: text, passAccuracy: nullableScore }),
  PlayerStatsDetail: { allOf: [ref("PlayerStats"), obj({ metrics: nullableRef("StatsMetrics") })] },
  StatsCreateInput: { ...obj({ playerId: id, season: statsSeason, ...statFields }, ["playerId", "season", ...Object.keys(statCounts)], true), description: "Số lần chuyền thành công không vượt tổng số lần thử. Chỉ số tùy chọn thiếu/null được giữ là null." },
  StatsUpdateInput: patch(statFields, "Không đổi playerId/season. Sửa thống kê nền xóa estimates/metrics đã suy luận; sửa riêng positionMinutes không xóa metrics."),
  Contract: obj({ id, playerId: id, clubId: id, startDate: date, endDate: date, salaryPerYear: decimal, releaseClause: nullableDecimal, status: enumOf(Object.values(ContractStatus)) }),
  ContractCreateInput: { ...obj(contractFields, ["playerId", "clubId", "startDate", "endDate", "salaryPerYear", "status"], true), description: "endDate sau startDate. Một cầu thủ chỉ có một hợp đồng ACTIVE." },
  ContractUpdateInput: patch(contractFields, "Ghép với bản cũ để kiểm tra ngày và ràng buộc hợp đồng ACTIVE."),
  Injury: obj({ id, playerId: id, injuryType: text, bodyRegion: nullable(text), startDate: date, endDate: nullable(date), daysMissed: integer }),
  InjuryCreateInput: { ...obj({ playerId: id, ...injuryFields }, ["playerId", "injuryType", "startDate"], true), description: "Ngày không ở tương lai; endDate không trước startDate. bodyRegion được trim, viết hoa và thay khoảng trắng bằng dấu gạch dưới." },
  InjuryUpdateInput: patch(injuryFields, "playerId giữ nguyên. endDate:null nghĩa là chưa ghi nhận ngày hồi phục."),
  UserCreateInput: obj(userFields, ["username", "email", "password"], true),
  UserUpdateInput: patch(userFields, "Không tự xóa/hạ quyền; không xóa/hạ Admin cuối. Xung đột trả 409. Response không có passwordHash."),
  Requirement: obj({ id, clubId: id, userId: id, position: text, minAge: integer, maxAge: integer, budget: decimal, salaryLimit: decimal, priority: positive }),
  RequirementUpdateInput: patch(schemas.RequirementInput!.properties as Record<string, Schema>, "Không đổi userId; minAge ≤ maxAge. CRUD hiện cho phép budget/salaryLimit bằng 0; Matching V3 yêu cầu cả hai lớn hơn 0."),
  ShortlistItem: obj({ id, userId: id, playerId: id, shortlistId: id, requirementId: nullable(id), priority: positive, note: nullable(text), createdAt: date }),
  ShortlistItemUpdateInput: patch({ requirementId: nullable(id), priority: positive, note: nullable({ ...text, maxLength: 255 }) }),
  Shortlist: obj({ id, userId: id, name: text, defaultOwnerId: nullable(id), createdAt: date }),
  ShortlistWithCount: { allOf: [ref("Shortlist"), obj({ _count: obj({ items: integer }) })] },
  ShortlistNameInput: obj({ name: inputText(100) }, undefined, true),
  Transfer: obj({ id, playerId: id, fromClubId: nullable(id), toClubId: id, transferDate: date, type: enumOf(Object.values(TransferType)), fee: nullableDecimal, reliability: enumOf(Object.values(DataReliability)), source: nullable(text) }),
  TransferCreateInput: { ...obj(transferFields, ["playerId", "toClubId", "transferDate", "type"], true), description: "CLB đi/đến khác nhau. FREE chỉ có fee=0 hoặc null. Có fee phải có source và reliability khác UNKNOWN. Không tự sửa Contract/Player." },
  TransferUpdateInput: patch(transferFields, "Kiểm tra ràng buộc trên bản ghi sau khi ghép PATCH."),
  Valuation: obj({ id, playerId: id, valuedAt: date, marketValue: decimal, source: text, reliability: enumOf(Object.values(DataReliability)), recordedAt: date }),
  ValuationCreateInput: obj({ playerId: id, ...valuationFields }, ["playerId", "valuedAt", "marketValue", "source"], true),
  ValuationUpdateInput: patch(valuationFields, "Không nhận playerId hoặc recordedAt. Không tự cập nhật Player.marketValue."),
  MatchingInput: obj({ id, userId: id, playerId: id, requirementId: id, estimatedFee: nullableDecimal, expectedSalaryPerYear: nullableDecimal, feeSource: nullable(text), salarySource: nullable(text), createdAt: date, updatedAt: date }),
  QuoteUpdateInput: patch(quoteFields, quotePolicy + " Không đổi playerId/requirementId/userId."),
  Verification: obj({ playerId: id, injuryCoveredFrom: nullable(date), injuryCoveredThrough: nullable(date), injuryVerifiedAt: nullable(date), injuryVerifiedById: nullable(id), injurySource: nullable(text), registrationStatus: enumOf(Object.values(PlayerRegistrationStatus)), registrationAsOf: nullable(date), registrationVerifiedAt: nullable(date), registrationVerifiedById: nullable(id), registrationSource: nullable(text) }),
  VerificationInput: patch({
    injuryHistory: nullable(obj({ coveredFrom: inputDate, coveredThrough: inputDate, source: inputText(255) }, undefined, true)),
    registration: nullable(obj({ status: enumOf(["FREE_AGENT", "CONTRACTED"]), asOf: inputDate, source: inputText(255) }, undefined, true)),
  }, "PATCH upsert theo playerId. Mỗi mục được gửi thay toàn bộ mục đó; mục bỏ qua giữ nguyên. null xóa xác minh của mục. Các ngày không ở tương lai/không trước ngày sinh; coveredFrom ≤ coveredThrough. Còn hợp đồng ACTIVE tại asOf thì không xác minh FREE_AGENT (409)."),
  Notification: obj({ id, userId: id, playerId: nullable(id), type: enumOf(Object.values(NotificationType)), title: text, content: text, eventKey: text, createdAt: date, readAt: nullable(date) }),
  NotificationInput: obj({ userId: id, playerId: nullable(id), type: enumOf(Object.values(NotificationType)), title: inputText(255), content: inputText(5000), eventKey: inputText(255) }, ["userId", "type", "title", "content", "eventKey"], true),
  NotificationUpdateInput: obj({ isRead: { type: "boolean" } }, undefined, true),
  CriteriaWeights: { ...obj({ financial: obj({ fee: childWeight, salary: childWeight, contract: childWeight }, undefined, true), squad: obj({ role: { type: "number", enum: [1] } }, undefined, true), risk: obj({ injury: childWeight, resale: childWeight }, undefined, true) }, undefined, true), description: "Mỗi nhóm cộng đúng 1; không nhận tiêu chí V1." },
  ConfigParameters: obj({ engineVersion: { type: "string", enum: [ENGINE_VERSION] }, matrixVersion: { type: "string", enum: [matrixVersion] }, settings: ref("Settings") }, undefined, true),
  ConfigCreateInput: { ...obj(configFields, undefined, true), description: "Tạo từ template.data.config, đổi name/version. Tổng ba trụ cột bằng 1. Không nhận isActive; dùng endpoint activate." },
  ConfigUpdateInput: patch(configFields, "Chỉ sửa cấu hình V3 chưa có kết quả; ghép rồi kiểm tra lại toàn bộ cấu hình. Không đổi isActive trực tiếp."),
  ScoringConfig: obj({ id, name: text, version: positive, financialWeight: decimal, squadWeight: decimal, riskWeight: decimal, criteriaWeights: { ...json, description: "V3 dùng CriteriaWeights; cấu hình lịch sử có thể giữ tiêu chí phiên bản cũ." }, parameters: json, isActive: { type: "boolean" }, createdAt: date }),
  MatchResult: obj({ id, userId: id, playerId: id, requirementId: id, configId: id, totalScore: decimal, financialScore: nullableDecimal, squadScore: nullableDecimal, riskScore: nullableDecimal, criteriaScores: json, prosCons: json, inputSnapshot: json, evaluatedAt: date }),
  AuditLog: obj({ id, entityType: text, entityId: id, action: enumOf(Object.values(AuditAction)), oldValue: { description: "Giá trị JSON trước thay đổi hoặc null; cấu trúc phụ thuộc thực thể." }, newValue: { description: "Giá trị JSON sau thay đổi hoặc null; cấu trúc phụ thuộc thực thể." }, actorId: id, createdAt: date, ipAddress: nullable(text) }),
});

// Template settings are real keys/defaults from the engine; no manually maintained duplicate values.
const numericSettings = ["referenceMinMinutes", "minimumReferencePlayers", "smoothingPrior", "fullMinutes", "minutesWeight", "capBonus", "marketValueFeeMultiplier", "valuationMaxAgeDays", "valuationMinimumPoints"];
schemas.Settings = obj({
  ...Object.fromEntries(numericSettings.map(key => [key, { type: "number", minimum: 0 }])),
  ratioMean: enumOf(["ATTEMPT_WEIGHTED", "PLAYER_MEAN"]), trackingTransfers: { type: "object", additionalProperties: { type: "object", additionalProperties: { type: "number", minimum: 0, maximum: 1 } } },
  allowMarketValueFeeEstimate: { type: "boolean" }, missingInjuryScore: { type: "number", enum: [70, null], nullable: true }, volatilitySample: { type: "boolean" },
}, undefined, true);
schemas.TemplateConfig = obj({ ...configFields, financialWeight: { type: "number" }, squadWeight: { type: "number" }, riskWeight: { type: "number" } }, undefined, true);
(schemas.Template!.properties as Record<string, Schema>).config = ref("TemplateConfig");
// Historical parameters/snapshots are deliberately free-form JSON: old snapshots must remain readable.

// Preserve the seven existing V3 operations; all other routes below mirror the grouped routers.
Object.assign(paths, {
  "/health": { get: { operationId: "health", summary: "Liveness của API; không kiểm tra kết nối database", security: [], responses: { "200": response(obj({ status: { type: "string", enum: ["success"] }, message: text })) } } },
  "/auth/login": { post: { ...operation("login", "Đăng nhập: tối đa 20 lần/15 phút/IP, kể cả lần thành công", envelope(ref("LoginSession")), obj({ email: { type: "string", format: "email", maxLength: 100 }, password: { type: "string", minLength: 1, maxLength: 128 } }, undefined, true)), security: [], responses: { "200": response(envelope(ref("LoginSession"))), ...errors, "429": { ...response(ref("Error"), "Vượt giới hạn đăng nhập"), headers: { "Retry-After": { schema: { type: "string" }, description: "Số giây cần chờ." } } } } } },
  "/auth/register": { post: { ...operation("register", "Đăng ký công khai: luôn tạo SCOUT, trả phiên như đăng nhập; tối đa 10 lần/giờ/IP", envelope(ref("LoginSession")), obj({ username: { type: "string", pattern: "^[a-zA-Z0-9_]{3,50}$", description: "Lưu dạng chữ thường." }, email: { type: "string", format: "email", maxLength: 100 }, password: { type: "string", minLength: 8, maxLength: 128 } }, undefined, true), 201), security: [], responses: { "201": response(envelope(ref("LoginSession"))), ...errors, "429": { ...response(ref("Error"), "Vượt giới hạn đăng ký"), headers: { "Retry-After": { schema: { type: "string" }, description: "Số giây cần chờ." } } } } } },
  "/auth/me": { get: operation("me", "Tài khoản hiện tại; không có passwordHash", envelope(ref("User"))) },
  "/auth/logout": { post: removal("logout", "Hủy token đăng nhập hiện tại") },
});
crud("/clubs", "Club", "Club", "ClubCreateInput", "ClubUpdateInput", true, [...paging, query("q", { ...text, maxLength: 100 }, "Tìm một phần tên, không phân biệt hoa thường; chuỗi trắng coi như không lọc."), query("country", inputText(100)), query("league", inputText(100))]);
crud("/players", "Player", "Player", "PlayerCreateInput", "PlayerUpdateInput", true, [...paging, query("q", { ...text, maxLength: 100 }), query("position", positionInput, "Lọc vị trí chính sau quy đổi; không tự lọc vị trí phụ."), query("league", enumOf(leagueNames), "Giải trong evidence.leagues của metrics mùa thống kê. Thiếu season thì dùng 2025/2026 và tính thêm cầu thủ đang có hợp đồng ACTIVE với CLB thuộc giải đó; có season thì chỉ xét dữ liệu thống kê của mùa đó."), query("clubId", id, "CLB cầu thủ đã thi đấu trong mùa; một cầu thủ có thể thuộc nhiều CLB. Thiếu season thì dùng 2025/2026 và tính thêm cầu thủ đang có hợp đồng ACTIVE với CLB; có season thì chỉ xét dữ liệu thi đấu của mùa đó."), query("season", statsSeason)]);
crud("/player-stats", "PlayerStats", "PlayerStats", "StatsCreateInput", "StatsUpdateInput", true, [...paging, query("playerId", id), query("season", statsSeason)]);
(paths["/player-stats/{id}"] as Record<string, unknown>).get = {
  ...operation("getPlayerStats", "ID trên đường dẫn là ID thống kê, không phải playerId; gồm metrics và stale", envelope(ref("PlayerStatsDetail"))),
};
for (const method of ["post", "patch"]) {
  const path = method === "post" ? "/player-stats" : "/player-stats/{id}";
  const entry = (paths[path] as Record<string, Record<string, unknown>>)[method!]!;
  entry.responses = { [method === "post" ? "201" : "200"]: response(envelope(ref("PlayerStatsDetail"))), ...errors };
}
crud("/contracts", "Contract", "Contract", "ContractCreateInput", "ContractUpdateInput", true, [...paging, query("playerId", id), query("clubId", id), query("status", enumOf(Object.values(ContractStatus)))]);
crud("/injury-history", "Injury", "Injury", "InjuryCreateInput", "InjuryUpdateInput", true, [...paging, query("playerId", id)]);
crud("/users", "User", "User", "UserCreateInput", "UserUpdateInput", true, [...paging, query("q", { ...text, maxLength: 100 }, "Tìm username hoặc email, không phân biệt hoa thường."), query("role", enumOf(Object.values(UserRole)))]);
for (const path of ["/users", "/users/{id}"]) {
  const entry = paths[path] as Record<string, Record<string, unknown>>;
  for (const method of ["get", "post", "patch", "delete"]) if (entry[method]) Object.assign(entry[method]!, admin);
}
crud("/club-requirements", "Requirement", "Requirement", "RequirementInput", "RequirementUpdateInput", false, [...paging, query("clubId", id), query("position", positionInput)]);
crud("/shortlist-items", "ShortlistItem", "ShortlistItem", "ShortlistInput", "ShortlistItemUpdateInput", false, [...paging, query("playerId", id), query("requirementId", id), query("shortlistId", id)]);
crud("/shortlist-lists", "Shortlist", "ShortlistWithCount", "ShortlistNameInput", "ShortlistNameInput", false, paging);
// Create/rename return scalars; list/detail include _count only.
for (const [path, method] of [["/shortlist-lists", "post"], ["/shortlist-lists/{id}", "patch"]]) {
  const op = (paths[path!] as Record<string, Record<string, unknown>>)[method!]!;
  op.responses = { [method === "post" ? "201" : "200"]: response(envelope(ref("Shortlist"))), ...errors };
}
(paths["/shortlist-lists"] as Record<string, Record<string, unknown>>).get!.description = ownerDescription;
paths["/shortlist-lists/{id}/items"] = { parameters: [pathId], get: { ...operation("shortlistListItems", "Các mục trong một danh sách; ưu tiên tăng dần", paged(ref("ShortlistItem"))), parameters: paging, description: ownerDescription, "x-pagination": "page", "x-unsupported-query": 400 } };
crud("/transfers", "Transfer", "Transfer", "TransferCreateInput", "TransferUpdateInput", true, [...paging, query("playerId", id), query("clubId", id, "CLB đi hoặc CLB đến.")]);
crud("/market-value-history", "Valuation", "Valuation", "ValuationCreateInput", "ValuationUpdateInput", true, [...paging, query("playerId", id)]);
crud("/matching-inputs", "Quote", "MatchingInput", "QuoteInput", "QuoteUpdateInput", false, [...paging, query("playerId", id), query("requirementId", id)]);
paths["/player-data-verifications"] = { get: getList("listVerifications", "Verification", [...paging, query("playerId", id)]) };
paths["/player-data-verifications/{playerId}"] = { parameters: [playerParam],
  get: operation("getVerification", "Xác minh theo ID cầu thủ", envelope(ref("Verification"))),
  patch: { ...operation("saveVerification", "Admin tạo/cập nhật xác minh", envelope(ref("Verification")), ref("VerificationInput")), ...admin },
  delete: removal("deleteVerification", "Xóa xác minh theo ID cầu thủ", true),
};
crud("/notifications", "Notification", "Notification", "NotificationInput", "NotificationUpdateInput", false, [...paging, query("unread", { type: "boolean" }, "true: chưa đọc; false: đã đọc.")]);
Object.assign((paths["/notifications"] as Record<string, object>).post!, admin);
paths["/scoring-configs"] = { get: getList("listConfigs", "ScoringConfig", paging, true), post: { ...operation("createConfig", "Tạo cấu hình V3 từ template", envelope(ref("ScoringConfig")), ref("ConfigCreateInput"), 201), ...admin } };
paths["/scoring-configs/active"] = { get: operation("activeConfig", "Scout/Admin đọc cấu hình active; chưa có trả 404", envelope(ref("ScoringConfig"))) };
paths["/scoring-configs/{id}"] = { parameters: [pathId], get: { ...operation("getConfig", "Admin đọc cấu hình", envelope(ref("ScoringConfig"))), ...admin }, patch: { ...operation("updateConfig", "Sửa cấu hình V3 chưa được dùng", envelope(ref("ScoringConfig")), ref("ConfigUpdateInput")), ...admin }, delete: removal("deleteConfig", "Chỉ xóa cấu hình không active, chưa có kết quả", true) };
paths["/scoring-configs/{id}/activate"] = { parameters: [pathId], post: { ...operation("activateConfig", "Kích hoạt cấu hình V3, tắt cấu hình active trước trong transaction", envelope(ref("ScoringConfig"))), ...admin } };
paths["/match-results"] = { get: { ...getList("history", "MatchResult", [...paging, query("playerId", id), query("requirementId", id)]), description: ownerDescription + " Không nhận điểm tự nhập; POST/PATCH trả 405." } };
paths["/match-results/{id}"] = { parameters: [pathId], get: operation("historyDetail", "Snapshot lịch sử; dữ liệu cũ không bị tính lại", envelope(ref("MatchResult"))), delete: removal("deleteMatchResult", "Xóa lịch sử trong phạm vi quyền") };
paths["/audit-logs"] = { get: getList("listAuditLogs", "AuditLog", [...paging, query("entityType", inputText(100)), query("entityId", id), query("actorId", id), query("from", inputDate), query("to", inputDate, "Bao gồm hết ngày to; from ≤ to.")], true) };
paths["/audit-logs/{id}"] = { parameters: [pathId], get: { ...operation("getAuditLog", "Audit chỉ được đọc; ghi/sửa/xóa trả 405", envelope(ref("AuditLog"))), ...admin } };

Object.assign(schemas, {
  RoleDefinition: obj({ id: text, name: text, description: text, group: enumOf(["CB", "FULLBACK", "MIDFIELD", "CAM", "WING", "ST", "GK"]), weights: { type: "object", additionalProperties: { type: "number" } } }),
  RoleScore: obj({
    roleId: text, roleName: text, group: text, score: nullableScore, quality: nullableScore, beforeCap: nullableScore, cap: nullableScore,
    capApplied: { type: "boolean" }, weights: { type: "object", additionalProperties: { type: "number" } },
    missing: arrayOf(obj({ metric: text, reason: text })), transfers: arrayOf(obj({ from: text, to: text, weight: { type: "number" } })), estimatedWeight: { type: "number" },
    eligible: { type: "boolean" }, basis: enumOf(["PRIMARY", "NOT_ADJACENT", "USER_ALLOWED_SHIFT", "POSITION_MINUTES"]), share: nullable({ type: "number" }),
  }, ["roleId", "roleName", "group", "score", "quality", "beforeCap", "cap", "capApplied", "weights", "missing", "transfers", "estimatedWeight"]),
  MetricExplanation: obj({ raw: { type: "number" }, adjusted: { type: "number" }, percentile: nullableScore, status: text, basis: text,
    less: integer, equal: integer, referenceCount: integer, referenceEstimated: integer, mean: nullable({ type: "number" }) }),
  MetricExplanations: { type: "object", additionalProperties: { type: "object", additionalProperties: ref("MetricExplanation") } },
  SquadPreview: obj({
    engineVersion: text, algorithm: text, implementationStage: integer, fullMatchingAvailable: { type: "boolean" }, savedHistory: { type: "boolean", enum: [false] },
    player: obj({ id, name: text, position: text }), season: statsSeason, dataMode: enumOf(["PROTOTYPE", "OBSERVED_ONLY"]), metricsStale: { type: "boolean" },
    config: obj({ id, name: text, version: positive }), reference: json, cache: obj({ hit: { type: "boolean" }, saved: { type: "boolean" } }),
    minutesPlayed: integer, minutesScore: nullableScore, cap: nullableScore, roles: arrayOf(ref("RoleScore")), metricsByGroup: ref("MetricExplanations"),
    topRoles: arrayOf(ref("RoleScore")), selectedRole: nullableRef("RoleScore"), squadScore: nullableScore, ambiguousTopRole: { type: "boolean" }, warnings: strings,
  }),
  RebuildResult: obj({ season: statsSeason, dataMode: enumOf(["PROTOTYPE", "OBSERVED_ONLY"]), datasetHash: text, configHash: text, players: integer, completePlayers: integer, referenceCount: integer, savedHistory: { type: "boolean", enum: [false] } }),
});
const templateProperties = schemas.Template!.properties as Record<string, Schema>;
templateProperties.roles = arrayOf(ref("RoleDefinition"));
templateProperties.strategies = obj(Object.fromEntries(Object.keys(strategies).map(name => [name, ref("Weights")])));
templateProperties.inputMetrics = obj({ outfield: strings, goalkeeper: strings, percentage: strings, smoothingRequiresCounts: strings, statuses: strings, signed: strings });
const requirementProperties = schemas.RequirementInput!.properties as Record<string, Schema>;
requirementProperties.position = positionInput;
(paths["/matching/v3/squad/preview"] as Record<string, Record<string, unknown>>).post!.responses = { "200": response(envelope(ref("SquadPreview"))), ...errors };
(paths["/matching/v3/roles/rebuild"] as Record<string, Record<string, unknown>>).post!.responses = { "200": response(envelope(ref("RebuildResult"))), ...errors };
(schemas.Ranking as Schema).description = "pagination cho phép page/pageSize độc lập từng nhóm; bỏ qua trường nào thì dùng page/pageSize chung (mặc định 1/20), tương thích request cũ. FE đọc meta.pagination.<nhóm> để điều khiển tab. ranked.total là số kết quả sau giới hạn topN, còn meta.rankedCount là số người đủ điểm trước topN. Nhóm rỗng có totalPages=0; trang vượt tổng trả []. meta.page/pageSize là giá trị mặc định chung; rankedPages và totalPages giữ để tương thích.";
for (const [path, value] of Object.entries(paths)) {
  const entry = value as Record<string, Record<string, unknown>>;
  const group = path.startsWith("/matching/v3") ? "Matching V3" : path.startsWith("/auth/") ? "Auth" : path === "/health" ? "System"
    : ["/users", "/scoring-configs", "/audit-logs"].some(prefix => path.startsWith(prefix)) ? "Admin"
    : ["/club-requirements", "/shortlist", "/matching-inputs", "/match-results", "/notifications"].some(prefix => path.startsWith(prefix)) ? "Scouting" : "Catalog";
  for (const method of ["get", "post", "patch", "delete"]) {
    const op = entry[method];
    if (!op) continue;
    op.tags = [group];
    if (op.security === undefined && op["x-roles"] === undefined) op["x-roles"] = ["SCOUT", "ADMIN"];
    if (["/club-requirements", "/shortlist", "/matching-inputs", "/match-results", "/notifications"].some(prefix => path.startsWith(prefix))) op["x-ownership"] = ownerDescription;
  }
}

export const matchingV3OpenApi = {
  openapi: "3.0.3", info: { title: "Football Transfer — Backend API", version: ENGINE_VERSION,
    description: "Hợp đồng toàn bộ endpoint HTTP hiện có của backend, gồm CRUD, xác thực, quản trị và Matching V3. Mọi GET danh sách có phân trang page/pageSize và meta; query không hỗ trợ trả 400. JSON evidence/snapshot có cấu trúc theo nguồn hoặc phiên bản nên được giữ mở; các trường HTTP cố định có schema riêng. Chỉ có engine V3; endpoint V1 đã gỡ. Bearer token dạng opaque, không phải JWT. Điểm live là number/null; Decimal trong CRUD/lịch sử là string. Null là chưa biết, không phải 0. Chọn nguồn giá nếu có nhiều nguồn; dữ liệu thiếu vẫn HTTP 200. Bản mô tả được sinh từ mã nguồn, không chứa token hay tài khoản mẫu thật." },
  servers: [{ url: "http://localhost:3000/api", description: "Đổi URL này thành backend của bạn" }],
  security: [{ bearerAuth: [] }], tags: ["System", "Auth", "Catalog", "Scouting", "Admin", "Matching V3"].map(name => ({ name })), paths,
  components: { responses: errorResponses, securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", description: "accessToken từ POST /auth/login" } }, schemas },
  "x-scope": "FULL_BACKEND",
  "x-engine-version": ENGINE_VERSION, "x-matrix-version": matrixVersion,
};
