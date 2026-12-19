import { useMemo, useState } from 'react'
import { compileFn, extremum, findRoots, fmt, intersections, MINUS, num, parseIntervals, parseNumList, parsePoints, parseRange, polyText, pretty, quadInfo } from '../../lib/figures'
import { Axes, COLORS, coord, curvePath, Dot, Frame, H, makePlane, Marks, type Args, Slider, useClipId, W } from './parts'

/** Reserve y so the curves are visible: sample them, include 0, add a margin. */
function autoYRange(fns: Array<(x: number) => number>, xr: [number, number], extra: number[] = []): [number, number] {
  let lo = 0
  let hi = 0
  const cap = (xr[1] - xr[0]) * 4
  for (const f of fns) {
    for (let i = 0; i <= 200; i++) {
      const y = f(xr[0] + ((xr[1] - xr[0]) * i) / 200)
      if (Number.isFinite(y) && Math.abs(y) <= cap) {
        lo = Math.min(lo, y)
        hi = Math.max(hi, y)
      }
    }
  }
  for (const y of extra) {
    lo = Math.min(lo, y)
    hi = Math.max(hi, y)
  }
  const pad = Math.max((hi - lo) * 0.12, 0.5)
  return [Math.floor(lo - pad), Math.ceil(hi + pad)]
}

/** A y-range with the same scale as the x-range (so right angles and reflections look right). */
function equalYRange(xr: [number, number], centre: number): [number, number] {
  const half = ((xr[1] - xr[0]) * (H - 12 - 24)) / (W - 30 - 14) / 2
  return [centre - half, centre + half]
}

function parseSliders(s: string | undefined) {
  return (s ?? '').split(',').map((x) => x.trim()).filter(Boolean).map((x) => {
    const [name, range, start] = x.split(':')
    const [min, max] = range.split('..').map(Number)
    return { name, min, max, start: Number(start) }
  })
}

