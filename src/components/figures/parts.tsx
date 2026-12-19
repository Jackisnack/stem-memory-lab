import { useId, type ReactNode } from 'react'
import { MINUS, fmt, niceStep } from '../../lib/figures'

export type Args = Record<string, string>

export const COLORS = ['var(--accent)', 'var(--bad)', 'var(--good)', 'var(--warn)']
export const W = 460
export const H = 300

/** The framed area every figure sits in. */
export function Frame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="img" aria-label={label} className="rounded-xl border border-line bg-surface p-2 sm:p-3">
      {children}
    </div>
  )
}

export function Slider({ name, value, min, max, step, onChange, shown }: { name: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; shown?: string }) {
  const id = useId()
  return (
    <label htmlFor={id} className="flex items-center gap-3 text-sm">
      <span className="w-14 shrink-0 font-mono text-xs text-muted">{name} = <b className="text-ink">{shown ?? fmt(value)}</b></span>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-2 min-w-0 flex-1 cursor-pointer accent-[var(--accent)]" />
    </label>
  )
}

export function useClipId(): string {
  return 'clip' + useId().replace(/[^a-z0-9]/gi, '')
}

export interface Plane {
  X: (x: number) => number
  Y: (y: number) => number
  xr: [number, number]
  yr: [number, number]
  w: number
  h: number
  pad: { l: number; r: number; t: number; b: number }
}

export function makePlane(xr: [number, number], yr: [number, number], w = W, h = H): Plane {
  const pad = { l: 30, r: 14, t: 12, b: 24 }
  return {
    xr, yr, w, h, pad,
    X: (x) => pad.l + ((x - xr[0]) / (xr[1] - xr[0])) * (w - pad.l - pad.r),
    Y: (y) => pad.t + (1 - (y - yr[0]) / (yr[1] - yr[0])) * (h - pad.t - pad.b),
  }
}

const halo = { stroke: 'var(--surface)', strokeWidth: 3, paintOrder: 'stroke' as const }

export function Axes({ p, grid = true }: { p: Plane; grid?: boolean }) {
  const spanX = p.xr[1] - p.xr[0]
  const spanY = p.yr[1] - p.yr[0]
  const sx = spanX <= 14 ? 1 : niceStep(spanX, 8)
  const sy = spanY <= 10 ? 1 : niceStep(spanY, 7)
  const ticks = (a: number, b: number, s: number) => {
    const out: number[] = []
    for (let v = Math.ceil(a / s - 1e-9) * s; v <= b + 1e-9; v += s) out.push(Math.abs(v) < 1e-9 ? 0 : Math.round(v / s) * s)
    return out
  }
  const xs = ticks(p.xr[0], p.xr[1], sx)
  const ys = ticks(p.yr[0], p.yr[1], sy)
  const x0 = p.xr[0] <= 0 && p.xr[1] >= 0 ? p.X(0) : p.pad.l
  const y0 = p.yr[0] <= 0 && p.yr[1] >= 0 ? p.Y(0) : p.h - p.pad.b
  return (
    <g fontSize="11" fill="var(--muted)">
      {grid && xs.map((v) => <line key={`gx${v}`} x1={p.X(v)} x2={p.X(v)} y1={p.pad.t} y2={p.h - p.pad.b} stroke="var(--line)" />)}
      {grid && ys.map((v) => <line key={`gy${v}`} y1={p.Y(v)} y2={p.Y(v)} x1={p.pad.l} x2={p.w - p.pad.r} stroke="var(--line)" />)}
      <line x1={p.pad.l} x2={p.w - p.pad.r} y1={y0} y2={y0} stroke="var(--muted)" strokeWidth="1.3" />
      <line x1={x0} x2={x0} y1={p.pad.t} y2={p.h - p.pad.b} stroke="var(--muted)" strokeWidth="1.3" />
      {xs.filter((v) => v !== 0).map((v) => <text key={`tx${v}`} x={p.X(v)} y={y0 + 13} textAnchor="middle" {...halo}>{fmt(v, 3)}</text>)}
      {ys.filter((v) => v !== 0).map((v) => <text key={`ty${v}`} x={x0 - 5} y={p.Y(v) + 4} textAnchor="end" {...halo}>{fmt(v, 3)}</text>)}
      <text x={p.w - p.pad.r - 2} y={y0 - 5} textAnchor="end" fontStyle="italic" fontSize="12">x</text>
      <text x={x0 + 6} y={p.pad.t + 9} fontStyle="italic" fontSize="12">y</text>
    </g>
  )
}

/** SVG path for y = f(x), lifting the pen at gaps and jumps. */
export function curvePath(f: (x: number) => number, p: Plane, domain?: [number, number], n = 320): string {
  const [a, b] = domain ?? p.xr
  let d = ''
  let pen = false
  let lastY = 0
  const limit = p.h * 6
  for (let i = 0; i <= n; i++) {
    const x = a + ((b - a) * i) / n
    const y = f(x)
    const py = p.Y(y)
    if (!Number.isFinite(y) || Math.abs(py) > limit) {
      pen = false
      continue
    }
    if (pen && Math.abs(py - lastY) > p.h * 0.9) pen = false
    d += `${pen ? 'L' : 'M'}${p.X(x).toFixed(1)} ${py.toFixed(1)}`
    pen = true
    lastY = py
  }
  return d
}

