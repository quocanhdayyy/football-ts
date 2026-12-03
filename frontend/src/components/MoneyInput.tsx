import { InputNumber, Typography } from 'antd'
import { formatMoney } from '../utils/format'

type Props = {
  /** Decimal string ("70000000.5") or null when empty. Controlled by antd Form.Item. */
  value?: string | null
  onChange?: (value: string | null) => void
  placeholder?: string
  suffix?: string
  id?: string
}

/**
 * EUR amount input. Keeps the value as a decimal string (stringMode) so large amounts keep precision,
 * and shows the formatted amount underneath so "70000000" is easy to read as "70.000.000 €".
 */
export function MoneyInput({ value, onChange, placeholder, suffix = '€', id }: Props) {
  const preview = formatMoney(value ?? null)
  return (
    <div>
      <InputNumber<string>
        id={id} stringMode min="0" max="9999999999999.99" precision={2} step="1000000"
        value={value ?? null} placeholder={placeholder} suffix={suffix} className="full-width"
        onChange={next => onChange?.(next === null || next === '' ? null : String(next))}
      />
      {preview && <Typography.Text type="secondary" className="money-preview">{preview}</Typography.Text>}
    </div>
  )
}

/** Normalizes an InputNumber decimal string to what the backend accepts (≤ 2 decimals, no trailing dot). */
export function toMoneyPayload(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null
  const trimmed = value.trim()
  if (!/^[0-9]+(\.[0-9]*)?$/.test(trimmed)) return null
  const [whole = '0', fraction = ''] = trimmed.split('.')
  const cents = fraction.slice(0, 2).replace(/0+$/, '')
  return cents ? `${whole}.${cents}` : whole
}
