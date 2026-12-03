import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import type { Criteria, PillarWeights, RunOptions } from './matching'

// Saved Matching runs. Scores are Decimal strings here (not numbers like live Matching).
// criteriaScores / inputSnapshot are versioned JSON: only V3 snapshots are rendered structurally.

export type MatchResult = {
  id: number
  userId: number
  playerId: number
  requirementId: number
  configId: number
  totalScore: string
  financialScore: string | null
  squadScore: string | null
  riskScore: string | null
  criteriaScores: unknown
  prosCons: unknown
  inputSnapshot: unknown
  evaluatedAt: string
}

/** The parts of a V3 snapshot the UI reads. Everything else stays available as raw JSON. */
export type V3Snapshot = {
  engineVersion: string
  season: string
  strategy: string
  weights: PillarWeights
  options: RunOptions
  config: { id: number; name: string; version: number }
  player: { id: number; name: string; position: string; dateOfBirth: string }
  requirement: { id: number; clubId: number; position: string; minAge: number; maxAge: number; budget: string; salaryLimit: string }
  quote: { estimatedFee: string | null; feeSource: string | null; expectedSalaryPerYear: string | null; salarySource: string | null } | null
  valuationSource: string | null
}
export type ProsCons = { pros: string[]; cons: string[]; warnings: string[] }

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Returns the snapshot when it is a V3 run, null for older engines or unexpected JSON. */
export function readV3(result: MatchResult): { snapshot: V3Snapshot; criteria: Criteria } | null {
  const s = result.inputSnapshot, c = result.criteriaScores
  if (!isRecord(s) || typeof s.engineVersion !== 'string' || !s.engineVersion.startsWith('matching-v3')) return null
  if (!isRecord(c) || !isRecord(c.financial) || !isRecord(c.squad) || !isRecord(c.risk) || !isRecord(c.contributions)) return null
  if (!isRecord(s.weights) || !isRecord(s.requirement) || !isRecord(s.player)) return null
  return { snapshot: s as unknown as V3Snapshot, criteria: c as unknown as Criteria }
}

export function readProsCons(value: unknown): ProsCons {
  const list = (v: unknown) => Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  return isRecord(value) ? { pros: list(value.pros), cons: list(value.cons), warnings: list(value.warnings) } : { pros: [], cons: [], warnings: [] }
}

export const engineVersionOf = (result: MatchResult) =>
  isRecord(result.inputSnapshot) && typeof result.inputSnapshot.engineVersion === 'string' ? result.inputSnapshot.engineVersion : null

export function useMatchResult(id: number | undefined) {
  return useQuery({
    queryKey: ['match-results', 'detail', id],
    queryFn: async ({ signal }) => (await api.get<MatchResult>(`/match-results/${id}`, { signal, notify: false })).data,
    enabled: id !== undefined,
  })
}

export function useDeleteMatchResult() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.noContent(`/match-results/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => {
      client.removeQueries({ queryKey: ['match-results', 'detail', id] })
      void client.invalidateQueries({ queryKey: ['match-results', 'list'] })
    },
  })
}
