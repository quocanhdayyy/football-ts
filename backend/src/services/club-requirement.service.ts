import { prisma } from "../config/prisma";
import { Prisma } from "../generated/prisma/client";
import { InputError } from "../utils/api";
import { readPosition } from "../config/player-positions";

export type CreateRequirementInput = {
  clubId: number; userId: number; minAge: number; maxAge: number;
  salaryLimit: Prisma.Decimal; position: string; priority: number; budget: Prisma.Decimal;
};
export type UpdateRequirementInput = Partial<Omit<CreateRequirementInput, "userId">>;
const checkAges = (min: number, max: number) => {
  if (min > max) throw new InputError("minAge không được vượt maxAge.");
};
export const getRequirements = (where: Prisma.ClubRequirementWhereInput, skip: number, take: number) => prisma.$transaction([
  prisma.clubRequirement.findMany({ where, skip, take, orderBy: { id: "asc" } }),
  prisma.clubRequirement.count({ where }),
], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
export const getRequirementById = (id: number, userId?: number) => prisma.clubRequirement.findUnique({ where: { id, ...(userId === undefined ? {} : { userId }) } });
// Inferred quotes (fee = market value x 1.15, wage = contract salary x 1.1) do not depend on the
// requirement, so a new requirement reuses each player's latest one. Without quotes every candidate
// would be INCOMPLETE until scripts/data/inference/infer-matching-data.ts was run again.
const INFERRED_QUOTE = "INFERRED_V1:%";
const copyInferredQuotes = (tx: Prisma.TransactionClient, requirementId: number, userId: number) => tx.$executeRaw`
  INSERT INTO matching_inputs (user_id, requirement_id, player_id, estimated_fee, expected_salary_per_year, fee_source, salary_source, updated_at)
  SELECT DISTINCT ON (player_id) ${userId}, ${requirementId}, player_id, estimated_fee, expected_salary_per_year, fee_source, salary_source, now()
  FROM matching_inputs
  WHERE fee_source LIKE ${INFERRED_QUOTE} AND salary_source LIKE ${INFERRED_QUOTE}
  ORDER BY player_id, updated_at DESC, id DESC
  ON CONFLICT (requirement_id, player_id) DO NOTHING`;
export const createRequirement = (data: CreateRequirementInput) => {
  checkAges(data.minAge, data.maxAge);
  return prisma.$transaction(async tx => {
    const requirement = await tx.clubRequirement.create({ data: { ...data, position: readPosition(data.position) } });
    await copyInferredQuotes(tx, requirement.id, requirement.userId);
    return requirement;
  });
};
export const updateRequirement = (id: number, data: UpdateRequirementInput, userId?: number) =>
  prisma.$transaction(async tx => {
    const current = await tx.clubRequirement.findUniqueOrThrow({ where: { id, ...(userId === undefined ? {} : { userId }) } });
    checkAges(data.minAge ?? current.minAge, data.maxAge ?? current.maxAge);
    return tx.clubRequirement.update({ where: { id, ...(userId === undefined ? {} : { userId }) }, data: { ...data, position: readPosition(data.position ?? current.position) } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
// Generated quotes belong to the requirement; remove them so they never block its deletion.
// Hand-entered quotes, shortlists and saved results still do (the delete then fails with 409).
export const deleteRequirement = (id: number, userId?: number) => prisma.$transaction(async tx => {
  const where = { id, ...(userId === undefined ? {} : { userId }) };
  await tx.clubRequirement.findUniqueOrThrow({ where });
  await tx.matchingInput.deleteMany({ where: { requirementId: id, feeSource: { startsWith: "INFERRED_V1:" }, salarySource: { startsWith: "INFERRED_V1:" } } });
  return tx.clubRequirement.delete({ where });
});
