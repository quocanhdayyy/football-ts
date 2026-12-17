import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Pencil, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react'
import { apiList, api, money } from './api.js'

const positions = ['GK', 'CB', 'RB', 'LB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST']
const topLeagues = ['Premier League', 'La Liga', 'Bundesliga', 'Serie A', 'Ligue 1'] // the players API accepts only these
const opts = (values, labels = {}) => values.map(v => ({ value: v, label: labels[v] || v }))
const clubLabel = c => `${c.name}${c.league ? ` · ${c.league}` : ''}`
const nameOf = (row, key) => row?.[key]?.name ?? row?.[`${key}Name`]

// Each resource maps one backend CRUD endpoint. Field types decide how the form value is sent:
// text/date/money -> string, int -> number, csv -> array; empty optional fields are sent as null.
export const resources = [
  {
    key: 'players', label: 'Cầu thủ', path: '/players',
    filters: [{ name: 'q', label: 'Tên' }, { name: 'position', label: 'Vị trí', type: 'select', options: opts(positions) }, { name: 'league', label: 'Giải', type: 'select', options: opts(topLeagues) }, { name: 'clubId', label: 'CLB', type: 'club' }],
    columns: [['id', 'ID'], ['name', 'Tên'], ['position', 'Vị trí'], ['nationality', 'Quốc tịch'], ['dateOfBirth', 'Ngày sinh', 'date'], ['height', 'Cao (cm)'], ['preferredFoot', 'Chân'], ['marketValue', 'Giá trị', 'money']],
    fields: [
      { name: 'name', label: 'Tên', required: true, max: 100 },
      { name: 'dateOfBirth', label: 'Ngày sinh', type: 'date', required: true },
      { name: 'nationality', label: 'Quốc tịch', required: true, max: 100 },
      { name: 'position', label: 'Vị trí chính', type: 'select', options: opts(positions), required: true },
      { name: 'secondaryPositions', label: 'Vị trí phụ (cách nhau dấu phẩy)', type: 'csv', placeholder: 'CM, CDM' },
      { name: 'height', label: 'Chiều cao (cm)', type: 'int', min: 1 },
      { name: 'preferredFoot', label: 'Chân thuận', type: 'select', options: opts(['LEFT', 'RIGHT', 'BOTH'], { LEFT: 'Trái', RIGHT: 'Phải', BOTH: 'Hai chân' }) },
      { name: 'marketValue', label: 'Giá trị (EUR)', type: 'money' },
    ],
  },
  {
    key: 'clubs', label: 'CLB', path: '/clubs',
    filters: [{ name: 'q', label: 'Tên' }, { name: 'league', label: 'Giải', type: 'league' }],
    columns: [['id', 'ID'], ['name', 'Tên'], ['country', 'Quốc gia'], ['league', 'Giải'], ['foundedYear', 'Thành lập']],
    fields: [
      { name: 'name', label: 'Tên CLB', required: true, max: 100 },
      { name: 'country', label: 'Quốc gia', required: true, max: 100 },
      { name: 'league', label: 'Giải đấu', required: true, max: 100 },
      { name: 'foundedYear', label: 'Năm thành lập', type: 'int', min: 1 },
    ],
  },
  {
    key: 'contracts', label: 'Hợp đồng', path: '/contracts',
    filters: [{ name: 'playerId', label: 'ID cầu thủ', type: 'int' }, { name: 'clubId', label: 'CLB', type: 'club' }, { name: 'status', label: 'Trạng thái', type: 'select', options: opts(['ACTIVE', 'EXPIRED', 'TERMINATED']) }],
    columns: [['id', 'ID'], ['playerId', 'Cầu thủ', 'ref:player'], ['clubId', 'CLB', 'ref:club'], ['startDate', 'Bắt đầu', 'date'], ['endDate', 'Kết thúc', 'date'], ['salaryPerYear', 'Lương/năm', 'money'], ['releaseClause', 'Phí giải phóng', 'money'], ['status', 'Trạng thái']],
    fields: [
      { name: 'playerId', label: 'ID cầu thủ', type: 'int', min: 1, required: true },
      { name: 'clubId', label: 'CLB', type: 'club', required: true },
      { name: 'startDate', label: 'Ngày bắt đầu', type: 'date', required: true },
      { name: 'endDate', label: 'Ngày kết thúc', type: 'date', required: true },
      { name: 'salaryPerYear', label: 'Lương/năm (EUR)', type: 'money', required: true },
      { name: 'releaseClause', label: 'Phí giải phóng (EUR)', type: 'money' },
      { name: 'status', label: 'Trạng thái', type: 'select', options: opts(['ACTIVE', 'EXPIRED', 'TERMINATED']), required: true },
    ],
  },
  {
    key: 'player-stats', label: 'Thống kê', path: '/player-stats',
    filters: [{ name: 'playerId', label: 'ID cầu thủ', type: 'int' }, { name: 'season', label: 'Mùa (2025/2026)' }],
    columns: [['id', 'ID'], ['playerId', 'Cầu thủ', 'ref:player'], ['season', 'Mùa'], ['appearances', 'Trận'], ['minutesPlayed', 'Phút'], ['goals', 'Bàn'], ['assists', 'Kiến tạo'], ['yellowCards', 'Thẻ vàng'], ['redCards', 'Thẻ đỏ']],
    fields: [
      { name: 'playerId', label: 'ID cầu thủ', type: 'int', min: 1, required: true, createOnly: true },
      { name: 'season', label: 'Mùa', required: true, createOnly: true, placeholder: '2025/2026', pattern: '[0-9]{4}/[0-9]{4}' },
      ...[['appearances', 'Số trận'], ['minutesPlayed', 'Số phút'], ['goals', 'Bàn thắng'], ['assists', 'Kiến tạo'], ['yellowCards', 'Thẻ vàng'], ['redCards', 'Thẻ đỏ']].map(([name, label]) => ({ name, label, type: 'int', min: 0, required: true })),
      ...[['tacklesWon', 'Tắc bóng thành công'], ['interceptions', 'Cắt bóng'], ['keyPasses', 'Chuyền tạo cơ hội'], ['passesCompleted', 'Chuyền thành công'], ['passesAttempted', 'Tổng chuyền']].map(([name, label]) => ({ name, label, type: 'int', min: 0 })),
    ],
  },
  {
    key: 'injury-history', label: 'Chấn thương', path: '/injury-history',
    filters: [{ name: 'playerId', label: 'ID cầu thủ', type: 'int' }],
    columns: [['id', 'ID'], ['playerId', 'Cầu thủ', 'ref:player'], ['injuryType', 'Loại chấn thương'], ['bodyRegion', 'Vùng'], ['startDate', 'Bắt đầu', 'date'], ['endDate', 'Kết thúc', 'date']],
    fields: [
      { name: 'playerId', label: 'ID cầu thủ', type: 'int', min: 1, required: true, createOnly: true },
      { name: 'injuryType', label: 'Loại chấn thương', required: true, max: 100 },
      { name: 'bodyRegion', label: 'Vùng cơ thể', max: 50, placeholder: 'KNEE' },
      { name: 'startDate', label: 'Ngày bắt đầu', type: 'date', required: true },
      { name: 'endDate', label: 'Ngày hồi phục', type: 'date' },
    ],
  },
  {
    key: 'transfers', label: 'Chuyển nhượng', path: '/transfers',
    filters: [{ name: 'playerId', label: 'ID cầu thủ', type: 'int' }, { name: 'clubId', label: 'CLB (đi/đến)', type: 'club' }],
    columns: [['id', 'ID'], ['playerId', 'Cầu thủ', 'ref:player'], ['fromClubId', 'Từ CLB', 'ref:fromClub'], ['toClubId', 'Đến CLB', 'ref:toClub'], ['transferDate', 'Ngày', 'date'], ['type', 'Loại'], ['fee', 'Phí', 'money'], ['reliability', 'Độ tin cậy']],
    fields: [
      { name: 'playerId', label: 'ID cầu thủ', type: 'int', min: 1, required: true },
      { name: 'fromClubId', label: 'CLB đi', type: 'club' },
      { name: 'toClubId', label: 'CLB đến', type: 'club', required: true },
      { name: 'transferDate', label: 'Ngày chuyển nhượng', type: 'date', required: true },
      { name: 'type', label: 'Loại', type: 'select', options: opts(['PERMANENT', 'LOAN', 'FREE'], { PERMANENT: 'Mua đứt', LOAN: 'Cho mượn', FREE: 'Tự do' }), required: true },
      { name: 'fee', label: 'Phí (EUR)', type: 'money' },
      { name: 'reliability', label: 'Độ tin cậy', type: 'select', options: opts(['UNKNOWN', 'RUMOR', 'REPUTABLE_PRESS', 'OFFICIAL', 'FINANCIAL_REPORT']), required: true, defaultValue: 'UNKNOWN' },
      { name: 'source', label: 'Nguồn', max: 2000 },
    ],
  },
  {
    key: 'users', label: 'Tài khoản', path: '/users', adminOnly: true,
    filters: [{ name: 'q', label: 'Username/email' }, { name: 'role', label: 'Quyền', type: 'select', options: opts(['SCOUT', 'ADMIN']) }],
    columns: [['id', 'ID'], ['username', 'Username'], ['email', 'Email'], ['role', 'Quyền'], ['createdAt', 'Ngày tạo', 'date']],
    fields: [
      { name: 'username', label: 'Username', required: true, pattern: '[a-zA-Z0-9_]{3,50}' },
      { name: 'email', label: 'Email', type: 'email', required: true, max: 100 },
      { name: 'password', label: 'Mật khẩu', type: 'password', required: true, min: 8, keepBlankOnEdit: true },
      { name: 'role', label: 'Quyền', type: 'select', options: opts(['SCOUT', 'ADMIN']), required: true, defaultValue: 'SCOUT' },
    ],
  },
]

