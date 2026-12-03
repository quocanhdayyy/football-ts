import { Button, Card, Descriptions, Tabs } from 'antd'
import { Link, useParams } from 'react-router'
import { FOOT_LABEL, readRouteId, usePlayer } from '../../api/catalog'
import { DetailState } from '../../components/DetailState'
import { Maybe } from '../../components/EmptyValue'
import { MoneyText } from '../../components/MoneyText'
import { PageHeader } from '../../components/PageHeader'
import { useTabParam } from '../../hooks/useTabParam'
import { ageFrom, formatDate } from '../../utils/date'
import { ContractsTab, InjuriesTab, StatsTab, TransfersTab, ValuationsTab, VerificationTab } from '../catalog/CatalogTabs'
import { PositionTags } from './PlayersPage'

const TABS = ['stats', 'contracts', 'injuries', 'transfers', 'valuations', 'verification'] as const
const TAB_LABELS: Record<typeof TABS[number], string> = {
  stats: 'Thống kê', contracts: 'Hợp đồng', injuries: 'Chấn thương',
  transfers: 'Chuyển nhượng', valuations: 'Định giá', verification: 'Xác minh',
}

export function PlayerDetailPage() {
  const playerId = readRouteId(useParams().playerId)
  const player = usePlayer(playerId)
  const [tab, setTab] = useTabParam(TABS)
  const back = <Link to="/players"><Button>← Danh sách cầu thủ</Button></Link>

  if (playerId === undefined || !player.data) {
    return (
      <div className="page">{back}<div className="section-gap">
        <DetailState
          invalidId={playerId === undefined} isPending={player.isPending} error={player.error}
          onRetry={() => { void player.refetch() }} entity="cầu thủ" backTo="/players"
        />
      </div></div>
    )
  }

  const p = player.data
  const age = ageFrom(p.dateOfBirth)
  const tabContent = {
    stats: <StatsTab playerId={p.id} />,
    contracts: <ContractsTab filter={{ playerId: p.id }} />,
    injuries: <InjuriesTab playerId={p.id} />,
    transfers: <TransfersTab filter={{ playerId: p.id }} />,
    valuations: <ValuationsTab playerId={p.id} />,
    verification: <VerificationTab playerId={p.id} />,
  }[tab]

  return (
    <div className="page">
      <PageHeader title={p.name} subtitle={`ID cầu thủ ${p.id}`} extra={back} />
      <Card className="section-gap">
        <Descriptions column={{ xs: 1, sm: 2, lg: 3 }} size="small" items={[
          { key: 'position', label: 'Vị trí', children: <PositionTags player={p} /> },
          {
            key: 'dob', label: 'Ngày sinh',
            children: <>{formatDate(p.dateOfBirth)} <Maybe value={age} empty="">({age} tuổi)</Maybe></>,
          },
          { key: 'nationality', label: 'Quốc tịch', children: p.nationality },
          { key: 'value', label: 'Giá trị thị trường', children: <MoneyText value={p.marketValue} /> },
          { key: 'foot', label: 'Chân thuận', children: <Maybe value={p.preferredFoot}>{p.preferredFoot && FOOT_LABEL[p.preferredFoot]}</Maybe> },
          { key: 'height', label: 'Chiều cao', children: <Maybe value={p.height}>{p.height} cm</Maybe> },
        ]} />
      </Card>
      <Card>
        <Tabs
          activeKey={tab}
          onChange={setTab}
          items={TABS.map(key => ({ key, label: TAB_LABELS[key] }))}
        />
        {/* Only the active tab is mounted, so each tab fetches when first opened. */}
        <div key={tab}>{tabContent}</div>
      </Card>
    </div>
  )
}
