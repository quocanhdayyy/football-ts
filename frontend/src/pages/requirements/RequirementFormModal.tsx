import { useEffect } from 'react'
import { Alert, Col, Form, InputNumber, Modal, Row, Select } from 'antd'
import { POSITIONS } from '../../api/catalog'
import { useSaveRequirement } from '../../api/scouting'
import type { Requirement, RequirementInput } from '../../api/scouting'
import { ClubSelect } from '../../components/EntitySelect'
import { MoneyInput, toMoneyPayload } from '../../components/MoneyInput'
import { parseDecimal } from '../../utils/format'

type Values = {
  clubId: number | null
  position: string | null
  minAge: number | null
  maxAge: number | null
  budget: string | null
  salaryLimit: string | null
  priority: number | null
}

type Props = {
  open: boolean
  /** Existing requirement to edit; undefined = create. */
  requirement?: Requirement | undefined
  onClose: () => void
  onSaved?: (saved: Requirement) => void
}

const EMPTY: Values = { clubId: null, position: null, minAge: 18, maxAge: 30, budget: null, salaryLimit: null, priority: 1 }

// The engine refuses to score a requirement whose budget or salary limit is 0, so require > 0 here.
const positiveMoney = (label: string) => ({
  validator: (_: unknown, value: string | null) => {
    const amount = parseDecimal(toMoneyPayload(value))
    if (amount === null) return Promise.reject(new Error(`Nhập ${label}`))
    return amount > 0 ? Promise.resolve() : Promise.reject(new Error(`${label} phải lớn hơn 0 để Matching chấm được`))
  },
})

export function RequirementFormModal({ open, requirement, onClose, onSaved }: Props) {
  const [form] = Form.useForm<Values>()
  const save = useSaveRequirement()
  const editing = requirement !== undefined

  useEffect(() => {
    if (!open) return
    save.reset()
    form.setFieldsValue(requirement ? {
      clubId: requirement.clubId, position: requirement.position, minAge: requirement.minAge, maxAge: requirement.maxAge,
      budget: requirement.budget, salaryLimit: requirement.salaryLimit, priority: requirement.priority,
    } : EMPTY)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when the modal opens or the target changes
  }, [open, requirement, form])

  const submit = async () => {
    const v = await form.validateFields()
    const input: RequirementInput = {
      clubId: v.clubId as number, position: v.position as string,
      minAge: v.minAge as number, maxAge: v.maxAge as number, priority: v.priority as number,
      budget: toMoneyPayload(v.budget) as string, salaryLimit: toMoneyPayload(v.salaryLimit) as string,
    }
    const saved = await save.mutateAsync(requirement ? { id: requirement.id, input } : { input })
    onSaved?.(saved)
    onClose()
  }

  return (
    <Modal
      open={open} title={editing ? `Sửa nhu cầu #${requirement.id}` : 'Tạo nhu cầu CLB'} okText={editing ? 'Lưu' : 'Tạo'}
      cancelText="Hủy" onCancel={onClose} confirmLoading={save.isPending} destroyOnHidden width={640}
      onOk={() => { submit().catch(() => { /* validation errors show on fields, API errors in the Alert */ }) }}
    >
      {save.error && <Alert type="error" showIcon className="form-alert" title={save.error.message} />}
      <Form form={form} layout="vertical" requiredMark="optional" initialValues={EMPTY}>
        <Row gutter={16}>
          <Col xs={24} sm={16}>
            <Form.Item name="clubId" label="CLB cần tuyển" extra="Đây là CLB có nhu cầu. Matching vẫn tìm cầu thủ từ mọi CLB trong dữ liệu." rules={[{ required: true, message: 'Chọn CLB cần tuyển' }]}>
              <ClubSelect />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item name="position" label="Vị trí cần tìm" rules={[{ required: true, message: 'Chọn vị trí' }]}>
              <Select placeholder="Vị trí" options={POSITIONS.map(p => ({ value: p, label: p }))} />
            </Form.Item>
          </Col>
          <Col xs={12} sm={8}>
            <Form.Item name="minAge" label="Tuổi từ" rules={[{ required: true, message: 'Nhập tuổi' }]}>
              <InputNumber min={0} max={60} precision={0} className="full-width" />
            </Form.Item>
          </Col>
          <Col xs={12} sm={8}>
            <Form.Item
              name="maxAge" label="Đến" dependencies={['minAge']}
              rules={[
                { required: true, message: 'Nhập tuổi' },
                ({ getFieldValue }) => ({
                  validator: (_, value: number | null) => {
                    const min = getFieldValue('minAge') as number | null
                    return value === null || min === null || value >= min ? Promise.resolve() : Promise.reject(new Error('Phải ≥ tuổi tối thiểu'))
                  },
                }),
              ]}
            >
              <InputNumber min={0} max={60} precision={0} className="full-width" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item name="priority" label="Mức ưu tiên" rules={[{ required: true, message: 'Nhập mức ưu tiên' }]}>
              <InputNumber min={1} max={100} precision={0} className="full-width" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="budget" label="Ngân sách phí do CLB đưa ra" rules={[positiveMoney('Ngân sách')]}>
              <MoneyInput placeholder="VD 30000000" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="salaryLimit" label="Trần lương do CLB đưa ra" rules={[positiveMoney('Trần lương')]}>
              <MoneyInput placeholder="VD 2000000" suffix="€/năm" />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Modal>
  )
}
