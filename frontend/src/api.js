export const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api'

export async function checkHealth() {
  try {
    const response = await fetch(`${API_BASE}/health`, { cache: 'no-store' })
    const payload = await response.json().catch(() => ({}))
    return { online: true, database: payload.database === 'up' }
  } catch {
    return { online: false, database: false }
  }
}

export async function api(path, { token, method = 'GET', body } = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  if (response.status === 204) return null
  const payload = await response.json().catch(() => ({}))
  if (response.status === 401) window.dispatchEvent(new Event('touchline:unauthorized'))
  if (!response.ok) {
    const error = new Error(payload.message || `Không gọi được API (${response.status})`)
    error.status = response.status
    throw error
  }
  return payload.data ?? payload
}

export const money = (value) => value == null ? 'Chưa có dữ liệu' : new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(Number(value))
