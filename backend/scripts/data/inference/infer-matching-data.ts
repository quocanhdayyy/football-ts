// Fills the financial/medical/price inputs Matching V3 needs for real players
// with clearly-labelled INFERRED data. Dry-run by default; --apply writes.
// Every created row id is written to a manifest so the run can be rolled back.
//   npx tsx scripts/data/inference/infer-matching-data.ts --actor-id 15 [--apply]
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { prisma } from "../../../src/config/prisma";
import { Prisma } from "../../../src/generated/prisma/client";
import { shiftCalendarMonths } from "../../../src/services/matching/dates";

const METHOD = "INFERRED_V1";
const SALARY_SOURCE = "INFERRED_V1:salary=f(market value, league)";
const FEE_SOURCE = "INFERRED_V1:fee=market value x 1.15";
const INJURY_SOURCE = "INFERRED_V1:no injury data available; assumed none";
const REGISTRATION_SOURCE = "INFERRED_V1:contract from transfermarkt players.csv/transfers.csv";
const OWN_SERIES_SOURCE = "INFERRED_V1:market value series";
const DAY = 86400000;
const RAW = path.resolve(__dirname, "../../../data/transfermarkt/raw");

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const actorId = Number(args[args.indexOf("--actor-id") + 1]);
if (!Number.isInteger(actorId) || actorId <= 0) throw new Error("Usage: --actor-id ADMIN_ID [--apply]");

function readCsv(file: string): Record<string, string>[] {
  const text = zlib.gunzipSync(fs.readFileSync(path.join(RAW, file))).toString("utf8");
  const rows: string[][] = []; let row: string[] = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (quoted) { if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i += 1; } else quoted = false; } else field += ch; continue; }
    if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else if (ch !== "\r") field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [header, ...body] = rows;
  return body.map(r => Object.fromEntries(header!.map((h, i) => [h, r[i] ?? ""])));
}

const asOf = new Date(`${new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" })}T00:00:00Z`);
const now = new Date();
const date = (s: string) => { const d = new Date(`${s.slice(0, 10)}T00:00:00Z`); return Number.isFinite(d.getTime()) ? d : null; };
const round = (n: number, step: number) => Math.round(n / step) * step;
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)]! : null; };
const ageOn = (dob: Date) => (asOf.getTime() - dob.getTime()) / (365.25 * DAY);

// Annual gross wage as a share of market value, with a league floor. Rough
// public-reporting ballpark; it is an assumption, not a source.
const leagueWage: Record<string, { share: number; floor: number }> = {
  "Premier League": { share: 0.13, floor: 1_200_000 }, "La Liga": { share: 0.11, floor: 600_000 },
  "Bundesliga": { share: 0.11, floor: 700_000 }, "Serie A": { share: 0.10, floor: 500_000 }, "Ligue 1": { share: 0.10, floor: 450_000 },
};
const salaryFor = (marketValue: number, league: string | null) => {
  const rule = leagueWage[league ?? ""] ?? { share: 0.1, floor: 500_000 };
  return round(Math.min(30_000_000, Math.max(rule.floor, marketValue * rule.share)), 10_000);
};

