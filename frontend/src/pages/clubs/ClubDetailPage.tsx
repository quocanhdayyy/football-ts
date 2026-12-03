import { Button, Card, Descriptions, Tabs } from 'antd'
import { Link, useParams } from 'react-router'
import { readRouteId, useClub } from '../../api/catalog'
import { DetailState } from '../../components/DetailState'
import { Maybe } from '../../components/EmptyValue'
import { PageHeader } from '../../components/PageHeader'
import { useTabParam } from '../../hooks/useTabParam'
import { ContractsTab, TransfersTab } from '../catalog/CatalogTabs'

const TABS = ['contracts', 'transfers'] as const

export function ClubDetailPage() {
  const clubId = readRouteId(useParams().clubId)
  const club = useClub(clubId)
  const [tab, setTab] = useTabParam(TABS)
  const back = <Link to="/clubs"><Button>← Danh sách CLB</Button></Link>

  if (clubId === undefined || !club.data) {
    return (
      <div className="page">{back}<div className="section-gap">
        <DetailState
          invalidId={clubId === undefined} isPending={club.isPending} error={club.error}
          onRetry={() => { void club.refetch() }} entity="câu lạc bộ" backTo="/clubs"
        />
      </div></div>
    )
  }
  const c = club.data
  return (
    <div className="page">
      <PageHeader title={c.name} subtitle={`ID CLB ${c.id}`} extra={back} />
      <Card className="section-gap">
        <Descriptions column={{ xs: 1, sm: 3 }} size="small" items={[
          { key: 'league', label: 'Giải đấu', children: c.league },
          { key: 'country', label: 'Quốc gia', children: c.country },
          { key: 'founded', label: 'Thành lập', children: <Maybe value={c.foundedYear} /> },
        ]} />
      </Card>
      <Card>
        <Tabs activeKey={tab} onChange={setTab} items={[
          { key: 'contracts', label: 'Hợp đồng' },
          { key: 'transfers', label: 'Chuyển nhượng' },
        ]} />
        <div key={tab}>
          {tab === 'contracts' ? <ContractsTab filter={{ clubId: c.id }} /> : <TransfersTab filter={{ clubId: c.id }} />}
        </div>
      </Card>
    </div>
  )
}
