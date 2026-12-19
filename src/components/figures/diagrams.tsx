import type { ReactElement } from 'react'
import { compileFn, fmt, MINUS, num, parseNumList, parseRange, polyText, pretty } from '../../lib/figures'
import { Frame, type Args } from './parts'

const halo = { stroke: 'var(--surface)', strokeWidth: 3, paintOrder: 'stroke' as const }

// ---------------------------------------------------------------------------------------------
// Area model for products: (x+3)(x+2) as a rectangle cut into four pieces
// ---------------------------------------------------------------------------------------------

interface Term {
  coef: number
  v: string | null
}

function parseSum(s: string): Term[] {
  const out: Term[] = []
  const re = /([+-]?)\s*(\d*\.?\d*)\s*([a-z]?)/gi
  const t = s.replace(/\s+/g, '')
  for (let m: RegExpExecArray | null; (m = re.exec(t)) && m[0] !== ''; ) {
    const hasNum = m[2] !== ''
    if (!hasNum && !m[3]) continue
    out.push({ coef: (m[1] === '-' ? -1 : 1) * (hasNum ? Number(m[2]) : 1), v: m[3] || null })
  }
  return out
}

/** "3x", "x²", "ab" or "6" with its sign; `v` holds the letters and `pow` how many of them. */
const termText = (coef: number, v: string, pow: number) => {
  const mag = Math.abs(coef)
  const sign = coef < 0 ? MINUS : ''
  if (!v) return `${sign}${fmt(mag)}`
  return `${sign}${mag === 1 ? '' : fmt(mag)}${v}${pow === 2 && v.length === 1 ? '²' : ''}`
}

/** Brackets round a sum, none round a single term. */
const wrap = (s: string) => (/[+\-−]/.test(s.trim().replace(/^[+\-−]/, '')) ? `(${s.trim()})` : s.trim())

export function AreaFig({ args }: { args: Args }) {
  const A = parseSum(args.a)
  const B = parseSum(args.b)
  const letters = [...new Set([...A, ...B].map((t) => t.v).filter((v): v is string => !!v))]
  const unitConst = 36
  // a second letter (a+b) is drawn shorter than the first so the pieces can be told apart
  const len = (t: Term) => (t.v ? Math.abs(t.coef) * [78, 46, 34][letters.indexOf(t.v)] : Math.abs(t.coef) * unitConst)
  const totalW = A.reduce((s, t) => s + len(t), 0)
  const totalH = B.reduce((s, t) => s + len(t), 0)
  const k = Math.min(1, 300 / totalW, 190 / totalH)
  const Wd = 460
  const left = Math.max(54, (Wd - totalW * k) / 2 + 12)
  const top = 40
  const Ht = top + totalH * k + 56
  // expansion in one variable, when there is only one
  const v = letters[0] ?? 'x'
  let expansion = ''
  if (letters.length <= 1) {
    const co = [0, 0, 0]
    for (const a of A) for (const b of B) co[(a.v ? 1 : 0) + (b.v ? 1 : 0)] += a.coef * b.coef
    expansion = polyText([co[2], co[1], co[0]], v)
  }
  let cx = left
  return (
    <Frame label={args.alt ?? `Area model of (${args.a})(${args.b})`}>
      <svg viewBox={`0 0 ${Wd} ${Ht}`} className="h-auto w-full">
        {A.map((a, i) => {
          const w = len(a) * k
          const x0 = cx
          cx += w
          let cy = top
          return (
            <g key={i}>
              <text x={x0 + w / 2} y={top - 12} textAnchor="middle" fontSize="14" fontWeight="600" fill="var(--ink)">{termText(a.coef, a.v ?? '', 1)}</text>
              {B.map((b, j) => {
                const h = len(b) * k
                const y0 = cy
                cy += h
                const coef = a.coef * b.coef
                const pow = (a.v ? 1 : 0) + (b.v ? 1 : 0)
                const vn = a.v && b.v ? (a.v === b.v ? a.v : a.v + b.v) : a.v ?? b.v ?? ''
                const neg = coef < 0
                const fill = pow === 2 ? 'var(--accent)' : pow === 1 ? 'var(--good)' : 'var(--warn)'
                return (
                  <g key={j}>
                    <rect x={x0} y={y0} width={w} height={h} fill={neg ? 'var(--bad)' : fill} opacity={neg ? 0.28 : 0.3} stroke="var(--ink)" strokeWidth="1.2" />
                    <text x={x0 + w / 2} y={y0 + h / 2 + 5} textAnchor="middle" fontSize="15" fontWeight="600" fill="var(--ink)">{termText(coef, vn, pow)}</text>
                  </g>
                )
              })}
            </g>
          )
        })}
        {(() => {
          let cy = top
          return B.map((b, j) => {
            const h = len(b) * k
            const y0 = cy
            cy += h
            return <text key={j} x={left - 10} y={y0 + h / 2 + 5} textAnchor="end" fontSize="14" fontWeight="600" fill="var(--ink)">{termText(b.coef, b.v ?? '', 1)}</text>
          })
        })()}
        <text x={Wd / 2} y={Ht - 14} textAnchor="middle" fontSize="14" fill="var(--ink)" {...halo}>
          {wrap(pretty(args.a))}{wrap(pretty(args.b))}{expansion ? ` = ${expansion}` : ''}
        </text>
      </svg>
    </Frame>
  )
}

