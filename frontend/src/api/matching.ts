import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from './client'
import type { ApiResponse } from './types'
import type { MatchStatus } from '../components/MatchStatusTag'

// Matching V3 (backend/src/services/matching/engine.ts). Live scores are number | null on 0–100;
// null = not computable, never 0. INCOMPLETE / EXCLUDED come back with HTTP 200.

export type Group = 'CB' | 'FULLBACK' | 'MIDFIELD' | 'CAM' | 'WING' | 'ST' | 'GK'
export type Role = { id: string; name: string; description: string; group: Group; weights: Record<string, number> }
export type PillarWeights = { financial: number; squad: number; risk: number }
export type StrategyId = 'MONEYBALL' | 'BALANCED' | 'LONG_TERM' | 'IMMEDIATE_ROLE'
export type DataMode = 'PROTOTYPE' | 'OBSERVED_ONLY'
export type RunOptions = {
  dataMode: DataMode
  minMinutes: number
  minimumRoleScore: number
  allowPositionShift: boolean
  feeTolerance: number
  wageTolerance: number
  contractMinYears: number
  contractMaxYears: number
  holdingYears: number
  minimumAge: number | null
  maximumAge: number | null
  preferredFoot: 'LEFT' | 'RIGHT' | 'BOTH' | null
  leagues: string[]
  topN: number
}
export type Template = {
  engineVersion: string
  roles: Role[]
  strategies: Record<StrategyId, PillarWeights>
  options: RunOptions
  policies: string[]
}

/** Position code of a requirement → role group whose roles may be requested. */
export const POSITION_GROUP: Record<string, Group> = {
  CB: 'CB', RB: 'FULLBACK', LB: 'FULLBACK', CM: 'MIDFIELD', CDM: 'MIDFIELD', CAM: 'CAM', LW: 'WING', RW: 'WING', ST: 'ST', GK: 'GK',
}

export type Affordability = { score: number | null; ratio: number | null; allowed: boolean | null }
export type RoleScore = {
  roleId: string
  roleName: string
  group: Group
  score: number | null
  quality: number | null
  beforeCap: number | null
  cap: number
  capApplied: boolean
  /** Effective weights after tracking-metric transfers (e.g. sprints → pressures). */
  weights: Record<string, number>
  transfers: { from: string; to: string; weight: number }[]
  missing: { metric: string; reason: string }[]
  estimatedWeight: number
  eligible?: boolean
  basis?: string
  share?: number | null
}
export type MetricExplanation = {
  raw: number
  adjusted: number
  percentile: number
  status: string
  basis: string
  referenceCount: number
  referenceEstimated: number
}
export type Criteria = {
  financial: {
    score: number | null
    scores: { fee: number | null; salary: number | null; contract: number | null }
    fee: Affordability
    salary: Affordability
    inputs: { fee: number | null; wage: number | null; budget: number; salaryLimit: number; contractYears: number | null }
    weights: { fee: number; salary: number; contract: number }
    feeBasis: 'REQUIREMENT_QUOTE' | 'VERIFIED_FREE_AGENT_TODAY' | 'MARKET_VALUE_ESTIMATE' | 'UNKNOWN'
    feeSource: string | null
    feeValuedAt: string | null
    salarySource: string | null
  }
  squad: { score: number | null; chosen: RoleScore | null; requestedRoleIds: string[]; metrics: Record<string, MetricExplanation> | null }
  risk: {
    score: number | null
    injury: {
      score: number | null; estimated: boolean; missing: string[]; covered: boolean
      recentDays: number; olderDays: number; weightedDays: number; recurrencePenalty: number; severePenalty: number; ongoing: boolean
      window: { from: string; through: string }
    }
    resale: {
      score: number | null; ageScore: number | null; futureAge: number | null
      price: { score: number | null; trend: number | null; volatility: number | null; source: string | null; missing: string[] }
    }
    weights: { injury: number; resale: number }
  }
  contributions: { financial: number | null; squad: number | null; risk: number | null }
}
export type Candidate = {
  rank?: number
  player: { id: number; name: string; position: string; age: number | null; currentClubId: number | null }
  complete: boolean
  status: MatchStatus
  totalScore: number | null
  financialScore: number | null
  squadScore: number | null
  riskScore: number | null
  criteria: Criteria
  missing: string[]
  excluded: string[]
  prosCons: { pros: string[]; cons: string[]; warnings: string[] }
  saved: boolean
  resultId: number | null
}
export type RunInfo = {
  engineVersion: string
  requirementId: number
  season: string
  evaluatedAt: string
  config: { id: number | null; name: string; version: number; hash: string; pillarWeights: PillarWeights }
  options: RunOptions
  reference: { datasetHash: string; configHash: string; count: number }
}
export const GROUPS = ['ranked', 'incomplete', 'excluded'] as const
export type ResultGroup = typeof GROUPS[number]
export type GroupPage = { page: number; pageSize: number; total: number; totalPages: number }
export type SearchResult = RunInfo & Record<ResultGroup, Candidate[]> & {
  meta: { topN: number; totalCandidates: number; rankedCount: number; incompleteCount: number; excludedCount: number; pagination: Record<ResultGroup, GroupPage> }
}
export type EvaluateResult = RunInfo & Candidate

