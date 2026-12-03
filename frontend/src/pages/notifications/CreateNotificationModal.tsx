import { useEffect, useState } from 'react'
import { Alert, Form, Input, Modal, Select } from 'antd'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import { NOTIFICATION_TYPE, useCreateNotification } from '../../api/notifications'
import type { NotificationType } from '../../api/notifications'
import type { User } from '../../api/types'
import { PlayerSelect } from '../../components/EntitySelect'
import { useDebounced } from '../../hooks/useDebounced'

type Values = { userId: number | null; type: NotificationType | null; playerId: number | null; title: string; content: string; eventKey: string }

/** Admin-only GET /users search for the recipient picker. */
function UserSelect({ value, onChange, id }: { value?: number | null; onChange?: (v: number | null) => void; id?: string }) {
  const [search, setSearch] = useState('')
  const q = useDebounced(search.trim())
  const users = useQuery({
    queryKey: ['users', 'list', { q, page: 1, pageSize: 20 }],
    queryFn: ({ signal }) => api.get<User[]>('/users', { query: { ...(q ? { q } : {}), page: 1, pageSize: 20 }, signal, notify: false }),
    placeholderData: keepPreviousData,
  })
  return (
    <Select<number>
      {...(id ? { id } : {})} value={value ?? null} onChange={v => onChange?.(v ?? null)} placeholder="Gõ username hoặc email"
      showSearch={{ filterOption: false, onSearch: setSearch }} loading={users.isFetching}
      options={(users.data?.data ?? []).map(u => ({ value: u.id, label: `${u.username} · ${u.email} · ${u.role}` }))}
      notFoundContent={users.isError ? 'Không tải được người dùng' : 'Không có người dùng khớp'}
    />
  )
}

const newEventKey = () => `manual:${new Date().toISOString()}`

/**
 * Admin sends a notification to one user. eventKey de-duplicates per user:
 * sending the same key to the same user again is rejected (409).
 */
export function CreateNotificationModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<Values>()
  const create = useCreateNotification()
  useEffect(() => {
    if (open) { create.reset(); form.setFieldsValue({ userId: null, type: null, playerId: null, title: '', content: '', eventKey: newEventKey() }) }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when opened
  }, [open, form])

  const submit = async () => {
    const v = await form.validateFields()
    await create.mutateAsync({
      userId: v.userId as number, type: v.type as NotificationType, title: v.title.trim(), content: v.content.trim(), eventKey: v.eventKey.trim(),
      ...(v.playerId ? { playerId: v.playerId } : {}),
    })
    onClose()
  }

  return (
    <Modal open={open} title="Gửi thông báo" okText="Gửi" cancelText="Hủy" onCancel={onClose} confirmLoading={create.isPending}
      destroyOnHidden width={600} onOk={() => { submit().catch(() => {}) }}>
      {create.error && <Alert type="error" showIcon className="form-alert" title={create.error.message} />}
      <Form form={form} layout="vertical" requiredMark="optional">
        <Form.Item name="userId" label="Người nhận" rules={[{ required: true, message: 'Chọn người nhận' }]}><UserSelect /></Form.Item>
        <Form.Item name="type" label="Loại" rules={[{ required: true, message: 'Chọn loại' }]}>
          <Select options={(Object.keys(NOTIFICATION_TYPE) as NotificationType[]).map(t => ({ value: t, label: NOTIFICATION_TYPE[t].label }))} />
        </Form.Item>
        <Form.Item name="playerId" label="Cầu thủ liên quan"><PlayerSelect allowClear /></Form.Item>
        <Form.Item name="title" label="Tiêu đề" rules={[{ required: true, whitespace: true, message: 'Nhập tiêu đề' }, { max: 255 }]}>
          <Input maxLength={255} />
        </Form.Item>
        <Form.Item name="content" label="Nội dung" rules={[{ required: true, whitespace: true, message: 'Nhập nội dung' }, { max: 5000 }]}>
          <Input.TextArea rows={4} maxLength={5000} showCount />
        </Form.Item>
        <Form.Item name="eventKey" label="Mã sự kiện" extra="Chống gửi trùng: cùng người nhận và cùng mã sẽ bị từ chối. Để mặc định nếu gửi tay."
          rules={[{ required: true, whitespace: true, message: 'Nhập mã' }, { max: 255 }]}>
          <Input maxLength={255} />
        </Form.Item>
      </Form>
    </Modal>
  )
}
