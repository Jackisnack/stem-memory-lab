/**
 * A small, dependency-free mathematical expression engine used for answer checking.
 *
 * - `normalizeInput` turns LaTeX / unicode / "calculator" style input into a plain ASCII form.
 * - `parseExpr` builds an AST (supports implicit multiplication, `sin 2x`, `sin^2 x`, |x|, n!).
 * - `evaluate` evaluates an AST with a variable scope.
 * - `equivalent` decides whether two expressions are mathematically equal by sampling.
 * - `toLatex` renders an AST so the UI can show how an answer was understood.
 */
import { Rng } from './util'

export type Node =
  | { t: 'num'; v: number }
  | { t: 'var'; name: string }
  | { t: 'const'; name: string }
  | { t: 'neg'; e: Node }
  | { t: 'bin'; op: '+' | '-' | '*' | '/' | '^'; l: Node; r: Node }
  | { t: 'fn'; name: string; args: Node[] }
  | { t: 'fact'; e: Node }

export class ParseError extends Error {}

// ---------------------------------------------------------------------------------------------
// Normalisation
// ---------------------------------------------------------------------------------------------

const GREEK: Record<string, string> = {
  α: 'alpha', β: 'beta', γ: 'gamma', δ: 'delta', ε: 'epsilon', ζ: 'zeta', η: 'eta', θ: 'theta',
  ι: 'iota', κ: 'kappa', λ: 'lambda', μ: 'mu', ν: 'nu', ξ: 'xi', ρ: 'rho', σ: 'sigma', τ: 'tau',
  φ: 'phi', χ: 'chi', ψ: 'psi', ω: 'omega', Δ: 'Delta', Ω: 'Omega', Σ: 'Sigma', Φ: 'Phi',
  Γ: 'Gamma', Λ: 'Lambda', Θ: 'Theta', Ψ: 'Psi', π: 'pi', ϕ: 'phi', ϑ: 'theta', ϵ: 'epsilon',
}
const GREEK_WORDS = new Set([
  'alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta', 'eta', 'theta', 'iota', 'kappa', 'lambda',
  'mu', 'nu', 'xi', 'rho', 'sigma', 'tau', 'phi', 'chi', 'psi', 'omega', 'Delta', 'Omega', 'Sigma',
  'Phi', 'Gamma', 'Lambda', 'Theta', 'Psi',
])
const LATEX_GREEK: Record<string, string> = {
  '\\varepsilon': 'epsilon', '\\vartheta': 'theta', '\\varphi': 'phi', '\\varrho': 'rho',
  '\\varsigma': 'sigma',
}
for (const w of GREEK_WORDS) LATEX_GREEK['\\' + w] = w

const SUPER: Record<string, string> = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '⁺': '+', '⁻': '-',
}
const SUB: Record<string, string> = {
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
}

/** Find the end of a balanced {...} group starting at `i` (which must point at `{`). */
function matchBrace(s: string, i: number): number {
  let depth = 0
  for (let j = i; j < s.length; j++) {
    if (s[j] === '{') depth++
    else if (s[j] === '}') {
      depth--
      if (depth === 0) return j
    }
  }
  return -1
}

/** Read a LaTeX argument: either a {group} or a single token; returns [content, nextIndex]. */
function readArg(s: string, i: number): [string, number] {
  while (s[i] === ' ') i++
  if (s[i] === '{') {
    const e = matchBrace(s, i)
    if (e < 0) throw new ParseError('Unbalanced braces')
    return [s.slice(i + 1, e), e + 1]
  }
  if (s[i] === '\\') {
    const m = /^\\[A-Za-z]+/.exec(s.slice(i))
    if (m) return [m[0], i + m[0].length]
  }
  return [s[i] ?? '', i + 1]
}

