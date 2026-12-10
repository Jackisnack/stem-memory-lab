/**
 * Answer validation.
 *
 * Never marks an answer wrong merely because of formatting: fractions vs decimals, decimal comma vs
 * point, LaTeX vs plain text, unit prefixes, term order and equivalent algebraic forms are all accepted.
 */
import type { CheckSpec } from './types'
import { gcd } from './util'
import {
  primeNames,
  ParseError, equationsEquivalent, equivalent, evaluate, inequalitiesEquivalent, isProductShape, normalizeInput,
  parseInequality, parseNormalized, substituteVar, variablesOf, type Node,
} from './mathexpr'
import { normalizeUnitText, parseUnit, sameDims, toSI, unitTextEqual } from './units'

export interface CheckableCard {
  answer: string
  accept: string[]
  check: CheckSpec
  units?: string
}

export type CheckStatus =
  | 'correct' | 'incorrect' | 'typo' | 'empty' | 'unparsed'
  | 'unit-missing' | 'unit-wrong' | 'not-simplified'

export interface CheckResult {
  correct: boolean
  status: CheckStatus
  message?: string
}

export interface CheckOptions {
  strictUnits?: boolean
}

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

/** Remove math delimiters and surrounding markup from a stored answer, giving machine-ish text. */
export function answerToMachine(a: string): string {
  let s = a.trim()
  // keep only math segments when the answer mixes text and $math$
  const segs = [...s.matchAll(/\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g)].map((m) => m[1] ?? m[2])
  if (segs.length === 1 && s.replace(/\$\$?[\s\S]+?\$\$?/, '').trim() === '') s = segs[0]
  else s = s.replace(/\$/g, '')
  return normalizeInput(s)
}

export function textKey(s: string): string {
  let t = s.replace(/\$/g, '')
  if (t.includes('\\') || /[×−·²³√π]/.test(t)) t = normalizeInput(t)
  t = t.toLowerCase()
  t = t.replace(/\b(the|a|an)\b/g, ' ')
  return t.replace(/[\s.,;:!?'"`’“”()]/g, '')
}

function lev(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let last = prev[0]
    prev[0] = i
    let rowMin = prev[0]
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j]
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1))
      last = tmp
      rowMin = Math.min(rowMin, prev[j])
    }
    if (rowMin > max) return max + 1
  }
  return prev[b.length]
}

function safeParse(s: string, knownVars: string[] = [], varsOverride: string[] = []): Node | null {
  try {
    return parseNormalized(s, { knownVars, varsOverride })
  } catch {
    return null
  }
}

function splitEq(s: string): string[] {
  // single '=' only (ignore <=, >=, ==)
  return s.split(/(?<![<>=!])=(?!=)/).map((x) => x.trim())
}