const toFormValue = (field, value) => {
  if (value == null) return ''
  if (field.type === 'date') return String(value).slice(0, 10)
  if (field.type === 'csv') return Array.isArray(value) ? value.join(', ') : String(value)
  return String(value)
}
const toApiValue = (field, raw) => {
  const text = String(raw ?? '').trim()
  if (field.type === 'csv') return text ? text.split(',').map(s => s.trim()).filter(Boolean) : []
  if (!text) return null
  if (field.type === 'int' || field.type === 'club') return Number(text)
  return field.type === 'password' ? String(raw) : text
}
const display = (row, [key, , kind], clubNames = {}) => {
  const value = row[key]
  if (kind?.startsWith('ref:')) { const ref = kind.slice(4); const name = nameOf(row, ref) ?? (ref.toLowerCase().endsWith('club') ? clubNames[value] : undefined); return value == null ? '—' : name ? `${name} (#${value})` : `#${value}` }
  if (value == null || value === '') return '—'
  if (kind === 'date') return String(value).slice(0, 10)
  if (kind === 'money') return money(value)
  return Array.isArray(value) ? value.join(', ') : String(value)
}

function RecordForm({ resource, row, token, clubs, onClose, onSaved }) {
  const editing = Boolean(row)
  const fields = resource.fields.filter(f => !(editing && f.createOnly))
  const initial = Object.fromEntries(fields.map(f => [f.name, editing ? (f.keepBlankOnEdit ? '' : toFormValue(f, row[f.name])) : (f.defaultValue ?? '')]))
  const [values, setValues] = useState(initial); const [busy, setBusy] = useState(false); const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault(); setError('')
    const body = {}
    for (const f of fields) {
      if (editing && f.keepBlankOnEdit && !values[f.name]) continue
      if (editing && values[f.name] === initial[f.name]) continue // PATCH only what changed
      if (!editing && f.type === 'csv' && !String(values[f.name]).trim()) continue
      body[f.name] = toApiValue(f, values[f.name])
    }
    if (!Object.keys(body).length) { onClose(); return }
    setBusy(true)
    try { await api(editing ? `${resource.path}/${row.id}` : resource.path, { token, method: editing ? 'PATCH' : 'POST', body }); onSaved(editing ? 'Đã cập nhật bản ghi.' : 'Đã thêm bản ghi.') }
    catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  const input = f => {
    const common = { value: values[f.name], required: f.required && !(editing && f.keepBlankOnEdit), onChange: e => setValues({ ...values, [f.name]: e.target.value }) }
    if (f.type === 'club') return <select {...common}>{f.required ? <option value="">Chọn CLB…</option> : <option value="">— Không có / chưa rõ —</option>}{clubs.map(c => <option key={c.id} value={String(c.id)}>{clubLabel(c)}</option>)}</select>
    if (f.type === 'select') return <select {...common}>{!f.required && <option value="">— Chưa rõ —</option>}{f.required && !values[f.name] && <option value="">Chọn…</option>}{f.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
    const type = f.type === 'int' || f.type === 'money' ? 'number' : ['date', 'email', 'password'].includes(f.type) ? f.type : 'text'
    return <input {...common} type={type} min={f.type === 'password' ? undefined : f.min ?? (f.type === 'money' ? 0 : undefined)} minLength={f.type === 'password' ? f.min : undefined} step={f.type === 'money' ? '0.01' : f.type === 'int' ? 1 : undefined} maxLength={f.max} pattern={f.pattern} placeholder={f.keepBlankOnEdit && editing ? 'Để trống nếu không đổi' : f.placeholder} />
  }

  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}><section className="modal admin-modal">
    <div className="modal-heading"><div><span className="eyebrow">{resource.label.toUpperCase()}</span><h2>{editing ? `Sửa ${resource.label.toLowerCase()} #${row.id}` : `Thêm ${resource.label.toLowerCase()}`}</h2></div><button className="icon-btn" onClick={onClose}><X size={18} /></button></div>
    <p className="modal-intro">{editing ? 'Chỉ những ô bạn thay đổi mới được gửi lên. ' : ''}Ô có dấu * là bắt buộc.</p>
    <form onSubmit={submit}><div className="field-grid">{fields.map(f => <label key={f.name}>{f.label}{f.required && !(editing && f.keepBlankOnEdit) ? ' *' : ''}{input(f)}</label>)}</div>
      {error && <div className="form-error">{error}</div>}
      <div className="modal-actions"><button type="button" className="btn" onClick={onClose}>Hủy</button><button className="btn btn-dark" disabled={busy}>{busy ? 'Đang lưu…' : editing ? 'Lưu thay đổi' : 'Thêm mới'}</button></div></form>
  </section></div>
}

