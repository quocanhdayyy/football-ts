// Seeds a small, clearly-labelled synthetic dataset so the demo can exercise
// login, club requirements, shortlist and Matching V3 without the private
// real-data import. Every row is tagged DEMO_SEED / DEMO_SYNTHETIC_FIXTURE_V1.
import { createHash } from "node:crypto";
import { prisma } from "../src/config/prisma";
import type { Prisma } from "../src/generated/prisma/client";
import { metricInputHash, metricsInput } from "../src/services/player-metrics-input";
import { shiftCalendarMonths } from "../src/services/matching/dates";

const SEASON = "2025/2026";
const SOURCE = "DEMO_SEED";
const METHOD = "DEMO_SYNTHETIC_FIXTURE_V1";
const PLAYER_COUNT = 16;
const FIRST_DEMO_TRANSFERMARKT_ID = 99000001;
const MINUTES = 2400;

type MetricSpec = { key: string; min: number; max: number; attempts?: number };

// Only metrics that are not derived from PlayerStats columns. Derived keys are
// built from the imported totals so the engine sees consistent per-90 values.
const metricSpecs: MetricSpec[] = [
  { key: "expectedGoalsPer90", min: 0.05, max: 0.9 },
  { key: "expectedAssistsPer90", min: 0.02, max: 0.5 },
  { key: "aerialWinPercentage", min: 0.3, max: 0.85, attempts: 160 },
  { key: "sprintsPer90", min: 5, max: 30 },
  { key: "pressuresPer90", min: 4, max: 30 },
  { key: "distanceKmPer90", min: 8, max: 12.5 },
  { key: "attackingThirdRecoveriesPer90", min: 0.3, max: 3.5 },
  { key: "progressivePassesPer90", min: 1, max: 8 },
  { key: "progressiveCarriesPer90", min: 0.5, max: 6 },
  { key: "pressureSuccessPercentage", min: 0.2, max: 0.75, attempts: 350 },
];

const clubs = [
  { name: "Demo Premier FC", country: "England", league: "Premier League" },
  { name: "Demo La Liga FC", country: "Spain", league: "La Liga" },
  { name: "Demo Bundesliga FC", country: "Germany", league: "Bundesliga" },
  { name: "Demo Serie A FC", country: "Italy", league: "Serie A" },
  { name: "Demo Ligue 1 FC", country: "France", league: "Ligue 1" },
];

const nationalities = ["England", "Spain", "Germany", "Italy", "France", "Brazil", "Argentina", "Portugal"];
const demoIds = Array.from({ length: PLAYER_COUNT }, (_, index) => FIRST_DEMO_TRANSFERMARKT_ID + index);

const round2 = (value: number) => Number(value.toFixed(2));
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const per90 = (total: number) => round2(90 * total / MINUTES);

// Mirrors evaluationDay in the engine: the demo date in the project time zone.
const asOf = new Date(`${new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" })}T00:00:00Z`);

function metricValues(skill: number, index: number) {
  const values: Record<string, { value: number; unit: "PER_90" | "PERCENT"; status: string; basis: string; successes?: number; attempts?: number }> = {};
  metricSpecs.forEach((spec, metricIndex) => {
    const noise = ((index * 7 + metricIndex * 13) % 100) / 100 * 0.06 - 0.03;
    const normalized = clamp01(skill + noise);
    if (spec.attempts === undefined) {
      values[spec.key] = { value: round2(spec.min + normalized * (spec.max - spec.min)), unit: "PER_90", status: "OBSERVED", basis: "DEMO_SYNTHETIC_FIXTURE" };
      return;
    }
    const successes = Math.round(spec.attempts * normalized);
    values[spec.key] = { value: round2(100 * successes / spec.attempts), unit: "PERCENT", status: "OBSERVED",
      basis: "DEMO_SYNTHETIC_FIXTURE", successes, attempts: spec.attempts };
  });
  return values;
}