async function main() {
  const admin = await prisma.user.findUnique({ where: { id: actorId } });
  if (admin?.role !== "ADMIN") throw new Error("--actor-id phải là Admin.");

  const players = await prisma.player.findMany({ where: { transfermarktId: { lt: 99000001 } },
    include: { stats: { select: { season: true } } }, orderBy: { id: "asc" } });
  const clubs = await prisma.club.findMany();
  const clubByTm = new Map(clubs.filter(c => c.transfermarktId !== null).map(c => [String(c.transfermarktId), c]));
  const clubById = new Map(clubs.map(c => [c.id, c]));

  const tmPlayers = new Map(readCsv("players.csv.gz").map(r => [r.player_id!, r]));
  const lastJoin = new Map<string, Map<string, Date>>();
  for (const t of readCsv("transfers.csv.gz")) {
    const d = date(t.transfer_date!); if (!d || d > asOf) continue;
    const m = lastJoin.get(t.player_id!) ?? new Map<string, Date>(); const prev = m.get(t.to_club_id!);
    if (!prev || d > prev) m.set(t.to_club_id!, d); lastJoin.set(t.player_id!, m);
  }
  // Fallback club: the last club Transfermarkt valued the player at.
  const lastValuationClub = new Map<string, { d: Date; club: string }>();
  for (const v of readCsv("player_valuations.csv.gz")) {
    const d = date(v.date!); if (!d) continue; const prev = lastValuationClub.get(v.player_id!);
    if (!prev || d > prev.d) lastValuationClub.set(v.player_id!, { d, club: v.current_club_id! });
  }

  const playerIds = players.map(p => p.id);
  const [activeContracts, verifications, valuations, requirements, quotes] = await Promise.all([
    prisma.contract.findMany({ where: { playerId: { in: playerIds }, status: "ACTIVE" }, select: { playerId: true } }),
    prisma.playerDataVerification.findMany({ where: { playerId: { in: playerIds } }, select: { playerId: true, injurySource: true } }),
    prisma.playerMarketValueHistory.findMany({ where: { playerId: { in: playerIds } }, orderBy: [{ valuedAt: "asc" }, { id: "asc" }] }),
    prisma.clubRequirement.findMany(),
    prisma.matchingInput.findMany({ select: { requirementId: true, playerId: true } }),
  ]);
  const hasContract = new Set(activeContracts.map(c => c.playerId)), hasVerification = new Set(verifications.map(v => v.playerId));
  // The DB only allows coverage up to the verification day, so inferred coverage is refreshed on every run.
  const refreshInjury = verifications.filter(v => v.injurySource === INJURY_SOURCE).map(v => v.playerId);
  const quoted = new Set(quotes.map(q => `${q.requirementId}:${q.playerId}`));
  const valuationsBy = new Map<number, typeof valuations>();
  for (const v of valuations) { const l = valuationsBy.get(v.playerId) ?? []; l.push(v); valuationsBy.set(v.playerId, l); }

  // Market value per player: profile value, else latest valuation, else median of same position + league.
  // Last fallback: the season clubs recorded in the import audit provenance.
  const seasonClubs = new Map<number, string[]>((await prisma.$queryRaw<{ id: number; clubs: string[] }[]>`
    SELECT entity_id AS id, ARRAY(SELECT jsonb_array_elements_text(new_value #> '{provenance,clubsDuringSeason}')) AS clubs
    FROM audit_logs WHERE entity_type = 'Player' AND action = 'CREATE'
      AND jsonb_typeof(new_value #> '{provenance,clubsDuringSeason}') = 'array'`).map(r => [r.id, r.clubs]));
  const profileClub = new Map<number, typeof clubs[number] | null>();
  for (const p of players) {
    const tm = tmPlayers.get(String(p.transfermarktId));
    profileClub.set(p.id, clubByTm.get(tm?.current_club_id ?? "") ?? clubByTm.get(lastValuationClub.get(String(p.transfermarktId))?.club ?? "")
      ?? (seasonClubs.get(p.id) ?? []).map(id => clubByTm.get(id)).filter(Boolean).at(-1) ?? null);
  }
  const knownValue = (p: typeof players[number]) => p.marketValue?.toNumber() || valuationsBy.get(p.id)?.at(-1)?.marketValue.toNumber() || null;
  const groupValues = new Map<string, number[]>();
  for (const p of players) { const v = knownValue(p); if (v) { const k = `${p.position}|${profileClub.get(p.id)?.league}`; groupValues.set(k, [...(groupValues.get(k) ?? []), v]); } }
  const allMedian = median(players.map(knownValue).filter((v): v is number => !!v)) ?? 2_000_000;
  const valueOf = (p: typeof players[number]) => knownValue(p) ?? median(groupValues.get(`${p.position}|${profileClub.get(p.id)?.league}`) ?? []) ?? allMedian;

  const plan = { contracts: [] as Prisma.ContractCreateManyInput[], verifications: [] as Prisma.PlayerDataVerificationCreateManyInput[],
    valuations: [] as Prisma.PlayerMarketValueHistoryCreateManyInput[], quotes: [] as Prisma.MatchingInputCreateManyInput[] };
  const notes = { noClub: 0, contractEndFromSource: 0, contractEndInferred: 0, contractStartFromTransfers: 0, valueInferred: 0, ownSeries: 0, carryForwardPoints: 0 };
  const salary = new Map<number, number>();
  const anchors = [-24, -18, -12, -6, 0].map(m => shiftCalendarMonths(asOf, m));
  // New points sit one day before each anchor: still "at or before" it for the
  // engine, and never later than the DB's recorded day (see the check constraint).
  const pointDay = (at: Date) => new Date(at.getTime() - DAY);
  const maxAge = 180 * DAY;

  for (const p of players) {
    const tm = tmPlayers.get(String(p.transfermarktId)), club = profileClub.get(p.id) ?? null;
    const value = valueOf(p); if (!knownValue(p)) notes.valueInferred += 1;
    const wage = salaryFor(value, club?.league ?? null); salary.set(p.id, wage);
    const age = ageOn(p.dateOfBirth);

    if (!hasContract.has(p.id)) {
      if (!club) notes.noClub += 1;
      else {
        const sourceEnd = date(tm?.contract_expiration_date ?? "");
        const years = age < 23 ? 4 : age < 27 ? 3 : age < 31 ? 2 : 1;
        const endDate = sourceEnd && sourceEnd > asOf ? sourceEnd : new Date(Date.UTC(asOf.getUTCFullYear() + years, 5, 30));
        if (sourceEnd && sourceEnd > asOf) notes.contractEndFromSource += 1; else notes.contractEndInferred += 1;
        const joined = lastJoin.get(String(p.transfermarktId))?.get(String(club.transfermarktId));
        if (joined) notes.contractStartFromTransfers += 1;
        const startDate = joined && joined <= asOf ? joined : shiftCalendarMonths(asOf, -24);
        plan.contracts.push({ playerId: p.id, clubId: club.id, startDate, endDate, salaryPerYear: new Prisma.Decimal(wage), status: "ACTIVE" });
      }
    }
    if (!hasVerification.has(p.id)) {
      plan.verifications.push({ playerId: p.id, injuryCoveredFrom: shiftCalendarMonths(asOf, -25), injuryCoveredThrough: asOf,
        injuryVerifiedAt: now, injuryVerifiedById: actorId, injurySource: INJURY_SOURCE,
        ...(club ? { registrationStatus: "CONTRACTED" as const, registrationAsOf: asOf, registrationVerifiedAt: now, registrationVerifiedById: actorId, registrationSource: REGISTRATION_SOURCE } : {}) });
    }

    // Price series: every anchor needs a price at/before it, at most 180 days old, from one source.
    const series = (valuationsBy.get(p.id) ?? []).filter(v => v.marketValue.toNumber() > 0 && v.valuedAt <= asOf);
    const sources = [...new Set(series.map(v => v.source))];
    if (!series.length) {
      notes.ownSeries += 1;
      const yearlyGrowth = age < 23 ? 0.15 : age < 27 ? 0.05 : age < 30 ? -0.03 : -0.12;
      anchors.forEach((at, i) => plan.valuations.push({ playerId: p.id, valuedAt: pointDay(at), source: OWN_SERIES_SOURCE, recordedAt: now,
        marketValue: new Prisma.Decimal(round(value * Math.pow(1 + yearlyGrowth, (i - 4) / 2), 10_000)) }));
    } else if (sources.length === 1) {
      const source = sources[0]!, dates = new Set(series.map(v => v.valuedAt.getTime()));
      for (const at of anchors) {
        const before = series.filter(v => v.valuedAt <= at).at(-1);
        if (before && at.getTime() - before.valuedAt.getTime() <= maxAge) continue;
        const day = pointDay(at); if (dates.has(day.getTime())) continue;
        const basis = before ?? series[0]!;
        plan.valuations.push({ playerId: p.id, valuedAt: day, source, recordedAt: now, marketValue: basis.marketValue });
        dates.add(day.getTime()); notes.carryForwardPoints += 1;
      }
    }

    for (const r of requirements) {
      if (quoted.has(`${r.id}:${p.id}`)) continue;
      plan.quotes.push({ userId: r.userId, requirementId: r.id, playerId: p.id,
        estimatedFee: new Prisma.Decimal(round(value * 1.15, 10_000)), expectedSalaryPerYear: new Prisma.Decimal(round(wage * 1.1, 10_000)),
        feeSource: FEE_SOURCE, salarySource: SALARY_SOURCE });
    }
  }

  const summary = { method: METHOD, apply, asOf: asOf.toISOString().slice(0, 10), players: players.length, requirements: requirements.map(r => r.id),
    create: { contracts: plan.contracts.length, verifications: plan.verifications.length, refreshedInjuryCoverage: refreshInjury.length, valuations: plan.valuations.length, matchingInputs: plan.quotes.length }, notes };
  console.log(JSON.stringify(summary, null, 2));
  if (!apply) { console.log("Dry-run: chưa ghi gì. Thêm --apply để ghi."); return; }

  const manifest = await prisma.$transaction(async tx => {
    const contracts = await tx.contract.createManyAndReturn({ data: plan.contracts, select: { id: true } });
    await tx.playerDataVerification.createMany({ data: plan.verifications });
    // Use the database clock: the check constraint compares coverage with the
    // verification day in Asia/Ho_Chi_Minh, and client-side timestamps can land
    // on the previous day there.
    await tx.$executeRaw`UPDATE player_data_verifications
      SET injury_covered_from = (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - INTERVAL '25 months',
          injury_covered_through = (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, injury_verified_at = now()
      WHERE injury_source = ${INJURY_SOURCE}`;
    const vals = await tx.playerMarketValueHistory.createManyAndReturn({ data: plan.valuations, select: { id: true }, skipDuplicates: true });
    const qs = await tx.matchingInput.createManyAndReturn({ data: plan.quotes, select: { id: true }, skipDuplicates: true });
    return { contractIds: contracts.map(r => r.id), verificationPlayerIds: plan.verifications.map(v => v.playerId),
      valuationIds: vals.map(r => r.id), matchingInputIds: qs.map(r => r.id) };
  }, { timeout: 300_000 });
  const file = path.resolve(__dirname, `../../../data/inference/manifest-${now.toISOString().replace(/[:.]/g, "-")}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ ...summary, ...manifest }, null, 1) + "\n");
  console.log(`Đã ghi. Manifest để rollback: ${file}`);
}

main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
