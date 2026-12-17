import { useState } from 'react'

const INK = '#4d7a1f' // single series; validated >= 3:1 on white
// Square plot (SIZE) plus side padding so horizontal labels fit; coordinates start at 0.
const SIZE = 360, PAD = 100, W = SIZE + 2 * PAD, CX = W / 2, CY = SIZE / 2, R = 112
const RINGS = [25, 50, 75, 100]
// Short axis names keep labels inside the chart; the tooltip and table show the full label.
const SHORT = { keyPassesPer90: 'Tạo cơ hội', aerialWinPercentage: 'Không chiến', progressivePassesPer90: 'Chuyền tịnh tiến',
  progressiveCarriesPer90: 'Kéo bóng tịnh tiến', possessionAdjustedTacklesPer90: 'Tắc bóng (PAdj)', possessionAdjustedInterceptionsPer90: 'Cắt bóng (PAdj)',
  pressureSuccessPercentage: 'Pressing thành công', attackingThirdRecoveriesPer90: 'Thu hồi 1/3 trên', passesCompletedPer90: 'Chuyền thành công',
  defensiveActionsOutsideBoxPer90: 'Ra khỏi vòng cấm', goalsPreventedPer90: 'Bàn thua ngăn chặn', crossStopPercentage: 'Bắt bóng bổng',
  savePercentage: 'Cản phá', distanceKmPer90: 'Quãng đường' }
const shortLabel = (m) => SHORT[m.key] || m.label.replace(/\s*\/\s*90'?/, '').replace(/^Tỷ lệ /, '')

const point = (i, n, pct) => {
  const a = -Math.PI / 2 + (2 * Math.PI * i) / n, r = (R * Math.max(0, Math.min(100, pct))) / 100
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)]
}

// Radar of one player's percentiles (0-100, vs. players in the same position group) for
// every weighted metric of a role. Metrics without a percentile are listed, never drawn as 0.
export default function RoleRadar({ radar, format }) {
  const [hover, setHover] = useState(null)
  if (!radar?.metrics?.length) return null
  const plotted = radar.metrics.filter(m => m.percentile != null)
  const skipped = radar.metrics.filter(m => m.percentile == null)
  if (plotted.length < 3) return null
  const n = plotted.length
  const shape = plotted.map((m, i) => point(i, n, m.percentile).join(',')).join(' ')
  const tip = hover === null ? null : plotted[hover]
  const tipAt = hover === null ? null : point(hover, n, tip.percentile)

  return <div className="detail-section radar-section">
    <h4>Hồ sơ vai trò · {radar.roleName}</h4>
    <p className="radar-note">Percentile so với cầu thủ cùng nhóm vị trí (vòng ngoài = 100, vòng giữa = 50).{plotted.some(m => m.estimated) && ' Điểm rỗng là giá trị ước tính.'}</p>
    <div className="radar-wrap" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${SIZE}`} role="img" aria-label={`Biểu đồ radar vai trò ${radar.roleName}`}>
        {RINGS.map(p => <polygon key={p} points={plotted.map((_, i) => point(i, n, p).join(',')).join(' ')}
          fill="none" stroke={p === 50 ? '#cfd5c7' : '#e7eae2'} strokeWidth={p === 50 ? 1.5 : 1} />)}
        {plotted.map((_, i) => { const [x, y] = point(i, n, 100); return <line key={i} x1={CX} y1={CY} x2={x} y2={y} stroke="#e7eae2" strokeWidth="1" /> })}
        <polygon points={shape} fill={INK} fillOpacity="0.16" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        {plotted.map((m, i) => {
          const [x, y] = point(i, n, m.percentile)
          return <g key={m.key}>
            <circle cx={x} cy={y} r={hover === i ? 6 : 4.5} fill={m.estimated ? '#fff' : INK} stroke={m.estimated ? INK : '#fff'} strokeWidth="2" />
            <circle cx={x} cy={y} r="16" fill="transparent" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0}
              aria-label={`${m.label}: ${format(m)}, percentile ${Math.round(m.percentile)}`} />
          </g>
        })}
        {plotted.map((m, i) => {
          const [x, y] = point(i, n, 124), anchor = Math.abs(x - CX) < 8 ? 'middle' : x > CX ? 'start' : 'end'
          const dy = anchor === "middle" && y < CY ? -20 : y < CY - 20 ? -10 : y > CY + 20 ? 12 : 4
          return <text key={m.key} x={x} y={y + dy} textAnchor={anchor} className={`radar-label ${hover === i ? 'is-active' : ''}`}
            onMouseEnter={() => setHover(i)}>
            <tspan>{shortLabel(m)}</tspan>
            <tspan x={x} dy="13" className="radar-pct">{Math.round(m.percentile)}</tspan>
          </text>
        })}
      </svg>
      {tip && <div className="radar-tip" style={{ left: `${(tipAt[0] / W) * 100}%`, top: `${(tipAt[1] / SIZE) * 100}%` }}>
        <b>{tip.label}</b>
        <span>{format(tip)}{tip.estimated ? ' · ước tính' : ''}</span>
        <span>Percentile {Math.round(tip.percentile)} · Top {Math.max(1, Math.round(100 - tip.percentile))}%</span>
      </div>}
    </div>
    {skipped.length > 0 && <p className="radar-note">Chưa có percentile: {skipped.map(m => shortLabel(m)).join(', ')}.</p>}
    <details className="radar-table"><summary>Xem dạng bảng</summary>
      <table><thead><tr><th>Chỉ số</th><th>Giá trị</th><th>Percentile</th></tr></thead>
        <tbody>{radar.metrics.map(m => <tr key={m.key}><td>{m.label}{m.estimated ? ' (ước tính)' : ''}</td><td>{format(m)}</td><td>{m.percentile == null ? '—' : Math.round(m.percentile)}</td></tr>)}</tbody></table>
    </details>
  </div>
}
