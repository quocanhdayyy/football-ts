import { useEffect, useId, useRef } from 'react'

// A classic football (truncated icosahedron: 12 pentagons, 20 hexagons) drawn in SVG and
// rotated in 3D with requestAnimationFrame. Patches are projected orthographically; points
// that rotate behind the ball are pushed to its outline so edge patches clip cleanly.

const PHI = (1 + Math.sqrt(5)) / 2
const SEGMENTS = 6 // points per patch edge, so the seams curve with the sphere

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = a => scale(a, 1 / Math.hypot(...a))
const lerp = (a, b, t) => add(a, scale(sub(b, a), t))

function buildPatches() {
  const v = []
  for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) v.push([0, s1, s2 * PHI], [s1, s2 * PHI, 0], [s2 * PHI, 0, s1])
  const near = (a, b) => Math.abs(Math.hypot(...sub(a, b)) - 2) < 1e-6
  const neighbours = v.map(p => v.filter(q => q !== p && near(p, q)))

  // Pentagons: one per icosahedron vertex, corners a third of the way along each edge.
  const pentagons = v.map((p, i) => {
    const n = unit(p), ref = unit(sub(neighbours[i][0], p)), side = cross(n, ref)
    const angle = q => Math.atan2(dot(sub(q, p), side), dot(sub(q, p), ref))
    return neighbours[i].map(q => lerp(p, q, 1 / 3)).sort((a, b) => angle(a) - angle(b))
  })

  // Hexagons: one per icosahedron face.
  const hexagons = []
  for (let a = 0; a < v.length; a++) for (let b = a + 1; b < v.length; b++) for (let c = b + 1; c < v.length; c++) {
    if (!near(v[a], v[b]) || !near(v[b], v[c]) || !near(v[a], v[c])) continue
    const [A, B, C] = [v[a], v[b], v[c]]
    hexagons.push([lerp(A, B, 1 / 3), lerp(A, B, 2 / 3), lerp(B, C, 1 / 3), lerp(B, C, 2 / 3), lerp(C, A, 1 / 3), lerp(C, A, 2 / 3)])
  }

  // Curve every edge onto the unit sphere.
  const curve = corners => corners.flatMap((p, i) => {
    const q = corners[(i + 1) % corners.length]
    return Array.from({ length: SEGMENTS }, (_, s) => unit(lerp(p, q, s / SEGMENTS)))
  })
  const withCentre = corners => ({ centre: unit(corners.reduce(add, [0, 0, 0])), points: curve(corners) })
  return { pentagons: pentagons.map(withCentre), hexagons: hexagons.map(withCentre) }
}

const PATCHES = buildPatches()

function rotate([x, y, z], yaw, tilt) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt)
  const x1 = x * cy + z * sy, z1 = -x * sy + z * cy
  return [x1, y * ct - z1 * st, y * st + z1 * ct]
}

function pathFor(patches, yaw, tilt, r) {
  let d = ''
  for (const { centre, points } of patches) {
    if (rotate(centre, yaw, tilt)[2] <= -0.05) continue
    points.forEach((p, i) => {
      let [x, y, z] = rotate(p, yaw, tilt)
      if (z < 0) { const k = 1 / Math.hypot(x, y); x *= k; y *= k }
      d += `${i ? 'L' : 'M'}${(x * r).toFixed(2)} ${(y * r).toFixed(2)}`
    })
    d += 'Z'
  }
  return d
}

export default function SoccerBall({ size = 260, speed = 0.9 }) {
  const dark = useRef(null), seams = useRef(null), id = useId().replace(/:/g, '')
  const r = 100

  useEffect(() => {
    const tilt = -0.42
    const draw = yaw => {
      dark.current?.setAttribute('d', pathFor(PATCHES.pentagons, yaw, tilt, r))
      seams.current?.setAttribute('d', pathFor(PATCHES.hexagons, yaw, tilt, r))
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { draw(0.6); return }
    let frame, start
    const tick = t => { start ??= t; draw(0.6 + (t - start) / 1000 * speed); frame = requestAnimationFrame(tick) }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [speed])

  return <svg className="soccer-ball" width={size} height={size} viewBox="-104 -104 208 208" aria-hidden="true">
    <defs>
      <radialGradient id={`${id}-shade`} cx="35%" cy="30%" r="75%">
        <stop offset="0" stopColor="#fff" stopOpacity=".55" />
        <stop offset=".45" stopColor="#fff" stopOpacity="0" />
        <stop offset=".85" stopColor="#0d1511" stopOpacity=".28" />
        <stop offset="1" stopColor="#0d1511" stopOpacity=".55" />
      </radialGradient>
      <clipPath id={`${id}-clip`}><circle r={r} /></clipPath>
    </defs>
    <circle r={r} fill="#f4f6f1" />
    <g clipPath={`url(#${id}-clip)`}>
      <path ref={seams} fill="none" stroke="#9aa496" strokeWidth="1.2" strokeLinejoin="round" />
      <path ref={dark} fill="#1d2721" stroke="#1d2721" strokeWidth="1.2" strokeLinejoin="round" />
    </g>
    <circle r={r} fill={`url(#${id}-shade)`} />
    <circle r={r - .6} fill="none" stroke="#0d1511" strokeOpacity=".35" strokeWidth="1.2" />
  </svg>
}
