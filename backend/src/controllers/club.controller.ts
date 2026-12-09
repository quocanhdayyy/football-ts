import type { Request, Response, RequestHandler } from "express";
import { Prisma } from "../generated/prisma/client";
import { ApiError, InputError, readText, endpoint, listQuery, queryText } from "../utils/api";
import * as service from "../services/club.service";

// Preserve the catalog's error responses while sharing validation and handling.
const clubAction = (
  handler: (req: Request, res: Response) => Promise<void>,
  errors: Record<string, [number, string]> = {},
): RequestHandler => async (req, res, next) => {
  try {
    await handler(req, res);
  } catch (error) {
    if (error instanceof InputError || error instanceof ApiError) {
      res.status(error instanceof ApiError ? error.status : 400)
        .json({ status: "error", message: error.message });
      return;
    }
    const mapped = error instanceof Prisma.PrismaClientKnownRequestError ? errors[error.code] : undefined;
    if (mapped) {
      res.status(mapped[0]).json({ status: "error", message: mapped[1] });
      return;
    }
    next(error);
  }
};

function clubId(value: unknown, editing = false): number {
  if (typeof value !== "string" || !/^[0-9]+$/.test(value)) {
    throw new InputError(editing ? "ID không hợp lệ." : "ID phải là số nguyên dương.");
  }
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    throw new InputError(editing ? "ID không hợp lệ." : "ID nằm ngoài phạm vi hợp lệ.");
  }
  return id;
}

function foundedYear(value: unknown, editing = false): number | null {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > new Date().getFullYear()) {
    throw new InputError(editing ? "Năm thành lập không hợp lệ." : "Năm thành lập phải là số nguyên từ 1 đến năm hiện tại.");
  }
  return value;
}

const missing: [number, string] = [404, "Không tìm thấy CLB."];

export const listClubs = endpoint(async (req, res) => {
  const page = listQuery(req, ["q", "country", "league"]);
  const where: Prisma.ClubWhereInput = {};
  const q = queryText(req, "q"), country = queryText(req, "country"), league = queryText(req, "league");
  if (q) where.name = { contains: q, mode: "insensitive" };
  if (country) where.country = { equals: country, mode: "insensitive" };
  if (league) where.league = { equals: league, mode: "insensitive" };
  const [data, total] = await service.getClubs(where, page.skip, page.take);
  res.json({ status: "success", data, meta: { page: page.page, pageSize: page.pageSize, total } });
});

export const getClubDetail = clubAction(async (req, res) => {
  const club = await service.getClubById(clubId(req.params.id));
  if (!club) throw new ApiError(...missing);
  res.json({ status: "success", data: club });
});

export const addClub = clubAction(async (req, res) => {
  const { name, country, league, foundedYear: year = null } = req.body ?? {};
  const validText = (value: unknown): value is string =>
    typeof value === "string" && value.trim().length > 0 && value.trim().length <= 100;
  if (!validText(name) || !validText(country) || !validText(league)) {
    throw new InputError("Tên, quốc gia và giải đấu phải có từ 1 đến 100 ký tự.");
  }
  const club = await service.createClub({
    name: name.trim(), country: country.trim(), league: league.trim(), foundedYear: foundedYear(year),
  });
  res.status(201).json({ status: "success", data: club });
});

export const editClub = clubAction(async (req, res) => {
  const id = clubId(req.params.id, true);
  const body: unknown = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new InputError("Body phải là một đối tượng JSON.");
  }
  const input = body as Record<string, unknown>;
  const fields = Object.keys(input);
  const allowed = ["name", "country", "league", "foundedYear"];
  if (!fields.length || fields.some(field => !allowed.includes(field))) {
    throw new InputError("Chỉ gửi các trường cần sửa: name, country, league, foundedYear.");
  }
  const data: service.UpdateClubInput = {};
  for (const field of ["name", "country", "league"] as const) {
    if (Object.hasOwn(input, field)) data[field] = readText(input[field], field, 100);
  }
  if (Object.hasOwn(input, "foundedYear")) data.foundedYear = foundedYear(input.foundedYear, true);
  res.json({ status: "success", data: await service.updateClub(id, data) });
}, { P2025: missing });

export const removeClub = clubAction(async (req, res) => {
  await service.deleteClub(clubId(req.params.id));
  res.status(204).send();
}, {
  P2025: missing,
  P2003: [409, "Không thể xóa CLB đang có hợp đồng hoặc nhu cầu chuyển nhượng."],
});
