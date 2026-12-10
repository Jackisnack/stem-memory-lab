/**
 * Minimal SI unit parser used for optional unit checking.
 * A unit is reduced to (factor to SI, dimension vector, additive offset).
 * Dimension order: m, kg, s, A, K, mol, cd.
 */

export interface Unit {
  factor: number
  dims: number[]
  offset: number
}

const D = (m = 0, kg = 0, s = 0, A = 0, K = 0, mol = 0, cd = 0) => [m, kg, s, A, K, mol, cd]
const u = (factor: number, dims: number[], offset = 0): Unit => ({ factor, dims, offset })

const BASE: Record<string, Unit> = {
  m: u(1, D(1)),
  g: u(1e-3, D(0, 1)),
  s: u(1, D(0, 0, 1)),
  A: u(1, D(0, 0, 0, 1)),
  K: u(1, D(0, 0, 0, 0, 1)),
  mol: u(1, D(0, 0, 0, 0, 0, 1)),
  cd: u(1, D(0, 0, 0, 0, 0, 0, 1)),
  N: u(1, D(1, 1, -2)),
  J: u(1, D(2, 1, -2)),
  W: u(1, D(2, 1, -3)),
  Pa: u(1, D(-1, 1, -2)),
  Hz: u(1, D(0, 0, -1)),
  C: u(1, D(0, 0, 1, 1)),
  V: u(1, D(2, 1, -3, -1)),
  F: u(1, D(-2, -1, 4, 2)),
  Ω: u(1, D(2, 1, -3, -2)),
  ohm: u(1, D(2, 1, -3, -2)),
  Ohm: u(1, D(2, 1, -3, -2)),
  S: u(1, D(-2, -1, 3, 2)),
  H: u(1, D(2, 1, -2, -2)),
  T: u(1, D(0, 1, -2, -1)),
  Wb: u(1, D(2, 1, -2, -1)),
  Bq: u(1, D(0, 0, -1)),
  eV: u(1.602176634e-19, D(2, 1, -2)),
  L: u(1e-3, D(3)),
  l: u(1e-3, D(3)),
  min: u(60, D(0, 0, 1)),
  h: u(3600, D(0, 0, 1)),
  hr: u(3600, D(0, 0, 1)),
  day: u(86400, D(0, 0, 1)),
  d: u(86400, D(0, 0, 1)),
  yr: u(31557600, D(0, 0, 1)),
  year: u(31557600, D(0, 0, 1)),
  u: u(1.66053906660e-27, D(0, 1)),
  amu: u(1.66053906660e-27, D(0, 1)),
  atm: u(101325, D(-1, 1, -2)),
  bar: u(1e5, D(-1, 1, -2)),
  mmHg: u(133.322387415, D(-1, 1, -2)),
  cal: u(4.184, D(2, 1, -2)),
  Wh: u(3600, D(2, 1, -2)),
  Å: u(1e-10, D(1)),
  ly: u(9.4607304725808e15, D(1)),
  pc: u(3.0856775814913673e16, D(1)),
  AU: u(1.495978707e11, D(1)),
  t: u(1000, D(0, 1)),
  rad: u(1, D()),
  deg: u(Math.PI / 180, D()),
  '°': u(Math.PI / 180, D()),
  rev: u(2 * Math.PI, D()),
  '°C': u(1, D(0, 0, 0, 0, 1), 273.15),
  degC: u(1, D(0, 0, 0, 0, 1), 273.15),
  mph: u(0.44704, D(1, 0, -1)),
  kmh: u(1 / 3.6, D(1, 0, -1)),
  '%': u(0.01, D()),
  dB: u(1, D()),
  D: u(1, D(-1)),
  Ci: u(3.7e10, D(0, 0, -1)),
  c: u(299792458, D(1, 0, -1)),
}
// units that must not take SI prefixes
const NO_PREFIX = new Set(['min', 'h', 'hr', 'day', 'd', 'yr', 'year', 'deg', '°', '°C', 'degC', 'rev', 'mph', 'kmh', 'ly', 'AU', 'amu', 'atm', 'mmHg', '%', 'cal', 'dB', 'D', 'Ci', 'c'])

const PREFIX: Record<string, number> = {
  Y: 1e24, Z: 1e21, E: 1e18, P: 1e15, T: 1e12, G: 1e9, M: 1e6, k: 1e3, h: 1e2, da: 1e1,
  d: 1e-1, c: 1e-2, m: 1e-3, µ: 1e-6, μ: 1e-6, u: 1e-6, n: 1e-9, p: 1e-12, f: 1e-15, a: 1e-18,
}

function atom(sym: string): Unit | null {
  if (BASE[sym] && !(sym === 'kg')) return BASE[sym]
  if (sym === 'kg') return u(1, D(0, 1))
  // prefix + base
  for (const len of [2, 1]) {
    const p = sym.slice(0, len)
    const rest = sym.slice(len)
    if (PREFIX[p] !== undefined && rest && BASE[rest] && !NO_PREFIX.has(rest)) {
      const b = BASE[rest]
      return u(b.factor * PREFIX[p], b.dims, 0)
    }
  }
  return null
}

