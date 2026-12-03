import { useEffect, useMemo } from 'react'
import { Alert, Button, Checkbox, Col, Collapse, Form, InputNumber, Radio, Row, Select, Space, Switch, Tooltip, Typography } from 'antd'
import { Link } from 'react-router'
import { LEAGUES } from '../../api/catalog'
import { POSITION_GROUP, STRATEGY_LABEL, completedSeasons } from '../../api/matching'
import type { MatchingCriteria, StrategyId, Template } from '../../api/matching'
import type { Requirement } from '../../api/scouting'
import { RequirementLabel, useRequirementOptions } from '../../components/RequirementSelect'
import { pct } from './CriteriaSections'

type Values = {
  requirementId: number | null
  season: string
  roleIds: string[]
  strategy: StrategyId | 'CONFIG'
  dataMode: 'PROTOTYPE' | 'OBSERVED_ONLY'
  feeTolerancePct: number
  wageTolerancePct: number
  minMinutes: number
  minimumRoleScore: number
  topN: number
  allowPositionShift: boolean
  leagues: string[]
  preferredFoot: 'LEFT' | 'RIGHT' | 'BOTH' | null
  useRequirementAge: boolean
}

type Props = {
  template: Template
  requirementId: number | undefined
  onRequirementChange: (id: number | undefined) => void
  onSubmit: (criteria: MatchingCriteria, requirement: Requirement) => void
  searching: boolean
}

