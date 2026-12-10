/**
 * Shared helpers for the deterministic card generators.
 *
 * Generators produce `G` records, which are serialised into the same plain-text card format the
 * hand-written files use and then pushed through the normal parser. Every answer is computed in
 * code, never typed by hand, and the verifier re-checks each one through the card's own checker.
 */
import { Rng, gcd } from '../../lib/util'
import { calcExpression } from '../../lib/mathexpr'

export interface G {
  q: string
  a: string
  x: string
  m: string
  chk?: string
  calc?: string
  alt?: string[]
  w?: string[]
  f?: string
  h?: string
}

export type TopicGen = (rng: Rng, add: (g: G) => void) => void

/** Collects cards for one topic and drops repeated questions. */
export class Bag {
  cards: G[] = []
  private seen = new Set<string>()
  add = (g: G) => {
    if (this.seen.has(g.q)) return
    this.seen.add(g.q)
    this.cards.push(g)
  }
}

/** Plain decimal text without floating-point noise. */
export function fx(n: number, maxDecimals = 8): string {
  if (!Number.isFinite(n)) return 'NaN'
  const r = Number(n.toFixed(maxDecimals))
  return Object.is(r, -0) ? '0' : String(r)
}

export const tex = (s: string) => `$${s}$`
export const ev = (src: string, scope: Record<string, number> = {}) => calcExpression(src, scope)

/** \dfrac, reduced, with the sign out front. */
export function fracTex(n: number, d: number, reduce = true): string {
  if (reduce) {
    const g = gcd(Math.abs(n), Math.abs(d)) || 1
    n /= g
    d /= g
  }
  if (d < 0) {
    n = -n
    d = -d
  }
  if (d === 1) return String(n)
  return `${n < 0 ? '-' : ''}\\dfrac{${Math.abs(n)}}{${d}}`
}

export const frPlain = (n: number, d: number): string => {
  const g = gcd(Math.abs(n), Math.abs(d)) || 1
  n /= g
  d /= g
  if (d < 0) {
    n = -n
    d = -d
  }
  return d === 1 ? String(n) : `${n}/${d}`
}

/** Signed term for polynomials: +3x, -x, +5 ... (skips zero coefficients). */
export function polyTex(coefs: number[], v = 'x'): string {
  // coefs[i] is the coefficient of v^i
  let out = ''
  for (let i = coefs.length - 1; i >= 0; i--) {
    const c = coefs[i]
    if (!c) continue
    const abs = Math.abs(c)
    const body = i === 0 ? String(abs) : `${abs === 1 ? '' : abs}${v}${i === 1 ? '' : `^{${i}}`}`
    out += out ? (c < 0 ? ' - ' : ' + ') + body : (c < 0 ? '-' : '') + body
  }
  return out || '0'
}

/** Machine-readable polynomial for chk payloads (uses * and ^). */
export function polyMachine(coefs: number[], v = 'x'): string {
  const parts: string[] = []
  for (let i = coefs.length - 1; i >= 0; i--) {
    const c = coefs[i]
    if (!c) continue
    parts.push(i === 0 ? `(${c})` : `(${c})*${v}^${i}`)
  }
  return parts.join('+') || '0'
}

/** Pick `n` distinct integers from [lo, hi], excluding some values. */
export function distinctInts(rng: Rng, n: number, lo: number, hi: number, exclude: number[] = []): number[] {
  const pool: number[] = []
  for (let i = lo; i <= hi; i++) if (!exclude.includes(i)) pool.push(i)
  return rng.shuffle(pool).slice(0, n)
}

/** Near-miss wrong answers for a numeric result. */
export function nearMisses(ans: number, rng: Rng, isInt: boolean): string[] {
  const out = new Set<string>()
  const big = Math.abs(ans) >= 1000
  const cand: number[] = big
    ? [ans * 10, ans / 10, ans * 2, ans / 2, ans * 100, ans / 100, ans * 1.5]
    : isInt
    ? [ans + 1, ans - 1, ans + 10, ans - 10, ans + 2, ans - 2, ans * 2, Math.round(ans / 2)]
    : [ans * 2, ans / 2, ans + 1, ans - 1, ans * 10, ans / 10, -ans]
  for (const c of rng.shuffle(cand)) {
    const s = fx(c, 6)
    if (c !== ans && c !== 0 && !out.has(s)) out.add(s)
    if (out.size >= 3) break
  }
  return [...out]
}

const LINE = (k: string, v: string | undefined) => (v === undefined || v === '' ? '' : `${k}: ${v.replace(/\n/g, '\n  ')}\n`)

/** Split a LaTeX string on top-level `=` (ignoring those inside braces or parentheses). */
function splitTopLevel(src: string): string[] {
  const parts: string[] = []
  let depth = 0
  let cur = ''
  for (const ch of src) {
    if (ch === '{' || ch === '(') depth++
    else if (ch === '}' || ch === ')') depth--
    if (ch === '=' && depth === 0) {
      parts.push(cur)
      cur = ''
    } else cur += ch
  }
  parts.push(cur)
  return parts
}

/**
 * A hint for a generated card: the formula that starts its worked explanation ("F = kq1q2/r^2"), cut off
 * before the numbers are substituted. Dropped when it would give the answer away.
 */
export function autoHint(g: G): string | undefined {
  const m = /\$([^$]+)\$/.exec(g.x)
  if (!m) return undefined
  const parts = splitTopLevel(m[1].trim())
  if (parts.length < 3) return undefined
  const formula = `${parts[0].trim()}=${parts[1].trim()}`
  if (formula.length > 90 || /\d{3,}/.test(formula)) return undefined
  const ans = g.a.replace(/\$/g, '').trim()
  if (ans && formula.includes(ans)) return undefined
  return `Start from $${formula}$.`
}

export function serialise(g: G): string {
  let s = `Q: ${g.q}\nA: ${g.a}\n`
  for (const a of g.alt ?? []) s += LINE('alt', a)
  s += LINE('chk', g.chk)
  s += LINE('calc', g.calc)
  s += LINE('x', g.x)
  s += LINE('h', g.h)
  s += LINE('f', g.f)
  if (g.w?.length) s += `w: ${g.w.join(' || ')}\n`
  s += `m: ${g.m}\n`
  return s
}

/** Build the text of a generated card file: `# subject` then `## topic` blocks. */
export function toFile(subjectId: string, byTopic: Array<[string, G[]]>): string {
  let out = `# ${subjectId}\n\n`
  for (const [topic, cards] of byTopic) {
    if (!cards.length) continue
    out += `## ${topic}\n`
    out += cards.map(serialise).join('\n') + '\n\n'
  }
  return out
}

/** Build an exact numeric card (no tolerance fuss). */
export function numCard(q: string, value: number, x: string, m: string, o: { unit?: string; tol?: string; display?: string; w?: string[]; h?: string } = {}): G {
  const isInt = Number.isInteger(value)
  return {
    q,
    a: tex(o.display ?? fx(value)),
    chk: `num${o.unit ? ` u=${o.unit}` : ''}${o.tol ? ` tol=${o.tol}` : ''}`,
    calc: fx(value, 10),
    x,
    m,
    w: o.w ?? undefined,
    h: o.h,
    ...(isInt ? {} : {}),
  }
}
