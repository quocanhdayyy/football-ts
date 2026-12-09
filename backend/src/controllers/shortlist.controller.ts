import type { Prisma } from "../generated/prisma/client";
import { endpoint, listQuery, requireFound, readText, ApiError, readObject, readInteger, readId, InputError, handleCrudError, queryId, ownerWhere } from "../utils/api";
import { currentUser, ownerScope } from "../middleware/auth.middleware";
import type { Request, Response, NextFunction } from "express";
import type { CreateShortlistInput, UpdateShortlistInput } from "../services/shortlist.service";
import * as service from "../services/shortlist.service";

// Players saved inside a shortlist.
const parseInput = (body: unknown, partial: boolean): UpdateShortlistInput => {
  const input = readObject(body, partial ? ["requirementId", "note", "priority"] : ["playerId", "shortlistId", "requirementId", "note", "priority"]);
  const data: UpdateShortlistInput = {};
  if (Object.hasOwn(input,"priority")) data.priority = readInteger(input.priority,"priority",1);
  if (Object.hasOwn(input,"requirementId")) data.requirementId = input.requirementId === null ? null : readInteger(input.requirementId,"requirementId",1);
  if (Object.hasOwn(input,"note")) {
    const value = input.note;
    if (value !== null && (typeof value !== "string" || value.trim().length > 255)) throw new InputError("note phải là chuỗi tối đa 255 ký tự hoặc null.");
    data.note = value === null ? null : (value as string).trim();
  }
  return data;
};
const errorHandler = (error: unknown,res: Response,next: NextFunction) => {
  if (error instanceof ApiError) { res.status(error.status).json({ status:"error",message:error.message }); return; }
  handleCrudError(error,res,next, {
  missing: "Không tìm thấy Shortlist.", reference: "Người dùng/cầu thủ/nhu cầu không tồn tại hoặc nhu cầu không thuộc người dùng này.", duplicate: "Cầu thủ đã được lưu trong Shortlist này.",
});
};
export const listShortlists = endpoint(async (req, res) => {
  const page = listQuery(req, ["playerId", "requirementId", "shortlistId"]);
  const where: Prisma.ShortlistItemWhereInput = ownerWhere(ownerScope(res));
  for (const key of ["playerId", "requirementId", "shortlistId"] as const) {
    const value = queryId(req, key);
    if (value !== undefined) where[key] = value;
  }
  const [data, total] = await service.getShortlists(where, page.skip, page.take);
  res.json({ status: "success", data, meta: { page: page.page, pageSize: page.pageSize, total } });
});

export const getShortlistDetail = async (req: Request,res: Response,next: NextFunction) => {
  try {
    const item=await service.getShortlistById(readId(req.params.id), ownerScope(res));
    if(!item) { res.status(404).json({ status:"error",message:"Không tìm thấy Shortlist." }); return; }
    res.json({ status:"success",data:item });
  } catch(error) { errorHandler(error,res,next); }
};
export const addShortlist = async (req: Request,res: Response,next: NextFunction) => {
  try {
    const parsed=parseInput(req.body,false);
    const data:CreateShortlistInput={ ...parsed,...(req.body.shortlistId === undefined ? {} : { shortlistId: readInteger(req.body.shortlistId,"shortlistId",1) }),userId:currentUser(res).id,playerId:readInteger(req.body.playerId,"playerId",1) };
    res.status(201).json({ status:"success",data:await service.createShortlist(data) });
  } catch(error) { errorHandler(error,res,next); }
};
export const editShortlist = async (req: Request,res: Response,next: NextFunction) => {
  try {
    const id=readId(req.params.id);
    res.json({ status:"success",data:await service.updateShortlist(id,parseInput(req.body,true),ownerScope(res)) });
  } catch(error) { errorHandler(error,res,next); }
};
export const removeShortlist = async (req: Request,res: Response,next: NextFunction) => {
  try { await service.deleteShortlist(readId(req.params.id),ownerScope(res));res.status(204).send(); } catch(error) { errorHandler(error,res,next); }
};

// Shortlist containers, including their paginated items.
export const listShortlistLists = endpoint(async (req, res) => {
  const page = listQuery(req, []); const [data, total] = await service.listLists(ownerScope(res), page.skip, page.take);
  res.json({ status: "success", data, meta: { page: page.page, pageSize: page.pageSize, total } });
});
export const getShortlistList = endpoint(async (req, res) => { res.json({ status: "success", data: requireFound(await service.findList(readId(req.params.id), ownerScope(res))) }); });
export const getShortlistListItems = endpoint(async (req, res) => {
  const page = listQuery(req, []); const [data, total] = await service.listItems(readId(req.params.id), ownerScope(res), page.skip, page.take);
  res.json({ status: "success", data, meta: { page: page.page, pageSize: page.pageSize, total } });
});
export const addShortlistList = endpoint(async (req, res) => {
  const input = readObject(req.body, ["name"]);
  const item = await service.createList(readText(input.name, "name", 100), { actorId: currentUser(res).id, ipAddress: req.ip ?? null });
  res.status(201).json({ status: "success", data: item });
});
export const editShortlistList = endpoint(async (req, res) => {
  const input = readObject(req.body, ["name"]);
  res.json({ status: "success", data: await service.renameList(readId(req.params.id), readText(input.name, "name", 100), ownerScope(res), { actorId: currentUser(res).id, ipAddress: req.ip ?? null }) });
});
export const removeShortlistList = endpoint(async (req, res) => { await service.deleteList(readId(req.params.id), ownerScope(res), { actorId: currentUser(res).id, ipAddress: req.ip ?? null }); res.status(204).send(); });
