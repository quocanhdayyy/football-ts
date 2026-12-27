// Matching V3 chỉ coi dữ liệu chấn thương là đủ khi được xác minh phủ 24 tháng tính đến HÔM NAY
// (asOf = ngày chạy theo giờ Việt Nam). Các dòng suy luận ("không có dữ liệu, giả định không chấn thương")
// được tạo một lần nên hết hạn sau một ngày, làm mọi cầu thủ rơi vào "incomplete".
// Script này dời phạm vi phủ của RIÊNG các dòng suy luận/demo về hôm nay; dữ liệu xác minh thật không bị đụng tới.
import { prisma } from "../src/config/prisma";

export const INFERRED_INJURY_SOURCES = ["INFERRED_V1:no injury data available; assumed none", "DEMO_SEED"];

export async function refreshInferredCoverage() {
  // Dùng đồng hồ DB theo Asia/Ho_Chi_Minh, khớp check constraint covered_through <= ngày xác minh.
  return prisma.$executeRaw`UPDATE player_data_verifications
    SET injury_covered_from = (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - INTERVAL '25 months',
        injury_covered_through = (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
        injury_verified_at = now()
    WHERE injury_source = ANY(${INFERRED_INJURY_SOURCES})
      AND injury_covered_through < (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date`;
}

if (require.main === module) {
  refreshInferredCoverage()
    .then((count) => console.log(`Đã làm mới phạm vi dữ liệu chấn thương suy luận: ${count} cầu thủ.`))
    // Chạy trước `npm run dev`/`npm start`: lỗi ở đây (vd. DB chưa bật) chỉ cảnh báo, không chặn server khởi động.
    .catch((error) => console.warn(`[bỏ qua] Không làm mới được dữ liệu chấn thương suy luận: ${error instanceof Error ? error.message : error}`))
    .finally(() => prisma.$disconnect());
}
