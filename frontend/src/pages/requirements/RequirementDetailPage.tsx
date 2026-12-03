import { useState } from 'react'
import { Alert, Button, Card, Descriptions, Popconfirm, Space, Tag, Tooltip, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import { Link, useNavigate, useParams } from 'react-router'
import { readRouteId } from '../../api/catalog'
import { QUOTES_KEY, useDeleteQuote, useDeleteRequirement, useRequirement } from '../../api/scouting'
import type { Quote, Requirement } from '../../api/scouting'
import { useAuth } from '../../auth/auth-context'
import { DataTable } from '../../components/DataTable'
import { DetailState } from '../../components/DetailState'
import { ClubLink, PlayerLink } from '../../components/EntityLinks'
import { MoneyText } from '../../components/MoneyText'
import { PageHeader } from '../../components/PageHeader'
import { useLocalPagedList } from '../../hooks/usePagedList'
import { formatDateTime } from '../../utils/date'
import { parseDecimal } from '../../utils/format'
import { QuoteFormModal } from './QuoteFormModal'
import { RequirementFormModal } from './RequirementFormModal'

/** Amount with its source; flags amounts above the requirement's limit (still allowed, the engine scores it). */
function QuoteAmount({ value, source, limit, suffix }: { value: string | null; source: string | null; limit: string; suffix?: string }) {
  const amount = parseDecimal(value)
  const over = amount !== null && amount > (parseDecimal(limit) ?? Infinity)
  return (
    <Space orientation="vertical" size={0}>
      <span>
        <MoneyText value={value} emptyText="Chưa biết" {...(suffix ? { suffix } : {})} />
        {over && <Tooltip title="Vượt giới hạn của nhu cầu. Vẫn lưu được; Matching sẽ trừ điểm tài chính, hoặc loại cầu thủ nếu vượt quá ngưỡng cho phép của cấu hình chấm điểm."><Tag color="orange" className="estimate-tag">Vượt</Tag></Tooltip>}
      </span>
      {source && <Typography.Text type="secondary" className="quote-source">{source}</Typography.Text>}
    </Space>
  )
}

function QuotesCard({ requirement }: { requirement: Requirement }) {
  const list = useLocalPagedList<Quote>(QUOTES_KEY, '/matching-inputs', { requirementId: requirement.id })
  const remove = useDeleteQuote()
  const [editing, setEditing] = useState<Quote | undefined>()
  const [open, setOpen] = useState(false)
  const openForm = (quote?: Quote) => { setEditing(quote); setOpen(true) }

  const columns: TableColumnsType<Quote> = [
    { title: 'Cầu thủ', key: 'player', render: (_, q) => <PlayerLink playerId={q.playerId} /> },
    { title: 'Phí ước tính', key: 'fee', render: (_, q) => <QuoteAmount value={q.estimatedFee} source={q.feeSource} limit={requirement.budget} /> },
    { title: 'Lương dự kiến', key: 'salary', render: (_, q) => <QuoteAmount value={q.expectedSalaryPerYear} source={q.salarySource} limit={requirement.salaryLimit} suffix="/năm" /> },
    { title: 'Cập nhật', key: 'updatedAt', render: (_, q) => formatDateTime(q.updatedAt) },
    {
      title: '', key: 'actions', align: 'right', render: (_, q) => (
        <Space>
          <Button size="small" onClick={() => openForm(q)}>Sửa</Button>
          <Popconfirm title="Xóa báo giá này?" okText="Xóa" okButtonProps={{ danger: true }} cancelText="Hủy" onConfirm={() => remove.mutateAsync(q.id)}>
            <Button size="small" danger>Xóa</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <Card
      title="Báo giá theo cầu thủ"
      extra={<Button type="primary" onClick={() => openForm()}>+ Thêm báo giá</Button>}
    >
      <Typography.Paragraph type="secondary">
        Phí và lương dự kiến cho từng cầu thủ, dùng để Matching chấm phần tài chính. Cầu thủ chưa có báo giá vẫn được chấm
        nhưng có thể rơi vào nhóm thiếu dữ liệu. Sửa báo giá không đổi các kết quả matching đã lưu; cần chạy lại.
      </Typography.Paragraph>
      <DataTable<Quote>
        columns={columns} rows={list.rows} rowKey="id" meta={list.meta} onPageChange={list.setPage}
        loading={list.isFetching} error={list.error} onRetry={() => { void list.refetch() }}
        emptyText="Chưa có báo giá nào cho nhu cầu này"
      />
      <QuoteFormModal open={open} requirementId={requirement.id} quote={editing} onClose={() => setOpen(false)} />
    </Card>
  )
}

export function RequirementDetailPage() {
  const navigate = useNavigate()
  const { isAdmin } = useAuth()
  const id = readRouteId(useParams().requirementId)
  const requirement = useRequirement(id)
  const remove = useDeleteRequirement()
  const [editOpen, setEditOpen] = useState(false)
  const back = <Link to="/requirements"><Button>← Danh sách nhu cầu</Button></Link>

  if (id === undefined || !requirement.data) {
    return (
      <div className="page">{back}<div className="section-gap">
        <DetailState
          invalidId={id === undefined} isPending={requirement.isPending} error={requirement.error}
          onRetry={() => { void requirement.refetch() }} entity="nhu cầu" backTo="/requirements"
        />
      </div></div>
    )
  }
  const r = requirement.data
  const notScorable = (parseDecimal(r.budget) ?? 0) <= 0 || (parseDecimal(r.salaryLimit) ?? 0) <= 0

  return (
    <div className="page">
      <PageHeader
        title={<>Nhu cầu #{r.id} · <Tag color="blue" className="title-tag">{r.position}</Tag></>}
        subtitle={<>CLB cần tuyển: <ClubLink clubId={r.clubId} /> · Tìm cầu thủ từ mọi CLB trong dữ liệu</>}
        extra={
          <Space wrap>
            {back}
            <Button onClick={() => setEditOpen(true)}>Sửa</Button>
            <Popconfirm
              title={`Xóa nhu cầu #${r.id}?`} description="Không xóa được nếu đã có báo giá, shortlist hoặc kết quả matching."
              okText="Xóa" okButtonProps={{ danger: true }} cancelText="Hủy"
              onConfirm={async () => { await remove.mutateAsync(r.id); navigate('/requirements') }}
            >
              <Button danger>Xóa</Button>
            </Popconfirm>
            <Link to={`/matching?requirementId=${r.id}`}><Button type="primary">Tìm ứng viên →</Button></Link>
          </Space>
        }
      />
      {notScorable && <Alert type="warning" showIcon className="section-gap" title="Ngân sách hoặc trần lương bằng 0: Matching sẽ từ chối chấm nhu cầu này. Hãy sửa lại." />}
      <Card className="section-gap">
        <Descriptions column={{ xs: 1, sm: 2, lg: 3 }} size="small" items={[
          { key: 'age', label: 'Độ tuổi', children: `${r.minAge}–${r.maxAge}` },
          { key: 'budget', label: 'Ngân sách phí', children: <MoneyText value={r.budget} /> },
          { key: 'salary', label: 'Trần lương', children: <MoneyText value={r.salaryLimit} suffix="/năm" /> },
          { key: 'priority', label: 'Mức ưu tiên', children: r.priority },
          ...(isAdmin ? [{ key: 'owner', label: 'Người tạo', children: `User #${r.userId}` }] : []),
        ]} />
      </Card>
      <QuotesCard requirement={r} />
      <RequirementFormModal open={editOpen} requirement={r} onClose={() => setEditOpen(false)} />
    </div>
  )
}
