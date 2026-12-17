import { useLayoutEffect, useRef } from 'react'

const group = (digits) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')

// Text input that shows whole euros as 10.000.000 while the parent keeps plain digits ("10000000").
export default function MoneyInput({ value, onChange, ...props }) {
  const ref = useRef(null)
  const caret = useRef(null)
  const digits = String(value ?? '').replace(/\D/g, '')

  // Reformatting moves the caret to the end; put it back after the same number of digits.
  useLayoutEffect(() => {
    if (caret.current === null || !ref.current) return
    const shown = ref.current.value
    let pos = 0, seen = 0
    while (pos < shown.length && seen < caret.current) { if (/\d/.test(shown[pos])) seen++; pos++ }
    ref.current.setSelectionRange(pos, pos)
    caret.current = null
  })

  return <input {...props} ref={ref} type="text" inputMode="numeric" autoComplete="off" value={group(digits)}
    onChange={e => {
      const before = e.target.value.slice(0, e.target.selectionStart ?? e.target.value.length)
      caret.current = before.replace(/\D/g, '').length
      onChange(e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 13))
    }} />
}
