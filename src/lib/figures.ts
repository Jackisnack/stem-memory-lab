/**
 * Diagram specifications for lessons ("fig:" lines) and the maths behind them.
 *
 *   fig: line m=2 c=1 live=1 :: Caption with $math$
 *        └kind  └─ key=value arguments (values with spaces in "quotes")  └ optional caption
 *
 * Everything here is plain TypeScript with no React, so the content checker can validate every
 * figure in every lesson without rendering it.
 */
import { evaluate, parseExpr, type Node, type Scope } from './mathexpr'
import type { FigureSpec } from './types'

export const MINUS = '−'

export function parseFigure(raw: string): { spec: FigureSpec } | { error: string } {
  const sep = raw.indexOf(' :: ')
  const head = (sep < 0 ? raw : raw.slice(0, sep)).trim()
  const caption = sep < 0 ? undefined : raw.slice(sep + 4).trim() || undefined
  const re = /(\w+)=("[^"]*"|\S+)|(\S+)/g
  let kind = ''
  const args: Record<string, string> = {}
  for (let m: RegExpExecArray | null; (m = re.exec(head)); ) {
    if (m[1]) args[m[1]] = m[2].replace(/^"|"$/g, '')
    else if (!kind) kind = m[3]
    else return { error: `figure: stray word "${m[3]}"` }
  }
  if (!kind) return { error: 'figure: no kind given' }
  return { spec: { kind, args, caption } }
}

// ---------------------------------------------------------------------------------------------
// Argument helpers
// ---------------------------------------------------------------------------------------------

const NUM = String.raw`[-+−]?(?:\d+\.?\d*|\.\d+)`
const toNum = (s: string) => Number(s.replace(MINUS, '-'))

export function num(args: Record<string, string>, key: string, fallback: number): number {
  const v = args[key]
  if (v === undefined || v === '') return fallback
  const n = toNum(v)
  return Number.isFinite(n) ? n : fallback
}

/** "-3..5" -> [-3, 5] */
export function parseRange(s: string | undefined): [number, number] | null {
  if (!s) return null
  const m = new RegExp(`^\\s*(${NUM})\\s*\\.\\.\\s*(${NUM})\\s*$`).exec(s)
  if (!m) return null
  const a = toNum(m[1])
  const b = toNum(m[2])
  return a < b ? [a, b] : null
}

/** "(1,2),(3,-4)" -> [[1,2],[3,-4]] */
export function parsePoints(s: string | undefined): Array<[number, number]> {
  if (!s) return []
  const out: Array<[number, number]> = []
  const re = new RegExp(`\\(\\s*(${NUM})\\s*,\\s*(${NUM})\\s*\\)`, 'g')
  for (let m: RegExpExecArray | null; (m = re.exec(s)); ) out.push([toNum(m[1]), toNum(m[2])])
  return out
}

export function parseNumList(s: string | undefined): number[] {
  if (!s) return []
  return s.split(',').map((x) => x.trim()).filter(Boolean).map(toNum).filter(Number.isFinite)
}

export interface Interval {
  lo: number
  hi: number
  loClosed: boolean
  hiClosed: boolean
}

/** "(-inf,-2);[3,inf)" -> two intervals */
export function parseIntervals(s: string | undefined): Interval[] | null {
  if (!s) return []
  const out: Interval[] = []
  for (const part of s.split(';').map((x) => x.trim()).filter(Boolean)) {
    const m = /^([[(])\s*([^,]+?)\s*,\s*([^\])]+?)\s*([\])])$/.exec(part)
    if (!m) return null
    const end = (t: string) => (/^[-−]\s*inf/i.test(t) ? -Infinity : /^\+?inf/i.test(t) ? Infinity : toNum(t))
    const lo = end(m[2])
    const hi = end(m[3])
    if (Number.isNaN(lo) || Number.isNaN(hi) || lo > hi) return null
    out.push({ lo, hi, loClosed: m[1] === '[' && Number.isFinite(lo), hiClosed: m[4] === ']' && Number.isFinite(hi) })
  }
  return out
}

/** Readable number: at most `dp` decimals, a proper minus sign. */
export function fmt(n: number, dp = 2): string {
  if (Number.isNaN(n)) return '?'
  if (!Number.isFinite(n)) return n > 0 ? '∞' : `${MINUS}∞`
  const f = 10 ** dp
  let r = Math.round(n * f) / f
  if (Object.is(r, -0)) r = 0
  return String(r).replace('-', MINUS)
}

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' }

/** Plain-text version of an expression for SVG labels: x^2 -> x², * -> ·, - -> −. */
export function pretty(expr: string): string {
  return expr
    .replace(/\^(?:\((-?\d+)\)|(-?\d+))/g, (_, a: string | undefined, b: string | undefined) => [...(a ?? b ?? '')].map((c) => SUP[c] ?? c).join(''))
    .replace(/\*/g, '·')
    .replace(/sqrt\(([^()]*)\)/g, '√($1)')
    .replace(/-/g, MINUS)
    .replace(/pi\b/g, 'π')
}