// ---------------------------------------------------------------------------------------------
// Difference of squares: cut the L-shape and re-arrange it into a rectangle
// ---------------------------------------------------------------------------------------------

export function DsqFig({ args }: { args: Args }) {
  const a = 150
  const b = 56
  const ox = 20
  const oy = 28
  const rx = 203
  const accent = 'var(--accent)'
  const good = 'var(--good)'
  return (
    <Frame label={args.alt ?? 'a squared minus b squared re-arranged into (a+b)(a−b)'}>
      <svg viewBox="0 0 460 230" className="h-auto w-full" fontSize="14" fontWeight="600">
        {/* left: big square with the corner removed */}
        <rect x={ox} y={oy + b} width={a - b} height={a - b} fill={accent} opacity="0.3" stroke="var(--ink)" />
        <rect x={ox} y={oy} width={a - b} height={b} fill={good} opacity="0.35" stroke="var(--ink)" />
        <rect x={ox + a - b} y={oy + b} width={b} height={a - b} fill={accent} opacity="0.3" stroke="var(--ink)" />
        <rect x={ox + a - b} y={oy} width={b} height={b} fill="none" stroke="var(--muted)" strokeDasharray="4 3" />
        <text x={ox + a - b / 2} y={oy + b / 2 + 5} textAnchor="middle" fill="var(--muted)">b²</text>
        <text x={ox + a / 2} y={oy + a + 22} textAnchor="middle" fill="var(--ink)">a² − b²</text>
        <text x={ox + (a - b) / 2} y={oy + b / 2 + 5} textAnchor="middle" fill="var(--ink)">①</text>
        <text x={ox + (a - b) / 2 + 0} y={oy + b + (a - b) / 2 + 5} textAnchor="middle" fill="var(--ink)">②</text>
        <text x={ox + a - b / 2} y={oy + b + (a - b) / 2 + 5} textAnchor="middle" fill="var(--ink)">③</text>
        <text x={ox + a + 12} y={oy + a / 2} fill="var(--muted)">a</text>
        <text x={ox + a / 2} y={oy - 8} textAnchor="middle" fill="var(--muted)">a</text>
        {/* arrow */}
        <text x="184" y={oy + a / 2 + 4} textAnchor="middle" fill="var(--muted)" fontSize="22">→</text>
        {/* right: the same three pieces as a rectangle (a+b) by (a-b) */}
        <rect x={rx} y={oy + b} width={a - b} height={a - b} fill={accent} opacity="0.3" stroke="var(--ink)" />
        <rect x={rx + a - b} y={oy + b} width={b} height={a - b} fill={accent} opacity="0.3" stroke="var(--ink)" />
        <rect x={rx + a} y={oy + b} width={b} height={a - b} fill={good} opacity="0.35" stroke="var(--ink)" />
        <text x={rx + (a - b) / 2} y={oy + b + (a - b) / 2 + 5} textAnchor="middle" fill="var(--ink)">②</text>
        <text x={rx + a - b / 2} y={oy + b + (a - b) / 2 + 5} textAnchor="middle" fill="var(--ink)">③</text>
        <text x={rx + a + b / 2} y={oy + b + (a - b) / 2 + 5} textAnchor="middle" fill="var(--ink)">①</text>
        <text x={rx + (a + b) / 2} y={oy + b - 8} textAnchor="middle" fill="var(--muted)">a + b</text>
        <text x={rx + a + b + 6} y={oy + b + (a - b) / 2 + 5} fill="var(--muted)">a − b</text>
        <text x={rx + (a + b) / 2} y={oy + a + 22} textAnchor="middle" fill="var(--ink)">(a + b)(a − b)</text>
      </svg>
    </Frame>
  )
}