async function main() {
  const legacy = await prisma.player.findFirst({ where: { transfermarktId: { in: demoIds } }, select: { id: true, name: true } });
  if (legacy) {
    console.log(`Demo fixture đã tồn tại (player #${legacy.id} ${legacy.name}); bỏ qua.`);
    return;
  }
  const admin = await prisma.user.findFirst({ where: { role: "ADMIN" }, select: { id: true } });
  if (!admin) throw new Error("Chưa có Admin. Chạy npm run admin:create trước rồi seed lại.");

  const sourceHash = createHash("sha256").update(JSON.stringify({ source: SOURCE, season: SEASON, method: METHOD })).digest("hex");
  const now = new Date();

  const summary = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const clubIds = new Map<string, number>();
    for (const club of clubs) {
      const created = await tx.club.create({ data: { name: club.name, country: club.country, league: club.league } });
      clubIds.set(club.league, created.id);
    }
    const buyer = await tx.club.create({ data: { name: "Demo Buying Club", country: "England", league: "Premier League" } });
    const requirement = await tx.clubRequirement.create({ data: {
      clubId: buyer.id, userId: admin.id, position: "ST", minAge: 18, maxAge: 27, priority: 1,
      budget: 60_000_000, salaryLimit: 8_000_000,
    } });

    const playerIds: number[] = [];
    for (let index = 0; index < PLAYER_COUNT; index += 1) {
      const skill = 1 - index / (PLAYER_COUNT - 1);
      const leagueClub = clubs[index % clubs.length]!;
      const clubId = clubIds.get(leagueClub.league)!;
      const marketValue = round2(8_000_000 + skill * 40_000_000);
      const fee = round2(10_000_000 + skill * 45_000_000);
      const salary = round2(1_500_000 + skill * 5_500_000);
      const growth = 0.03 + skill * 0.04;
      const birthYear = 2000 + (index % 5);

      const player = await tx.player.create({ data: {
        transfermarktId: demoIds[index]!, name: `Demo Forward ${String(index + 1).padStart(2, "0")}`,
        dateOfBirth: new Date(Date.UTC(birthYear, 2, 15)), nationality: nationalities[index % nationalities.length]!,
        position: "ST", marketValue, height: 172 + (index * 3) % 18, preferredFoot: index % 3 === 0 ? "LEFT" : "RIGHT",
      } });
      playerIds.push(player.id);

      const values = metricValues(skill, index);
      const goals = Math.round((0.1 + skill * 0.85) * MINUTES / 90);
      const assists = Math.round((0.03 + skill * 0.47) * MINUTES / 90);
      const keyPasses = Math.round((0.4 + skill * 2.8) * MINUTES / 90);
      const passesCompleted = Math.round((14 + skill * 41) * MINUTES / 90);
      const derivedBasis = "DEMO_SYNTHETIC_FIXTURE_DERIVED_FROM_TOTALS";
      values.goalsPer90 = { value: per90(goals), unit: "PER_90", status: "DERIVED", basis: derivedBasis };
      values.assistsPer90 = { value: per90(assists), unit: "PER_90", status: "DERIVED", basis: derivedBasis };
      values.keyPassesPer90 = { value: per90(keyPasses), unit: "PER_90", status: "DERIVED", basis: derivedBasis };
      values.passesCompletedPer90 = { value: per90(passesCompleted), unit: "PER_90", status: "DERIVED", basis: derivedBasis };

      const stats = await tx.playerStats.create({ data: {
        playerId: player.id, season: SEASON, appearances: 27, minutesPlayed: MINUTES,
        goals, assists, yellowCards: 3, redCards: 0, tacklesWon: null, interceptions: null,
        keyPasses, passesCompleted, passesAttempted: Math.round(passesCompleted / 0.85), positionMinutesSource: null,
      } });
      await tx.playerStatsMetrics.create({ data: {
        statsId: stats.id, method: METHOD, inputHash: metricInputHash(metricsInput(player, stats, null)),
        sourceHash, values, evidence: { leagues: [leagueClub.league], purpose: "DEMO_SYNTHETIC_FIXTURE_NOT_REAL_PERFORMANCE" },
      } });

      await tx.contract.create({ data: {
        playerId: player.id, clubId, startDate: shiftCalendarMonths(asOf, -30), endDate: shiftCalendarMonths(asOf, 30),
        salaryPerYear: salary, status: "ACTIVE",
      } });
      await tx.playerDataVerification.create({ data: {
        playerId: player.id, injuryCoveredFrom: shiftCalendarMonths(asOf, -25), injuryCoveredThrough: asOf,
        injuryVerifiedAt: now, injuryVerifiedById: admin.id, injurySource: SOURCE,
        registrationStatus: "CONTRACTED", registrationAsOf: asOf, registrationVerifiedAt: now,
        registrationVerifiedById: admin.id, registrationSource: SOURCE,
      } });

      const anchors = [-24, -18, -12, -6, 0].map(months => shiftCalendarMonths(asOf, months));
      await tx.playerMarketValueHistory.createMany({ data: anchors.map((valuedAt, point) => ({
        playerId: player.id, valuedAt, marketValue: round2(marketValue * Math.pow(1 + growth, point)),
        source: SOURCE, reliability: "UNKNOWN", recordedAt: valuedAt,
      })) });

      await tx.matchingInput.create({ data: {
        userId: admin.id, requirementId: requirement.id, playerId: player.id,
        estimatedFee: fee, expectedSalaryPerYear: salary, feeSource: SOURCE, salarySource: SOURCE,
      } });
    }

    const shortlist = await tx.shortlist.create({ data: { userId: admin.id, name: "Demo shortlist" } });
    await tx.shortlistItem.createMany({ data: playerIds.slice(0, 3).map((playerId, index) => ({
      shortlistId: shortlist.id, userId: admin.id, playerId, requirementId: requirement.id, priority: index + 1,
      note: "Demo fixture",
    })) });

    return { clubs: clubs.length + 1, players: playerIds.length, requirementId: requirement.id, shortlistId: shortlist.id };
  }, { timeout: 60_000 });

  console.log(`Đã tạo dữ liệu demo: ${summary.clubs} CLB, ${summary.players} cầu thủ, requirement #${summary.requirementId}, shortlist #${summary.shortlistId}.`);
  console.log(`Dữ liệu là synthetic (${SOURCE}), KHÔNG phải thống kê thật.`);
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
