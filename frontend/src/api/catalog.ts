import { useQuery } from '@tanstack/react-query'
import { api, ApiError } from './client'

// Shapes follow backend/prisma/schema.prisma and the catalog controllers.
// Money = Decimal string, dates = ISO strings (date-only columns arrive as "YYYY-MM-DDT00:00:00.000Z").

export const POSITIONS = ['GK', 'CB', 'RB', 'LB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'] as const
export const LEAGUES = ['Premier League', 'La Liga', 'Bundesliga', 'Serie A', 'Ligue 1'] as const
export const DEFAULT_SEASON = '2025/2026'

export type PreferredFoot = 'LEFT' | 'RIGHT' | 'BOTH'
export type Player = {
  id: number
  transfermarktId: number | null
  name: string
  dateOfBirth: string
  nationality: string
  position: string
  secondaryPositions: string[]
  marketValue: string | null
  height: number | null
  preferredFoot: PreferredFoot | null
}
export type Club = {
  id: number
  transfermarktId: number | null
  name: string
  country: string
  league: string
  foundedYear: number | null
}
export type StatsEstimate = { statsId: number; method: string; values: Record<string, unknown>; generatedAt: string }
export type PlayerStats = {
  id: number
  playerId: number
  playerName: string
  season: string
  appearances: number
  minutesPlayed: number
  goals: number
  assists: number
  yellowCards: number
  redCards: number
  tacklesWon: number | null
  interceptions: number | null
  keyPasses: number | null
  passesCompleted: number | null
  passesAttempted: number | null
  passAccuracy: number | null
  estimate: StatsEstimate | null
}
export type ContractStatus = 'ACTIVE' | 'EXPIRED' | 'TERMINATED'
export type Contract = {
  id: number
  playerId: number
  clubId: number
  startDate: string
  endDate: string
  salaryPerYear: string
  releaseClause: string | null
  status: ContractStatus
}
export type Injury = {
  id: number
  playerId: number
  injuryType: string
  bodyRegion: string | null
  startDate: string
  endDate: string | null
}
export type TransferType = 'PERMANENT' | 'LOAN' | 'FREE'
export type Reliability = 'UNKNOWN' | 'RUMOR' | 'REPUTABLE_PRESS' | 'OFFICIAL' | 'FINANCIAL_REPORT'
export type Transfer = {
  id: number
  playerId: number
  fromClubId: number | null
  toClubId: number
  transferDate: string
  type: TransferType
  fee: string | null
  reliability: Reliability
  source: string | null
}
export type Valuation = {
  id: number
  playerId: number
  valuedAt: string
  marketValue: string
  source: string
  reliability: Reliability
  recordedAt: string
}
export type RegistrationStatus = 'UNKNOWN' | 'CONTRACTED' | 'FREE_AGENT'
export type Verification = {
  playerId: number
  injuryCoveredFrom: string | null
  injuryCoveredThrough: string | null
  injuryVerifiedAt: string | null
  injurySource: string | null
  registrationStatus: RegistrationStatus
  registrationAsOf: string | null
  registrationVerifiedAt: string | null
  registrationSource: string | null
}

// Labels shared by tables and tags.
export const FOOT_LABEL: Record<PreferredFoot, string> = { LEFT: 'Trái', RIGHT: 'Phải', BOTH: 'Hai chân' }
export const CONTRACT_STATUS: Record<ContractStatus, { label: string; color: string }> = {
  ACTIVE: { label: 'Còn hiệu lực', color: 'green' },
  EXPIRED: { label: 'Đã hết hạn', color: 'default' },
  TERMINATED: { label: 'Đã chấm dứt', color: 'red' },
}
export const TRANSFER_TYPE: Record<TransferType, string> = { PERMANENT: 'Đứt hẳn', LOAN: 'Cho mượn', FREE: 'Tự do' }
export const RELIABILITY: Record<Reliability, { label: string; color: string }> = {
  UNKNOWN: { label: 'Chưa rõ nguồn', color: 'default' },
  RUMOR: { label: 'Tin đồn', color: 'orange' },
  REPUTABLE_PRESS: { label: 'Báo uy tín', color: 'blue' },
  OFFICIAL: { label: 'Chính thức', color: 'green' },
  FINANCIAL_REPORT: { label: 'Báo cáo tài chính', color: 'cyan' },
}
export const REGISTRATION: Record<RegistrationStatus, string> = {
  UNKNOWN: 'Chưa xác nhận', CONTRACTED: 'Đang có hợp đồng', FREE_AGENT: 'Cầu thủ tự do',
}

// Catalog rows change rarely; cache details for 5 minutes so name lookups are shared.
const DETAIL_STALE = 5 * 60_000

export function usePlayer(playerId: number | undefined) {
  return useQuery({
    queryKey: ['players', 'detail', playerId],
    queryFn: async ({ signal }) => (await api.get<Player>(`/players/${playerId}`, { signal, notify: false })).data,
    enabled: playerId !== undefined,
    staleTime: DETAIL_STALE,
  })
}

export function useClub(clubId: number | null | undefined) {
  return useQuery({
    queryKey: ['clubs', 'detail', clubId],
    queryFn: async ({ signal }) => (await api.get<Club>(`/clubs/${clubId}`, { signal, notify: false })).data,
    enabled: clubId !== undefined && clubId !== null,
    staleTime: DETAIL_STALE,
  })
}

/** null = the player has no verification record yet (backend answers 404), not an error. */
export function useVerification(playerId: number | undefined, enabled = true) {
  return useQuery({
    queryKey: ['player-data-verifications', 'detail', playerId],
    queryFn: async ({ signal }) => {
      try {
        return (await api.get<Verification>(`/player-data-verifications/${playerId}`, { signal, notify: false })).data
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null
        throw error
      }
    },
    enabled: enabled && playerId !== undefined,
    staleTime: DETAIL_STALE,
  })
}

/** Reads a numeric route param like /players/:playerId; undefined when not a positive integer. */
export function readRouteId(value: string | undefined): number | undefined {
  if (!value || !/^[0-9]+$/.test(value)) return undefined
  const id = Number(value)
  return id >= 1 && id <= 2_147_483_647 ? id : undefined
}