/** Compare two (normalised) expression strings, understanding equations like "y = 3x+2" and inequalities. */
function matchExpr(inputNorm: string, expectedNorm: string, spec: CheckSpec): boolean {
  expectedNorm = primeNames(expectedNorm)
  const force = spec.vars ?? []
  const parse = (s: string, known: string[] = []) => safeParse(s, known, force)
  const varsOf = (parts: string[]) => {
    const set = new Set<string>()
    for (const p of parts) {
      const n = parse(p)
      if (n) variablesOf(n, set)
    }
    return [...set]
  }
  // inequalities
  if (/[<>]/.test(expectedNorm)) {
    if (!/[<>]/.test(inputNorm)) return false
    const known = varsOf(expectedNorm.split(/<=|>=|<|>/))
    try {
      const e = parseInequality(expectedNorm, { knownVars: known, varsOverride: force })
      const i = parseInequality(inputNorm, { knownVars: known, varsOverride: force })
      return !!e && !!i && inequalitiesEquivalent(i, e)
    } catch {
      return false
    }
  }
  const e = splitEq(expectedNorm)
  const i = splitEq(inputNorm)
  const known = varsOf(e)
  const tol = spec.tol
  const prep = (n: Node | null): Node | null => (n && spec.constant ? substituteVar(n, 'C', 0) : n)
  if (e.length === 2) {
    if (i.length !== 2) return false
    const [l1, r1, l2, r2] = [parse(i[0], known), parse(i[1], known), parse(e[0], known), parse(e[1], known)]
    if (!l1 || !r1 || !l2 || !r2) return false
    return equationsEquivalent(l1, r1, l2, r2)
  }
  if (e.length !== 1) return false
  const target = parse(e[0], known)
  if (!target) return false
  const accepts = (n: Node | null) => {
    const m = prep(n)
    if (!m || !equivalent(m, target, { tol })) return false
    return !spec.factored || isProductShape(m)
  }
  if (i.length === 1) return accepts(parse(i[0], known))
  if (i.length === 2) {
    // "F = ma" / "ma = F": one side must match the expected expression. The other side may be a label
    // (a bare symbol, f(x), dy/dx) or may match too; an unrelated expression ("a(b+c) = ab + c") is wrong.
    const [ln, rn] = [parse(i[0], known), parse(i[1], known)]
    const lm = accepts(ln)
    const rm = accepts(rn)
    if (lm && rm) return true
    const isLabel = (txt: string, n: Node | null) =>
      !!n && (n.t === 'var' || n.t === 'const' || /^[A-Za-z][A-Za-z0-9_]*\([A-Za-z0-9_, ]*\)$/.test(txt) || /^\(?(d|Delta_?)\w*\)?\/\(?(d|Delta_?)\w+\)?$/.test(txt.replace(/\s+/g, '')))
    if (rm && isLabel(i[0], ln)) return true
    if (lm && isLabel(i[1], rn)) return true
    return false
  }
  return false
}

// ---------------------------------------------------------------------------------------------
// Numeric answers
// ---------------------------------------------------------------------------------------------

export interface ParsedNumber {
  value: number
  unitText: string
  /** text of the number part (for fraction simplification checks) */
  numText: string
}

function evalConst(s: string, forced: string[] = []): number | null {
  const n = safeParse(s, [], forced)
  if (!n) return null
  if (variablesOf(n).size) return null
  try {
    const v = evaluate(n)
    return Number.isFinite(v) ? v : null
  } catch {
    return null
  }
}

