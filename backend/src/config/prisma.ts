import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("Thiếu DATABASE_URL trong cấu hình môi trường");
}

// The adapter drops the offset of timestamptz values when the session time zone
// is not UTC (this server defaults to Asia/Ho_Chi_Minh), shifting every
// timestamp by 7 hours. Pin the app's sessions to UTC; SQL that needs local
// days already converts explicitly with AT TIME ZONE 'Asia/Ho_Chi_Minh'.
const adapter = new PrismaPg({ connectionString, options: "-c TimeZone=UTC" });

export const prisma = new PrismaClient({ adapter });