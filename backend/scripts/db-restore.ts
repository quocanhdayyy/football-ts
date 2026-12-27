// Nạp dữ liệu mẫu từ seed/football_transfer.dump vào database đã chạy `prisma migrate deploy`.
// Cần pg_restore (đi kèm PostgreSQL) trong PATH.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { prisma } from "../src/config/prisma";
import { refreshInferredCoverage } from "./refresh-inferred-coverage";

const dumpPath = resolve(__dirname, "../seed/football_transfer.dump");
const force = process.argv.includes("--force");

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Thiếu DATABASE_URL trong .env.");
  if (!existsSync(dumpPath)) throw new Error(`Không tìm thấy ${dumpPath}.`);

  const [users, players, clubs] = await Promise.all([prisma.user.count(), prisma.player.count(), prisma.club.count()]);
  if ((users || players || clubs) && !force) {
    throw new Error(`Database đã có dữ liệu (users=${users}, players=${players}, clubs=${clubs}). `
      + "Chạy `npm run db:restore -- --force` để XÓA toàn bộ dữ liệu hiện có và nạp lại bản mẫu.");
  }

  // Xóa sạch mọi bảng (kể cả dòng scoring_configs mà migration tạo sẵn), giữ lịch sử migration.
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length) {
    await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"public"."${t.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);
  }

  // pg_restore không hiểu tham số ?schema= của Prisma.
  const pgUrl = new URL(url);
  pgUrl.searchParams.delete("schema");
  const result = spawnSync("pg_restore", [
    "--data-only", "--no-owner", "--no-privileges", "--single-transaction", "--exit-on-error",
    "-d", pgUrl.toString(), dumpPath,
  ], { stdio: "inherit" });
  if (result.error) throw new Error(`Không chạy được pg_restore: ${result.error.message}. Thêm thư mục bin của PostgreSQL vào PATH.`);
  if (result.status !== 0) throw new Error("pg_restore thất bại: các bảng đã được làm trống, sửa lỗi phía trên rồi chạy lại `npm run db:restore -- --force`.");
  const refreshed = await refreshInferredCoverage();
  console.log(`Đã làm mới phạm vi dữ liệu chấn thương suy luận cho ${refreshed} cầu thủ.`);

  await prisma.$disconnect();
  console.log("Đã nạp dữ liệu mẫu. Tài khoản: admin@football.local / Admin@12345 (ADMIN), scout@football.local / Scout@12345 (SCOUT).");
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : error);
  await prisma.$disconnect();
  process.exit(1);
});
