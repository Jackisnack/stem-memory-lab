/** Multiple-choice option generation: hand-written wrong answers first, then computed / sibling ones. */
import type { Card } from './types'
import { Rng } from './util'
import { textKey } from './checker'

export interface Choices {
  options: string[]
  answerIndex: number
}

const key = (s: string) => textKey(s)

function fmtLike(n: number, decimals: number): string {
  if (decimals > 0) {
    const s = n.toFixed(Math.min(decimals, 6))
    return s
  }
  return String(Math.round(n))
}

/** Replace the first number in an answer with plausible wrong numbers. */
function numericVariants(answer: string, isArithmetic: boolean): string[] {
  const sci = /(-?\d+(?:\.\d+)?)\s*(\\times|×|\\cdot|x)\s*10\^\{?(-?\d+)\}?/.exec(answer)
  if (sci) {
    const m = parseFloat(sci[1])
    const e = parseInt(sci[3], 10)
    const dec = (sci[1].split('.')[1] ?? '').length
    const fmt = (mm: number, ee: number) => `${fmtLike(mm, dec)}${sci[2]}10^{${ee}}`
    const cands: Array<[number, number]> = [[m, e + 1], [m, e - 1], [m * 2, e], [m / 2, e], [m, e + 2], [m, e - 2], [m * 1.5, e], [m * 3, e]]
    return cands
      .filter(([mm, ee]) => !(mm === m && ee === e) && mm >= 1 / 10 ** 0 && mm < 100)
      .map(([mm, ee]) => answer.replace(sci[0], fmt(mm, ee)))
  }
  const m = /-?\d+(?:\.\d+)?/.exec(answer)
  if (!m) return []
  const n = parseFloat(m[0])
  const dec = (m[0].split('.')[1] ?? '').length
  const out: number[] = []
  if (Number.isInteger(n) && Math.abs(n) >= 3) {
    const step = Math.max(1, Math.round(Math.abs(n) / 10))
    const near = isArithmetic ? [1, -1, 2, -2, 10, -10, 9, -9, 11, -11] : [1, -1, 2, -2, step, -step, 2 * step, -2 * step]
    for (const d of near) out.push(n + d)
    out.push(n * 2, Math.round(n / 2), n * 10)
  } else if (Number.isInteger(n)) {
    out.push(n + 1, n - 1, n + 2, n * 2, n * 3, -n, n + 3, n * 4)
  } else {
    out.push(n * 2, n / 2, n * 10, n / 10, n * 1.5, n * 0.75, n * 0.5, n * 3, n + 1, Math.max(0, n - 1), -n, n * 1.25, n * 0.9, n * 1.1)
  }
  return out
    .filter((v) => v !== n && Number.isFinite(v) && !(n > 0 && v < 0 && !answer.includes('-')) && !(n === 0))
    .map((v) => {
      // keep the same number of decimals; use more when rounding would collapse small values
      const d = Math.abs(v) < 1 && dec === 0 ? 2 : dec
      return answer.replace(m[0], fmtLike(v, d))
    })
}

function siblings(card: Card, pool: Card[]): string[] {
  const mode = card.check.mode
  const len = card.answer.length
  const ok = (c: Card) =>
    c.id !== card.id && !c.deleted && c.check.mode === mode && c.answer.length <= Math.max(24, len * 3) && c.answer.length * 3 >= len
  const sameTopic = pool.filter((c) => c.topicId === card.topicId && ok(c))
  const sameSubject = pool.filter((c) => c.subjectId === card.subjectId && c.topicId !== card.topicId && ok(c))
  return [...sameTopic, ...sameSubject].map((c) => c.answer)
}

export function getChoices(card: Card, pool: Card[], rng: Rng = new Rng(Math.floor(Math.random() * 1e9))): Choices | null {
  const forbidden = new Set([card.answer, ...card.accept].map(key))
  const seen = new Set<string>(forbidden)
  const wrong: string[] = []
  const add = (s: string) => {
    const k = key(s)
    if (!k || seen.has(k)) return false
    seen.add(k)
    wrong.push(s)
    return true
  }
  // 1. authored
  const authored = rng.shuffle(card.choices ?? [])
  for (const w of authored) if (wrong.length < 3) add(w)
  // 2. numeric perturbations
  if (wrong.length < 3 && (card.check.mode === 'num' || /\d/.test(card.answer))) {
    const variants = rng.shuffle(numericVariants(card.answer, card.type === 'arithmetic'))
    // prefer variants close to the true value first for arithmetic cards
    for (const v of variants) if (wrong.length < 3) add(v)
  }
  // 3. sibling answers
  if (wrong.length < 3) {
    const sib = rng.shuffle(siblings(card, pool))
    for (const s of sib) if (wrong.length < 3) add(s)
  }
  if (wrong.length < 3) return null
  const options = rng.shuffle([card.answer, ...wrong.slice(0, 3)])
  return { options, answerIndex: options.indexOf(card.answer) }
}
