import { Skeleton, Typography } from 'antd'
import { Link } from 'react-router'
import { useClub, usePlayer } from '../api/catalog'

// Contracts/transfers only carry IDs. These look the name up (cached per ID) and link to the detail page.

export function ClubLink({ clubId, emptyText = '—' }: { clubId: number | null; emptyText?: string }) {
  const club = useClub(clubId)
  if (clubId === null) return <Typography.Text type="secondary">{emptyText}</Typography.Text>
  if (club.isPending) return <Skeleton.Input size="small" active />
  return <Link to={`/clubs/${clubId}`}>{club.data?.name ?? `CLB #${clubId}`}</Link>
}

export function PlayerLink({ playerId }: { playerId: number }) {
  const player = usePlayer(playerId)
  if (player.isPending) return <Skeleton.Input size="small" active />
  return <Link to={`/players/${playerId}`}>{player.data?.name ?? `Cầu thủ #${playerId}`}</Link>
}