// ---------------------------------------------------------------------------------------------
// Pascal's triangle with the expansion of the highlighted row
// ---------------------------------------------------------------------------------------------

const SUPS = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const sup = (n: number) => [...String(n)].map((d) => SUPS[Number(d)]).join('')

export function PascalFig({ args }: { args: Args }) {
  const rows = Math.min(8, Math.max(2, num(args, 'rows', 5)))
  const hl = num(args, 'hl', -1)
  const cell = 40
  const Wd = 460
  const tri: number[][] = []
  for (let r = 0; r < rows; r++) tri.push(Array.from({ length: r + 1 }, (_, k) => (k === 0 || k === r ? 1 : tri[r - 1][k - 1] + tri[r - 1][k])))
  const Ht = 24 + rows * 34 + (hl >= 0 ? 38 : 8)
  let expansion = ''
  if (hl >= 0 && hl < rows) {
    expansion = tri[hl]
      .map((c, k) => {
        const aPow = hl - k
        const bPow = k
        const letters = (aPow > 0 ? `a${aPow > 1 ? sup(aPow) : ''}` : '') + (bPow > 0 ? `b${bPow > 1 ? sup(bPow) : ''}` : '')
        return letters ? `${c === 1 ? '' : c}${letters}` : String(c)
      })
      .join(' + ')
  }
  return (
    <Frame label={args.alt ?? "Pascal's triangle"}>
      <svg viewBox={`0 0 ${Wd} ${Ht}`} className="h-auto w-full" fontSize="15">
        {tri.map((row, r) => (
          <g key={r}>
            <text x="10" y={30 + r * 34} fontSize="11" fill="var(--muted)">n={r}</text>
            {row.map((v, k) => {
              const x = Wd / 2 + (k - r / 2) * cell
              const y = 24 + r * 34
              return (
                <g key={k}>
                  <rect x={x - 16} y={y - 4} width="32" height="26" rx="6" fill={r === hl ? 'var(--accent)' : 'var(--surface-2)'} opacity={r === hl ? 0.3 : 1} stroke={r === hl ? 'var(--accent)' : 'var(--line)'} />
                  <text x={x} y={y + 14} textAnchor="middle" fill="var(--ink)" fontWeight={r === hl ? 700 : 500}>{v}</text>
                </g>
              )
            })}
          </g>
        ))}
        {expansion && <text x={Wd / 2} y={Ht - 12} textAnchor="middle" fontSize="14" fontWeight="600" fill="var(--ink)">(a + b){sup(hl)} = {expansion}</text>}
      </svg>
    </Frame>
  )
}

// ---------------------------------------------------------------------------------------------
// Exponent rules as counted factors
// ---------------------------------------------------------------------------------------------