/** What the user chose in the form; shared by search, evaluate and save so all three score the same way. */
export type MatchingCriteria = {
  requirementId: number
  season: string
  roleIds: string[]
  /** undefined = use the active scoring config's weights. */
  strategy?: StrategyId
  options: Partial<RunOptions>
}
export type Paging = Record<ResultGroup, { page: number; pageSize: number }>
export const DEFAULT_PAGING: Paging = { ranked: { page: 1, pageSize: 10 }, incomplete: { page: 1, pageSize: 10 }, excluded: { page: 1, pageSize: 10 } }

export const STRATEGY_LABEL: Record<StrategyId, { label: string; hint: string }> = {
  MONEYBALL: { label: 'Tiết kiệm', hint: 'Ưu tiên tài chính' },
  BALANCED: { label: 'Cân bằng', hint: 'Ưu tiên chuyên môn, có tính tài chính' },
  LONG_TERM: { label: 'Dài hạn', hint: 'Ưu tiên rủi ro thấp, giá trị bán lại' },
  IMMEDIATE_ROLE: { label: 'Đá chính ngay', hint: 'Gần như chỉ xét chuyên môn' },
}

/** Matching only accepts finished seasons ("YYYY/YYYY+1" whose 1 July has passed), newest first. */
export function completedSeasons(now = new Date(), count = 6): string[] {
  const lastEnd = now >= new Date(`${now.getUTCFullYear()}-07-01T00:00:00Z`) ? now.getUTCFullYear() : now.getUTCFullYear() - 1
  return Array.from({ length: count }, (_, i) => `${lastEnd - 1 - i}/${lastEnd - i}`)
}

export function useMatchingTemplate() {
  return useQuery({
    queryKey: ['matching-template'],
    queryFn: async ({ signal }) => (await api.get<Template>('/matching/v3/template', { signal, notify: false })).data,
    staleTime: Infinity,
  })
}

const body = (criteria: MatchingCriteria) => ({
  requirementId: criteria.requirementId, season: criteria.season, roleIds: criteria.roleIds,
  ...(criteria.strategy ? { strategy: criteria.strategy } : {}), options: criteria.options,
})

/**
 * POST /matching/v3/search. Scores the whole cohort once per request, so it only runs after "Tìm" (criteria set).
 * Each tab pages independently; changing one tab's page resends the others unchanged.
 */
export function useMatchingSearch(criteria: MatchingCriteria | null, paging: Paging) {
  return useQuery({
    queryKey: ['matching-search', criteria, paging],
    queryFn: async ({ signal }) => (await api.post<SearchResult>('/matching/v3/search', { ...body(criteria!), pagination: paging }, { signal, notify: false }))!.data,
    enabled: criteria !== null,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  })
}

function dataOf<T>(result: ApiResponse<T> | null): T {
  if (result === null) throw new ApiError('Backend trả 204 thay vì kết quả.', 204, 'PROTOCOL')
  return result.data
}

/** Re-scores one player with save:true. Only COMPLETE results are stored (saved + resultId). */
export function useSaveEvaluation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ criteria, playerId }: { criteria: MatchingCriteria; playerId: number }) =>
      dataOf(await api.post<EvaluateResult>('/matching/v3/evaluate', { ...body(criteria), playerId, save: true }, { notify: false })),
    onSuccess: result => { if (result.saved) void client.invalidateQueries({ queryKey: ['match-results'] }) },
  })
}
