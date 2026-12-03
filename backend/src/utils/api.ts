import type { Request, Response, NextFunction, RequestHandler } from "express";
import { Prisma } from "../generated/prisma/client";

export class InputError extends Error {}
export const readObject = (body: unknown, allowed: readonly string[]) => {
  if (!body || typeof body !== "object" || Array.isArray(body) || !Object.keys(body).length) {
    throw new InputError("Body phải là một đối tượng JSON không rỗng.");
  }
  const input = body as Record<string, unknown>;
  if (Object.keys(input).some(field => !allowed.includes(field))) throw new InputError("Body chứa trường không được phép.");
  return input;
};
export const readInteger = (value: unknown, field: string, min = 0): number => {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > 2147483647) {
    throw new InputError(`${field} phải là số nguyên hợp lệ, tối thiểu ${min}.`);
  }
  return value;
};
export const readId = (value: unknown): number => {
  if (typeof value !== "string" || !/^[0-9]+$/.test(value)) throw new InputError("ID không hợp lệ.");
  return readInteger(Number(value), "ID", 1);
};
export const readText = (value: unknown, field: string, max: number): string => {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw new InputError(`${field} phải có từ 1 đến ${max} ký tự.`);
  }
  return value.trim();
};
export const readMoney = (value: unknown, field: string): Prisma.Decimal => {
  if ((typeof value !== "number" && typeof value !== "string") || !/^[0-9]{1,13}(\.[0-9]{1,2})?$/.test(String(value))) {
    throw new InputError(`${field} phải không âm, tối đa 13 chữ số nguyên và 2 chữ số thập phân.`);
  }
  return new Prisma.Decimal(String(value));
};
export const handleCrudError = (
  error: unknown, res: Response, next: NextFunction,
  messages: { missing: string; reference: string; duplicate: string },
) => {
  if (error instanceof InputError) { res.status(400).json({ status: "error", message: error.message }); return; }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    const errors: Record<string, [number, string]> = {
      P2025: [404, messages.missing], P2003: [409, messages.reference],
      P2002: [409, messages.duplicate], P2034: [409, "Dữ liệu đang được sửa đồng thời. Hãy thử lại."],
      P2004: [400, "Dữ liệu vi phạm ràng buộc database."],
    };
    const result = errors[error.code];
    if (result) { res.status(result[0]).json({ status: "error", message: result[1] }); return; }
  }
  next(error);
};


export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export const endpoint = (handler: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  async (req: Request, res: Response, next: NextFunction) => {
    try { await handler(req, res); }
    catch (error) {
      if (error instanceof ApiError || error instanceof InputError) {
        res.status(error instanceof ApiError ? error.status : 400).json({ status: "error", message: error.message }); return;
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        const messages: Record<string, [number, string]> = {
          P2025: [404, "Không tìm thấy dữ liệu trong phạm vi được phép."],
          P2002: [409, "Dữ liệu bị trùng hoặc xung đột với bản ghi hiện có."],
          P2003: [409, "Tham chiếu không tồn tại, không đúng chủ sở hữu hoặc dữ liệu đang được sử dụng."],
          P2004: [409, "Thao tác vi phạm ràng buộc dữ liệu hoặc phiên bản cấu hình đã được sử dụng."],
          P2034: [409, "Dữ liệu đang thay đổi đồng thời. Hãy thử lại."],
        };
        const response = messages[error.code];
        if (response) { res.status(response[0]).json({ status: "error", message: response[1] }); return; }
      }
      next(error);
    }
  };
export const pageQuery = (req: Request) => {
  const page = req.query.page === undefined ? 1 : readId(req.query.page);
  const pageSize = req.query.pageSize === undefined ? 20 : readId(req.query.pageSize);
  if (pageSize > 100 || (page - 1) * pageSize > 2147483647) throw new InputError("page/pageSize ngoài phạm vi; pageSize tối đa 100.");
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
};
export const listQuery = (req: Request, filters: readonly string[]) => {
  const allowed = ["page", "pageSize", ...filters];
  if (Object.keys(req.query).some(key => !allowed.includes(key))) throw new InputError("Query chứa bộ lọc không được hỗ trợ.");
  return pageQuery(req);
};
export const queryText = (req: Request, key: string, max = 100): string | undefined => {
  const value = req.query[key];
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.trim().length > max) throw new InputError(`${key} phải là chuỗi tối đa ${max} ký tự.`);
  return value.trim() || undefined;
};
export const queryEnum = <T extends string>(req: Request, key: string, allowed: readonly T[]): T | undefined => {
  if (req.query[key] === undefined) return undefined;
  const value = readText(req.query[key], key, 100);
  if (!allowed.includes(value as T)) throw new InputError(`${key} phải thuộc: ${allowed.join(", ")}.`);
  return value as T;
};
export const querySeason = (req: Request): string | undefined => {
  if (req.query.season === undefined) return undefined;
  const value = readText(req.query.season, "season", 20);
  if (!/^[0-9]{4}\/[0-9]{4}$/.test(value) || Number(value.slice(0, 4)) < 1 || Number(value.slice(5)) !== Number(value.slice(0, 4)) + 1) {
    throw new InputError("season phải có dạng YYYY/YYYY với hai năm liên tiếp.");
  }
  return value;
};
export const queryId = (req: Request, key: string): number | undefined =>
  req.query[key] === undefined ? undefined : readId(req.query[key]);
export const readDate = (value: unknown, field: string) => {
  if (typeof value !== "string" || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) || value.startsWith("0000")) throw new InputError(`${field} phải có định dạng YYYY-MM-DD.`);
  const date = new Date(value + "T00:00:00.000Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new InputError(`${field} không phải ngày hợp lệ.`);
  return date;
};
export const requireFound = <T>(value: T | null): T => {
  if (value === null) throw new ApiError(404, "Không tìm thấy dữ liệu trong phạm vi được phép.");
  return value;
};
export const ownerWhere = (userId?: number) => userId === undefined ? {} : { userId };