/** A general graph: up to three curves, marked points, guide lines, shading and optional sliders. */
export function GraphFig({ args }: { args: Args }) {
  const clip = useClipId()
  const sliders = useMemo(() => parseSliders(args.slide), [args.slide])
  const [vals, setVals] = useState<Record<string, number>>(() => Object.fromEntries(sliders.map((s) => [s.name, s.start])))
  const keys = ['fn', 'fn2', 'fn3'].filter((k) => args[k])
  const fns = useMemo(() => keys.map((k) => compileFn(args[k])), [args.fn, args.fn2, args.fn3]) // eslint-disable-line react-hooks/exhaustive-deps
  const scoped = fns.map((f) => (x: number) => f(x, { ...Object.fromEntries(sliders.map((s) => [s.name, s.start])), ...vals }))
  const xr = parseRange(args.xr) ?? [-5, 5]
  const pts = parsePoints(args.pts)
  const opens = parsePoints(args.open)
  const yr = args.equal === '1' ? equalYRange(xr, num(args, 'yc', 0)) : parseRange(args.yr) ?? autoYRange(fns.map((f) => (x: number) => f(x, Object.fromEntries(sliders.map((s) => [s.name, s.start])))), xr, pts.map((q) => q[1]))
  const p = makePlane(xr, yr)
  const marks = (args.mark ?? '').split(',').filter(Boolean)
  const f1 = scoped[0]
  const labels = (args.lbl ?? '').split(',')
  const dom1 = parseRange(args.domain)
  const dom2 = parseRange(args.domain2)
  const shade = parseRange(args.shade)
  const between = args.between === '1' && keys.length > 1
  const dashed = parseNumList(args.dash)

  const special: Array<{ x: number; y: number; text: string; color?: string; dx?: number; dy?: number; anchor?: 'start' | 'end' | 'middle' }> = []
  if (f1) {
    if (marks.includes('roots')) findRoots(f1, xr[0], xr[1]).forEach((r) => special.push({ x: r, y: 0, text: coord(r, 0), dy: 18, anchor: 'middle' }))
    if (marks.includes('yint') && xr[0] <= 0 && xr[1] >= 0 && Number.isFinite(f1(0))) special.push({ x: 0, y: f1(0), text: coord(0, f1(0)), dx: 8 })
    if (marks.includes('vertex')) {
      const v = extremum(f1, xr[0], xr[1])
      if (v) special.push({ x: v[0], y: v[1], text: coord(v[0], v[1]), dy: v[1] <= f1(v[0] + 0.5) ? 18 : -10, anchor: 'middle' })
    }
    if (marks.includes('int') && scoped[1]) intersections(f1, scoped[1], xr[0], xr[1]).forEach(([x, y]) => special.push({ x, y, text: coord(x, y), dy: -10, anchor: 'start', color: 'var(--warn)' }))
  }

  const shadePath = () => {
    if (!shade || !f1) return ''
    const n = 120
    let up = ''
    let down = ''
    for (let i = 0; i <= n; i++) {
      const x = shade[0] + ((shade[1] - shade[0]) * i) / n
      up += `${i ? 'L' : 'M'}${p.X(x).toFixed(1)} ${p.Y(f1(x)).toFixed(1)}`
      down = `L${p.X(x).toFixed(1)} ${p.Y(between ? scoped[1](x) : 0).toFixed(1)}` + down
    }
    return up + down + 'Z'
  }

  const legend = keys.map((_, i) => ({ text: args[i === 0 ? 'lab' : `lab${i + 1}`], color: COLORS[i] })).filter((l) => l.text)

  return (
    <Frame label={args.alt ?? `Graph of ${keys.map((k) => args[k]).join(' and ')}`}>
      {legend.length > 0 && (
        <div className="mb-1.5 flex flex-wrap items-center gap-x-5 gap-y-1 px-1 text-sm font-medium text-ink">
          {legend.map((l, i) => (
            <span key={i} className="inline-flex items-center gap-2">
              <span className="inline-block h-[3px] w-5 rounded-full" style={{ background: dashed.includes(i + 1) ? `repeating-linear-gradient(90deg, ${l.color} 0 5px, transparent 5px 8px)` : l.color }} />
              {l.text}
            </span>
          ))}
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full">
        <defs><clipPath id={clip}><rect x={p.pad.l} y={p.pad.t} width={W - p.pad.l - p.pad.r} height={H - p.pad.t - p.pad.b} /></clipPath></defs>
        <Axes p={p} />
        <g clipPath={`url(#${clip})`}>
          {shade && keys.length > 0 && <path d={shadePath()} fill="var(--accent)" opacity="0.18" />}
          {args.hline && parseNumList(args.hline).map((v) => <line key={`h${v}`} x1={p.pad.l} x2={W - p.pad.r} y1={p.Y(v)} y2={p.Y(v)} stroke="var(--muted)" strokeDasharray="5 4" />)}
          {args.vline && parseNumList(args.vline).map((v) => <line key={`v${v}`} y1={p.pad.t} y2={H - p.pad.b} x1={p.X(v)} x2={p.X(v)} stroke="var(--muted)" strokeDasharray="5 4" />)}
          {scoped.map((f, i) => <path key={i} d={curvePath(f, p, i === 0 ? dom1 ?? undefined : i === 1 ? dom2 ?? undefined : undefined)} fill="none" stroke={COLORS[i]} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dashed.includes(i + 1) ? '8 7' : undefined} />)}
        </g>
        <Marks p={p} curves={scoped} items={[...special.map((q) => ({ x: q.x, y: q.y, text: q.text, color: q.color })), ...pts.map(([x, y], i) => ({ x, y, text: labels[i] ? `${labels[i]} ${args.coords === '0' ? '' : coord(x, y)}`.trim() : args.coords === '0' ? '' : coord(x, y) }))]} />
        {opens.map(([x, y], i) => <Dot key={`o${i}`} p={p} x={x} y={y} color="var(--ink)" open />)}
      </svg>
      {sliders.length > 0 && (
        <div className="mt-2 space-y-1.5 px-1">
          {sliders.map((s) => <Slider key={s.name} name={s.name} value={vals[s.name] ?? s.start} min={s.min} max={s.max} step={0.5} onChange={(v) => setVals((o) => ({ ...o, [s.name]: v }))} />)}
        </div>
      )}
    </Frame>
  )
}

/** y = mx + c with the rise and run drawn in, and sliders for m and c when `live=1`. */
export function LineFig({ args }: { args: Args }) {
  const clip = useClipId()
  const through = parsePoints(args.through)
  const fixed = through.length >= 2
  const m0 = fixed ? (through[1][1] - through[0][1]) / (through[1][0] - through[0][0]) : num(args, 'm', 1)
  const c0 = fixed ? through[0][1] - m0 * through[0][0] : num(args, 'c', 0)
  const live = args.live === '1' && !fixed
  const [m, setM] = useState(m0)
  const [c, setC] = useState(c0)
  const mm = live ? m : m0
  const cc = live ? c : c0
  const xr = parseRange(args.xr) ?? [-5, 5]
  const yr = parseRange(args.yr) ?? [-5, 5]
  const p = makePlane(xr, yr)
  const f = (x: number) => mm * x + cc
  const showTri = args.tri !== '0'
  const run = fixed ? through[1][0] - through[0][0] : Math.abs(mm) >= 1 ? 1 : 2
  const x0 = fixed ? through[0][0] : 0
  const y0 = f(x0)
  const xInt = mm !== 0 ? -cc / mm : null
  // where the "run" and "rise" words sit, so the intercept label keeps clear of them
  const triBoxes: Array<[number, number, number, number]> = showTri && mm !== 0
    ? [
        [p.X(x0) + (p.X(x0 + run) - p.X(x0)) / 2 - 22, p.Y(y0) + (mm > 0 ? 4 : -19), p.X(x0) + (p.X(x0 + run) - p.X(x0)) / 2 + 22, p.Y(y0) + (mm > 0 ? 20 : -3)],
        [p.X(x0 + run) + 4, (p.Y(y0) + p.Y(y0 + mm * run)) / 2 - 10, p.X(x0 + run) + 50, (p.Y(y0) + p.Y(y0 + mm * run)) / 2 + 6],
      ]
    : []

  return (
    <Frame label={args.alt ?? `Graph of y = ${polyText([mm, cc])}`}>
      {(!fixed || args.readout === '1') && args.readout !== '0' && (
        <div className="mb-1.5 flex flex-wrap items-baseline gap-x-5 gap-y-1 px-1 text-sm">
          <span className="font-mono font-semibold text-accent">y = {polyText([mm, cc])}</span>
          <span className="text-xs text-muted">gradient {fmt(mm)} · y-intercept {fmt(cc)}{xInt !== null ? ` · x-intercept ${fmt(xInt)}` : ''}</span>
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full">
        <defs><clipPath id={clip}><rect x={p.pad.l} y={p.pad.t} width={W - p.pad.l - p.pad.r} height={H - p.pad.t - p.pad.b} /></clipPath></defs>
        <Axes p={p} />
        <g clipPath={`url(#${clip})`}>
          <path d={curvePath(f, p, undefined, 2)} fill="none" stroke="var(--accent)" strokeWidth="2.8" strokeLinecap="round" />
          {showTri && mm !== 0 && (
            <g stroke="var(--bad)" strokeWidth="2" fill="none">
              <path d={`M${p.X(x0)} ${p.Y(y0)} H${p.X(x0 + run)} V${p.Y(y0 + mm * run)}`} strokeDasharray="0" />
            </g>
          )}
        </g>
        {showTri && mm !== 0 && (
          <g fontSize="12" fontWeight="600" fill="var(--bad)">
            <text x={(p.X(x0) + p.X(x0 + run)) / 2} y={p.Y(y0) + (mm > 0 ? 16 : -7)} textAnchor="middle" stroke="var(--surface)" strokeWidth="3" paintOrder="stroke">run {fmt(run)}</text>
            <text x={p.X(x0 + run) + 7} y={(p.Y(y0) + p.Y(y0 + mm * run)) / 2 + 4} stroke="var(--surface)" strokeWidth="3" paintOrder="stroke">rise {fmt(mm * run)}</text>
          </g>
        )}
        {fixed && <Marks p={p} curves={[f]} items={through.map(([x, y]) => ({ x, y, text: coord(x, y) }))} />}
        {!fixed && args.yint !== '0' && cc >= yr[0] && cc <= yr[1] && xr[0] <= 0 && <Marks p={p} curves={[f]} blocked={triBoxes} items={[{ x: 0, y: cc, text: `(0, ${fmt(cc)})`, color: 'var(--good)', dx: mm < 0 ? 10 : -10, dy: -10, anchor: mm < 0 ? 'start' : 'end' }]} />}
      </svg>
      {live && (
        <div className="mt-2 space-y-1.5 px-1">
          <Slider name="m" value={m} min={-4} max={4} step={0.5} onChange={setM} />
          <Slider name="c" value={c} min={-4} max={4} step={0.5} onChange={setC} />
        </div>
      )}
    </Frame>
  )
}

/** y = ax² + bx + c with its vertex, roots, axis and intercept; sliders when `live=1`. */
export function QuadFig({ args }: { args: Args }) {
  const clip = useClipId()
  const live = args.live === '1'
  const [a, setA] = useState(num(args, 'a', 1))
  const [b, setB] = useState(num(args, 'b', 0))
  const [c, setC] = useState(num(args, 'c', 0))
  const aa = live ? a : num(args, 'a', 1)
  const bb = live ? b : num(args, 'b', 0)
  const cc = live ? c : num(args, 'c', 0)
  const xr = parseRange(args.xr) ?? [-5, 5]
  const yr = parseRange(args.yr) ?? [-6, 10]
  const p = makePlane(xr, yr)
  const f = (x: number) => aa * x * x + bb * x + cc
  const q = quadInfo(aa, bb, cc)
  const show = (args.show ?? 'roots,vertex,axis,yint').split(',')
  const inView = (x: number, y: number) => x >= xr[0] && x <= xr[1] && y >= yr[0] && y <= yr[1]
  const nature = aa === 0 ? 'a = 0, so this is a straight line' : q.disc > 0 ? 'two real roots' : q.disc === 0 ? 'one repeated root' : 'no real roots'

  return (
    <Frame label={args.alt ?? `Graph of y = ${polyText([aa, bb, cc])}`}>
      {args.readout !== '0' && (
        <div className="mb-1.5 flex flex-wrap items-baseline gap-x-5 gap-y-1 px-1 text-sm">
          <span className="font-mono font-semibold text-accent">y = {polyText([aa, bb, cc])}</span>
          <span className="text-xs text-muted">{aa !== 0 ? `discriminant ${fmt(q.disc)} → ${nature}` : nature}</span>
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full">
        <defs><clipPath id={clip}><rect x={p.pad.l} y={p.pad.t} width={W - p.pad.l - p.pad.r} height={H - p.pad.t - p.pad.b} /></clipPath></defs>
        <Axes p={p} />
        <g clipPath={`url(#${clip})`}>
          {show.includes('axis') && aa !== 0 && <line x1={p.X(q.vx)} x2={p.X(q.vx)} y1={p.pad.t} y2={H - p.pad.b} stroke="var(--muted)" strokeDasharray="5 4" />}
          <path d={curvePath(f, p)} fill="none" stroke="var(--accent)" strokeWidth="2.8" strokeLinecap="round" />
        </g>
        <Marks p={p} curves={[f]} items={[
          ...(show.includes('roots') ? q.roots.filter((r) => inView(r, 0)).map((r) => ({ x: r, y: 0, text: `(${fmt(r)}, 0)`, color: 'var(--warn)', dx: 0, dy: yr[0] < 0 && q.vy < 0 ? -10 : 18, anchor: 'middle' as const })) : []),
          ...(show.includes('vertex') && aa !== 0 && inView(q.vx, q.vy) ? [{ x: q.vx, y: q.vy, text: `vertex ${coord(q.vx, q.vy)}`, color: 'var(--bad)', dx: 10, dy: aa > 0 ? 17 : -9 }] : []),
          ...(show.includes('yint') && inView(0, cc) ? [{ x: 0, y: cc, text: `(0, ${fmt(cc)})`, color: 'var(--good)', dx: -10, dy: -9, anchor: 'end' as const }] : []),
        ]} />
      </svg>
      {live && (
        <div className="mt-2 space-y-1.5 px-1">
          <Slider name="a" value={a} min={-3} max={3} step={0.5} onChange={setA} />
          <Slider name="b" value={b} min={-6} max={6} step={1} onChange={setB} />
          <Slider name="c" value={c} min={-6} max={6} step={1} onChange={setC} />
        </div>
      )}
    </Frame>
  )
}

/** A number line with intervals (inequalities), single points and a measured distance. */
export function NumLineFig({ args }: { args: Args }) {
  const r = parseRange(args.r) ?? [-6, 6]
  const set = parseIntervals(args.set) ?? []
  const pts = parseNumList(args.pts)
  const opens = parseNumList(args.open)
  const ptLabels = (args.lbl ?? '').split(',').map((t) => t.trim())
  const W2 = 460
  const H2 = args.dist ? 118 : 86
  const x = (v: number) => 24 + ((v - r[0]) / (r[1] - r[0])) * (W2 - 48)
  const y = args.dist ? 66 : 40
  const span = r[1] - r[0]
  const step = span > 16 ? Math.ceil(span / 12) : 1
  const ticks: number[] = []
  for (let v = Math.ceil(r[0] / step) * step; v <= r[1]; v += step) ticks.push(v)
  const dist = parseRange(args.dist)
  const clampX = (v: number) => x(Math.max(r[0], Math.min(r[1], v)))
  return (
    <Frame label={args.alt ?? 'Number line'}>
      <svg viewBox={`0 0 ${W2} ${H2}`} className="h-auto w-full">
        <defs>
          <marker id="nlarrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 Z" fill="var(--accent)" /></marker>
          <marker id="nlarrow2" markerWidth="8" markerHeight="8" refX="2" refY="4" orient="auto-start-reverse"><path d="M0 0 L8 4 L0 8 Z" fill="var(--bad)" /></marker>
        </defs>
        <line x1={x(r[0]) - 12} x2={x(r[1]) + 12} y1={y} y2={y} stroke="var(--muted)" strokeWidth="1.6" />
        {ticks.map((v) => (
          <g key={v}>
            <line x1={x(v)} x2={x(v)} y1={y - 6} y2={y + 6} stroke="var(--muted)" />
            <text x={x(v)} y={y + 22} textAnchor="middle" fontSize="12" fill="var(--muted)">{fmt(v, 3)}</text>
          </g>
        ))}
        {set.map((s, i) => {
          const lo = s.lo === -Infinity ? x(r[0]) - 8 : x(s.lo)
          const hi = s.hi === Infinity ? x(r[1]) + 8 : x(s.hi)
          return (
            <g key={i}>
              <line x1={lo} x2={hi} y1={y} y2={y} stroke="var(--accent)" strokeWidth="6" strokeLinecap="butt" />
              {s.hi === Infinity && <polygon points={`${hi},${y - 9} ${hi + 11},${y} ${hi},${y + 9}`} fill="var(--accent)" />}
              {s.lo === -Infinity && <polygon points={`${lo},${y - 9} ${lo - 11},${y} ${lo},${y + 9}`} fill="var(--accent)" />}
              {Number.isFinite(s.lo) && <circle cx={x(s.lo)} cy={y} r="6" fill={s.loClosed ? 'var(--accent)' : 'var(--surface)'} stroke="var(--accent)" strokeWidth="3" />}
              {Number.isFinite(s.hi) && <circle cx={x(s.hi)} cy={y} r="6" fill={s.hiClosed ? 'var(--accent)' : 'var(--surface)'} stroke="var(--accent)" strokeWidth="3" />}
            </g>
          )
        })}
        {pts.map((v, i) => (
          <g key={`p${v}`}>
            <circle cx={x(v)} cy={y} r="6" fill="var(--good)" stroke="var(--surface)" strokeWidth="2" />
            {ptLabels[i] && <text x={x(v)} y={y - 12} textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--good)">{ptLabels[i]}</text>}
          </g>
        ))}
        {opens.map((v) => <circle key={`o${v}`} cx={x(v)} cy={y} r="6" fill="var(--surface)" stroke="var(--good)" strokeWidth="3" />)}
        {dist && (
          <g>
            <line x1={clampX(dist[0])} x2={clampX(dist[1])} y1={y - 28} y2={y - 28} stroke="var(--bad)" strokeWidth="2.4" markerStart="url(#nlarrow2)" markerEnd="url(#nlarrow2)" />
            <line x1={clampX(dist[0])} x2={clampX(dist[0])} y1={y - 34} y2={y - 6} stroke="var(--bad)" strokeDasharray="3 3" />
            <line x1={clampX(dist[1])} x2={clampX(dist[1])} y1={y - 34} y2={y - 6} stroke="var(--bad)" strokeDasharray="3 3" />
            <text x={(clampX(dist[0]) + clampX(dist[1])) / 2} y={y - 36} textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--bad)">{args.dlab ?? `distance ${fmt(dist[1] - dist[0])}`}</text>
          </g>
        )}
      </svg>
    </Frame>
  )
}

export { MINUS, pretty }
