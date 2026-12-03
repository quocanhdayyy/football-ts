import { useEffect } from 'react'
import { Alert, Form, Input, InputNumber, Modal } from 'antd'
import { useSaveShortlistList, useUpdateShortlistItem } from '../../api/shortlists'
import type { ShortlistItem, ShortlistList } from '../../api/shortlists'
import { RequirementSelect } from '../../components/RequirementSelect'

/** Create (list undefined) or rename a shortlist. */
export function ListNameModal({ open, list, onClose, onSaved }: { open: boolean; list?: ShortlistList | undefined; onClose: () => void; onSaved?: (saved: ShortlistList) => void }) {
  const [form] = Form.useForm<{ name: string }>()
  const save = useSaveShortlistList()
  useEffect(() => {
    if (open) { save.reset(); form.setFieldsValue({ name: list?.name ?? '' }) }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when opened
  }, [open, list, form])
  const submit = async () => {
    const { name } = await form.validateFields()
    const saved = await save.mutateAsync({ ...(list ? { id: list.id } : {}), name: name.trim() })
    onSaved?.(saved); onClose()
  }
  return (
    <Modal open={open} title={list ? 'Đổi tên danh sách' : 'Tạo danh sách'} okText={list ? 'Lưu' : 'Tạo'} cancelText="Hủy"
      onCancel={onClose} confirmLoading={save.isPending} destroyOnHidden onOk={() => { submit().catch(() => {}) }}>
      {save.error && <Alert type="error" showIcon className="form-alert" title={save.error.message} />}
      <Form form={form} layout="vertical" onFinish={() => { submit().catch(() => {}) }}>
        <Form.Item name="name" label="Tên" rules={[{ required: true, whitespace: true, message: 'Nhập tên' }, { max: 100, message: 'Tối đa 100 ký tự' }]}>
          <Input maxLength={100} placeholder="VD: Tiền đạo mùa hè 2027" autoFocus />
        </Form.Item>
      </Form>
    </Modal>
  )
}

type ItemValues = { priority: number; requirementId: number | null; note: string }

/** Edit priority, linked requirement and note. Player and list cannot change (backend rule). */
export function ItemEditModal({ item, onClose }: { item: ShortlistItem | null; onClose: () => void }) {
  const [form] = Form.useForm<ItemValues>()
  const update = useUpdateShortlistItem()
  useEffect(() => {
    if (item) { update.reset(); form.setFieldsValue({ priority: item.priority, requirementId: item.requirementId, note: item.note ?? '' }) }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when a new item is opened
  }, [item, form])
  const submit = async () => {
    if (!item) return
    const v = await form.validateFields()
    const note = v.note.trim()
    await update.mutateAsync({ id: item.id, patch: { priority: v.priority, requirementId: v.requirementId ?? null, note: note || null } })
    onClose()
  }
  return (
    <Modal open={item !== null} title="Sửa mục shortlist" okText="Lưu" cancelText="Hủy" onCancel={onClose}
      confirmLoading={update.isPending} destroyOnHidden onOk={() => { submit().catch(() => {}) }}>
      {update.error && <Alert type="error" showIcon className="form-alert" title={update.error.message} />}
      <Form form={form} layout="vertical">
        <Form.Item name="priority" label="Thứ tự ưu tiên" extra="Số nhỏ đứng trước trong danh sách." rules={[{ required: true, message: 'Nhập thứ tự' }]}>
          <InputNumber min={1} max={1000} precision={0} />
        </Form.Item>
        <Form.Item name="requirementId" label="Gắn với nhu cầu" extra="Để trống nếu không gắn nhu cầu nào.">
          <RequirementSelect allowClear placeholder="Không gắn nhu cầu" />
        </Form.Item>
        <Form.Item name="note" label="Ghi chú" rules={[{ max: 255, message: 'Tối đa 255 ký tự' }]}>
          <Input.TextArea rows={3} maxLength={255} showCount />
        </Form.Item>
      </Form>
    </Modal>
  )
}