export function ChipsFig({ args }: { args: Args }) {
  const base = args.base
  const m = Math.round(num(args, 'm', 3))
  const n = Math.round(num(args, 'n', 2))
  const op = args.op ?? 'mul'
  const size = 26
  const gap = 5
  const Wd = 460
  const chip = (x: number, y: number, color: string, key: string, faded = false) => (
    <g key={key} opacity={faded ? 0.3 : 1}>
      <rect x={x} y={y} width={size} height={size} rx="7" fill={color} opacity="0.25" stroke={color} strokeWidth="1.6" />
      <text x={x + size / 2} y={y + size / 2 + 5} textAnchor="middle" fontSize="15" fontWeight="600" fill="var(--ink)">{base}</text>
    </g>
  )
  const row = (count: number, x0: number, y: number, color: string, prefix: string, fadedFirst = 0) =>
    Array.from({ length: count }, (_, i) => chip(x0 + i * (size + gap), y, color, `${prefix}${i}`, i < fadedFirst))
  const rowW = (c: number) => c * (size + gap) - gap
  const B = base
  let body: ReactElement
  let height = 120
  let line = ''
  if (op === 'mul') {
    const total = m + n
    const w1 = rowW(m) + 40 + rowW(n)
    const x0 = (Wd - w1) / 2
    body = (
      <g>
        {row(m, x0, 14, 'var(--accent)', 'a')}
        <text x={x0 + rowW(m) + 20} y={33} textAnchor="middle" fontSize="18" fill="var(--muted)">×</text>
        {row(n, x0 + rowW(m) + 40, 14, 'var(--good)', 'b')}
        <text x={Wd / 2} y={64} textAnchor="middle" fontSize="18" fill="var(--muted)">↓ all the factors together</text>
        {row(m, (Wd - rowW(total)) / 2, 74, 'var(--accent)', 'c')}
        {row(n, (Wd - rowW(total)) / 2 + m * (size + gap), 74, 'var(--good)', 'd')}
      </g>
    )
    line = `${B}^${m} · ${B}^${n} = ${B}^${m + n}   (${m} + ${n} = ${m + n} factors)`
    height = 142
  } else if (op === 'div') {
    const x0 = (Wd - rowW(m)) / 2
    body = (
      <g>
        {row(m, x0, 12, 'var(--accent)', 'a', n)}
        <line x1={x0 - 6} x2={x0 + rowW(m) + 6} y1={50} y2={50} stroke="var(--ink)" strokeWidth="2" />
        {row(n, x0, 58, 'var(--good)', 'b', n)}
        {Array.from({ length: n }, (_, i) => <line key={i} x1={x0 + i * (size + gap) + size / 2} x2={x0 + i * (size + gap) + size / 2} y1={38} y2={64} stroke="var(--bad)" strokeWidth="2.4" />)}
      </g>
    )
    line = `${B}^${m} ÷ ${B}^${n}: cancel ${n} pair${n === 1 ? '' : 's'}, ${m - n} left → ${B}^${m - n}`
    height = 118
  } else {
    const groups = n
    const per = rowW(m) + 22
    const perRow = Math.max(1, Math.floor((Wd - 20) / per))
    const rowsNeeded = Math.ceil(groups / perRow)
    const inRow = Math.min(groups, perRow)
    const x0 = (Wd - (inRow * per - 22)) / 2
    body = (
      <g>
        {Array.from({ length: groups }, (_, g) => {
          const gx = x0 + (g % perRow) * per
          const gy = 12 + Math.floor(g / perRow) * (size + 14)
          return (
            <g key={g}>
              <text x={gx - 8} y={gy + 21} fontSize="26" fill="var(--muted)">(</text>
              {row(m, gx, gy, g % 2 ? 'var(--good)' : 'var(--accent)', `g${g}-`)}
              <text x={gx + rowW(m) + 1} y={gy + 21} fontSize="26" fill="var(--muted)">)</text>
            </g>
          )
        })}
      </g>
    )
    line = `(${B}^${m})^${n}: ${n} group${n === 1 ? '' : 's'} of ${m} = ${m * n} factors → ${B}^${m * n}`
    height = 24 + rowsNeeded * (size + 14) + 26
  }
  return (
    <Frame label={args.alt ?? 'Exponent rule as counted factors'}>
      <svg viewBox={`0 0 ${Wd} ${height + 26}`} className="h-auto w-full">
        {body}
        <text x={Wd / 2} y={height + 14} textAnchor="middle" fontSize="14" fontWeight="600" fill="var(--ink)">{pretty(line)}</text>
      </svg>
    </Frame>
  )
}

// ---------------------------------------------------------------------------------------------
// Function machines and compositions
// ---------------------------------------------------------------------------------------------