/** "ax² + bx + c" style text from coefficients (highest power first), skipping zero terms. */
export function polyText(coeffs: number[], v = 'x'): string {
  const deg = coeffs.length - 1
  let out = ''
  coeffs.forEach((c, i) => {
    if (Math.abs(c) < 1e-9) return
    const p = deg - i
    const mag = Math.abs(c)
    const body = p === 0 ? fmt(mag) : `${mag === 1 ? '' : fmt(mag)}${v}${p === 1 ? '' : SUP[String(p)] ?? `^${p}`}`
    out += out ? (c < 0 ? ` ${MINUS} ` : ' + ') + body : (c < 0 ? MINUS : '') + body
  })
  return out || '0'
}

// ---------------------------------------------------------------------------------------------
// Numerics
// ---------------------------------------------------------------------------------------------

export type Fn = (x: number, scope?: Scope) => number

/** Compile an expression in x (and optional parameters) to a function; bad input gives NaN. */
export function compileFn(src: string): Fn {
  let node: Node
  try {
    node = parseExpr(src, { varsOverride: ['x'] })
  } catch {
    return () => NaN
  }
  return (x, scope = {}) => {
    try {
      return evaluate(node, { ...scope, x })
    } catch {
      return NaN
    }
  }
}

export function checkFn(src: string, params: string[] = []): string | null {
  try {
    const n = parseExpr(src, { varsOverride: ['x', ...params] })
    const scope = Object.fromEntries(params.map((p) => [p, 1.5]))
    return [1.5, 0.5, 3].every((x) => Number.isNaN(evaluate(n, { ...scope, x }))) ? `"${src}" has no real values` : null
  } catch (e) {
    return `"${src}": ${(e as Error).message}`
  }
}

export function findRoots(f: (x: number) => number, a: number, b: number, n = 600): number[] {
  const roots: number[] = []
  let px = a
  let py = f(a)
  for (let i = 1; i <= n; i++) {
    const x = a + ((b - a) * i) / n
    const y = f(x)
    if (Number.isFinite(py) && Number.isFinite(y)) {
      if (py === 0) roots.push(px)
      else if (py * y < 0 && Math.abs(py) + Math.abs(y) < 1e6) {
        let lo = px
        let hi = x
        for (let k = 0; k < 50; k++) {
          const mid = (lo + hi) / 2
          if (f(lo) * f(mid) <= 0) hi = mid
          else lo = mid
        }
        roots.push((lo + hi) / 2)
      }
    }
    px = x
    py = y
  }
  if (py === 0) roots.push(px)
  return roots.filter((r, i) => i === 0 || Math.abs(r - roots[i - 1]) > 1e-6)
}

export function intersections(f: (x: number) => number, g: (x: number) => number, a: number, b: number): Array<[number, number]> {
  return findRoots((x) => f(x) - g(x), a, b).map((x) => [x, f(x)] as [number, number])
}

/** Lowest or highest point of f on [a,b] (the vertex of a parabola, say). */
export function extremum(f: (x: number) => number, a: number, b: number, kind: 'min' | 'max' | 'auto' = 'auto'): [number, number] | null {
  let bestMin: [number, number] | null = null
  let bestMax: [number, number] | null = null
  const n = 800
  for (let i = 0; i <= n; i++) {
    const x = a + ((b - a) * i) / n
    const y = f(x)
    if (!Number.isFinite(y)) continue
    if (!bestMin || y < bestMin[1]) bestMin = [x, y]
    if (!bestMax || y > bestMax[1]) bestMax = [x, y]
  }
  if (!bestMin || !bestMax) return null
  const interior = (p: [number, number]) => p[0] > a + (b - a) * 0.01 && p[0] < b - (b - a) * 0.01
  const pick = kind === 'min' ? bestMin : kind === 'max' ? bestMax : interior(bestMin) ? bestMin : interior(bestMax) ? bestMax : null
  if (!pick || !interior(pick)) return null
  // refine by ternary search around the sample
  const step = (b - a) / n
  let lo = pick[0] - step
  let hi = pick[0] + step
  const sign = pick === bestMin ? 1 : -1
  for (let k = 0; k < 60; k++) {
    const m1 = lo + (hi - lo) / 3
    const m2 = hi - (hi - lo) / 3
    if (sign * f(m1) < sign * f(m2)) hi = m2
    else lo = m1
  }
  const x = (lo + hi) / 2
  return [x, f(x)]
}

export function quadInfo(a: number, b: number, c: number) {
  const disc = b * b - 4 * a * c
  const vx = a === 0 ? NaN : -b / (2 * a)
  const vy = a * vx * vx + b * vx + c
  const roots = a === 0 || disc < 0 ? [] : disc === 0 ? [vx] : [(-b - Math.sqrt(disc)) / (2 * a), (-b + Math.sqrt(disc)) / (2 * a)].sort((p, q) => p - q)
  return { disc, vx, vy, roots }
}