export function Dot({ p, x, y, color = 'var(--ink)', open, r = 4.5 }: { p: Plane; x: number; y: number; color?: string; open?: boolean; r?: number }) {
  return <circle cx={p.X(x)} cy={p.Y(y)} r={r} fill={open ? 'var(--surface)' : color} stroke={color} strokeWidth="2" />
}

export function PtLabel({ p, x, y, text, dx = 8, dy = -8, anchor = 'start', color = 'var(--ink)' }: { p: Plane; x: number; y: number; text: string; dx?: number; dy?: number; anchor?: 'start' | 'end' | 'middle'; color?: string }) {
  return <text x={p.X(x) + dx} y={p.Y(y) + dy} textAnchor={anchor} fontSize="12" fill={color} fontWeight="600" {...halo}>{text}</text>
}

type Anchor = 'start' | 'end' | 'middle'
export interface LabelItem { x: number; y: number; text: string; color?: string; dx?: number; dy?: number; anchor?: Anchor }

const CANDIDATES: Array<[number, number, Anchor]> = [
  [10, -10, 'start'], [-10, -10, 'end'], [10, 17, 'start'], [-10, 17, 'end'],
  [0, -13, 'middle'], [0, 22, 'middle'], [14, 4, 'start'], [-14, 4, 'end'],
  [22, -20, 'start'], [-22, -20, 'end'], [22, 26, 'start'], [-22, 26, 'end'],
]

/**
 * Chooses a spot for each label so that it stays inside the frame and does not sit on another label,
 * a marked point or a curve. The preferred offset is tried first; the first clear spot wins.
 */
export function placeLabels(p: Plane, items: LabelItem[], curves: Array<(x: number) => number> = [], blocked: Array<[number, number, number, number]> = []): Array<Required<Pick<LabelItem, 'dx' | 'dy' | 'anchor'>>> {
  const curvePts: Array<[number, number]> = []
  for (const f of curves) {
    for (let i = 0; i <= 160; i++) {
      const x = p.xr[0] + ((p.xr[1] - p.xr[0]) * i) / 160
      const y = f(x)
      if (Number.isFinite(y)) curvePts.push([p.X(x), p.Y(y)])
    }
  }
  const dots = items.map((it) => [p.X(it.x), p.Y(it.y)] as [number, number])
  const placed: Array<[number, number, number, number]> = [...blocked]
  const box = (px: number, py: number, text: string, anchor: Anchor): [number, number, number, number] => {
    const w = text.length * 6.9 + 4
    const x0 = anchor === 'start' ? px - 2 : anchor === 'end' ? px - w + 2 : px - w / 2
    return [x0, py - 13, x0 + w, py + 4]
  }
  const hits = (b: [number, number, number, number], pts: Array<[number, number]>, skip = -1) =>
    pts.reduce((n, [x, y], i) => (i !== skip && x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] ? n + 1 : n), 0)
  return items.map((it, idx) => {
    const options: Array<[number, number, Anchor]> = [[it.dx ?? 10, it.dy ?? -10, it.anchor ?? 'start'], ...CANDIDATES]
    let best = options[0]
    let bestScore = Infinity
    for (const o of options) {
      const b = box(p.X(it.x) + o[0], p.Y(it.y) + o[1], it.text, o[2])
      let score = 0
      if (b[0] < 2 || b[2] > p.w - 2 || b[1] < 2 || b[3] > p.h - 2) score += 1000
      score += placed.filter((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]).length * 100
      score += hits(b, dots, idx) * 60
      // keep clear of the numbers along the axes
      const ax = p.xr[0] <= 0 && p.xr[1] >= 0 ? p.X(0) : null
      const ay = p.yr[0] <= 0 && p.yr[1] >= 0 ? p.Y(0) : null
      if (ax !== null && b[0] < ax - 2 && b[2] > ax - 30) score += 4
      if (ay !== null && b[1] < ay + 17 && b[3] > ay + 1) score += 4
      score += hits(b, curvePts) * 0.6
      if (score < bestScore) { bestScore = score; best = o }
      if (score === 0) break
    }
    placed.push(box(p.X(it.x) + best[0], p.Y(it.y) + best[1], it.text, best[2]))
    return { dx: best[0], dy: best[1], anchor: best[2] }
  })
}

export function Marks({ p, items, curves = [], blocked = [] }: { p: Plane; items: Array<LabelItem & { dot?: string }>; curves?: Array<(x: number) => number>; blocked?: Array<[number, number, number, number]> }) {
  const pl = placeLabels(p, items, curves, blocked)
  return (
    <>
      {items.map((it, i) => (
        <g key={i}>
          <Dot p={p} x={it.x} y={it.y} color={it.dot ?? it.color ?? 'var(--ink)'} />
          {it.text && <PtLabel p={p} x={it.x} y={it.y} text={it.text} dx={pl[i].dx} dy={pl[i].dy} anchor={pl[i].anchor} color={it.color} />}
        </g>
      ))}
    </>
  )
}

export const coord = (x: number, y: number) => `(${fmt(x)}, ${fmt(y)})`
export { MINUS }