export function MachineFig({ args }: { args: Args }) {
  const rules = [args.f1, args.f2].filter(Boolean)
  const names = [args.n1 ?? (rules.length > 1 ? 'g' : 'f'), args.n2 ?? 'f']
  const fns = rules.map(compileFn)
  const vIn = num(args, 'in', 3)
  const vals = [vIn]
  fns.forEach((f, i) => vals.push(f(vals[i])))
  const inv = args.inv ? compileFn(args.inv) : null
  const Wd = 460
  const boxW = rules.length > 1 ? 104 : 132
  const slot = (Wd - 20) / (rules.length + 1)
  const cx = (i: number) => 10 + slot * i + slot / 2
  const y = 46
  const Ht = inv ? 150 : 100
  const Box = ({ x, label, name, yy = y, color = 'var(--accent)' }: { x: number; label: string; name: string; yy?: number; color?: string }) => (
    <g>
      <rect x={x - boxW / 2} y={yy - 28} width={boxW} height="56" rx="10" fill={color} opacity="0.16" stroke={color} strokeWidth="2" />
      <text x={x} y={yy - 7} textAnchor="middle" fontSize="12" fill="var(--muted)">{name}</text>
      <text x={x} y={yy + 13} textAnchor="middle" fontSize="14" fontWeight="600" fill="var(--ink)">{pretty(label)}</text>
    </g>
  )
  const Val = ({ x, v, yy = y }: { x: number; v: number; yy?: number }) => (
    <g>
      <circle cx={x} cy={yy} r="19" fill="var(--surface-2)" stroke="var(--line)" strokeWidth="1.5" />
      <text x={x} y={yy + 5} textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--ink)">{fmt(v)}</text>
    </g>
  )
  const arrow = (x1: number, x2: number, yy: number, key: string) => (
    <g key={key} stroke="var(--muted)" strokeWidth="2" fill="none">
      <line x1={x1} x2={x2} y1={yy} y2={yy} />
      <path d={x2 > x1 ? `M${x2 - 7} ${yy - 5} L${x2} ${yy} L${x2 - 7} ${yy + 5}` : `M${x2 + 7} ${yy - 5} L${x2} ${yy} L${x2 + 7} ${yy + 5}`} />
    </g>
  )
  // positions: value, box, value, box, value ... evenly spread
  const xs: number[] = []
  const n = rules.length
  const total = 2 * n + 1
  for (let i = 0; i < total; i++) xs.push(30 + ((Wd - 60) * i) / (total - 1))
  return (
    <Frame label={args.alt ?? 'Function machine'}>
      <svg viewBox={`0 0 ${Wd} ${Ht}`} className="h-auto w-full">
        {Array.from({ length: n + 1 }, (_, i) => <Val key={`v${i}`} x={xs[2 * i]} v={vals[i]} />)}
        {rules.map((r, i) => <Box key={`b${i}`} x={xs[2 * i + 1]} label={r} name={names[n === 1 ? 1 : i]} />)}
        {Array.from({ length: total - 1 }, (_, i) => arrow(xs[i] + (i % 2 === 0 ? 21 : boxW / 2 + 2), xs[i + 1] - (i % 2 === 0 ? boxW / 2 + 2 : 21), y, `a${i}`))}
        {inv && n === 1 && (
          <g>
            <Val x={xs[2]} v={vals[1]} yy={118} />
            <Val x={xs[0]} v={inv(vals[1])} yy={118} />
            <Box x={xs[1]} label={args.inv} name={`${names[1]}⁻¹ (undo it)`} yy={118} color="var(--good)" />
            {arrow(xs[2] - 21, xs[1] + boxW / 2 + 2, 118, 'r1')}
            {arrow(xs[1] - boxW / 2 - 2, xs[0] + 21, 118, 'r2')}
          </g>
        )}
      </svg>
    </Frame>
  )
}

// ---------------------------------------------------------------------------------------------
// Table of values
// ---------------------------------------------------------------------------------------------