const SUPERS: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' }

/** Strip LaTeX decoration and unicode so the unit can be tokenised. */
export function normalizeUnitText(raw: string): string {
  let s = raw.trim().replace(/\$/g, '')
  s = s.replace(/\\(mathrm|text|textrm|mathit)\s*\{([^}]*)\}/g, '$2')
  s = s.replace(/\\(,|;|!|:| |quad)/g, ' ')
  s = s.replace(/\\cdot|\\times|·|⋅|∙/g, ' ')
  s = s.replace(/\\Omega/g, 'Ω').replace(/\\mu\s*/g, 'µ').replace(/\\circ/g, '°').replace(/\\AA/g, 'Å')
  s = s.replace(/\^\{([^}]*)\}/g, '^$1').replace(/\{|\}/g, '')
  s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, (m) => '^' + [...m].map((c) => SUPERS[c]).join(''))
  s = s.replace(/[−–]/g, '-').replace(/\*/g, ' ')
  s = s.replace(/ohms?/gi, 'Ω').replace(/\bdegrees?\b/gi, '°')
  s = s.replace(/\\%/g, '%').replace(/\bdays\b/gi, 'day').replace(/\byears\b/gi, 'yr').replace(/\bhours\b/gi, 'h').replace(/\bminutes\b/gi, 'min')
  s = s.replace(/\bmetres?\b|\bmeters?\b/gi, 'm').replace(/\bseconds?\b/gi, 's').replace(/\bkilograms?\b/gi, 'kg')
  return s.replace(/\s+/g, ' ').trim()
}

export function parseUnit(text: string): Unit | null {
  const s = normalizeUnitText(text)
  if (!s) return u(1, D())
  // tokens: symbols, numbers (exponents), operators
  const re = /([A-Za-zµμΩÅ°%]+)|(\^\s*-?\d+(?:\.\d+)?)|(\/)|(\()|(\))|(\s+)|(\d+)/g
  let m: RegExpExecArray | null
  const items: Array<{ sym?: string; exp?: number; op?: string }> = []
  let consumed = 0
  while ((m = re.exec(s))) {
    if (m.index !== consumed) return null
    consumed = re.lastIndex
    if (m[1]) items.push({ sym: m[1] })
    else if (m[2]) items.push({ exp: parseFloat(m[2].slice(1)) })
    else if (m[3]) items.push({ op: '/' })
    else if (m[4]) items.push({ op: '(' })
    else if (m[5]) items.push({ op: ')' })
    else if (m[7]) {
      if (m[7] === '1' && items.length === 0) continue // "1/s"
      return null
    }
  }
  if (consumed !== s.length) return null

  let factor = 1
  let offset = 0
  const dims = D()
  let inDen = 0 // depth of denominator parentheses stack
  const denStack: boolean[] = []
  let nextDen = false
  const isDen = () => nextDen || denStack.some(Boolean)
  let pending: { unit: Unit; den: boolean } | null = null
  const flush = (exp = 1) => {
    if (!pending) return
    const e = pending.den ? -exp : exp
    factor *= Math.pow(pending.unit.factor, e)
    pending.unit.dims.forEach((v, i) => (dims[i] += v * e))
    if (pending.unit.offset) offset = pending.unit.offset
    pending = null
  }
  for (const it of items) {
    if (it.sym) {
      flush()
      let sym = it.sym
      // split glued symbols like "kgm" is not supported; allow "Nm", "ms" via exact atom first
      let a = atom(sym)
      if (!a) {
        // try splitting into two atoms, e.g. "Nm"
        let ok = false
        for (let i = 1; i < sym.length; i++) {
          const a1 = atom(sym.slice(0, i))
          const a2 = atom(sym.slice(i))
          if (a1 && a2) {
            pending = { unit: a1, den: isDen() }
            flush()
            a = a2
            ok = true
            break
          }
        }
        if (!ok) return null
      }
      pending = { unit: a!, den: isDen() }
      nextDen = false
    } else if (it.exp !== undefined) {
      flush(it.exp)
    } else if (it.op === '/') {
      flush()
      nextDen = true
    } else if (it.op === '(') {
      flush()
      denStack.push(nextDen)
      nextDen = false
      inDen++
    } else if (it.op === ')') {
      flush()
      denStack.pop()
      inDen--
    }
  }
  flush()
  return { factor, dims, offset }
}

export function sameDims(a: Unit, b: Unit): boolean {
  return a.dims.every((v, i) => Math.abs(v - b.dims[i]) < 1e-9)
}

/** Convert a value in unit `from` to the dimension's SI value. */
export function toSI(value: number, unit: Unit): number {
  return value * unit.factor + unit.offset
}

/** Compare unit strings after normalisation, ignoring spaces/dots. */
export function unitTextEqual(a: string, b: string): boolean {
  const n = (x: string) => normalizeUnitText(x).replace(/[\s.]/g, '').toLowerCase()
  return n(a) === n(b)
}