// Scouts get a read-only view: the backend lets any signed-in user read catalog data,
// while every write (and the user list) still requires ADMIN on the server.
export default function AdminData({ token, flash, canEdit }) {
  const visible = resources.filter(r => canEdit || !r.adminOnly)
  const [key, setKey] = useState(visible[0].key)
  const resource = visible.find(r => r.key === key) ?? visible[0]
  const [draft, setDraft] = useState({}); const [filters, setFilters] = useState({}); const [page, setPage] = useState(1)
  const [rows, setRows] = useState([]); const [total, setTotal] = useState(0); const [loading, setLoading] = useState(false); const [error, setError] = useState('')
  const [editing, setEditing] = useState(null) // null = closed, {} = create, row = edit
  const [clubs, setClubs] = useState([])
  const leagues = [...new Set(clubs.map(c => c.league).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'))
  const clubNames = Object.fromEntries(clubs.map(c => [c.id, c.name]))
  // Club pickers need every club; the API caps pageSize at 100, so read all pages once.
  useEffect(() => {
    let alive = true
    ;(async () => {
      const all = []
      for (let p = 1; ; p++) { const { data, meta } = await apiList(`/clubs?page=${p}&pageSize=100`, token); all.push(...(data || [])); if (!data?.length || all.length >= (meta?.total ?? 0)) break }
      if (alive) setClubs(all.sort((a, b) => a.name.localeCompare(b.name, 'vi')))
    })().catch(() => {})
    return () => { alive = false }
  }, [token])
  const pageSize = 20; const pages = Math.max(1, Math.ceil(total / pageSize))

  const load = useCallback(async () => {
    setLoading(true); setError('')
    const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
    for (const [k, v] of Object.entries(filters)) if (String(v).trim()) query.set(k, String(v).trim())
    try { const { data, meta } = await apiList(`${resource.path}?${query}`, token); setRows(Array.isArray(data) ? data : []); setTotal(meta?.total ?? 0) }
    catch (err) { setError(err.message); setRows([]); setTotal(0) } finally { setLoading(false) }
  }, [resource, filters, page, token])
  useEffect(() => { load() }, [load])

  function switchResource(next) { setKey(next); setDraft({}); setFilters({}); setPage(1); setEditing(null) }
  function applyFilters(e) { e.preventDefault(); setFilters(draft); setPage(1) }
  async function remove(row) {
    if (!window.confirm(`Xóa ${resource.label.toLowerCase()} #${row.id}? Thao tác này không hoàn tác được.`)) return
    try { await api(`${resource.path}/${row.id}`, { token, method: 'DELETE' }); flash('Đã xóa bản ghi.'); if (rows.length === 1 && page > 1) setPage(page - 1); else load() }
    catch (err) { setError(err.message) }
  }

  return <section className="panel full-panel admin-panel">
    <div className="admin-tabs">{visible.map(r => <button key={r.key} className={`admin-tab ${r.key === key ? 'active' : ''}`} onClick={() => switchResource(r.key)}>{r.label}</button>)}</div>
    <form className="admin-toolbar" onSubmit={applyFilters}>
      {resource.filters.map(f => f.type === 'league'
        ? <select key={f.name} value={draft[f.name] ?? ''} onChange={e => { const next = { ...draft, [f.name]: e.target.value }; setDraft(next); setFilters(next); setPage(1) }}><option value="">{f.label}: tất cả</option>{leagues.map(l => <option key={l} value={l}>{l}</option>)}</select>
        : f.type === 'club'
        ? <select key={f.name} className="admin-club-filter" value={draft[f.name] ?? ''} onChange={e => { const next = { ...draft, [f.name]: e.target.value }; setDraft(next); setFilters(next); setPage(1) }}><option value="">{f.label}: tất cả</option>{clubs.filter(c => !draft.league || c.league === draft.league).map(c => <option key={c.id} value={String(c.id)}>{clubLabel(c)}</option>)}</select>
        : f.type === 'select'
        ? <select key={f.name} value={draft[f.name] ?? ''} onChange={e => setDraft({ ...draft, [f.name]: e.target.value })}><option value="">{f.label}: tất cả</option>{f.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
        : <input key={f.name} type={f.type === 'int' ? 'number' : 'text'} min={f.type === 'int' ? 1 : undefined} placeholder={f.label} value={draft[f.name] ?? ''} onChange={e => setDraft({ ...draft, [f.name]: e.target.value })} />)}
      <button className="btn"><Search size={15} /> Lọc</button>
      <button type="button" className="btn" title="Tải lại" onClick={load}><RefreshCw size={15} /></button>
      <span className="admin-spacer" />
      {canEdit ? <button type="button" className="btn btn-dark" onClick={() => setEditing({})}><Plus size={15} /> Thêm {resource.label.toLowerCase()}</button> : <span className="status-pill admin-readonly">CHỈ XEM</span>}
    </form>
    {error && <div className="form-error admin-error">{error}</div>}
    <div className="table-wrap"><table className="admin-table"><thead><tr><th className="admin-index-col">STT</th>{resource.columns.map(c => <th key={c[0]}>{c[1]}</th>)}{canEdit && <th className="admin-actions-col">Thao tác</th>}</tr></thead>
      <tbody>{loading ? <tr><td colSpan={resource.columns.length + (canEdit ? 2 : 1)} className="admin-empty">Đang tải…</td></tr>
        : rows.length ? rows.map((row, i) => <tr key={row.id}><td className="admin-index-col">{(page - 1) * pageSize + i + 1}</td>{resource.columns.map(c => <td key={c[0]}>{display(row, c, clubNames)}</td>)}{canEdit && <td className="admin-actions-col"><button className="icon-btn" title="Sửa" onClick={() => setEditing(row)}><Pencil size={15} /></button><button className="icon-btn danger" title="Xóa" onClick={() => remove(row)}><Trash2 size={15} /></button></td>}</tr>)
        : <tr><td colSpan={resource.columns.length + (canEdit ? 2 : 1)} className="admin-empty">Không có dữ liệu.</td></tr>}</tbody></table></div>
    <div className="admin-pager"><span>{total.toLocaleString('vi-VN')} bản ghi · Trang {page}/{pages}</span><button className="btn" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={15} /></button><button className="btn" disabled={page >= pages} onClick={() => setPage(page + 1)}><ChevronRight size={15} /></button></div>
    {canEdit && editing && <RecordForm resource={resource} clubs={clubs} row={editing.id ? editing : null} token={token} onClose={() => setEditing(null)} onSaved={msg => { setEditing(null); flash(msg); load() }} />}
  </section>
}
