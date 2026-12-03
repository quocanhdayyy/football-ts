import { useEffect } from 'react'
import { Alert, Form, Input, Modal, Select } from 'antd'
import { App } from 'antd'
import { useAddToShortlist, useShortlistLists } from '../../api/shortlists'

type Props = {
  /** Player to add; null = closed. */
  player: { id: number; name: string } | null
  requirementId: number
  onClose: () => void
}
type Values = { shortlistId: number | null; note: string }

/** Adds a player to a shortlist, linked to the requirement. No list chosen = the owner's default list. */
export function AddToShortlistModal({ player, requirementId, onClose }: Props) {
  const [form] = Form.useForm<Values>()
  const { message } = App.useApp()
  const lists = useShortlistLists(player !== null)
  const listRows = lists.data?.data ?? []
  const add = useAddToShortlist()

  useEffect(() => {
    if (player) { add.reset(); form.setFieldsValue({ shortlistId: null, note: '' }) }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when a new player is chosen
  }, [player, form])

  const submit = async () => {
    if (!player) return
    const v = await form.validateFields()
    const note = v.note.trim()
    await add.mutateAsync({ playerId: player.id, requirementId, ...(v.shortlistId ? { shortlistId: v.shortlistId } : {}), ...(note ? { note } : {}) })
    message.success(`Đã thêm ${player.name} vào shortlist`)
    onClose()
  }

  return (
    <Modal
      open={player !== null} title={player && `Thêm ${player.name} vào shortlist`} okText="Thêm" cancelText="Hủy"
      onCancel={onClose} confirmLoading={add.isPending} destroyOnHidden
      onOk={() => { submit().catch(() => { /* shown in the Alert */ }) }}
    >
      {add.error && <Alert type="error" showIcon className="form-alert" title={add.error.message} />}
      <Form form={form} layout="vertical" initialValues={{ shortlistId: null, note: '' }}>
        <Form.Item name="shortlistId" label="Danh sách" extra="Để trống = danh sách mặc định của bạn.">
          <Select allowClear placeholder="Danh sách mặc định" loading={lists.isPending}
            options={listRows.map(l => ({ value: l.id, label: `${l.name}${l._count ? ` (${l._count.items})` : ''}` }))} />
        </Form.Item>
        <Form.Item name="note" label="Ghi chú" rules={[{ max: 255, message: 'Tối đa 255 ký tự' }]}>
          <Input.TextArea rows={3} maxLength={255} showCount placeholder="VD: theo dõi thêm phong độ nửa mùa sau" />
        </Form.Item>
      </Form>
    </Modal>
  )
}