function convertLatex(s: string): string {
  let out = ''
  let i = 0
  while (i < s.length) {
    const ch = s[i]
    if (ch !== '\\') {
      out += ch
      i++
      continue
    }
    const m = /^\\([A-Za-z]+|.)/.exec(s.slice(i))
    if (!m) {
      i++
      continue
    }
    const cmd = '\\' + m[1]
    i += m[0].length
    switch (cmd) {
      case '\\frac':
      case '\\dfrac':
      case '\\tfrac': {
        const [a, ia] = readArg(s, i)
        const [b, ib] = readArg(s, ia)
        i = ib
        out += `((${convertLatex(a)})/(${convertLatex(b)}))`
        break
      }
      case '\\sqrt': {
        let n: string | null = null
        if (s[i] === '[') {
          const e = s.indexOf(']', i)
          n = s.slice(i + 1, e)
          i = e + 1
        }
        const [a, ia] = readArg(s, i)
        i = ia
        out += n ? `nroot(${convertLatex(a)} , ${n})` : `sqrt(${convertLatex(a)})`
        break
      }
      case '\\text':
      case '\\mathrm':
      case '\\textrm':
      case '\\mathbf':
      case '\\boldsymbol':
      case '\\mathit':
      case '\\operatorname':
      case '\\vec':
      case '\\overrightarrow':
      case '\\hat':
      case '\\bar': {
        const [a, ia] = readArg(s, i)
        i = ia
        out += convertLatex(a)
        break
      }
      case '\\left':
      case '\\right':
      case '\\,':
      case '\\;':
      case '\\!':
      case '\\:':
      case '\\ ':
      case '\\quad':
      case '\\qquad':
      case '\\displaystyle':
      case '\\limits':
        break
      case '\\cdot':
      case '\\times':
      case '\\ast':
      case '\\bullet':
        out += '*'
        break
      case '\\div':
        out += '/'
        break
      case '\\pm':
        out += '+-'
        break
      case '\\le':
      case '\\leq':
      case '\\leqslant':
        out += '<='
        break
      case '\\ge':
      case '\\geq':
      case '\\geqslant':
        out += '>='
        break
      case '\\lt':
        out += '<'
        break
      case '\\gt':
        out += '>'
        break
      case '\\circ':
      case '\\degree':
        out += '*deg'
        break
      case '\\infty':
        out += 'inf'
        break
      case '\\%':
        out += '%'
        break
      case '\\{':
        out += '('
        break
      case '\\}':
        out += ')'
        break
      case '\\langle':
        out += '('
        break
      case '\\rangle':
        out += ')'
        break
      case '\\lvert':
      case '\\rvert':
      case '\\vert':
      case '|':
        out += '|'
        break
      case '\\\\':
        out += ';'
        break
      case '\\&':
        out += ' '
        break
      default: {
        if (LATEX_GREEK[cmd]) out += LATEX_GREEK[cmd]
        else if (cmd === '\\pi') out += 'pi'
        else if (/^\\[A-Za-z]+$/.test(cmd)) out += cmd.slice(1) // \sin \cos \ln \log \exp ...
        // unknown punctuation commands are dropped
      }
    }
  }
  return out
}

export interface NormalizeOptions {
  /** treat "1,5" as 1.5 */
  decimalComma?: boolean
}

/** f' -> f_p, f'' -> f_pp : derivative names are treated as independent symbols. */
export function primeNames(raw: string): string {
  let s = raw.replace(/\^\s*\{?\s*\\prime\s*\}?/g, "'").replace(/[′’]/g, "'")
  s = s.replace(/([A-Za-z])''/g, '$1_pp ').replace(/([A-Za-z])'/g, '$1_p ')
  return s
}

export function normalizeInput(raw: string, opts: NormalizeOptions = {}): string {
  let s = raw.trim()
  s = s.replace(/\$/g, '')
  // primes: f' -> f_p, f'' -> f_pp (derivative names are treated as independent symbols)
  s = primeNames(s)
  if (s.includes('\\')) s = convertLatex(s)
  // subscripts / superscripts in unicode
  s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g, (m) => `^(${[...m].map((c) => SUPER[c]).join('')})`)
  s = s.replace(/[₀-₉]+/g, (m) => `_${[...m].map((c) => SUB[c]).join('')}`)
  s = s
    .replace(/[×·⋅∙∗]/g, '*')
    .replace(/[−–—‐-‒]/g, '-')
    .replace(/÷/g, '/')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/√/g, 'sqrt ')
    .replace(/∛/g, 'cbrt ')
    .replace(/∞/g, 'inf')
    .replace(/°/g, '*deg')
    .replace(/\*\*/g, '^')
  s = s.replace(/[α-ωΑ-Ωϕϑϵ]/g, (c) => GREEK[c] ?? c)
  // braces / brackets -> parentheses
  s = s.replace(/[{[]/g, '(').replace(/[}\]]/g, ')')
  // "x" or "X" used as a multiplication sign between numbers: 3 x 10^8
  s = s.replace(/(\d)\s*[xX]\s*(?=10\s*\^)/g, '$1*')
  // subscripts written with braces after underscore were turned into parens: v_(0) -> v_0
  s = s.replace(/_\(([A-Za-z0-9]+)\)/g, '_$1')
  if (opts.decimalComma !== false) s = s.replace(/(\d),(\d)(?!\d{3}(?!\d))/g, '$1.$2')
  s = s.replace(/(\d)\s*%/g, '$1*0.01')
  return s.replace(/\s+/g, ' ').trim()
}