/** Replace \mathrm{...} / \text{...} by their content, honouring nested braces. */
function unwrapText(s: string): string {
  const re = /\\(?:mathrm|text|textrm|mathit)\s*\{/
  for (let guard = 0; guard < 20; guard++) {
    const m = re.exec(s)
    if (!m) break
    let depth = 1
    let i = m.index + m[0].length
    while (i < s.length && depth > 0) {
      if (s[i] === '{') depth++
      else if (s[i] === '}') depth--
      i++
    }
    const inner = s.slice(m.index + m[0].length, depth === 0 ? i - 1 : i)
    s = s.slice(0, m.index) + inner + s.slice(i)
  }
  return s
}

export function parseNumeric(input: string): ParsedNumber | null {
  // a degree sign / "deg" is a unit here (45°), not the multiplier used inside expressions
  // units written with LaTeX / Greek letters (\mathrm{\mu J}, Ω, µF) must survive normalizeInput untouched
  const pre = unwrapText(input)
    .replace(/\\(?:,|;|:|!| |quad|qquad)/g, ' ')
    .replace(/\^\{\s*([^{}]*?)\s*\}/g, '^$1')
    .replace(/\\Omega|Ω|Ω/g, 'ohm')
    .replace(/(\d|\s|^)\s*(?:\\mu|µ|μ)\s*(?=[A-Za-z])/g, '$1 u')
  const s = normalizeInput(pre.replace(/\^?\{?\\circ\}?/g, ' deg ').replace(/°/g, ' deg '))
  if (!s) return null
  const whole = evalConst(s, ['deg'])
  if (whole !== null) return { value: whole, unitText: '', numText: s }
  for (let i = 1; i < s.length; i++) {
    const prefix = s.slice(0, i).trim()
    const suffix = s.slice(i).trim()
    if (!prefix || !suffix) continue
    if (!/^[A-Za-zµμΩÅ°%/(]/.test(suffix)) continue
    const v = evalConst(prefix, ['deg'])
    if (v === null) continue
    if (!parseUnit(suffix)) continue
    return { value: v, unitText: suffix, numText: prefix }
  }
  return null
}

export function defaultTolerance(value: number | undefined, arithmetic = false): number {
  if (value === undefined) return 0.01
  if (Number.isInteger(value) && Math.abs(value) < 1e15) return 1e-9
  return arithmetic ? 5e-4 : 0.01
}

function numberMatches(user: number, expected: number, spec: CheckSpec): boolean {
  const rel = spec.tol ?? defaultTolerance(expected)
  const abs = spec.abs ?? 0
  const diff = Math.abs(user - expected)
  return diff <= Math.max(abs, rel * Math.abs(expected), expected === 0 ? 1e-12 : 1e-12 * Math.abs(expected))
}

function checkNumber(card: CheckableCard, input: string, opts: CheckOptions): CheckResult {
  const spec = card.check
  const parsed = parseNumeric(input)
  if (!parsed) return { correct: false, status: 'unparsed', message: 'Enter a number (fractions, decimals and 3×10^8 are fine).' }

  if (spec.simplified) {
    const fm = /^\s*([+-]?\d+)\s*\/\s*(\d+)\s*$/.exec(parsed.numText)
    if (fm && gcd(Number(fm[1]), Number(fm[2])) > 1) {
      return { correct: false, status: 'not-simplified', message: 'Correct value, but the fraction can be simplified further.' }
    }
  }

  // expected candidates: spec.value plus numeric alternates in `accept`
  const expectedUnit = spec.unit
  const targets: Array<{ value: number; unit?: string }> = []
  if (spec.value !== undefined) targets.push({ value: spec.value, unit: expectedUnit })
  for (const a of card.accept) {
    const p = parseNumeric(answerToMachine(a))
    if (p) targets.push({ value: p.value, unit: p.unitText || expectedUnit })
  }
  if (!targets.length) return { correct: false, status: 'incorrect' }

  let unitIssue: CheckResult | null = null
  for (const t of targets) {
    if (t.unit) {
      const eu = parseUnit(t.unit)
      if (parsed.unitText) {
        const uu = parseUnit(parsed.unitText)
        if (!uu || !eu) {
          if (numberMatches(parsed.value, t.value, spec) && !unitTextEqual(parsed.unitText, t.unit)) {
            unitIssue = { correct: false, status: 'unit-wrong', message: `Unrecognised unit "${parsed.unitText}" – expected ${t.unit}.` }
            continue
          }
          if (numberMatches(parsed.value, t.value, spec)) return { correct: true, status: 'correct' }
          continue
        }
        if (!sameDims(uu, eu)) {
          if (numberMatches(parsed.value, t.value, spec)) {
            unitIssue = { correct: false, status: 'unit-wrong', message: `Right number, but the unit is wrong – expected ${t.unit}.` }
          }
          continue
        }
        if (numberMatches(toSI(parsed.value, uu), toSI(t.value, eu), spec)) return { correct: true, status: 'correct' }
      } else if (numberMatches(parsed.value, t.value, spec)) {
        if (opts.strictUnits || spec.unitRequired) {
          unitIssue = { correct: false, status: 'unit-missing', message: `Value is right – include the unit (${t.unit}).` }
        } else {
          return { correct: true, status: 'correct', message: `Unit omitted (expected ${t.unit}).` }
        }
      }
    } else if (numberMatches(parsed.value, t.value, spec)) {
      return { correct: true, status: 'correct' }
    }
  }
  return unitIssue ?? { correct: false, status: 'incorrect' }
}

// ---------------------------------------------------------------------------------------------
// Lists, tuples and matrices
// ---------------------------------------------------------------------------------------------

function stripOuter(s: string): string {
  let t = s.trim()
  for (;;) {
    const m = /^[([{<]\s*([\s\S]*?)\s*[)\]}>]$/.exec(t)
    if (!m) return t
    // only strip when the brackets really wrap the whole string
    let depth = 0
    let wraps = true
    for (let i = 0; i < t.length - 1; i++) {
      if ('([{<'.includes(t[i])) depth++
      else if (')]}>'.includes(t[i])) depth--
      if (depth === 0) {
        wraps = false
        break
      }
    }
    if (!wraps) return t
    t = m[1]
  }
}

function topLevelSplit(s: string, sep: RegExp): string[] {
  const parts: string[] = []
  let depth = 0
  let cur = ''
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if ('([{'.includes(c)) depth++
    else if (')]}'.includes(c)) depth--
    if (depth === 0) {
      const m = sep.exec(s.slice(i))
      if (m && m.index === 0 && m[0].length) {
        parts.push(cur)
        cur = ''
        i += m[0].length - 1
        continue
      }
    }
    cur += c
  }
  parts.push(cur)
  return parts.map((p) => p.trim()).filter((p) => p.length)
}

/** Split a list-like answer into items; `n` (expected count) disambiguates decimal commas. */
export function splitItems(raw: string, n: number): string[] {
  let s = raw.replace(/\\left|\\right/g, '').replace(/\$/g, '').trim()
  s = stripOuter(s.replace(/\\langle/g, '(').replace(/\\rangle/g, ')').replace(/\\\{/g, '{').replace(/\\\}/g, '}'))
  const strip = (items: string[]) => items.map((x) => x.replace(/^[A-Za-z]\w*(?:_\{?\w+\}?)?\s*=\s*/, '').trim())
  const cands: string[][] = []
  if (/[;\n]/.test(s) || /\\\\/.test(s)) cands.push(topLevelSplit(s.replace(/\\\\/g, ';').replace(/\n/g, ';'), /^;/))
  const andOr = topLevelSplit(s, /^(?:,\s*(?:and|or)\s+|\s+(?:and|or)\s+|\s*&\s*|\s*:\s*|\s*,\s+|,(?=\s*[-+]?\s*[\d(√a-zA-Z\\]))/i)
  cands.push(andOr)
  // decimal comma interpretation: treat digit,digit as a decimal point first
  const dec = s.replace(/(\d),(\d)/g, '$1.$2')
  cands.push(topLevelSplit(dec, /^(?:\s*(?:,|;)\s*|\s+(?:and|or)\s+|\s*&\s*)/i))
  if (!/[,;]/.test(s)) cands.push(topLevelSplit(s, /^\s+/))
  for (const c of cands) if (c.length === n) return strip(c)
  return strip(cands[0])
}

function itemsMatch(user: string[], expected: string[], spec: CheckSpec, ordered: boolean): boolean {
  if (user.length !== expected.length) return false
  const un = user.map((x) => normalizeInput(x))
  const en = expected.map((x) => normalizeInput(x))
  if (ordered) return en.every((e, i) => matchExpr(un[i], e, spec))
  const used = new Set<number>()
  for (const e of en) {
    let found = -1
    for (let j = 0; j < un.length; j++) {
      if (!used.has(j) && matchExpr(un[j], e, spec)) {
        found = j
        break
      }
    }
    if (found < 0) return false
    used.add(found)
  }
  return true
}

function parseMatrix(raw: string): string[][] | null {
  let s = raw.replace(/\$/g, '').trim()
  s = s.replace(/\\begin\{[a-zA-Z*]+\}|\\end\{[a-zA-Z*]+\}/g, '').replace(/&/g, ',').replace(/\\\\/g, ';').replace(/\n+/g, ';')
  s = s.replace(/\\left|\\right/g, '')
  let rows: string[] = []
  if (s.includes(';')) {
    rows = s.split(';').map((r) => stripOuter(r.trim())).filter(Boolean)
  } else if (/^[([]\s*[([]/.test(s)) {
    const inner = stripOuter(s)
    rows = topLevelSplit(inner, /^\s*,\s*/).map((r) => stripOuter(r))
  } else {
    rows = [stripOuter(s)]
  }
  if (!rows.length) return null
  return rows.map((r) => r.split(/\s*,\s*|\s+/).filter(Boolean))
}

function checkSequence(card: CheckableCard, input: string): CheckResult {
  const spec = card.check
  const expectedRaw = spec.expected ?? answerToMachine(card.answer)
  if (spec.mode === 'mat') {
    const exp = parseMatrix(expectedRaw)
    const got = parseMatrix(input)
    if (!exp || !got) return { correct: false, status: 'unparsed' }
    if (exp.length !== got.length || exp.some((r, i) => r.length !== got[i].length)) {
      return { correct: false, status: 'incorrect', message: 'Check the matrix dimensions.' }
    }
    const ok = exp.every((r, i) => r.every((e, j) => matchExpr(normalizeInput(got[i][j]), normalizeInput(e), spec)))
    return { correct: ok, status: ok ? 'correct' : 'incorrect' }
  }
  const expItems = splitItems(expectedRaw, 0).length
    ? splitItems(expectedRaw, splitItems(expectedRaw, 0).length)
    : []
  const got = splitItems(input, expItems.length)
  const ordered = spec.mode === 'tuple' || !!spec.ordered
  const ok = itemsMatch(got, expItems, spec, ordered)
  return { correct: ok, status: ok ? 'correct' : 'incorrect' }
}

// ---------------------------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------------------------

export function checkAnswer(card: CheckableCard, input: string, opts: CheckOptions = {}): CheckResult {
  if (!input || !input.trim()) return { correct: false, status: 'empty' }
  const spec = card.check
  const candidates = [card.answer, ...card.accept]
  const key = textKey(input)

  try {
    switch (spec.mode) {
      case 'num': {
        return checkNumber(card, input, opts)
      }
      case 'expr': {
        const inputNorm = normalizeInput(input)
        const expecteds = [spec.expected ?? answerToMachine(card.answer), ...card.accept.map(answerToMachine)]
        if (expecteds.some((e) => matchExpr(inputNorm, e, spec))) return { correct: true, status: 'correct' }
        if (candidates.some((c) => textKey(c) === key)) return { correct: true, status: 'correct' }
        return { correct: false, status: safeParse(splitEq(inputNorm).slice(-1)[0] ?? '', [], spec.vars ?? []) ? 'incorrect' : 'unparsed' }
      }
      case 'list':
      case 'tuple':
      case 'mat': {
        if (candidates.some((c) => textKey(c) === key)) return { correct: true, status: 'correct' }
        return checkSequence(card, input)
      }
      case 'kw': {
        if (candidates.some((c) => textKey(c) === key)) return { correct: true, status: 'correct' }
        const text = ' ' + normalizeInput(input).toLowerCase().replace(/[^a-z0-9%^+\-*/=.\s]/g, ' ').replace(/\s+/g, ' ') + ' '
        const groups = spec.keywords ?? []
        const ok =
          groups.length > 0 &&
          groups.every((g) => g.some((w) => text.includes(w.toLowerCase().replace(/\s+/g, ' ').trim())))
        return { correct: ok, status: ok ? 'correct' : 'incorrect' }
      }
      default: {
        // free text
        if (candidates.some((c) => textKey(c) === key)) return { correct: true, status: 'correct' }
        // formula-like answers: compare as expressions
        const inNorm = normalizeInput(input)
        for (const c of candidates) {
          const cn = answerToMachine(c)
          if (/[=^/]|\d/.test(cn) && !/[a-z]{4,}/i.test(cn.replace(/theta|alpha|beta|gamma|delta|lambda|omega|sigma|sin|cos|tan|sqrt|pi/gi, '')) && matchExpr(inNorm, cn, spec)) {
            return { correct: true, status: 'correct' }
          }
        }
        // numeric fallback (text card whose answer is a plain number)
        for (const c of candidates) {
          const pa = parseNumeric(answerToMachine(c))
          const pi = parseNumeric(input)
          if (pa && pi && !pa.unitText && !pi.unitText && numberMatches(pi.value, pa.value, { ...spec, tol: spec.tol ?? 1e-9 })) {
            return { correct: true, status: 'correct' }
          }
        }
        // typo tolerance on longer answers
        if (key.length >= 5) {
          for (const c of candidates) {
            const ck = textKey(c)
            if (ck.length >= 5 && lev(key, ck, Math.max(1, Math.floor(ck.length / 7))) <= Math.max(1, Math.floor(ck.length / 7))) {
              return { correct: true, status: 'typo', message: 'Counted correct – small spelling difference.' }
            }
          }
        }
        return { correct: false, status: 'incorrect' }
      }
    }
  } catch (err) {
    if (err instanceof ParseError) return { correct: false, status: 'unparsed', message: err.message }
    return { correct: false, status: 'incorrect' }
  }
}

export { normalizeUnitText }