/** A tick spacing of 1, 2 or 5 times a power of ten giving roughly `target` ticks. */
export function niceStep(span: number, target = 8): number {
  const raw = span / target
  const pow = 10 ** Math.floor(Math.log10(raw))
  const f = raw / pow
  return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * pow
}

// ---------------------------------------------------------------------------------------------
// Validation (used by the content checker)
// ---------------------------------------------------------------------------------------------

type Args = Record<string, string>

const sliderNames = (a: Args) => (a.slide ?? '').split(',').map((s) => s.split(':')[0].trim()).filter(Boolean)
const needFn = (a: Args, key: string) => (a[key] ? [checkFn(a[key], sliderNames(a))].filter((x): x is string => !!x) : [])
const badRange = (a: Args, key: string) => (a[key] && !parseRange(a[key]) ? [`${key}="${a[key]}" is not a range like -3..5`] : [])
const badNums = (a: Args, ...keys: string[]) => keys.filter((k) => a[k] !== undefined && !Number.isFinite(toNum(a[k]))).map((k) => `${k}="${a[k]}" is not a number`)
const badPts = (a: Args, ...keys: string[]) => keys.filter((k) => a[k] && parsePoints(a[k]).length === 0).map((k) => `${k}="${a[k]}" is not a list like (1,2),(3,4)`)
const missing = (a: Args, ...keys: string[]) => keys.filter((k) => !a[k]).map((k) => `needs ${k}=`)

export const FIGURE_KINDS: Record<string, (a: Args) => string[]> = {
  graph: (a) => [
    ...(a.fn ? [] : ['needs fn=']),
    ...['fn', 'fn2', 'fn3'].flatMap((k) => needFn(a, k)),
    ...badRange(a, 'xr'), ...badRange(a, 'yr'), ...badRange(a, 'shade'), ...badRange(a, 'domain'), ...badRange(a, 'domain2'),
    ...badPts(a, 'pts', 'open'), ...badNums(a, 'vline', 'hline'),
    ...(a.mark && !a.mark.split(',').every((m) => ['roots', 'yint', 'vertex', 'int'].includes(m)) ? [`mark=${a.mark}: use roots, yint, vertex or int`] : []),
    ...(a.slide ? a.slide.split(',').flatMap((s) => (/^[a-z]\w*:-?[\d.]+\.\.-?[\d.]+:-?[\d.]+$/i.test(s.trim()) ? [] : [`slide=${s}: use name:min..max:start`])) : []),
  ],
  line: (a) => [...badNums(a, 'm', 'c'), ...badPts(a, 'through'), ...badRange(a, 'xr'), ...badRange(a, 'yr')],
  quad: (a) => [...badNums(a, 'a', 'b', 'c'), ...badRange(a, 'xr'), ...badRange(a, 'yr')],
  numline: (a) => [
    ...badRange(a, 'r'),
    ...(parseIntervals(a.set) ? [] : [`set="${a.set}" is not like (-inf,-2);[3,inf)`]),
    ...badNums(a, 'dist1', 'dist2'),
    ...(a.pts && parseNumList(a.pts).length === 0 ? ['pts= is not a number list'] : []),
    ...(a.open && parseNumList(a.open).length === 0 ? ['open= is not a number list'] : []),
  ],
  area: (a) => [...missing(a, 'a', 'b'), ...['a', 'b'].filter((k) => a[k] && !/^\s*[+-]?\s*\d*[a-z]?(\s*[+-]\s*\d*[a-z]?)*\s*$/i.test(a[k])).map((k) => `${k}="${a[k]}" is not a sum like x+3`)],
  dsq: () => [],
  pascal: (a) => badNums(a, 'rows', 'hl'),
  chips: (a) => [...missing(a, 'base', 'm', 'n'), ...badNums(a, 'm', 'n'), ...(['mul', 'div', 'pow', undefined].includes(a.op) ? [] : [`op=${a.op}: use mul, div or pow`])],
  machine: (a) => [...missing(a, 'f1'), ...needFn(a, 'f1'), ...needFn(a, 'f2'), ...needFn(a, 'inv'), ...badNums(a, 'in')],
  table: (a) => [...missing(a, 'fn'), ...needFn(a, 'fn'), ...(parseNumList(a.xs).length || parseRange(a.x) ? [] : ['needs xs=1,2,3 or x=-2..2'])],
  balance: (a) => missing(a, 'left', 'right'),
  sci: (a) => [...missing(a, 'n'), ...badNums(a, 'n')],
  mapping: (a) => missing(a, 'dom').concat(a.map || a.fn ? [] : ['needs map=1>3,2>5 or fn=']),
}

export function validateFigure(spec: FigureSpec): string[] {
  const v = FIGURE_KINDS[spec.kind]
  if (!v) return [`unknown figure kind "${spec.kind}"`]
  return v(spec.args).map((e) => `fig ${spec.kind}: ${e}`)
}