// ---------------------------------------------------------------------------------------------
// Tokenizer
// ---------------------------------------------------------------------------------------------

type Tok =
  | { k: 'num'; v: number }
  | { k: 'id'; name: string }
  | { k: 'fn'; name: string }
  | { k: 'op'; v: string }

const FUNCS = new Set([
  'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'asin', 'acos', 'atan', 'arcsin', 'arccos', 'arctan',
  'sinh', 'cosh', 'tanh', 'ln', 'log', 'lg', 'exp', 'sqrt', 'cbrt', 'abs', 'nroot', 'sgn', 'floor',
  'ceil', 'gcd', 'min', 'max',
])
const CONSTS = new Set(['pi', 'e', 'deg', 'inf'])
const TRIG = new Set(['sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'sinh', 'cosh', 'tanh'])

export interface ParseOptions {
  /** extra variable names the tokenizer should recognise as single symbols (e.g. "E_k") */
  knownVars?: string[]
  /** names forced to be variables instead of constants (e.g. "e") */
  varsOverride?: string[]
}

function tokenize(s: string, opts: ParseOptions): Tok[] {
  const toks: Tok[] = []
  const aliases = new Map<string, string>()
  for (const v of opts.knownVars ?? []) {
    aliases.set(v, v)
    if (v.includes('_')) aliases.set(v.replace('_', ''), v)
  }
  const aliasList = [...aliases.keys()].sort((a, b) => b.length - a.length)
  const forcedVars = new Set(opts.varsOverride ?? [])
  let i = 0
  while (i < s.length) {
    const c = s[i]
    if (c === ' ') {
      i++
      continue
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(s[i + 1] ?? ''))) {
      const m = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(s.slice(i))!
      toks.push({ k: 'num', v: parseFloat(m[0]) })
      i += m[0].length
      continue
    }
    if (/[A-Za-z]/.test(c)) {
      // identifier run (letters/digits, optional _subscript) - split into symbols below
      const m = /^[A-Za-z][A-Za-z0-9]*(?:_[A-Za-z0-9]+)?/.exec(s.slice(i))![0]
      let rest = m
      const takeSubscript = (name: string): string => {
        const sm = /^_(\d+|[A-Za-z]+)/.exec(rest)
        if (!sm) return name
        rest = rest.slice(sm[0].length)
        return `${name}_${sm[1]}`
      }
      while (rest.length) {
        // 0. numbers inside the run, e.g. the 2 in "x2"
        const nm = /^(\d+\.?\d*)/.exec(rest)
        if (nm) {
          toks.push({ k: 'num', v: parseFloat(nm[1]) })
          rest = rest.slice(nm[1].length)
          continue
        }
        // 1. known variable aliases (longest first)
        const alias = aliasList.find((a) => rest.startsWith(a))
        // a longer function name wins over a shorter variable ("cos" must not become c·o·s when c is a variable)
        let fnLen = 0
        for (const w of FUNCS) if (rest.startsWith(w) && w.length > fnLen) fnLen = w.length
        if (alias && alias.length >= fnLen) {
          toks.push({ k: 'id', name: aliases.get(alias)! })
          rest = rest.slice(alias.length)
          continue
        }
        // 2. log_<base>
        const lg = /^log_(\d+)/.exec(rest)
        if (lg) {
          toks.push({ k: 'fn', name: `log_${lg[1]}` })
          rest = rest.slice(lg[0].length)
          continue
        }
        // 3. longest function / greek / constant prefix
        let best = ''
        for (const w of [...FUNCS, ...GREEK_WORDS, ...CONSTS]) {
          if (rest.startsWith(w) && w.length > best.length) best = w
        }
        if (best) {
          rest = rest.slice(best.length)
          if (FUNCS.has(best)) toks.push({ k: 'fn', name: best })
          else toks.push({ k: 'id', name: forcedVars.has(best) || !CONSTS.has(best) ? takeSubscript(best) : best })
          continue
        }
        const ch = rest[0]
        rest = rest.slice(1)
        toks.push({ k: 'id', name: takeSubscript(ch) })
      }
      i += m.length
      continue
    }
    if ('+-*/^()|,!=;<>'.includes(c)) {
      toks.push({ k: 'op', v: c })
      i++
      continue
    }
    throw new ParseError(`Unexpected character "${c}"`)
  }
  return toks
}

// ---------------------------------------------------------------------------------------------
// Parser
// ---------------------------------------------------------------------------------------------

const INVERSE_TRIG: Record<string, string> = { sin: 'asin', cos: 'acos', tan: 'atan' }
const CANON_FN: Record<string, string> = { arcsin: 'asin', arccos: 'acos', arctan: 'atan', lg: 'log' }

class Parser {
  pos = 0
  absDepth = 0
  constructor(
    private toks: Tok[],
    private forcedVars: Set<string>,
  ) {}
  peek(o = 0): Tok | undefined {
    return this.toks[this.pos + o]
  }
  isOp(v: string, o = 0) {
    const t = this.peek(o)
    return !!t && t.k === 'op' && t.v === v
  }
  eat(v: string) {
    if (!this.isOp(v)) throw new ParseError(`Expected "${v}"`)
    this.pos++
  }
  done() {
    return this.pos >= this.toks.length
  }

  parseAll(): Node {
    const n = this.expr()
    if (!this.done()) throw new ParseError('Unexpected trailing input')
    return n
  }

  expr(): Node {
    let l = this.term()
    for (;;) {
      if (this.isOp('+')) {
        this.pos++
        l = { t: 'bin', op: '+', l, r: this.term() }
      } else if (this.isOp('-')) {
        this.pos++
        l = { t: 'bin', op: '-', l, r: this.term() }
      } else return l
    }
  }

  startsFactor(): boolean {
    const t = this.peek()
    if (!t) return false
    if (t.k === 'num' || t.k === 'id' || t.k === 'fn') return true
    if (t.k === 'op' && t.v === '(') return true
    if (t.k === 'op' && t.v === '|' && this.absDepth === 0) return true
    return false
  }

  term(): Node {
    let l = this.unary()
    for (;;) {
      if (this.isOp('*')) {
        this.pos++
        l = { t: 'bin', op: '*', l, r: this.unary() }
      } else if (this.isOp('/')) {
        this.pos++
        l = { t: 'bin', op: '/', l, r: this.unary() }
      } else if (this.startsFactor()) {
        l = { t: 'bin', op: '*', l, r: this.power() } // implicit multiplication
      } else return l
    }
  }

  unary(): Node {
    if (this.isOp('-')) {
      this.pos++
      return { t: 'neg', e: this.unary() }
    }
    if (this.isOp('+')) {
      this.pos++
      return this.unary()
    }
    return this.power()
  }

  power(): Node {
    const base = this.postfix()
    if (this.isOp('^')) {
      this.pos++
      return { t: 'bin', op: '^', l: base, r: this.exponent() }
    }
    return base
  }

  /** exponent: optional sign then a power-level atom (so x^2y is (x^2)*y) */
  exponent(): Node {
    if (this.isOp('-')) {
      this.pos++
      return { t: 'neg', e: this.exponent() }
    }
    if (this.isOp('+')) {
      this.pos++
      return this.exponent()
    }
    return this.power()
  }

  postfix(): Node {
    let n = this.atom()
    while (this.isOp('!')) {
      this.pos++
      n = { t: 'fact', e: n }
    }
    return n
  }

  atom(): Node {
    const t = this.peek()
    if (!t) throw new ParseError('Unexpected end of input')
    if (t.k === 'num') {
      this.pos++
      return { t: 'num', v: t.v }
    }
    if (t.k === 'id') {
      this.pos++
      if (CONSTS.has(t.name) && !this.forcedVars.has(t.name)) return { t: 'const', name: t.name }
      return { t: 'var', name: t.name }
    }
    if (t.k === 'fn') {
      this.pos++
      let name = CANON_FN[t.name] ?? t.name
      let exponent: Node | null = null
      if (this.isOp('^')) {
        this.pos++
        exponent = this.exponent()
        if (
          TRIG.has(name) &&
          INVERSE_TRIG[name] &&
          ((exponent.t === 'neg' && exponent.e.t === 'num' && exponent.e.v === 1) ||
            (exponent.t === 'num' && exponent.v === -1))
        ) {
          name = INVERSE_TRIG[name]
          exponent = null
        }
      }
      const args = this.fnArgs(name)
      let node: Node = { t: 'fn', name, args }
      if (exponent) node = { t: 'bin', op: '^', l: node, r: exponent }
      return node
    }
    if (t.k === 'op' && t.v === '(') {
      this.pos++
      const save = this.absDepth
      this.absDepth = 0
      const e = this.expr()
      this.absDepth = save
      this.eat(')')
      return e
    }
    if (t.k === 'op' && t.v === '|') {
      this.pos++
      this.absDepth++
      const e = this.expr()
      this.absDepth--
      this.eat('|')
      return { t: 'fn', name: 'abs', args: [e] }
    }
    throw new ParseError('Unexpected token')
  }

  fnArgs(name: string): Node[] {
    if (this.isOp('(')) {
      this.pos++
      const save = this.absDepth
      this.absDepth = 0
      const args: Node[] = [this.expr()]
      while (this.isOp(',')) {
        this.pos++
        args.push(this.expr())
      }
      this.absDepth = save
      this.eat(')')
      return args
    }
    // un-parenthesised argument: a "tight" product of power-level factors, no functions.
    let neg = false
    if (this.isOp('-')) {
      this.pos++
      neg = true
    }
    const first = this.tightFactor(name)
    let node = first
    while (this.startsTight()) {
      node = { t: 'bin', op: '*', l: node, r: this.tightFactor(name) }
    }
    return [neg ? { t: 'neg', e: node } : node]
  }

  startsTight(): boolean {
    const t = this.peek()
    return !!t && (t.k === 'num' || t.k === 'id' || (t.k === 'op' && t.v === '('))
  }

  tightFactor(fname: string): Node {
    if (!this.peek()) throw new ParseError(`Missing argument for ${fname}`)
    return this.power()
  }
}

export function parseExpr(input: string, opts: ParseOptions = {}): Node {
  const s = normalizeInput(input)
  if (!s) throw new ParseError('Empty expression')
  const toks = tokenize(s, opts)
  return new Parser(toks, new Set(opts.varsOverride ?? [])).parseAll()
}

/** Parse the already-normalised string (skips normalizeInput). */
export function parseNormalized(s: string, opts: ParseOptions = {}): Node {
  if (!s) throw new ParseError('Empty expression')
  const toks = tokenize(s, opts)
  return new Parser(toks, new Set(opts.varsOverride ?? [])).parseAll()
}

// ---------------------------------------------------------------------------------------------
// Evaluation
// ---------------------------------------------------------------------------------------------

export type Scope = Record<string, number>

function factorial(n: number): number {
  if (n < 0 || !Number.isFinite(n)) return NaN
  if (Number.isInteger(n)) {
    if (n > 170) return Infinity
    let r = 1
    for (let i = 2; i <= n; i++) r *= i
    return r
  }
  return NaN
}

function callFn(name: string, a: number[]): number {
  const x = a[0]
  switch (name) {
    case 'sin': return Math.sin(x)
    case 'cos': return Math.cos(x)
    case 'tan': return Math.tan(x)
    case 'cot': return 1 / Math.tan(x)
    case 'sec': return 1 / Math.cos(x)
    case 'csc': return 1 / Math.sin(x)
    case 'asin': return Math.asin(x)
    case 'acos': return Math.acos(x)
    case 'atan': return Math.atan(x)
    case 'sinh': return Math.sinh(x)
    case 'cosh': return Math.cosh(x)
    case 'tanh': return Math.tanh(x)
    case 'ln': return Math.log(x)
    case 'log': return a.length > 1 ? Math.log(a[1]) / Math.log(x) : Math.log10(x)
    case 'exp': return Math.exp(x)
    case 'sqrt': return Math.sqrt(x)
    case 'cbrt': return Math.cbrt(x)
    case 'abs': return Math.abs(x)
    case 'sgn': return Math.sign(x)
    case 'floor': return Math.floor(x)
    case 'ceil': return Math.ceil(x)
    case 'min': return Math.min(...a)
    case 'max': return Math.max(...a)
    case 'nroot': {
      const n = a[1]
      if (x < 0 && Number.isInteger(n) && n % 2 === 1) return -Math.pow(-x, 1 / n)
      return Math.pow(x, 1 / n)
    }
    default: {
      const lb = /^log_(\d+)$/.exec(name)
      if (lb) return Math.log(x) / Math.log(Number(lb[1]))
      throw new ParseError(`Unknown function ${name}`)
    }
  }
}

function realPow(l: number, r: number): number {
  if (l >= 0 || Number.isInteger(r)) return Math.pow(l, r)
  for (let q = 1; q <= 9; q++) {
    const p = r * q
    if (Math.abs(p - Math.round(p)) < 1e-12) {
      if (q % 2 === 0) return NaN
      return (Math.round(p) % 2 === 0 ? 1 : -1) * Math.pow(-l, r)
    }
  }
  return NaN
}

export function evaluate(n: Node, scope: Scope = {}): number {
  switch (n.t) {
    case 'num': return n.v
    case 'const':
      if (n.name === 'pi') return Math.PI
      if (n.name === 'e') return Math.E
      if (n.name === 'deg') return Math.PI / 180
      if (n.name === 'inf') return Infinity
      return NaN
    case 'var': {
      const v = scope[n.name]
      if (v === undefined) throw new ParseError(`Unknown variable ${n.name}`)
      return v
    }
    case 'neg': return -evaluate(n.e, scope)
    case 'fact': return factorial(evaluate(n.e, scope))
    case 'fn': return callFn(n.name, n.args.map((x) => evaluate(x, scope)))
    case 'bin': {
      const l = evaluate(n.l, scope)
      const r = evaluate(n.r, scope)
      switch (n.op) {
        case '+': return l + r
        case '-': return l - r
        case '*': return l * r
        case '/': return l / r
        case '^': return realPow(l, r)
      }
    }
  }
}

export function variablesOf(n: Node, acc = new Set<string>()): Set<string> {
  switch (n.t) {
    case 'var': acc.add(n.name); break
    case 'neg': case 'fact': variablesOf(n.e, acc); break
    case 'fn': n.args.forEach((a) => variablesOf(a, acc)); break
    case 'bin': variablesOf(n.l, acc); variablesOf(n.r, acc); break
  }
  return acc
}

/** true when the node is only a (possibly negated) number literal */
export function isPlainNumber(n: Node): boolean {
  return n.t === 'num' || (n.t === 'neg' && isPlainNumber(n.e))
}

/** true for a pure integer/decimal/ratio of literals without constants or functions */
export function isLiteralArithmetic(n: Node): boolean {
  switch (n.t) {
    case 'num': return true
    case 'neg': return isLiteralArithmetic(n.e)
    case 'bin': return isLiteralArithmetic(n.l) && isLiteralArithmetic(n.r)
    default: return false
  }
}

// ---------------------------------------------------------------------------------------------
// Equivalence
// ---------------------------------------------------------------------------------------------

function sampleScopes(vars: string[], seed: string, count = 40): Scope[] {
  const rng = new Rng(seed + vars.join(','))
  const scopes: Scope[] = []
  for (let i = 0; i < count; i++) {
    const s: Scope = {}
    vars.forEach((v, j) => {
      // spread over (0.3, 2.7); every few samples use a negative-friendly or small value
      const base = 0.3 + rng.next() * 2.4
      s[v] = i % 5 === 4 && j % 2 === 0 ? -base * 0.8 : base
    })
    scopes.push(s)
  }
  return scopes
}

function close(a: number, b: number, rel: number, abs = 1e-9): boolean {
  if (a === b) return true
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false
  return Math.abs(a - b) <= Math.max(abs, rel * Math.max(Math.abs(a), Math.abs(b)))
}

export interface EquivOptions {
  /** relative tolerance used when the expressions contain no variables */
  tol?: number
}

/** Are two expressions equal as functions of their variables? */
export function equivalent(a: Node, b: Node, opts: EquivOptions = {}): boolean {
  const vars = [...new Set([...variablesOf(a), ...variablesOf(b)])].sort()
  try {
    if (vars.length === 0) {
      const va = evaluate(a)
      const vb = evaluate(b)
      let tol = opts.tol ?? 1e-9
      // a plain decimal typed for an exact expression (e.g. 0.866 for sqrt(3)/2)
      if (opts.tol === undefined && ((isPlainNumber(a) && !isLiteralArithmetic(b)) || (isPlainNumber(b) && !isLiteralArithmetic(a)))) tol = 6e-4
      return close(va, vb, tol)
    }
    const scopes = sampleScopes(vars, 'equiv')
    let valid = 0
    for (const sc of scopes) {
      const va = evaluate(a, sc)
      const vb = evaluate(b, sc)
      const aBad = !Number.isFinite(va)
      const bBad = !Number.isFinite(vb)
      if (aBad || bBad) continue // outside the common domain: not informative
      if (!close(va, vb, 1e-7, 1e-9)) return false
      valid++
    }
    return valid >= 3
  } catch {
    return false
  }
}

/** Equation equivalence: lhs1-rhs1 must be a non-zero constant multiple of lhs2-rhs2. */
export function equationsEquivalent(l1: Node, r1: Node, l2: Node, r2: Node): boolean {
  const vars = [...new Set([...variablesOf(l1), ...variablesOf(r1), ...variablesOf(l2), ...variablesOf(r2)])].sort()
  const scopes = sampleScopes(vars, 'eq', 40)
  let ratio: number | null = null
  let valid = 0
  try {
    for (const sc of scopes) {
      const d1 = evaluate(l1, sc) - evaluate(r1, sc)
      const d2 = evaluate(l2, sc) - evaluate(r2, sc)
      if (!Number.isFinite(d1) || !Number.isFinite(d2)) continue
      if (Math.abs(d2) < 1e-9) {
        if (Math.abs(d1) > 1e-7) return false
        continue
      }
      const q = d1 / d2
      if (ratio === null) ratio = q
      else if (!close(q, ratio, 1e-6, 1e-9)) return false
      valid++
    }
  } catch {
    return false
  }
  return valid >= 3 && ratio !== null && Math.abs(ratio) > 1e-12
}

// ---------------------------------------------------------------------------------------------
// LaTeX rendering of an AST (answer preview)
// ---------------------------------------------------------------------------------------------

const LATEX_FN: Record<string, string> = {
  sin: '\\sin', cos: '\\cos', tan: '\\tan', cot: '\\cot', sec: '\\sec', csc: '\\csc',
  asin: '\\arcsin', acos: '\\arccos', atan: '\\arctan', sinh: '\\sinh', cosh: '\\cosh', tanh: '\\tanh',
  ln: '\\ln', log: '\\log', exp: '\\exp',
}

function prec(n: Node): number {
  switch (n.t) {
    case 'bin':
      return n.op === '+' || n.op === '-' ? 1 : n.op === '*' || n.op === '/' ? 2 : 4
    case 'neg': return 1.5
    default: return 5
  }
}

export function toLatex(n: Node): string {
  const wrap = (c: Node, min: number) => (prec(c) < min ? `\\left(${toLatex(c)}\\right)` : toLatex(c))
  switch (n.t) {
    case 'num': {
      if (Number.isInteger(n.v) && Math.abs(n.v) < 1e15) return String(n.v)
      const s = String(n.v)
      return s.includes('e') ? s.replace(/e([+-]?\d+)/, '\\times 10^{$1}') : s
    }
    case 'const': return n.name === 'pi' ? '\\pi' : n.name === 'e' ? 'e' : n.name === 'deg' ? '^\\circ' : '\\infty'
    case 'var': {
      const [b, sub] = n.name.split('_')
      const base = GREEK_WORDS.has(b) ? `\\${b}` : b
      return sub ? `${base}_{${sub}}` : base
    }
    case 'neg': return `-${wrap(n.e, 2)}`
    case 'fact': return `${wrap(n.e, 5)}!`
    case 'fn': {
      if (n.name === 'sqrt') return `\\sqrt{${toLatex(n.args[0])}}`
      if (n.name === 'cbrt') return `\\sqrt[3]{${toLatex(n.args[0])}}`
      if (n.name === 'nroot') return `\\sqrt[${toLatex(n.args[1])}]{${toLatex(n.args[0])}}`
      if (n.name === 'abs') return `\\left|${toLatex(n.args[0])}\\right|`
      const lb = /^log_(\d+)$/.exec(n.name)
      const f = lb ? `\\log_{${lb[1]}}` : (LATEX_FN[n.name] ?? `\\operatorname{${n.name}}`)
      return `${f}\\left(${n.args.map(toLatex).join(', ')}\\right)`
    }
    case 'bin': {
      switch (n.op) {
        case '+': return `${toLatex(n.l)} + ${n.r.t === 'neg' ? `\\left(${toLatex(n.r)}\\right)` : toLatex(n.r)}`
        case '-': return `${toLatex(n.l)} - ${wrap(n.r, 2)}`
        case '/': return `\\frac{${toLatex(n.l)}}{${toLatex(n.r)}}`
        case '^': {
          const base = n.l.t === 'fn' && LATEX_FN[n.l.name] && TRIG.has(n.l.name)
            ? null
            : wrap(n.l, 5)
          if (base === null) {
            const f = n.l as Extract<Node, { t: 'fn' }>
            return `${LATEX_FN[f.name]}^{${toLatex(n.r)}}\\left(${f.args.map(toLatex).join(', ')}\\right)`
          }
          return `${base}^{${toLatex(n.r)}}`
        }
        case '*': {
          const left = wrap(n.l, 2)
          const right = wrap(n.r, 2)
          const numNum = (n.l.t === 'num' || (n.l.t === 'bin' && n.l.op === '^')) && n.r.t === 'num'
          return numNum ? `${left} \\cdot ${right}` : `${left}\\,${right}`
        }
      }
    }
  }
}

/** Parse & try to render an input as LaTeX for preview; returns null if it does not parse. */
export function previewLatex(input: string, opts: ParseOptions = {}): string | null {
  try {
    if (!input.trim()) return null
    const s = normalizeInput(input)
    // equation / list previews
    const parts = s.split('=')
    if (parts.length === 2 && parts[0] && parts[1]) {
      return `${toLatex(parseNormalized(parts[0].trim(), opts))} = ${toLatex(parseNormalized(parts[1].trim(), opts))}`
    }
    return toLatex(parseNormalized(s, opts))
  } catch {
    return null
  }
}

/** Evaluate a constant expression string (used for content `calc:` lines). */
export function calcExpression(src: string, scope: Scope = {}): number {
  const n = parseNormalized(normalizeInput(src, { decimalComma: false }), { knownVars: Object.keys(scope) })
  return evaluate(n, scope)
}


/** Replace a variable by a constant (used to drop the "+ C" of an antiderivative). */
export function substituteVar(n: Node, name: string, value: number): Node {
  switch (n.t) {
    case 'var': return n.name === name ? { t: 'num', v: value } : n
    case 'neg': return { t: 'neg', e: substituteVar(n.e, name, value) }
    case 'fact': return { t: 'fact', e: substituteVar(n.e, name, value) }
    case 'fn': return { t: 'fn', name: n.name, args: n.args.map((a) => substituteVar(a, name, value)) }
    case 'bin': return { t: 'bin', op: n.op, l: substituteVar(n.l, name, value), r: substituteVar(n.r, name, value) }
    default: return n
  }
}

/** true when the top level of the expression is a product / quotient / power (i.e. "factored"). */
export function isProductShape(n: Node): boolean {
  if (n.t === 'neg') return isProductShape(n.e)
  return n.t === 'bin' && (n.op === '*' || n.op === '/' || n.op === '^')
}

export type Relation = '>' | '>=' | '<' | '<='

export interface Inequality {
  /** d >(=) 0 where d = lhs - rhs (flipped for < and <=) */
  diff: (scope: Scope) => number
  strict: boolean
  vars: string[]
}

/** Parse "lhs OP rhs" with OP in < <= > >= (already normalised). Returns null when not an inequality. */
export function parseInequality(s: string, opts: ParseOptions = {}): { l: Node; r: Node; op: Relation } | null {
  const m = /^(.*?)(<=|>=|<|>)(.*)$/.exec(s)
  if (!m || !m[1].trim() || !m[3].trim()) return null
  const l = parseNormalized(m[1].trim(), opts)
  const r = parseNormalized(m[3].trim(), opts)
  return { l, r, op: m[2] as Relation }
}

/** Two inequalities describe the same condition if their canonical differences are positive multiples. */
export function inequalitiesEquivalent(a: { l: Node; r: Node; op: Relation }, b: { l: Node; r: Node; op: Relation }): boolean {
  const flip = (x: { l: Node; r: Node; op: Relation }) => (x.op === '<' || x.op === '<=' ? { l: x.r, r: x.l, strict: x.op === '<' } : { l: x.l, r: x.r, strict: x.op === '>' })
  const A = flip(a)
  const B = flip(b)
  if (A.strict !== B.strict) return false
  const vars = [...new Set([...variablesOf(A.l), ...variablesOf(A.r), ...variablesOf(B.l), ...variablesOf(B.r)])].sort()
  const scopes = sampleScopes(vars, 'ineq', 40)
  let ratio: number | null = null
  let valid = 0
  for (const sc of scopes) {
    try {
      const d1 = evaluate(A.l, sc) - evaluate(A.r, sc)
      const d2 = evaluate(B.l, sc) - evaluate(B.r, sc)
      if (!Number.isFinite(d1) || !Number.isFinite(d2)) continue
      if (Math.abs(d2) < 1e-9) {
        if (Math.abs(d1) > 1e-7) return false
        continue
      }
      const q = d1 / d2
      if (ratio === null) ratio = q
      else if (!close(q, ratio, 1e-6, 1e-9)) return false
      valid++
    } catch {
      return false
    }
  }
  return valid >= 3 && ratio !== null && ratio > 1e-12
}