export function MatchingForm({ template, requirementId, onRequirementChange, onSubmit, searching }: Props) {
  const [form] = Form.useForm<Values>()
  const requirements = useRequirementOptions()
  const rows = useMemo(() => requirements.data?.data ?? [], [requirements.data])
  const selectedId = Form.useWatch('requirementId', form) ?? requirementId ?? null
  const requirement = rows.find(r => r.id === selectedId)
  const group = requirement ? POSITION_GROUP[requirement.position] : undefined
  const groupRoles = useMemo(() => template.roles.filter(r => r.group === group), [template.roles, group])
  const seasons = useMemo(() => completedSeasons(), [])

  const initial: Values = {
    requirementId: requirementId ?? null, season: seasons[0]!, roleIds: [], strategy: 'BALANCED',
    dataMode: template.options.dataMode, feeTolerancePct: Math.round(template.options.feeTolerance * 10000) / 100, wageTolerancePct: Math.round(template.options.wageTolerance * 10000) / 100,
    minMinutes: template.options.minMinutes, minimumRoleScore: template.options.minimumRoleScore, topN: template.options.topN,
    allowPositionShift: template.options.allowPositionShift, leagues: [], preferredFoot: null, useRequirementAge: false,
  }

  // URL ?requirementId= drives the selection (e.g. from the requirement page).
  useEffect(() => { form.setFieldValue('requirementId', requirementId ?? null) }, [requirementId, form])
  // New requirement → default to every role of its position group (the engine picks the best one per player).
  useEffect(() => { form.setFieldValue('roleIds', groupRoles.map(r => r.id)) }, [groupRoles, form])

  const submit = (v: Values) => {
    if (!requirement) return
    onSubmit({
      requirementId: requirement.id, season: v.season, roleIds: v.roleIds,
      ...(v.strategy === 'CONFIG' ? {} : { strategy: v.strategy }),
      options: {
        dataMode: v.dataMode, feeTolerance: v.feeTolerancePct / 100, wageTolerance: v.wageTolerancePct / 100,
        minMinutes: v.minMinutes, minimumRoleScore: v.minimumRoleScore, topN: v.topN,
        allowPositionShift: v.allowPositionShift, leagues: v.leagues, preferredFoot: v.preferredFoot,
        ...(v.useRequirementAge ? { minimumAge: requirement.minAge, maximumAge: requirement.maxAge } : {}),
      },
    }, requirement)
  }

  const strategy = Form.useWatch('strategy', form) ?? initial.strategy
  const weights = strategy !== 'CONFIG' ? template.strategies[strategy] : null

  return (
    <Form form={form} layout="vertical" initialValues={initial} onFinish={submit} requiredMark={false}>
      {requirements.isSuccess && rows.length === 0 && (
        <Alert type="info" showIcon className="form-alert" title="Bạn chưa có nhu cầu CLB nào."
          description={<Link to="/requirements">Tạo nhu cầu trước khi tìm ứng viên →</Link>} />
      )}
      <Row gutter={16}>
        <Col xs={24} lg={14}>
          <Form.Item name="requirementId" label="Nhu cầu CLB" rules={[{ required: true, message: 'Chọn nhu cầu' }]}
            extra={requirement && <Link to={`/requirements/${requirement.id}`}>Xem / sửa báo giá của nhu cầu này</Link>}>
            <Select<number>
              placeholder="Chọn nhu cầu" loading={requirements.isPending} showSearch={{ optionFilterProp: 'search' }}
              onChange={id => onRequirementChange(id ?? undefined)}
              options={rows.map(r => ({ value: r.id, search: `${r.id} ${r.position}`, label: <RequirementLabel requirement={r} /> }))}
              notFoundContent={requirements.isError ? 'Không tải được nhu cầu' : 'Không có nhu cầu'}
            />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12} lg={4}>
          <Form.Item name="season" label="Mùa giải" tooltip="Chỉ chấm được mùa đã kết thúc.">
            <Select options={seasons.map(s => ({ value: s, label: s }))} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Form.Item name="strategy" label="Chiến lược" extra={weights && `Tài chính ${pct(weights.financial)} · Chuyên môn ${pct(weights.squad)} · Rủi ro ${pct(weights.risk)}`}>
            <Select options={[
              ...(Object.keys(STRATEGY_LABEL) as StrategyId[]).map(id => ({ value: id, label: `${STRATEGY_LABEL[id].label} — ${STRATEGY_LABEL[id].hint}` })),
              { value: 'CONFIG', label: 'Theo cấu hình chấm điểm đang dùng' },
            ]} />
          </Form.Item>
        </Col>
        <Col span={24}>
          <Form.Item name="roleIds" label="Vai trò chiến thuật" rules={[{ required: true, type: 'array', min: 1, message: 'Chọn ít nhất một vai trò' }]}
            extra={group ? `Nhóm ${group}. Mỗi cầu thủ được chấm theo vai trò hợp nhất trong các vai trò đã chọn.` : 'Chọn nhu cầu để hiện vai trò.'}>
            <Checkbox.Group className="role-grid">
              {groupRoles.map(r => (
                <Tooltip key={r.id} title={r.description}><Checkbox value={r.id}>{r.name}</Checkbox></Tooltip>
              ))}
            </Checkbox.Group>
          </Form.Item>
        </Col>
      </Row>
      <Collapse size="small" className="section-gap" items={[{
        key: 'advanced', label: 'Tùy chọn nâng cao',
        children: (
          <Row gutter={16}>
            <Col xs={24} md={8}>
              <Form.Item name="dataMode" label="Dữ liệu" tooltip="PROTOTYPE cho phép số ước tính (ghi rõ trong kết quả); Chỉ số quan sát loại chúng.">
                <Radio.Group optionType="button" options={[{ value: 'PROTOTYPE', label: 'Cho phép ước tính' }, { value: 'OBSERVED_ONLY', label: 'Chỉ số quan sát' }]} />
              </Form.Item>
            </Col>
            <Col xs={12} md={4}>
              <Form.Item name="feeTolerancePct" label="Dung sai phí" tooltip="Cho phép phí vượt ngân sách bao nhiêu % (bị trừ điểm) trước khi loại.">
                <InputNumber min={0} max={1000} suffix="%" className="full-width" />
              </Form.Item>
            </Col>
            <Col xs={12} md={4}>
              <Form.Item name="wageTolerancePct" label="Dung sai lương">
                <InputNumber min={0} max={1000} suffix="%" className="full-width" />
              </Form.Item>
            </Col>
            <Col xs={12} md={4}>
              <Form.Item name="minMinutes" label="Phút tối thiểu">
                <InputNumber min={0} max={10000} precision={0} className="full-width" />
              </Form.Item>
            </Col>
            <Col xs={12} md={4}>
              <Form.Item name="minimumRoleScore" label="Điểm vai trò tối thiểu">
                <InputNumber min={0} max={100} className="full-width" />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="leagues" label="Lọc giải đấu của ứng viên" tooltip="Để trống = tìm cầu thủ ở mọi giải trong dữ liệu, không giới hạn theo CLB cần tuyển.">
                <Select mode="multiple" allowClear placeholder="Mọi giải" options={LEAGUES.map(l => ({ value: l, label: l }))} />
              </Form.Item>
            </Col>
            <Col xs={12} md={4}>
              <Form.Item name="preferredFoot" label="Chân thuận">
                <Select allowClear placeholder="Bất kỳ" options={[{ value: 'LEFT', label: 'Trái' }, { value: 'RIGHT', label: 'Phải' }, { value: 'BOTH', label: 'Hai chân' }]} />
              </Form.Item>
            </Col>
            <Col xs={12} md={4}>
              <Form.Item name="topN" label="Số người xếp hạng" tooltip="Giới hạn tab Xếp hạng (1–100).">
                <InputNumber min={1} max={100} precision={0} className="full-width" />
              </Form.Item>
            </Col>
            <Col xs={12} md={4}>
              <Form.Item name="allowPositionShift" label="Cho đá lệch vị trí" valuePropName="checked" tooltip="Cho cầu thủ ở nhóm vị trí lân cận được xét.">
                <Switch />
              </Form.Item>
            </Col>
            <Col xs={12} md={4}>
              <Form.Item name="useRequirementAge" label="Lọc cứng theo tuổi" valuePropName="checked"
                tooltip={requirement ? `Loại cầu thủ ngoài ${requirement.minAge}–${requirement.maxAge} tuổi. Tắt thì tuổi chỉ ảnh hưởng điểm bán lại.` : 'Dùng độ tuổi của nhu cầu.'}>
                <Switch />
              </Form.Item>
            </Col>
          </Row>
        ),
      }]} />
      <Space className="section-gap" wrap>
        <Button type="primary" htmlType="submit" loading={searching} disabled={!requirement}>Tìm ứng viên</Button>
        <Typography.Text type="secondary">Chấm toàn bộ cầu thủ của mùa, có thể mất vài giây.</Typography.Text>
      </Space>
    </Form>
  )
}
