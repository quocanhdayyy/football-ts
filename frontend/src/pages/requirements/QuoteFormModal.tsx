import { useEffect } from 'react'
import { Alert, Col, Form, Input, Modal, Row } from 'antd'
import { useSaveQuote } from '../../api/scouting'
import type { Quote, QuoteAmounts } from '../../api/scouting'
import { PlayerSelect } from '../../components/EntitySelect'
import { MoneyInput, toMoneyPayload } from '../../components/MoneyInput'

type Values = {
  playerId: number | null
  estimatedFee: string | null
  feeSource: string
  expectedSalaryPerYear: string | null
  salarySource: string
}
type Props = {
  open: boolean
  requirementId: number
  /** Existing quote to edit; undefined = create. The player cannot change on edit. */
  quote?: Quote | undefined
  onClose: () => void
}

const EMPTY: Values = { playerId: null, estimatedFee: null, feeSource: '', expectedSalaryPerYear: null, salarySource: '' }

/** Amount and source go together: both filled or both empty (backend rule). */
const pairRule = (other: keyof Values, message: string) => ({ getFieldValue }: { getFieldValue: (name: keyof Values) => unknown }) => ({
  validator: (_: unknown, value: unknown) => {
    const filled = (v: unknown) => typeof v === 'string' ? v.trim() !== '' : v !== null && v !== undefined
    return filled(value) || !filled(getFieldValue(other)) ? Promise.resolve() : Promise.reject(new Error(message))
  },
})

export function QuoteFormModal({ open, requirementId, quote, onClose }: Props) {
  const [form] = Form.useForm<Values>()
  const save = useSaveQuote()
  const editing = quote !== undefined

  useEffect(() => {
    if (!open) return
    save.reset()
    form.setFieldsValue(quote ? {
      playerId: quote.playerId, estimatedFee: quote.estimatedFee, feeSource: quote.feeSource ?? '',
      expectedSalaryPerYear: quote.expectedSalaryPerYear, salarySource: quote.salarySource ?? '',
    } : EMPTY)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when the modal opens or the target changes
  }, [open, quote, form])

  const submit = async () => {
    const v = await form.validateFields()
    // Empty means unknown: send null (never 0). Clearing an amount clears its source too.
    const fee = toMoneyPayload(v.estimatedFee)
    const salary = toMoneyPayload(v.expectedSalaryPerYear)
    const amounts: QuoteAmounts = {
      estimatedFee: fee, feeSource: fee === null ? null : v.feeSource.trim(),
      expectedSalaryPerYear: salary, salarySource: salary === null ? null : v.salarySource.trim(),
    }
    await save.mutateAsync(quote ? { id: quote.id, input: amounts } : { input: { ...amounts, requirementId, playerId: v.playerId as number } })
    onClose()
  }

  return (
    <Modal
      open={open} title={editing ? `Sửa báo giá #${quote.id}` : 'Thêm báo giá'} okText={editing ? 'Lưu' : 'Thêm'}
      cancelText="Hủy" onCancel={onClose} confirmLoading={save.isPending} destroyOnHidden width={640}
      onOk={() => { submit().catch(() => { /* field errors show inline, API errors in the Alert */ }) }}
    >
      <Alert
        type="info" showIcon className="form-alert"
        title="Đây là số do bạn cung cấp, engine không tự kiểm chứng. Để trống = chưa biết (không phải 0). Cần ít nhất phí hoặc lương, mỗi khoản phải có nguồn."
      />
      {save.error && <Alert type="error" showIcon className="form-alert" title={save.error.message} />}
      <Form form={form} layout="vertical" requiredMark="optional" initialValues={EMPTY}>
        <Form.Item
          name="playerId" label="Cầu thủ" rules={[{ required: true, message: 'Chọn cầu thủ' }]}
          extra={editing ? 'Không đổi được cầu thủ; muốn đổi thì xóa báo giá này và tạo mới.' : 'Mỗi cầu thủ chỉ có một báo giá cho nhu cầu này.'}
        >
          <PlayerSelect disabled={editing} />
        </Form.Item>
        <Row gutter={16}>
          <Col xs={24} sm={12}>
            <Form.Item
              name="estimatedFee" label="Phí chuyển nhượng ước tính" dependencies={['feeSource', 'expectedSalaryPerYear']}
              rules={[
                pairRule('feeSource', 'Đã có nguồn thì nhập phí, hoặc xóa nguồn'),
                ({ getFieldValue }) => ({
                  validator: (_, value: string | null) => toMoneyPayload(value) !== null || toMoneyPayload(getFieldValue('expectedSalaryPerYear') as string | null) !== null
                    ? Promise.resolve() : Promise.reject(new Error('Cần ít nhất phí hoặc lương')),
                }),
              ]}
            >
              <MoneyInput placeholder="Để trống nếu chưa biết" />
            </Form.Item>
            <Form.Item name="feeSource" label="Nguồn phí" dependencies={['estimatedFee']} rules={[pairRule('estimatedFee', 'Nhập nguồn cho phí'), { max: 255 }]}>
              <Input placeholder="VD: báo giá từ người đại diện" maxLength={255} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="expectedSalaryPerYear" label="Lương dự kiến" dependencies={['salarySource', 'estimatedFee']} rules={[pairRule('salarySource', 'Đã có nguồn thì nhập lương, hoặc xóa nguồn')]}>
              <MoneyInput placeholder="Để trống nếu chưa biết" suffix="€/năm" />
            </Form.Item>
            <Form.Item name="salarySource" label="Nguồn lương" dependencies={['expectedSalaryPerYear']} rules={[pairRule('expectedSalaryPerYear', 'Nhập nguồn cho lương'), { max: 255 }]}>
              <Input placeholder="VD: yêu cầu lương của cầu thủ" maxLength={255} />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Modal>
  )
}
