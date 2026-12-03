import { ApiError, ownerWhere } from "../utils/api";
import { prisma } from "../config/prisma";
import { Prisma } from "../generated/prisma/client";
import { writeAudit } from "./audit-log.service";
import type { AuditContext } from "./audit-log.service";

export type CreateShortlistInput = {
  userId: number; playerId: number; shortlistId?: number; priority?: number; requirementId?: number | null; note?: string | null;
};
export type UpdateShortlistInput = Pick<CreateShortlistInput, "requirementId" | "note" | "priority">;
export const getShortlists = (where: Prisma.ShortlistItemWhereInput, skip: number, take: number) => prisma.$transaction([
  prisma.shortlistItem.findMany({ where, skip, take, orderBy: { id: "asc" } }),
  prisma.shortlistItem.count({ where }),
], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
export const getShortlistById = (id: number, userId?: number) => prisma.shortlistItem.findUnique({ where: { id, ...(userId === undefined ? {} : { userId }) } });
// Entries without shortlistId are placed in the owner's default list.
export const createShortlist = (data: CreateShortlistInput) => prisma.$transaction(async tx => {
  let shortlistId = data.shortlistId;
  if (shortlistId !== undefined) {
    const list = await tx.shortlist.findUnique({ where: { id: shortlistId, userId: data.userId } });
    if (!list) throw new ApiError(404, "Không tìm thấy danh sách của bạn.");
  } else {
    const list = await tx.shortlist.upsert({
      where: { defaultOwnerId: data.userId },
      create: { userId: data.userId, defaultOwnerId: data.userId, name: "Danh sách mặc định" },
      update: {},
    });
    shortlistId = list.id;
  }
  return tx.shortlistItem.create({ data: { ...data, shortlistId } });
});
export const updateShortlist = (id: number, data: UpdateShortlistInput, userId?: number) => prisma.shortlistItem.update({ where: { id, ...(userId === undefined ? {} : { userId }) }, data });
export const deleteShortlist = (id: number, userId?: number) => prisma.shortlistItem.delete({ where: { id, ...(userId === undefined ? {} : { userId }) } });

export const listLists = (userId: number | undefined, skip: number, take: number) => prisma.$transaction([
  prisma.shortlist.findMany({ where: ownerWhere(userId), skip, take, orderBy: { id: "asc" }, include: { _count: { select: { items: true } } } }),
  prisma.shortlist.count({ where: ownerWhere(userId) }),
]);
export const findList = (id: number, userId?: number) => prisma.shortlist.findUnique({ where: { id, ...ownerWhere(userId) }, include: { _count: { select: { items: true } } } });
export const listItems = async (id: number, userId: number | undefined, skip: number, take: number) => prisma.$transaction(async tx => {
  if (!await tx.shortlist.findUnique({ where: { id, ...ownerWhere(userId) } })) throw new ApiError(404, "Không tìm thấy danh sách.");
  return Promise.all([
    tx.shortlistItem.findMany({ where: { shortlistId: id }, skip, take, orderBy: [{ priority: "asc" }, { id: "asc" }] }),
    tx.shortlistItem.count({ where: { shortlistId: id } }),
  ]);
});
export const createList = (name: string, context: AuditContext) => prisma.$transaction(async tx => {
  const item = await tx.shortlist.create({ data: { name, userId: context.actorId } });
  await writeAudit(tx, context, "Shortlist", item.id, "CREATE", undefined, item); return item;
});
export const renameList = (id: number, name: string, userId: number | undefined, context: AuditContext) => prisma.$transaction(async tx => {
  const old = await tx.shortlist.findUniqueOrThrow({ where: { id, ...ownerWhere(userId) } });
  const item = await tx.shortlist.update({ where: { id, ...ownerWhere(userId) }, data: { name } });
  await writeAudit(tx, context, "Shortlist", id, "UPDATE", old, item); return item;
});
export const deleteList = (id: number, userId: number | undefined, context: AuditContext) => prisma.$transaction(async tx => {
  const old = await tx.shortlist.findUniqueOrThrow({ where: { id, ...ownerWhere(userId) } });
  if (await tx.shortlistItem.count({ where: { shortlistId: id } })) throw new ApiError(409, "Danh sách còn cầu thủ. Xóa các mục trước khi xóa danh sách.");
  await tx.shortlist.delete({ where: { id, ...ownerWhere(userId) } });
  await writeAudit(tx, context, "Shortlist", id, "DELETE", old);
}, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
