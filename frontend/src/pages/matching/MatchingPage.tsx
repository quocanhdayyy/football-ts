import { useState } from 'react'
import { Alert, Card, Empty, Skeleton } from 'antd'
import { useSearchParams } from 'react-router'
import { readRouteId } from '../../api/catalog'
import { DEFAULT_PAGING, useMatchingSearch, useMatchingTemplate } from '../../api/matching'
import type { Candidate, MatchingCriteria, Paging, ResultGroup } from '../../api/matching'
import { PageHeader } from '../../components/PageHeader'
import { QueryError } from '../../components/QueryError'
import { AddToShortlistModal } from './AddToShortlistModal'
import { CandidateDrawer } from './CandidateDrawer'
import { MatchingForm } from './MatchingForm'
import { MatchingResults } from './MatchingResults'

export function MatchingPage() {
  const [params, setParams] = useSearchParams()
  const requirementId = readRouteId(params.get('requirementId') ?? undefined)
  const template = useMatchingTemplate()
  const [criteria, setCriteria] = useState<MatchingCriteria | null>(null)
  const [paging, setPaging] = useState<Paging>(DEFAULT_PAGING)
  const [tab, setTab] = useState<ResultGroup>('ranked')
  const [open, setOpen] = useState<Candidate | null>(null)
  const [shortlisting, setShortlisting] = useState<Candidate | null>(null)
  const search = useMatchingSearch(criteria, paging)

  const setRequirement = (id: number | undefined) => {
    setParams(prev => { const next = new URLSearchParams(prev); if (id) next.set('requirementId', String(id)); else next.delete('requirementId'); return next })
    setCriteria(null)
  }

  return (
    <div className="page">
      <PageHeader title="Tìm cầu thủ (Matching V3)" subtitle="Tìm cầu thủ từ mọi CLB trong dữ liệu 5 giải. CLB trong nhu cầu là bên cần tuyển; ngân sách và trần lương do bạn nhập cho CLB đó." />
      <Card className="section-gap">
        {template.isPending && <Skeleton active />}
        {template.isError && <QueryError error={template.error} onRetry={() => { void template.refetch() }} />}
        {template.data && (
          <MatchingForm
            template={template.data} requirementId={requirementId} onRequirementChange={setRequirement} searching={search.isFetching}
            onSubmit={next => { setCriteria(next); setPaging(DEFAULT_PAGING); setTab('ranked') }}
          />
        )}
      </Card>
      <Card>
        {!criteria && <Empty description="Chọn nhu cầu và vai trò rồi bấm “Tìm ứng viên”." />}
        {criteria && search.isError && <QueryError error={search.error} onRetry={() => { void search.refetch() }} />}
        {criteria && search.isPending && <Skeleton active paragraph={{ rows: 8 }} />}
        {criteria && search.data && (
          <>
            {search.data.options.dataMode === 'PROTOTYPE' && (
              <Alert type="info" showIcon className="form-alert" title="Chế độ cho phép ước tính: một số chỉ số và phí có thể là số ước tính (được ghi rõ trong chi tiết)." />
            )}
            <MatchingResults
              result={search.data} tab={tab} onTabChange={setTab} paging={paging} loading={search.isFetching}
              onPageChange={(group, page, pageSize) => setPaging(prev => ({ ...prev, [group]: { page: pageSize !== prev[group].pageSize ? 1 : page, pageSize } }))}
              onOpen={setOpen} onShortlist={setShortlisting}
            />
          </>
        )}
      </Card>
      {criteria && search.data && (
        <CandidateDrawer
          candidate={open} criteria={criteria} weights={search.data.config.pillarWeights}
          onClose={() => setOpen(null)} onShortlist={setShortlisting}
        />
      )}
      {criteria && (
        <AddToShortlistModal player={shortlisting && shortlisting.player} requirementId={criteria.requirementId} onClose={() => setShortlisting(null)} />
      )}
    </div>
  )
}