export function TableFig({ args }: { args: Args }) {
  const f = compileFn(args.fn)
  const r = parseRange(args.x)
  const xs = parseNumList(args.xs).length ? parseNumList(args.xs) : r ? Array.from({ length: Math.floor(r[1] - r[0]) + 1 }, (_, i) => r[0] + i) : []
  const hl = args.hl !== undefined ? num(args, 'hl', NaN) : NaN
  const name = args.name ?? 'f(x)'
  const cell = 'border border-line px-3 py-1.5 text-center tabular-nums'
  return (
    <Frame label={args.alt ?? `Table of values of ${args.fn}`}>
      <div className="overflow-x-auto">
        <table className="mx-auto border-collapse text-sm">
          <tbody>
            <tr>
              <th className={`${cell} bg-surface2 font-semibold italic`}>x</th>
              {xs.map((x) => <td key={x} className={`${cell} ${x === hl ? 'bg-accentsoft font-semibold' : ''}`}>{fmt(x)}</td>)}
            </tr>
            <tr>
              <th className={`${cell} bg-surface2 font-semibold`}>{name}</th>
              {xs.map((x) => <td key={x} className={`${cell} ${x === hl ? 'bg-accentsoft font-semibold' : ''}`}>{fmt(f(x), 3)}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
    </Frame>
  )
}

// ---------------------------------------------------------------------------------------------
// Balance scale for equations
// ---------------------------------------------------------------------------------------------

export function BalanceFig({ args }: { args: Args }) {
  const tilt = num(args, 'tilt', 0) // -1: left side heavier, 1: right
  const ang = tilt * -7
  const Wd = 460
  const cx = Wd / 2
  const beamY = 70
  const half = 150
  const rad = (ang * Math.PI) / 180
  const lx = cx - half * Math.cos(rad)
  const ly = beamY + half * Math.sin(rad) * -1
  const rx = cx + half * Math.cos(rad)
  const ry = beamY + half * Math.sin(rad)
  const pan = (x: number, y: number, text: string, color: string) => (
    <g>
      <line x1={x} x2={x - 46} y1={y} y2={y + 38} stroke="var(--muted)" />
      <line x1={x} x2={x + 46} y1={y} y2={y + 38} stroke="var(--muted)" />
      <rect x={x - 62} y={y + 38} width="124" height="38" rx="10" fill={color} opacity="0.18" stroke={color} strokeWidth="2" />
      <text x={x} y={y + 62} textAnchor="middle" fontSize="16" fontWeight="700" fill="var(--ink)">{pretty(text)}</text>
    </g>
  )
  return (
    <Frame label={args.alt ?? `Balance: ${args.left} on one side, ${args.right} on the other`}>
      <svg viewBox={`0 0 ${Wd} ${args.note ? 200 : 180}`} className="h-auto w-full">
        <path d={`M${cx - 26} 158 L${cx} ${beamY} L${cx + 26} 158 Z`} fill="var(--surface-2)" stroke="var(--muted)" strokeWidth="1.6" />
        <line x1={cx - 52} x2={cx + 52} y1="158" y2="158" stroke="var(--muted)" strokeWidth="2.4" />
        <line x1={lx} x2={rx} y1={ly} y2={ry} stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" />
        <circle cx={cx} cy={beamY} r="6" fill="var(--ink)" />
        {pan(lx, ly, args.left, 'var(--accent)')}
        {pan(rx, ry, args.right, 'var(--good)')}
        {args.note && <text x={cx} y="192" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--muted)">{pretty(args.note)}</text>}
      </svg>
    </Frame>
  )
}

// ---------------------------------------------------------------------------------------------
// Scientific notation: count the places the decimal point moves
// ---------------------------------------------------------------------------------------------

export function SciFig({ args }: { args: Args }) {
  const n = num(args, 'n', 45300)
  const exp = n === 0 ? 0 : Math.floor(Math.log10(Math.abs(n)))
  const mant = n / 10 ** exp
  const text = Math.abs(n) < 1e21 && Math.abs(n) >= 1e-6 ? n.toFixed(Math.max(0, 8 - Math.min(8, exp))).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') : String(n)
  const chars = [...(text.includes('.') ? text : text + '.')]
  const step = 30
  const Wd = 460
  const x0 = (Wd - chars.length * step) / 2
  const dot = chars.indexOf('.')
  const firstSig = chars.findIndex((c) => /[1-9]/.test(c))
  const arrowFrom = x0 + dot * step + step / 2
  const arrowTo = x0 + firstSig * step + step + 1
  const moved = Math.abs(exp)
  const m = parseFloat(mant.toPrecision(10))
  return (
    <Frame label={args.alt ?? `${n} in scientific notation`}>
      <svg viewBox={`0 0 ${Wd} 150`} className="h-auto w-full">
        {chars.map((c, i) => (
          <g key={i}>
            {c !== '.' && <rect x={x0 + i * step + 2} y="62" width={step - 4} height="38" rx="6" fill={i === firstSig ? 'var(--accent)' : 'var(--surface-2)'} opacity={i === firstSig ? 0.28 : 1} stroke="var(--line)" />}
            <text x={x0 + i * step + step / 2} y="88" textAnchor="middle" fontSize="20" fontWeight={c === '.' ? 800 : 600} fill={c === '.' ? 'var(--bad)' : 'var(--ink)'}>{c}</text>
          </g>
        ))}
        {exp !== 0 && (
          <g fill="none" stroke="var(--bad)" strokeWidth="2.4">
            <path d={`M${arrowFrom} 56 Q${(arrowFrom + arrowTo) / 2} 12 ${arrowTo} 56`} />
            <path d={exp > 0 ? `M${arrowTo + 5} 47 L${arrowTo} 57 L${arrowTo + 9} 58` : `M${arrowTo - 5} 47 L${arrowTo} 57 L${arrowTo - 9} 58`} />
          </g>
        )}
        <text x={Wd / 2} y="28" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--bad)" {...halo}>{exp === 0 ? 'already between 1 and 10' : `${moved} place${moved === 1 ? '' : 's'} ${exp > 0 ? 'left' : 'right'}`}</text>
        <text x={Wd / 2} y="132" textAnchor="middle" fontSize="19" fontWeight="700" fill="var(--ink)">{fmt(m, 6)} × 10{exp < 0 ? '⁻' : ''}{[...String(Math.abs(exp))].map((d) => SUPS[Number(d)]).join('')}</text>
      </svg>
    </Frame>
  )
}

// ---------------------------------------------------------------------------------------------
// Mapping diagram: inputs to outputs, with the "one input, one output" test
// ---------------------------------------------------------------------------------------------

export function MappingFig({ args }: { args: Args }) {
  const dom = parseNumList(args.dom)
  let pairs: Array<[number, number]> = []
  if (args.map) {
    pairs = args.map.split(',').map((s) => s.split('>').map(Number) as [number, number]).filter((p) => p.length === 2 && p.every(Number.isFinite))
  } else if (args.fn) {
    const f = compileFn(args.fn)
    pairs = dom.map((x) => [x, f(x)] as [number, number])
  }
  const rng = [...new Set([...parseNumList(args.rng), ...pairs.map((p) => p[1])])].sort((a, b) => a - b)
  const Wd = 460
  const rowH = 38
  const rows = Math.max(dom.length, rng.length)
  const Ht = 70 + rows * rowH
  const yOf = (i: number, count: number) => 52 + (i + (rows - count) / 2) * rowH + rowH / 2
  const outCount = new Map<number, number>()
  for (const [x] of pairs) outCount.set(x, (outCount.get(x) ?? 0) + 1)
  const notFn = [...outCount.values()].some((c) => c > 1)
  const lx = 130
  const rx = 330
  return (
    <Frame label={args.alt ?? 'Mapping diagram'}>
      <svg viewBox={`0 0 ${Wd} ${Ht}`} className="h-auto w-full">
        <ellipse cx={lx} cy={52 + (rows * rowH) / 2} rx="62" ry={rows * rowH / 2 + 10} fill="var(--accent)" opacity="0.1" stroke="var(--accent)" />
        <ellipse cx={rx} cy={52 + (rows * rowH) / 2} rx="62" ry={rows * rowH / 2 + 10} fill="var(--good)" opacity="0.1" stroke="var(--good)" />
        <text x={lx} y="22" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--accent)">{args.dl ?? 'Inputs (domain)'}</text>
        <text x={rx} y="22" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--good)">{args.rl ?? 'Outputs (range)'}</text>
        {pairs.map(([a, b], i) => {
          const ia = dom.indexOf(a)
          const ib = rng.indexOf(b)
          if (ia < 0 || ib < 0) return null
          const bad = (outCount.get(a) ?? 0) > 1
          return <line key={i} x1={lx + 20} x2={rx - 20} y1={yOf(ia, dom.length)} y2={yOf(ib, rng.length)} stroke={bad ? 'var(--bad)' : 'var(--ink)'} strokeWidth="2" markerEnd="url(#maparrow)" />
        })}
        <defs><marker id="maparrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 Z" fill="var(--muted)" /></marker></defs>
        {dom.map((v, i) => <text key={`d${i}`} x={lx} y={yOf(i, dom.length) + 5} textAnchor="middle" fontSize="16" fontWeight="600" fill="var(--ink)">{fmt(v)}</text>)}
        {rng.map((v, i) => <text key={`r${i}`} x={rx} y={yOf(i, rng.length) + 5} textAnchor="middle" fontSize="16" fontWeight="600" fill="var(--ink)">{fmt(v)}</text>)}
        {notFn && <text x={Wd / 2} y={Ht - 8} textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--bad)">One input has two outputs: not a function</text>}
      </svg>
    </Frame>
  )
}
