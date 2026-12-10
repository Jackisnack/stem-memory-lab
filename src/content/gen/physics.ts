/**
 * Computed numerical problems for the physics subjects. Every answer is calculated here from the
 * numbers printed in the question (never typed by hand), formatted to 3 significant figures and
 * checked with a 1 % tolerance. Constants match PHYS_CONSTANTS used by the hand-written cards.
 */
import { Rng } from '../../lib/util'
import { PHYS_CONSTANTS as C } from '../format'
import { type G, autoHint, fx, tex } from './kit'

type Add = (g: G) => void

/** 3 s.f. as LaTeX: 1.23\times10^{-5} for very small/large values, decimals otherwise. */
export function num3(v: number): string {
  if (v === 0) return '0'
  if (Number.isInteger(v) && Math.abs(v) < 1e5) return String(v)
  const a = Math.abs(v)
  if (a >= 1e5 || a < 1e-2) {
    const [m, e] = v.toExponential(2).split('e')
    return `${m}\\times10^{${Number(e)}}`
  }
  const digits = Math.max(0, 2 - Math.floor(Math.log10(a)))
  return v.toFixed(digits)
}

interface Spec<V> {
  /** how many distinct instances to emit */
  n: number
  pick: (r: Rng) => V
  q: (v: V) => string
  val: (v: V) => number
  /** unit used by the checker (value is expressed in it) and its LaTeX form; omit for dimensionless */
  unit?: string
  disp?: string
  x: (v: V, ans: string) => string
  /** plausible wrong answers (typical slips); topped up with factor-of-2/10 errors */
  bad?: (v: V, a: number) => number[]
  m: string
  h?: string
  tol?: string
  /** value is a percentage: shown as 25.0\\%, accepted as 25% or 25 */
  percent?: boolean
}

function gen<V>(add: Add, r: Rng, s: Spec<V>) {
  let made = 0
  const seen = new Set<string>()
  for (let tries = 0; made < s.n && tries < s.n * 8; tries++) {
    const v = s.pick(r)
    const q = s.q(v)
    if (seen.has(q)) continue
    seen.add(q)
    const a = s.val(v)
    if (!Number.isFinite(a) || a === 0) continue
    const unitTex = s.percent ? '\\%' : s.disp ? `\\ \\mathrm{${s.disp}}` : ''
    const ans = `${num3(a)}${unitTex}`
    const shown = Number(num3(a).replace('\\times10^{', 'e').replace('}', ''))
    const wrong: string[] = []
    const cands = [...(s.bad?.(v, a) ?? []), a * 2, a / 2, a * 10, a / 10, a * 1.5, a / 1.5]
    for (const c of cands) {
      if (!Number.isFinite(c) || c === 0) continue
      if (Math.abs(c - a) / Math.abs(a) < 0.04) continue
      const t = `${num3(c)}${unitTex}`
      if (t === ans || wrong.includes(t)) continue
      wrong.push(t)
      if (wrong.length >= 3) break
    }
    void shown
    const card: G = {
      q,
      a: tex(ans),
      chk: `num${s.unit && !s.percent ? ` u=${s.unit}` : ''} tol=${s.tol ?? '1%'}`,
      calc: String(Number((s.percent ? a / 100 : a).toPrecision(12))),
      alt: s.percent ? [num3(a)] : undefined,
      x: s.x(v, tex(ans)),
      h: s.h,
      m: s.m,
      w: wrong.map(tex),
    }
    card.h = s.h ?? autoHint(card)
    add(card)
    made++
  }
}

const pk = <T>(r: Rng, xs: T[]): T => xs[r.int(0, xs.length - 1)]
const AZ = (r: Rng, xs: Array<[number, number]>) => {
  const [A, Z] = pk(r, xs)
  return { A, Z }
}
const T: Record<string, (r: Rng, add: Add) => void> = {}
const def = (names: string | string[], fn: (r: Rng, add: Add) => void) => {
  for (const n of Array.isArray(names) ? names : [names]) T[n] = fn
}
const sci = (v: number) => num3(v)
const SUB = (s: string) => s

// ================================================================================================
// ELECTRICITY AND MAGNETISM
// ================================================================================================
const E: Record<string, (r: Rng, add: Add) => void> = {}

E['Electric charge'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ q: pk(r, [0.5, 2, 4.8, 8, 12]) }), q: ({ q }) => `How many electrons carry a total charge of $${q}\\ \\mathrm{nC}$? (Use $e=1.602\\times10^{-19}\\ \\mathrm{C}$.)`, val: ({ q }) => (q * 1e-9) / C.qe, x: ({ q }, a) => `$N=Q/e=\\dfrac{${q}\\times10^{-9}}{1.602\\times10^{-19}}=${a.slice(1, -1)}$ electrons.`, m: 'p2', bad: ({ q }) => [(q * 1e-6) / C.qe, (q * 1e-9) * C.qe] })
  gen(add, r, { n: 3, pick: (r) => ({ I: pk(r, [0.5, 2, 3, 5, 12]), t: pk(r, [4, 10, 30, 60, 120]) }), q: ({ I, t }) => `A steady current of $${I}\\ \\mathrm{A}$ flows for $${t}\\ \\mathrm{s}$. How much charge passes a point?`, val: ({ I, t }) => I * t, unit: 'C', disp: 'C', x: ({ I, t }, a) => `$Q=It=(${I})(${t})=${a.slice(1, -1)}$.`, m: 'p1', bad: ({ I, t }) => [I / t, t / I] })
}

E["Coulomb's law"] = (r, add) => {
  gen(add, r, { n: 5, pick: (r) => ({ a: pk(r, [1, 2, 3, 4, 5, 8]), b: pk(r, [1.5, 2, 3, 6, 9]), d: pk(r, [5, 10, 20, 25, 40]) }), q: ({ a, b, d }) => `Two point charges $+${a}\\ \\mathrm{\\mu C}$ and $-${b}\\ \\mathrm{\\mu C}$ are $${d}\\ \\mathrm{cm}$ apart in air. Find the magnitude of the force between them. (Use $k=8.988\\times10^9\\ \\mathrm{N\\,m^2\\,C^{-2}}$.)`, val: ({ a, b, d }) => (C.ke * a * 1e-6 * b * 1e-6) / (d / 100) ** 2, unit: 'N', disp: 'N', x: ({ a, b, d }, A) => `$F=\\dfrac{k|q_1q_2|}{r^2}=\\dfrac{(8.988\\times10^9)(${a}\\times10^{-6})(${b}\\times10^{-6})}{(${d / 100})^2}=${A.slice(1, -1)}$ (attractive, since the charges differ in sign). Convert cm to m first.`, m: 'p2', bad: ({ a, b, d }) => [(C.ke * a * 1e-6 * b * 1e-6) / (d / 100), (C.ke * a * 1e-6 * b * 1e-6) / d ** 2] })
  gen(add, r, { n: 3, pick: (r) => ({ f: pk(r, [2, 3, 4, 5, 6, 9]), g: pk(r, [2, 3, 4]) }), q: ({ f, g }) => `The force between two point charges is $${f}\\ \\mathrm{N}$. If the distance between them is divided by $${g}$, what is the new force?`, val: ({ f, g }) => f * g * g, unit: 'N', disp: 'N', x: ({ f, g }, a) => `$F\\propto1/r^2$, so dividing $r$ by $${g}$ multiplies $F$ by $${g}^2=${g * g}$: $${f}\\times${g * g}=${a.slice(1, -1)}$.`, m: 'a2', bad: ({ f, g }) => [f * g, f / (g * g)] })
  gen(add, r, { n: 2, pick: (r) => ({ q1: pk(r, [2, 3, 5]), q2: pk(r, [2, 4, 6]), F: pk(r, [0.5, 1.2, 3.6]) }), q: ({ q1, q2, F }) => `Two charges of $${q1}\\ \\mathrm{\\mu C}$ and $${q2}\\ \\mathrm{\\mu C}$ repel each other with a force of $${F}\\ \\mathrm{N}$. How far apart are they?`, val: ({ q1, q2, F }) => Math.sqrt((C.ke * q1 * 1e-6 * q2 * 1e-6) / F), unit: 'm', disp: 'm', x: ({ q1, q2, F }, a) => `Rearrange $F=kq_1q_2/r^2$: $r=\\sqrt{\\dfrac{kq_1q_2}{F}}=\\sqrt{\\dfrac{(8.988\\times10^9)(${q1}\\times10^{-6})(${q2}\\times10^{-6})}{${F}}}=${a.slice(1, -1)}$.`, m: 'p3', bad: ({ q1, q2, F }) => [(C.ke * q1 * 1e-6 * q2 * 1e-6) / F] })
}

E['Electric fields and potential'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ Q: pk(r, [1, 2, 4, 5, 10]), d: pk(r, [0.2, 0.5, 1, 2, 3]) }), q: ({ Q, d }) => `What is the magnitude of the electric field $${d}\\ \\mathrm{m}$ from a point charge of $${Q}\\ \\mathrm{\\mu C}$?`, val: ({ Q, d }) => (C.ke * Q * 1e-6) / d ** 2, unit: 'N/C', disp: 'N\\,C^{-1}', x: ({ Q, d }, a) => `$E=\\dfrac{kQ}{r^2}=\\dfrac{(8.988\\times10^9)(${Q}\\times10^{-6})}{${d}^2}=${a.slice(1, -1)}$.`, m: 'p2', bad: ({ Q, d }) => [(C.ke * Q * 1e-6) / d] })
  gen(add, r, { n: 3, pick: (r) => ({ V: pk(r, [12, 50, 120, 300, 1000]), d: pk(r, [0.5, 2, 4, 5, 10]) }), q: ({ V, d }) => `Two parallel plates $${d}\\ \\mathrm{cm}$ apart have a potential difference of $${V}\\ \\mathrm{V}$. What is the uniform field between them?`, val: ({ V, d }) => V / (d / 100), unit: 'V/m', disp: 'V\\,m^{-1}', x: ({ V, d }, a) => `$E=V/d=\\dfrac{${V}}{${d / 100}}=${a.slice(1, -1)}$. Convert $${d}$ cm to $${d / 100}$ m.`, m: 'p1', bad: ({ V, d }) => [V / d, V * (d / 100)] })
  gen(add, r, { n: 3, pick: (r) => ({ Q: pk(r, [2, 5, 8, 20]), d: pk(r, [0.1, 0.3, 0.6, 1.5]) }), q: ({ Q, d }) => `Find the electric potential $${d}\\ \\mathrm{m}$ from a point charge of $${Q}\\ \\mathrm{nC}$. (Take $V=0$ at infinity.)`, val: ({ Q, d }) => (C.ke * Q * 1e-9) / d, unit: 'V', disp: 'V', x: ({ Q, d }, a) => `$V=\\dfrac{kQ}{r}=\\dfrac{(8.988\\times10^9)(${Q}\\times10^{-9})}{${d}}=${a.slice(1, -1)}$ (note: $1/r$, not $1/r^2$).`, m: 'p2', bad: ({ Q, d }) => [(C.ke * Q * 1e-9) / d ** 2] })
  gen(add, r, { n: 3, pick: (r) => ({ q: pk(r, [2, 5, 10, 50]), E: pk(r, [200, 500, 1500, 4000]) }), q: ({ q, E: e }) => `A charge of $${q}\\ \\mathrm{\\mu C}$ sits in a uniform electric field of $${e}\\ \\mathrm{N/C}$. What force acts on it?`, val: ({ q, E: e }) => q * 1e-6 * e, unit: 'N', disp: 'N', x: ({ q, E: e }, a) => `$F=qE=(${q}\\times10^{-6})(${e})=${a.slice(1, -1)}$.`, m: 'p1', bad: ({ q, E: e }) => [q * e] })
}

E['Electric potential energy'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ q: pk(r, [1, 2, 3, 6]), V: pk(r, [5, 12, 50, 120]) }), q: ({ q, V }) => `How much work is done moving a charge of $${q}\\ \\mathrm{\\mu C}$ through a potential difference of $${V}\\ \\mathrm{V}$?`, val: ({ q, V }) => q * 1e-6 * V, unit: 'J', disp: 'J', x: ({ q, V }, a) => `$W=q\\,\\Delta V=(${q}\\times10^{-6})(${V})=${a.slice(1, -1)}$.`, m: 'p1', bad: ({ q, V }) => [q * V] })
  gen(add, r, { n: 3, pick: (r) => ({ V: pk(r, [100, 500, 1000, 5000]) }), q: ({ V }) => `An electron, starting from rest, is accelerated through $${V}\\ \\mathrm{V}$. What is its final speed? (Ignore relativity; $m_e=9.109\\times10^{-31}\\ \\mathrm{kg}$.)`, val: ({ V }) => Math.sqrt((2 * C.qe * V) / C.me), unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ V }, a) => `$\\tfrac12mv^2=eV\\Rightarrow v=\\sqrt{\\dfrac{2eV}{m}}=\\sqrt{\\dfrac{2(1.602\\times10^{-19})(${V})}{9.109\\times10^{-31}}}=${a.slice(1, -1)}$.`, m: 'p3', bad: ({ V }) => [(2 * C.qe * V) / C.me, Math.sqrt((C.qe * V) / C.me)] })
  gen(add, r, { n: 3, pick: (r) => ({ a: pk(r, [1, 2, 4]), b: pk(r, [2, 3, 5]), d: pk(r, [0.1, 0.25, 0.5]) }), q: ({ a, b, d }) => `Two point charges of $+${a}\\ \\mathrm{\\mu C}$ and $+${b}\\ \\mathrm{\\mu C}$ are $${d}\\ \\mathrm{m}$ apart. What is their electric potential energy?`, val: ({ a, b, d }) => (C.ke * a * 1e-6 * b * 1e-6) / d, unit: 'J', disp: 'J', x: ({ a, b, d }, A) => `$U=\\dfrac{kq_1q_2}{r}=\\dfrac{(8.988\\times10^9)(${a}\\times10^{-6})(${b}\\times10^{-6})}{${d}}=${A.slice(1, -1)}$ (positive: like charges, energy stored by pushing them together).`, m: 'p2', bad: ({ a, b, d }) => [(C.ke * a * 1e-6 * b * 1e-6) / d ** 2] })
}

E['Capacitance'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ C: pk(r, [2, 10, 47, 100]), V: pk(r, [5, 9, 12, 50]) }), q: ({ C: c, V }) => `A $${c}\\ \\mathrm{\\mu F}$ capacitor is charged to $${V}\\ \\mathrm{V}$. How much charge does it store?`, val: ({ C: c, V }) => c * 1e-6 * V, unit: 'C', disp: 'C', x: ({ C: c, V }, a) => `$Q=CV=(${c}\\times10^{-6})(${V})=${a.slice(1, -1)}$.`, m: 'p1', bad: ({ C: c, V }) => [c * V, (c * 1e-6) / V] })
  gen(add, r, { n: 3, pick: (r) => ({ C: pk(r, [2, 10, 47, 100]), V: pk(r, [5, 9, 12, 50]) }), q: ({ C: c, V }) => `How much energy is stored in a $${c}\\ \\mathrm{\\mu F}$ capacitor charged to $${V}\\ \\mathrm{V}$?`, val: ({ C: c, V }) => 0.5 * c * 1e-6 * V * V, unit: 'J', disp: 'J', x: ({ C: c, V }, a) => `$U=\\tfrac12CV^2=\\tfrac12(${c}\\times10^{-6})(${V})^2=${a.slice(1, -1)}$. Do not forget the square or the $\\tfrac12$.`, m: 'p2', bad: ({ C: c, V }) => [c * 1e-6 * V * V, 0.5 * c * 1e-6 * V] })
  gen(add, r, { n: 3, pick: (r) => ({ A: pk(r, [10, 25, 100, 200]), d: pk(r, [0.5, 1, 2, 5]) }), q: ({ A, d }) => `A parallel-plate capacitor has plates of area $${A}\\ \\mathrm{cm^2}$ separated by a $${d}\\ \\mathrm{mm}$ air gap. Find its capacitance. ($\\varepsilon_0=8.854\\times10^{-12}\\ \\mathrm{F/m}$)`, val: ({ A, d }) => (C.eps0 * A * 1e-4) / (d * 1e-3), unit: 'F', disp: 'F', x: ({ A, d }, a) => `$C=\\dfrac{\\varepsilon_0A}{d}=\\dfrac{(8.854\\times10^{-12})(${A}\\times10^{-4})}{${d}\\times10^{-3}}=${a.slice(1, -1)}$.`, m: 'p3', bad: ({ A, d }) => [(C.eps0 * A) / (d * 1e-3), (C.eps0 * A * 1e-4) / d] })
  gen(add, r, { n: 3, pick: (r) => ({ a: pk(r, [2, 3, 6, 12]), b: pk(r, [3, 6, 4, 12]) }), q: ({ a, b }) => `Capacitors of $${a}\\ \\mathrm{\\mu F}$ and $${b}\\ \\mathrm{\\mu F}$ are connected in series. What is the equivalent capacitance?`, val: ({ a, b }) => (a * b) / (a + b), unit: 'uF', disp: '\\mu F', x: ({ a, b }, A) => `Series: $\\dfrac1C=\\dfrac1{${a}}+\\dfrac1{${b}}$, so $C=\\dfrac{${a}\\cdot${b}}{${a}+${b}}=${A.slice(1, -1)}$ — always smaller than the smallest capacitor.`, m: 'p2', bad: ({ a, b }) => [a + b] })
  gen(add, r, { n: 2, pick: (r) => ({ a: pk(r, [2, 3, 6]), b: pk(r, [4, 5, 10]) }), q: ({ a, b }) => `Capacitors of $${a}\\ \\mathrm{\\mu F}$ and $${b}\\ \\mathrm{\\mu F}$ are connected in parallel. What is the equivalent capacitance?`, val: ({ a, b }) => a + b, unit: 'uF', disp: '\\mu F', x: ({ a, b }, A) => `Parallel capacitances add: $C=${a}+${b}=${A.slice(1, -1)}$.`, m: 'a1', bad: ({ a, b }) => [(a * b) / (a + b)] })
}

E['Current, voltage and resistance'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ Q: pk(r, [30, 120, 600, 1800]), t: pk(r, [10, 60, 120, 300]) }), q: ({ Q, t }) => `$${Q}\\ \\mathrm{C}$ of charge flows through a wire in $${t}\\ \\mathrm{s}$. What is the average current?`, val: ({ Q, t }) => Q / t, unit: 'A', disp: 'A', x: ({ Q, t }, a) => `$I=Q/t=${Q}/${t}=${a.slice(1, -1)}$.`, m: 'p1', bad: ({ Q, t }) => [Q * t, t / Q] })
  gen(add, r, { n: 4, pick: (r) => ({ L: pk(r, [1, 2, 5, 10]), d: pk(r, [0.5, 1, 1.5, 2]) }), q: ({ L, d }) => `A copper wire ($\\rho=1.68\\times10^{-8}\\ \\Omega\\,\\mathrm{m}$) is $${L}\\ \\mathrm{m}$ long with diameter $${d}\\ \\mathrm{mm}$. Find its resistance.`, val: ({ L, d }) => (1.68e-8 * L) / (Math.PI * (d * 1e-3 / 2) ** 2), unit: 'ohm', disp: '\\Omega', x: ({ L, d }, a) => `$R=\\dfrac{\\rho L}{A}$ with $A=\\pi(d/2)^2=\\pi(${d / 2}\\times10^{-3})^2$: $R=${a.slice(1, -1)}$. Use the radius, not the diameter, in the area.`, m: 'p3', bad: ({ L, d }) => [(1.68e-8 * L) / (Math.PI * (d * 1e-3) ** 2), (1.68e-8 * L) / ((d * 1e-3 / 2) ** 2)] })
  gen(add, r, { n: 2, pick: (r) => ({ R: pk(r, [6, 10, 24]), k: pk(r, [2, 3, 4]) }), q: ({ R, k }) => `A wire has resistance $${R}\\ \\Omega$. It is stretched to $${k}$ times its length at constant volume. What is its new resistance?`, val: ({ R, k }) => R * k * k, unit: 'ohm', disp: '\\Omega', x: ({ R, k }, a) => `Length $\\times${k}$ means area $\\div${k}$, so $R=\\rho L/A$ grows by $${k}\\times${k}=${k * k}$: $${a.slice(1, -1)}$.`, m: 'c3', bad: ({ R, k }) => [R * k, R / k] })
}

E["Ohm's law"] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ I: pk(r, [0.2, 0.5, 2, 3]), R: pk(r, [4, 10, 25, 100]) }), q: ({ I, R }) => `What is the voltage across a $${R}\\ \\Omega$ resistor carrying $${I}\\ \\mathrm{A}$?`, val: ({ I, R }) => I * R, unit: 'V', disp: 'V', x: ({ I, R }, a) => `$V=IR=(${I})(${R})=${a.slice(1, -1)}$.`, m: 'p1', bad: ({ I, R }) => [R / I] })
  gen(add, r, { n: 3, pick: (r) => ({ V: pk(r, [6, 9, 12, 230]), R: pk(r, [3, 8, 20, 470]) }), q: ({ V, R }) => `A $${V}\\ \\mathrm{V}$ supply is connected across a $${R}\\ \\Omega$ resistor. What current flows?`, val: ({ V, R }) => V / R, unit: 'A', disp: 'A', x: ({ V, R }, a) => `$I=V/R=${V}/${R}=${a.slice(1, -1)}$.`, m: 'p1', bad: ({ V, R }) => [V * R, R / V] })
  gen(add, r, { n: 2, pick: (r) => ({ V: pk(r, [3, 6, 9]), I: pk(r, [20, 50, 300]) }), q: ({ V, I }) => `A component has $${V}\\ \\mathrm{V}$ across it when $${I}\\ \\mathrm{mA}$ flows through it. What is its resistance (assuming ohmic behaviour)?`, val: ({ V, I }) => V / (I * 1e-3), unit: 'ohm', disp: '\\Omega', x: ({ V, I }, a) => `$R=V/I=${V}/(${I}\\times10^{-3})=${a.slice(1, -1)}$ — convert mA to A first.`, m: 'p2', bad: ({ V, I }) => [V / I] })
}

E['Series and parallel circuits'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ a: pk(r, [2, 4, 6, 10]), b: pk(r, [3, 5, 8, 12]), c: pk(r, [1, 7, 9, 15]) }), q: ({ a, b, c }) => `Resistors of $${a}\\ \\Omega$, $${b}\\ \\Omega$ and $${c}\\ \\Omega$ are in series across a $12\\ \\mathrm{V}$ supply. What current flows?`, val: ({ a, b, c }) => 12 / (a + b + c), unit: 'A', disp: 'A', x: ({ a, b, c }, A) => `$R_\\text{tot}=${a}+${b}+${c}=${a + b + c}\\ \\Omega$, so $I=V/R=12/${a + b + c}=${A.slice(1, -1)}$.`, m: 'p2', bad: ({ a, b, c }) => [12 / a] })
  gen(add, r, { n: 4, pick: (r) => ({ a: pk(r, [3, 4, 6, 10, 12, 20]), b: pk(r, [6, 12, 15, 30, 60]) }), q: ({ a, b }) => `Find the equivalent resistance of $${a}\\ \\Omega$ and $${b}\\ \\Omega$ resistors in parallel.`, val: ({ a, b }) => (a * b) / (a + b), unit: 'ohm', disp: '\\Omega', x: ({ a, b }, A) => `$R=\\dfrac{R_1R_2}{R_1+R_2}=\\dfrac{${a}\\cdot${b}}{${a + b}}=${A.slice(1, -1)}$, smaller than either resistor.`, m: 'p2', bad: ({ a, b }) => [a + b] })
  gen(add, r, { n: 2, pick: (r) => ({ n: pk(r, [2, 3, 4, 5]), R: pk(r, [6, 12, 20, 60]) }), q: ({ n, R }) => `$${n}$ identical $${R}\\ \\Omega$ resistors are connected in parallel. What is the total resistance?`, val: ({ n, R }) => R / n, unit: 'ohm', disp: '\\Omega', x: ({ n, R }, a) => `Identical resistors in parallel: $R/n=${R}/${n}=${a.slice(1, -1)}$.`, m: 'a2', bad: ({ n, R }) => [R * n] })
  gen(add, r, { n: 3, pick: (r) => ({ R1: pk(r, [4, 6, 12]), R2: pk(r, [4, 6, 12, 18]) }), q: ({ R1, R2 }) => `A $${R1}\\ \\Omega$ and a $${R2}\\ \\Omega$ resistor are in series across a $24\\ \\mathrm{V}$ battery. What is the voltage across the $${R1}\\ \\Omega$ resistor?`, val: ({ R1, R2 }) => (24 * R1) / (R1 + R2), unit: 'V', disp: 'V', x: ({ R1, R2 }, a) => `Voltage divider: $V_1=V\\dfrac{R_1}{R_1+R_2}=24\\cdot\\dfrac{${R1}}{${R1 + R2}}=${a.slice(1, -1)}$.`, m: 'p2', bad: ({ R1, R2 }) => [(24 * R2) / (R1 + R2)] })
}

E["Kirchhoff's laws"] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ a: pk(r, [1.5, 2, 3]), b: pk(r, [0.5, 1, 2.5]) }), q: ({ a, b }) => `At a junction, currents of $${a}\\ \\mathrm{A}$ and $${b}\\ \\mathrm{A}$ flow in. A third wire carries $${a + b + 1}\\ \\mathrm{A}$ out. What current flows through the fourth wire, and is it in or out? Give the magnitude in amperes.`, val: ({ a, b }) => 1, unit: 'A', disp: 'A', x: ({ a, b }, A) => `Kirchhoff's current law: $\\sum I_\\text{in}=\\sum I_\\text{out}$. In: $${a}+${b}=${a + b}$. Out so far: $${a + b + 1}$. The missing $${A.slice(1, -1)}$ must flow *in* to balance.`, m: 'p2', bad: () => [2, 0.5, 3] })
  gen(add, r, { n: 4, pick: (r) => ({ e1: pk(r, [12, 9, 6]), e2: pk(r, [3, 4.5, 2]), R1: pk(r, [2, 4, 5]), R2: pk(r, [1, 3, 5]) }), q: ({ e1, e2, R1, R2 }) => `A single loop contains a $${e1}\\ \\mathrm{V}$ battery and a $${e2}\\ \\mathrm{V}$ battery connected in opposition, plus resistors $${R1}\\ \\Omega$ and $${R2}\\ \\Omega$ in series. Find the current.`, val: ({ e1, e2, R1, R2 }) => (e1 - e2) / (R1 + R2), unit: 'A', disp: 'A', x: ({ e1, e2, R1, R2 }, a) => `Kirchhoff's voltage law around the loop: $${e1}-${e2}-I(${R1}+${R2})=0$, so $I=\\dfrac{${e1 - e2}}{${R1 + R2}}=${a.slice(1, -1)}$. Batteries in opposition subtract.`, m: 'p3', bad: ({ e1, e2, R1, R2 }) => [(e1 + e2) / (R1 + R2)] })
}

E['Electrical power'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ V: pk(r, [12, 120, 230]), I: pk(r, [0.5, 2, 8, 13]) }), q: ({ V, I }) => `Find the power of a device drawing $${I}\\ \\mathrm{A}$ from a $${V}\\ \\mathrm{V}$ supply.`, val: ({ V, I }) => V * I, unit: 'W', disp: 'W', x: ({ V, I }, a) => `$P=IV=(${I})(${V})=${a.slice(1, -1)}$.`, m: 'p1', bad: ({ V, I }) => [V / I] })
  gen(add, r, { n: 3, pick: (r) => ({ I: pk(r, [2, 3, 5, 10]), R: pk(r, [4, 10, 25]) }), q: ({ I, R }) => `How much power is dissipated in a $${R}\\ \\Omega$ resistor carrying $${I}\\ \\mathrm{A}$?`, val: ({ I, R }) => I * I * R, unit: 'W', disp: 'W', x: ({ I, R }, a) => `$P=I^2R=(${I})^2(${R})=${a.slice(1, -1)}$.`, m: 'p1', bad: ({ I, R }) => [I * R] })
  gen(add, r, { n: 3, pick: (r) => ({ V: pk(r, [12, 120, 230]), R: pk(r, [6, 24, 50, 100]) }), q: ({ V, R }) => `A $${R}\\ \\Omega$ heating element runs from $${V}\\ \\mathrm{V}$. What is its power?`, val: ({ V, R }) => (V * V) / R, unit: 'W', disp: 'W', x: ({ V, R }, a) => `$P=V^2/R=(${V})^2/${R}=${a.slice(1, -1)}$.`, m: 'p2', bad: ({ V, R }) => [V / R] })
  gen(add, r, { n: 3, pick: (r) => ({ P: pk(r, [1.2, 2, 3, 0.1]), h: pk(r, [2, 5, 10, 24]) }), q: ({ P, h }) => `A $${P}\\ \\mathrm{kW}$ heater runs for $${h}$ hours. How much energy does it use, in kWh?`, val: ({ P, h }) => P * h, unit: 'kWh', disp: 'kWh', x: ({ P, h }, a) => `$E=Pt=(${P}\\ \\mathrm{kW})(${h}\\ \\mathrm{h})=${a.slice(1, -1)}$. Utility bills count energy in kWh ($1\\ \\mathrm{kWh}=3.6\\ \\mathrm{MJ}$).`, m: 'a2', bad: ({ P, h }) => [P / h] })
}

E['Magnetic fields'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ I: pk(r, [2, 5, 10, 20]), d: pk(r, [0.02, 0.05, 0.1, 0.5]) }), q: ({ I, d }) => `A long straight wire carries $${I}\\ \\mathrm{A}$. What is the magnetic field $${d}\\ \\mathrm{m}$ from it? ($\\mu_0=4\\pi\\times10^{-7}\\ \\mathrm{T\\,m/A}$)`, val: ({ I, d }) => (C.mu0 * I) / (2 * Math.PI * d), unit: 'T', disp: 'T', x: ({ I, d }, a) => `$B=\\dfrac{\\mu_0I}{2\\pi r}=\\dfrac{(4\\pi\\times10^{-7})(${I})}{2\\pi(${d})}=${a.slice(1, -1)}$.`, m: 'p2', bad: ({ I, d }) => [(C.mu0 * I) / (Math.PI * d), (C.mu0 * I) / (2 * Math.PI * d * d)] })
  gen(add, r, { n: 3, pick: (r) => ({ n: pk(r, [500, 1000, 2000]), I: pk(r, [0.5, 1, 2, 5]) }), q: ({ n, I }) => `A long solenoid has $${n}$ turns per metre and carries $${I}\\ \\mathrm{A}$. What is the field inside it?`, val: ({ n, I }) => C.mu0 * n * I, unit: 'T', disp: 'T', x: ({ n, I }, a) => `$B=\\mu_0nI=(4\\pi\\times10^{-7})(${n})(${I})=${a.slice(1, -1)}$.`, m: 'p2', bad: ({ n, I }) => [(C.mu0 * I) / n] })
  gen(add, r, { n: 2, pick: (r) => ({ I: pk(r, [1, 3, 5]), R: pk(r, [0.05, 0.1, 0.2]) }), q: ({ I, R }) => `What is the magnetic field at the centre of a single circular loop of radius $${R}\\ \\mathrm{m}$ carrying $${I}\\ \\mathrm{A}$?`, val: ({ I, R }) => (C.mu0 * I) / (2 * R), unit: 'T', disp: 'T', x: ({ I, R }, a) => `$B=\\dfrac{\\mu_0I}{2R}=\\dfrac{(4\\pi\\times10^{-7})(${I})}{2(${R})}=${a.slice(1, -1)}$.`, m: 'p2', bad: ({ I, R }) => [(C.mu0 * I) / (2 * Math.PI * R)] })
}

E['Magnetic forces'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ v: pk(r, [1e5, 2e6, 5e6, 3e7]), B: pk(r, [0.1, 0.5, 1.2, 2]) }), q: ({ v, B }) => `A proton moves at $${num3(v)}\\ \\mathrm{m/s}$ perpendicular to a $${B}\\ \\mathrm{T}$ field. What is the magnetic force on it?`, val: ({ v, B }) => C.qe * v * B, unit: 'N', disp: 'N', x: ({ v, B }, a) => `$F=qvB\\sin90^\\circ=(1.602\\times10^{-19})(${num3(v)})(${B})=${a.slice(1, -1)}$.`, m: 'p2', bad: ({ v, B }) => [(C.qe * v) / B] })
  gen(add, r, { n: 3, pick: (r) => ({ B: pk(r, [0.2, 0.5, 1.5]), I: pk(r, [2, 5, 10]), L: pk(r, [0.1, 0.25, 0.5, 2]) }), q: ({ B, I, L }) => `A $${L}\\ \\mathrm{m}$ wire carrying $${I}\\ \\mathrm{A}$ lies perpendicular to a $${B}\\ \\mathrm{T}$ field. Find the force on the wire.`, val: ({ B, I, L }) => B * I * L, unit: 'N', disp: 'N', x: ({ B, I, L }, a) => `$F=BIL=(${B})(${I})(${L})=${a.slice(1, -1)}$.`, m: 'p1', bad: ({ B, I, L }) => [(B * I) / L] })
  gen(add, r, { n: 3, pick: (r) => ({ v: pk(r, [1e5, 5e5, 2e6]), B: pk(r, [0.01, 0.05, 0.2]) }), q: ({ v, B }) => `A proton ($m=1.673\\times10^{-27}\\ \\mathrm{kg}$) moves at $${num3(v)}\\ \\mathrm{m/s}$ perpendicular to a $${B}\\ \\mathrm{T}$ field. What is the radius of its circular path?`, val: ({ v, B }) => (C.mp * v) / (C.qe * B), unit: 'm', disp: 'm', x: ({ v, B }, a) => `The magnetic force provides the centripetal force: $qvB=mv^2/r\\Rightarrow r=\\dfrac{mv}{qB}=\\dfrac{(1.673\\times10^{-27})(${num3(v)})}{(1.602\\times10^{-19})(${B})}=${a.slice(1, -1)}$.`, m: 'p3', bad: ({ v, B }) => [(C.mp * v * v) / (C.qe * B)] })
}

E['Electromagnetic induction'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ B: pk(r, [0.2, 0.5, 1.5]), L: pk(r, [0.2, 0.5, 1]), v: pk(r, [2, 5, 10]) }), q: ({ B, L, v }) => `A $${L}\\ \\mathrm{m}$ rod moves at $${v}\\ \\mathrm{m/s}$ perpendicular to a $${B}\\ \\mathrm{T}$ field (and to its own length). What emf is induced across it?`, val: ({ B, L, v }) => B * L * v, unit: 'V', disp: 'V', x: ({ B, L, v }, a) => `Motional emf: $\\varepsilon=BLv=(${B})(${L})(${v})=${a.slice(1, -1)}$.`, m: 'p2', bad: ({ B, L, v }) => [(B * L) / v] })
  gen(add, r, { n: 3, pick: (r) => ({ B: pk(r, [0.1, 0.4, 1.2]), A: pk(r, [20, 50, 200]), th: pk(r, [0, 30, 60]) }), q: ({ B, A, th }) => `Find the magnetic flux through a $${A}\\ \\mathrm{cm^2}$ loop in a $${B}\\ \\mathrm{T}$ field when the field makes an angle of $${th}^\\circ$ with the loop's normal.`, val: ({ B, A, th }) => B * A * 1e-4 * Math.cos((th * Math.PI) / 180), unit: 'Wb', disp: 'Wb', x: ({ B, A, th }, a) => `$\\Phi=BA\\cos\\theta=(${B})(${A}\\times10^{-4})\\cos${th}^\\circ=${a.slice(1, -1)}$. Angle $\\theta$ is measured from the *normal* to the loop.`, m: 'p2', bad: ({ B, A, th }) => [B * A * 1e-4 * Math.sin((th * Math.PI) / 180) || B * A * 1e-4 * 0.7, B * A * Math.cos((th * Math.PI) / 180)] })
}

E["Faraday's law"] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ N: pk(r, [10, 50, 200, 500]), dPhi: pk(r, [0.002, 0.01, 0.05]), dt: pk(r, [0.1, 0.5, 2]) }), q: ({ N, dPhi, dt }) => `The magnetic flux through each of the $${N}$ turns of a coil changes by $${dPhi}\\ \\mathrm{Wb}$ in $${dt}\\ \\mathrm{s}$. What is the magnitude of the induced emf?`, val: ({ N, dPhi, dt }) => (N * dPhi) / dt, unit: 'V', disp: 'V', x: ({ N, dPhi, dt }, a) => `$|\\varepsilon|=N\\dfrac{\\Delta\\Phi}{\\Delta t}=${N}\\cdot\\dfrac{${dPhi}}{${dt}}=${a.slice(1, -1)}$.`, m: 'p2', bad: ({ N, dPhi, dt }) => [(dPhi) / dt, N * dPhi * dt] })
  gen(add, r, { n: 3, pick: (r) => ({ A: pk(r, [0.01, 0.02, 0.05]), dB: pk(r, [0.5, 1, 2]), dt: pk(r, [0.01, 0.1, 0.5]) }), q: ({ A, dB, dt }) => `A single loop of area $${A}\\ \\mathrm{m^2}$ is in a field that increases uniformly from $0$ to $${dB}\\ \\mathrm{T}$ in $${dt}\\ \\mathrm{s}$ (field perpendicular to the loop). What emf is induced?`, val: ({ A, dB, dt }) => (A * dB) / dt, unit: 'V', disp: 'V', x: ({ A, dB, dt }, a) => `$\\varepsilon=\\dfrac{A\\,\\Delta B}{\\Delta t}=\\dfrac{(${A})(${dB})}{${dt}}=${a.slice(1, -1)}$.`, m: 'p2', bad: ({ A, dB, dt }) => [A * dB * dt] })
}

E["Lenz's law"] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ emf: pk(r, [0.6, 1.5, 3]), R: pk(r, [0.5, 2, 3, 6]) }), q: ({ emf, R }) => `A loop of resistance $${R}\\ \\Omega$ has an induced emf of $${emf}\\ \\mathrm{V}$. What induced current flows (its direction opposes the change in flux)?`, val: ({ emf, R }) => emf / R, unit: 'A', disp: 'A', x: ({ emf, R }, a) => `Magnitude from Ohm's law: $I=\\varepsilon/R=${emf}/${R}=${a.slice(1, -1)}$. Lenz's law fixes only the *direction*: the induced current's own field opposes the change in flux.`, m: 'p1', bad: ({ emf, R }) => [emf * R] })
  gen(add, r, { n: 2, pick: (r) => ({ N: pk(r, [100, 400, 1000]), A: pk(r, [0.001, 0.005, 0.02]) }), q: ({ N, A }) => `A coil of $${N}$ turns and area $${A}\\ \\mathrm{m^2}$ is pulled out of a $0.5\\ \\mathrm{T}$ field (field perpendicular to its face) in $0.1\\ \\mathrm{s}$. What average emf is induced?`, val: ({ N, A }) => (N * A * 0.5) / 0.1, unit: 'V', disp: 'V', x: ({ N, A }, a) => `Flux falls from $BA=${fx(0.5 * A, 6)}\\ \\mathrm{Wb}$ to zero: $|\\varepsilon|=N\\dfrac{\\Delta\\Phi}{\\Delta t}=${N}\\cdot\\dfrac{${fx(0.5 * A, 6)}}{0.1}=${a.slice(1, -1)}$.`, m: 'p3', bad: ({ N, A }) => [N * A * 0.5] })
}

E['Electromagnetic waves'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ f: pk(r, [91.5e6, 100e6, 2.4e9, 5e14, 6e14, 1e18]) }), q: ({ f }) => `What is the wavelength of an electromagnetic wave of frequency $${num3(f)}\\ \\mathrm{Hz}$ in vacuum? ($c=2.998\\times10^8\\ \\mathrm{m/s}$)`, val: ({ f }) => C.c / f, unit: 'm', disp: 'm', x: ({ f }, a) => `$\\lambda=c/f=\\dfrac{2.998\\times10^8}{${num3(f)}}=${a.slice(1, -1)}$.`, m: 'p2', bad: ({ f }) => [C.c * f, f / C.c] })
  gen(add, r, { n: 3, pick: (r) => ({ t: pk(r, [1.28, 499, 498, 3.0e-3]) }), q: ({ t }) => `Radio waves take $${t}\\ \\mathrm{s}$ to reach a receiver. How far did they travel? ($c=2.998\\times10^8\\ \\mathrm{m/s}$)`, val: ({ t }) => C.c * t, unit: 'm', disp: 'm', x: ({ t }, a) => `$d=ct=(2.998\\times10^8)(${t})=${a.slice(1, -1)}\\ \\mathrm{m}$.`, m: 'a2', bad: ({ t }) => [t / C.c] })
  gen(add, r, { n: 2, pick: (r) => ({ B: pk(r, [1e-8, 5e-7, 2e-6]) }), q: ({ B }) => `The magnetic field amplitude of an EM wave is $${num3(B)}\\ \\mathrm{T}$. What is its electric field amplitude?`, val: ({ B }) => C.c * B, unit: 'V/m', disp: 'V\\,m^{-1}', x: ({ B }, a) => `In a plane EM wave $E=cB=(2.998\\times10^8)(${num3(B)})=${a.slice(1, -1)}$.`, m: 'p2', bad: ({ B }) => [B / C.c] })
}

// ================================================================================================
// WAVES AND OPTICS
// ================================================================================================
const W: Record<string, (r: Rng, add: Add) => void> = {}

W['Wave properties'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ w: pk(r, [20, 100, 628, 3140]) }), q: ({ w }) => `A wave is described by $y=A\\sin(${w}\\,t)$ with $t$ in seconds. What is its frequency?`, val: ({ w }) => w / (2 * Math.PI), unit: 'Hz', disp: 'Hz', x: ({ w }, a) => `Here $\\omega=${w}\\ \\mathrm{rad/s}$, so $f=\\omega/2\\pi=${w}/2\\pi=${a.slice(1, -1)}\\ \\mathrm{Hz}$.`, m: 'a2', bad: ({ w }) => [w, w * 2 * Math.PI] })
  gen(add, r, { n: 3, pick: (r) => ({ f: pk(r, [5, 20, 100, 440]) }), q: ({ f }) => `Find the angular frequency $\\omega$ of a wave of frequency $${f}\\ \\mathrm{Hz}$.`, val: ({ f }) => 2 * Math.PI * f, unit: 'rad/s', disp: 'rad\\,s^{-1}', x: ({ f }, a) => `$\\omega=2\\pi f=2\\pi(${f})=${a.slice(1, -1)}\\ \\mathrm{rad/s}$.`, m: 'a2', bad: ({ f }) => [f, f / (2 * Math.PI)] })
  gen(add, r, { n: 2, pick: (r) => ({ k: pk(r, [2, 5, 10]) }), q: ({ k }) => `A wave is described by $y=A\\sin(${k}x-6t)$ (SI units). What is its wavelength?`, val: ({ k }) => (2 * Math.PI) / k, unit: 'm', disp: 'm', x: ({ k }, a) => `The wavenumber is $k=${k}\\ \\mathrm{rad/m}$, and $\\lambda=2\\pi/k=${a.slice(1, -1)}\\ \\mathrm{m}$.`, m: 'c2', bad: ({ k }) => [k, 2 * Math.PI * k] })
}

W['Frequency, wavelength and period'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ n: pk(r, [30, 120, 600, 1800]), t: pk(r, [10, 30, 60]) }), q: ({ n, t }) => `$${n}$ complete waves pass a point in $${t}\\ \\mathrm{s}$. What is the frequency?`, val: ({ n, t }) => n / t, unit: 'Hz', disp: 'Hz', x: ({ n, t }, a) => `$f=\\dfrac{\\text{number of cycles}}{\\text{time}}=\\dfrac{${n}}{${t}}=${a.slice(1, -1)}\\ \\mathrm{Hz}$.`, m: 'a2', bad: ({ n, t }) => [t / n] })
  gen(add, r, { n: 3, pick: (r) => ({ T: pk(r, [0.002, 0.04, 0.5, 4]) }), q: ({ T: t }) => `A wave has period $${t}\\ \\mathrm{s}$. What is its frequency?`, val: ({ T: t }) => 1 / t, unit: 'Hz', disp: 'Hz', x: ({ T: t }, a) => `$f=1/T=1/${t}=${a.slice(1, -1)}\\ \\mathrm{Hz}$.`, m: 'a1', bad: ({ T: t }) => [t] })
}

W['Wave speed'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ f: pk(r, [5, 20, 256, 440, 1000]), l: pk(r, [0.1, 0.5, 1.5, 2.4]) }), q: ({ f, l }) => `A wave of frequency $${f}\\ \\mathrm{Hz}$ has wavelength $${l}\\ \\mathrm{m}$. What is its speed?`, val: ({ f, l }) => f * l, unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ f, l }, a) => `$v=f\\lambda=(${f})(${l})=${a.slice(1, -1)}\\ \\mathrm{m/s}$.`, m: 'a2', bad: ({ f, l }) => [f / l] })
  gen(add, r, { n: 3, pick: (r) => ({ T: pk(r, [20, 50, 100, 200]), mu: pk(r, [0.002, 0.005, 0.01]) }), q: ({ T: t, mu }) => `A string with linear density $${mu}\\ \\mathrm{kg/m}$ is under tension $${t}\\ \\mathrm{N}$. How fast do transverse waves travel along it?`, val: ({ T: t, mu }) => Math.sqrt(t / mu), unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ T: t, mu }, a) => `$v=\\sqrt{T/\\mu}=\\sqrt{${t}/${mu}}=${a.slice(1, -1)}\\ \\mathrm{m/s}$.`, m: 'p2', bad: ({ T: t, mu }) => [t / mu] })
  gen(add, r, { n: 2, pick: (r) => ({ f: pk(r, [100, 440, 1000]), v: pk(r, [340, 1500, 5000]) }), q: ({ f, v }) => `A sound wave of frequency $${f}\\ \\mathrm{Hz}$ travels at $${v}\\ \\mathrm{m/s}$. What is its wavelength?`, val: ({ f, v }) => v / f, unit: 'm', disp: 'm', x: ({ f, v }, a) => `$\\lambda=v/f=${v}/${f}=${a.slice(1, -1)}\\ \\mathrm{m}$.`, m: 'a2', bad: ({ f, v }) => [v * f] })
}

W['Superposition'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ a: pk(r, [2, 3, 5]), b: pk(r, [1, 4, 6]) }), q: ({ a, b }) => `Two waves of amplitudes $${a}\\ \\mathrm{cm}$ and $${b}\\ \\mathrm{cm}$ meet in phase at a point. What is the resultant amplitude?`, val: ({ a, b }) => a + b, unit: 'cm', disp: 'cm', x: ({ a, b }, A) => `In phase (constructive): amplitudes add, $${a}+${b}=${A.slice(1, -1)}\\ \\mathrm{cm}$.`, m: 'a1', bad: ({ a, b }) => [Math.abs(a - b)] })
  gen(add, r, { n: 3, pick: (r) => ({ a: pk(r, [7, 5, 9]), b: pk(r, [2, 3, 1]) }), q: ({ a, b }) => `Two waves of amplitudes $${a}\\ \\mathrm{cm}$ and $${b}\\ \\mathrm{cm}$ meet exactly out of phase ($180^\\circ$). What is the resultant amplitude?`, val: ({ a, b }) => a - b, unit: 'cm', disp: 'cm', x: ({ a, b }, A) => `Out of phase (destructive): amplitudes subtract, $${a}-${b}=${A.slice(1, -1)}\\ \\mathrm{cm}$.`, m: 'a1', bad: ({ a, b }) => [a + b] })
  gen(add, r, { n: 3, pick: (r) => ({ a: pk(r, [256, 440, 512]), b: pk(r, [4, 6, 3, 8]) }), q: ({ a, b }) => `Two tuning forks sound at $${a}\\ \\mathrm{Hz}$ and $${a + b}\\ \\mathrm{Hz}$ together. How many beats per second are heard?`, val: ({ b }) => b, unit: 'Hz', disp: 'Hz', x: ({ a, b }, A) => `Beat frequency $=|f_1-f_2|=|${a}-${a + b}|=${A.slice(1, -1)}\\ \\mathrm{Hz}$.`, m: 'a1', bad: ({ a, b }) => [a + b, 2 * a + b] })
}

W['Interference'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ l: pk(r, [500, 600, 650]), d: pk(r, [0.1, 0.25, 0.5]), L: pk(r, [1, 2, 3]) }), q: ({ l, d, L }) => `In a double-slit experiment, light of wavelength $${l}\\ \\mathrm{nm}$ passes through slits $${d}\\ \\mathrm{mm}$ apart onto a screen $${L}\\ \\mathrm{m}$ away. What is the fringe spacing?`, val: ({ l, d, L }) => ((l * 1e-9 * L) / (d * 1e-3)) * 1e3, unit: 'mm', disp: 'mm', x: ({ l, d, L }, a) => `$\\Delta y=\\dfrac{\\lambda L}{d}=\\dfrac{(${l}\\times10^{-9})(${L})}{${d}\\times10^{-3}}$ m $=${a.slice(1, -1)}\\ \\mathrm{mm}$.`, m: 'p3', bad: ({ l, d, L }) => [(l * 1e-9 * d * 1e-3) / L * 1e6, (l * 1e-9 * L) / (d * 1e-3)] })
  gen(add, r, { n: 2, pick: (r) => ({ l: pk(r, [400, 500, 600]), m: pk(r, [2, 3, 4]) }), q: ({ l, m }) => `Two coherent sources produce constructive interference at a point where the path difference is $${m}\\lambda$. If $\\lambda=${l}\\ \\mathrm{nm}$, what is the path difference in nm?`, val: ({ l, m }) => l * m, unit: 'nm', disp: 'nm', x: ({ l, m }, a) => `Constructive interference needs a path difference of a whole number of wavelengths: $${m}\\lambda=${m}(${l})=${a.slice(1, -1)}\\ \\mathrm{nm}$.`, m: 'a2', bad: ({ l, m }) => [l * (m + 0.5), l / m] })
}

W['Standing waves'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ v: pk(r, [100, 200, 320, 400]), L: pk(r, [0.5, 0.65, 1, 1.2]) }), q: ({ v, L }) => `A string fixed at both ends has length $${L}\\ \\mathrm{m}$ and wave speed $${v}\\ \\mathrm{m/s}$. What is its fundamental frequency?`, val: ({ v, L }) => v / (2 * L), unit: 'Hz', disp: 'Hz', x: ({ v, L }, a) => `$\\lambda_1=2L$, so $f_1=\\dfrac{v}{2L}=\\dfrac{${v}}{2(${L})}=${a.slice(1, -1)}\\ \\mathrm{Hz}$.`, m: 'p2', bad: ({ v, L }) => [v / L, v / (4 * L)] })
  gen(add, r, { n: 3, pick: (r) => ({ L: pk(r, [0.25, 0.5, 0.8, 1.7]) }), q: ({ L }) => `A pipe closed at one end has length $${L}\\ \\mathrm{m}$. Taking the speed of sound as $343\\ \\mathrm{m/s}$, what is its fundamental frequency?`, val: ({ L }) => 343 / (4 * L), unit: 'Hz', disp: 'Hz', x: ({ L }, a) => `A closed pipe has a node at the closed end and an antinode at the open end: $\\lambda_1=4L$, so $f_1=\\dfrac{v}{4L}=\\dfrac{343}{4(${L})}=${a.slice(1, -1)}\\ \\mathrm{Hz}$.`, m: 'p2', bad: ({ L }) => [343 / (2 * L)] })
  gen(add, r, { n: 3, pick: (r) => ({ L: pk(r, [0.3, 0.5, 0.75, 1.7]) }), q: ({ L }) => `A pipe open at both ends has length $${L}\\ \\mathrm{m}$. With $v=343\\ \\mathrm{m/s}$, what is its fundamental frequency?`, val: ({ L }) => 343 / (2 * L), unit: 'Hz', disp: 'Hz', x: ({ L }, a) => `Open–open pipe: antinodes at both ends, $\\lambda_1=2L$, $f_1=\\dfrac{v}{2L}=\\dfrac{343}{2(${L})}=${a.slice(1, -1)}\\ \\mathrm{Hz}$.`, m: 'p2', bad: ({ L }) => [343 / (4 * L)] })
  gen(add, r, { n: 2, pick: (r) => ({ f: pk(r, [110, 220, 262]), n: pk(r, [2, 3, 4, 5]) }), q: ({ f, n }) => `A string's fundamental frequency is $${f}\\ \\mathrm{Hz}$. What is the frequency of its $${n}$th harmonic?`, val: ({ f, n }) => f * n, unit: 'Hz', disp: 'Hz', x: ({ f, n }, a) => `$f_n=nf_1=${n}(${f})=${a.slice(1, -1)}\\ \\mathrm{Hz}$.`, m: 'a2', bad: ({ f, n }) => [f * (n + 1), f / n] })
}

W['Sound'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ T: pk(r, [0, 10, 20, 30, 35]) }), q: ({ T: t }) => `Estimate the speed of sound in air at $${t}^\\circ\\mathrm{C}$ using $v\\approx331+0.6\\,T$ (with $T$ in $^\\circ\\mathrm{C}$).`, val: ({ T: t }) => 331 + 0.6 * t, unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ T: t }, a) => `$v=331+0.6(${t})=${a.slice(1, -1)}\\ \\mathrm{m/s}$.`, m: 'a2', bad: ({ T: t }) => [331 + 6 * t + 100], tol: '0.5%' })
  gen(add, r, { n: 3, pick: (r) => ({ f: pk(r, [400, 500, 1000]), vs: pk(r, [20, 30, 40]) }), q: ({ f, vs }) => `An ambulance siren of $${f}\\ \\mathrm{Hz}$ approaches you at $${vs}\\ \\mathrm{m/s}$ (speed of sound $343\\ \\mathrm{m/s}$). What frequency do you hear?`, val: ({ f, vs }) => (f * 343) / (343 - vs), unit: 'Hz', disp: 'Hz', x: ({ f, vs }, a) => `Approaching source: $f'=f\\dfrac{v}{v-v_s}=${f}\\cdot\\dfrac{343}{343-${vs}}=${a.slice(1, -1)}\\ \\mathrm{Hz}$ (higher pitch).`, m: 'p3', bad: ({ f, vs }) => [(f * 343) / (343 + vs)] })
  gen(add, r, { n: 3, pick: (r) => ({ I: pk(r, [1e-6, 1e-4, 1e-2, 1]) }), q: ({ I }) => `What is the sound intensity level of a sound of intensity $${num3(I)}\\ \\mathrm{W/m^2}$? (Reference $I_0=10^{-12}\\ \\mathrm{W/m^2}$.)`, val: ({ I }) => 10 * Math.log10(I / 1e-12), unit: 'dB', disp: 'dB', x: ({ I }, a) => `$\\beta=10\\log_{10}\\dfrac{I}{I_0}=10\\log_{10}\\dfrac{${num3(I)}}{10^{-12}}=${a.slice(1, -1)}\\ \\mathrm{dB}$.`, m: 'p3', bad: ({ I }) => [Math.log10(I / 1e-12), 20 * Math.log10(I / 1e-12)] })
  gen(add, r, { n: 2, pick: (r) => ({ t: pk(r, [0.5, 1.2, 3]) }), q: ({ t }) => `You shout towards a cliff and hear the echo after $${t}\\ \\mathrm{s}$. How far away is the cliff? ($v=343\\ \\mathrm{m/s}$)`, val: ({ t }) => (343 * t) / 2, unit: 'm', disp: 'm', x: ({ t }, a) => `The sound travels there *and back*: $d=\\dfrac{vt}{2}=\\dfrac{(343)(${t})}{2}=${a.slice(1, -1)}\\ \\mathrm{m}$.`, m: 'a2', bad: ({ t }) => [343 * t] })
}

W['Reflection and refraction'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ n: pk(r, [1.33, 1.5, 1.52, 2.42]) }), q: ({ n }) => `The refractive index of a material is $${n}$. How fast does light travel in it? ($c=2.998\\times10^8\\ \\mathrm{m/s}$)`, val: ({ n }) => C.c / n, unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ n }, a) => `$v=c/n=\\dfrac{2.998\\times10^8}{${n}}=${a.slice(1, -1)}\\ \\mathrm{m/s}$.`, m: 'a2', bad: ({ n }) => [C.c * n] })
  gen(add, r, { n: 3, pick: (r) => ({ n: pk(r, [1.33, 1.5, 1.52, 2.42]) }), q: ({ n }) => `Find the critical angle for light going from a material of refractive index $${n}$ into air ($n=1$).`, val: ({ n }) => (Math.asin(1 / n) * 180) / Math.PI, unit: 'deg', disp: '^\\circ', x: ({ n }, a) => `Total internal reflection begins when $\\sin\\theta_c=\\dfrac{n_2}{n_1}=\\dfrac1{${n}}$, so $\\theta_c=${a.slice(1, -1)}$.`, m: 'p3', bad: ({ n }) => [(Math.asin(n / 2) * 180) / Math.PI, 90 - (Math.asin(1 / n) * 180) / Math.PI] })
  gen(add, r, { n: 2, pick: (r) => ({ th: pk(r, [20, 35, 50, 62]) }), q: ({ th }) => `A ray strikes a plane mirror with an angle of incidence of $${th}^\\circ$. By what angle is it deviated from its original direction?`, val: ({ th }) => 180 - 2 * th, unit: 'deg', disp: '^\\circ', x: ({ th }, a) => `The reflected ray makes $${th}^\\circ$ with the normal on the other side, so the angle between the incident ray's continued path and the reflected ray is $180^\\circ-2(${th}^\\circ)=${a.slice(1, -1)}$.`, m: 'c2', bad: ({ th }) => [2 * th, 90 - th] })
}

W["Snell's law"] = (r, add) => {
  gen(add, r, { n: 5, pick: (r) => ({ n2: pk(r, [1.33, 1.5, 1.52, 2.42]), th: pk(r, [20, 30, 40, 55]) }), q: ({ n2, th }) => `A ray in air hits a surface of refractive index $${n2}$ at $${th}^\\circ$ to the normal. What is the angle of refraction?`, val: ({ n2, th }) => (Math.asin(Math.sin((th * Math.PI) / 180) / n2) * 180) / Math.PI, unit: 'deg', disp: '^\\circ', x: ({ n2, th }, a) => `$n_1\\sin\\theta_1=n_2\\sin\\theta_2\\Rightarrow\\sin\\theta_2=\\dfrac{\\sin${th}^\\circ}{${n2}}$, so $\\theta_2=${a.slice(1, -1)}$ (bends towards the normal in the denser medium).`, m: 'p2', bad: ({ n2, th }) => [(Math.asin(Math.min(1, Math.sin((th * Math.PI) / 180) * n2)) * 180) / Math.PI || 90, th / n2] })
  gen(add, r, { n: 3, pick: (r) => ({ t1: pk(r, [30, 40, 50]), t2: pk(r, [20, 25, 30]) }), q: ({ t1, t2 }) => `Light passes from air into a medium; the angle of incidence is $${t1}^\\circ$ and the angle of refraction is $${t2}^\\circ$. What is the medium's refractive index?`, val: ({ t1, t2 }) => Math.sin((t1 * Math.PI) / 180) / Math.sin((t2 * Math.PI) / 180), x: ({ t1, t2 }, a) => `$n=\\dfrac{\\sin\\theta_1}{\\sin\\theta_2}=\\dfrac{\\sin${t1}^\\circ}{\\sin${t2}^\\circ}=${a.slice(1, -1)}$.`, m: 'p2', bad: ({ t1, t2 }) => [t1 / t2, Math.sin((t2 * Math.PI) / 180) / Math.sin((t1 * Math.PI) / 180)] })
}

W['Lenses and mirrors'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ f: pk(r, [10, 15, 20, 25]), d: pk(r, [30, 40, 50, 60]) }), q: ({ f, d }) => `An object is $${d}\\ \\mathrm{cm}$ from a converging lens of focal length $${f}\\ \\mathrm{cm}$. Where is the image (distance from the lens, in cm)?`, val: ({ f, d }) => (f * d) / (d - f), unit: 'cm', disp: 'cm', x: ({ f, d }, a) => `$\\dfrac1f=\\dfrac1{d_o}+\\dfrac1{d_i}\\Rightarrow\\dfrac1{d_i}=\\dfrac1{${f}}-\\dfrac1{${d}}$, so $d_i=${a.slice(1, -1)}\\ \\mathrm{cm}$ (real image, on the far side).`, m: 'p2', bad: ({ f, d }) => [(f * d) / (d + f), d - f] })
  gen(add, r, { n: 3, pick: (r) => ({ f: pk(r, [10, 20]), d: pk(r, [30, 60]) }), q: ({ f, d }) => `For an object $${d}\\ \\mathrm{cm}$ from a converging lens ($f=${f}\\ \\mathrm{cm}$), what is the magnitude of the lateral magnification?`, val: ({ f, d }) => f / (d - f), x: ({ f, d }, a) => `$d_i=\\dfrac{fd_o}{d_o-f}=${fx((f * d) / (d - f), 3)}$ cm and $|m|=\\dfrac{d_i}{d_o}=${a.slice(1, -1)}$ (the image is inverted).`, m: 'p3', bad: ({ f, d }) => [d / f, (d - f) / f] })
  gen(add, r, { n: 3, pick: (r) => ({ R: pk(r, [20, 30, 50, 80]) }), q: ({ R }) => `A concave spherical mirror has radius of curvature $${R}\\ \\mathrm{cm}$. What is its focal length?`, val: ({ R }) => R / 2, unit: 'cm', disp: 'cm', x: ({ R }, a) => `$f=R/2=${R}/2=${a.slice(1, -1)}\\ \\mathrm{cm}$.`, m: 'a1', bad: ({ R }) => [R * 2] })
  gen(add, r, { n: 2, pick: (r) => ({ f: pk(r, [0.1, 0.25, 0.5, 2]) }), q: ({ f }) => `What is the power of a lens with focal length $${f}\\ \\mathrm{m}$, in dioptres?`, val: ({ f }) => 1 / f, unit: '1/m', disp: 'D', x: ({ f }, a) => `$P=1/f=1/${f}=${a.slice(1, -1)}\\ \\mathrm{D}$ (focal length in metres).`, m: 'a1', bad: ({ f }) => [f] })
}

W['Diffraction'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ l: pk(r, [500, 600, 633]), a: pk(r, [0.05, 0.1, 0.2]), L: pk(r, [1, 2, 3]) }), q: ({ l, a, L }) => `Light of wavelength $${l}\\ \\mathrm{nm}$ passes through a single slit of width $${a}\\ \\mathrm{mm}$. On a screen $${L}\\ \\mathrm{m}$ away, how far from the centre is the first dark fringe? (Small angles.)`, val: ({ l, a, L }) => ((l * 1e-9 * L) / (a * 1e-3)) * 1e3, unit: 'mm', disp: 'mm', x: ({ l, a, L }, A) => `First minimum: $a\\sin\\theta=\\lambda$, so $y\\approx\\dfrac{\\lambda L}{a}=\\dfrac{(${l}\\times10^{-9})(${L})}{${a}\\times10^{-3}}$ m $=${A.slice(1, -1)}\\ \\mathrm{mm}$.`, m: 'p3', bad: ({ l, a, L }) => [(2 * l * 1e-9 * L) / (a * 1e-3) * 1e3, (l * 1e-9 * L) / (2 * a * 1e-3) * 1e3] })
  gen(add, r, { n: 3, pick: (r) => ({ N: pk(r, [300, 500, 600]), l: pk(r, [450, 550, 650]) }), q: ({ N, l }) => `A diffraction grating has $${N}$ lines per mm. At what angle is the first-order maximum for $${l}\\ \\mathrm{nm}$ light?`, val: ({ N, l }) => (Math.asin((l * 1e-9) / (1e-3 / N)) * 180) / Math.PI, unit: 'deg', disp: '^\\circ', x: ({ N, l }, a) => `The slit spacing is $d=\\dfrac{1\\ \\mathrm{mm}}{${N}}=${fx(1e6 / N, 1)}\\ \\mathrm{nm}$. First order: $d\\sin\\theta=\\lambda$, so $\\sin\\theta=\\dfrac{${l}}{${fx(1e6 / N, 1)}}$ and $\\theta=${a.slice(1, -1)}$.`, m: 'p3', bad: ({ N, l }) => [(Math.asin((2 * l * 1e-9) / (1e-3 / N)) * 180) / Math.PI || 80] })
}

W['Electromagnetic spectrum'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ l: pk(r, [400, 450, 550, 650, 700]) }), q: ({ l }) => `What is the frequency of visible light with wavelength $${l}\\ \\mathrm{nm}$? ($c=2.998\\times10^8\\ \\mathrm{m/s}$)`, val: ({ l }) => C.c / (l * 1e-9), unit: 'Hz', disp: 'Hz', x: ({ l }, a) => `$f=c/\\lambda=\\dfrac{2.998\\times10^8}{${l}\\times10^{-9}}=${a.slice(1, -1)}\\ \\mathrm{Hz}$.`, m: 'p2', bad: ({ l }) => [C.c / (l * 1e-6)] })
  gen(add, r, { n: 3, pick: (r) => ({ f: pk(r, [88e6, 98.5e6, 105e6, 2.45e9]) }), q: ({ f }) => `A radio/microwave source broadcasts at $${num3(f)}\\ \\mathrm{Hz}$. What is its wavelength in vacuum?`, val: ({ f }) => C.c / f, unit: 'm', disp: 'm', x: ({ f }, a) => `$\\lambda=c/f=\\dfrac{2.998\\times10^8}{${num3(f)}}=${a.slice(1, -1)}\\ \\mathrm{m}$.`, m: 'p2', bad: ({ f }) => [C.c * f] })
}

// ================================================================================================
// THERMODYNAMICS
// ================================================================================================
const TH: Record<string, (r: Rng, add: Add) => void> = {}

TH['Temperature and heat'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ c: pk(r, [-40, 0, 25, 37, 100, 300]) }), q: ({ c }) => `Convert $${c}^\\circ\\mathrm{C}$ to kelvin.`, val: ({ c }) => c + 273.15, unit: 'K', disp: 'K', x: ({ c }, a) => `$T_K=T_C+273.15=${c}+273.15=${a.slice(1, -1)}\\ \\mathrm{K}$.`, m: 'a1', bad: ({ c }) => [c - 273.15, c + 273.15 + 100], tol: '0.1%' })
  gen(add, r, { n: 3, pick: (r) => ({ f: pk(r, [32, 50, 68, 98.6, 212, -4]) }), q: ({ f }) => `Convert $${f}^\\circ\\mathrm{F}$ to degrees Celsius.`, val: ({ f }) => ((f - 32) * 5) / 9, x: ({ f }, a) => `$T_C=\\tfrac59(T_F-32)=\\tfrac59(${f}-32)=${a.slice(1, -1)}\\ ^\\circ\\mathrm{C}$.`, m: 'a2', tol: '0.5%', bad: ({ f }) => [(f - 32) / 1.8 + 10, f * 0.55] })
  gen(add, r, { n: 2, pick: (r) => ({ m: pk(r, [0.5, 1, 2, 5]), dT: pk(r, [10, 20, 40]) }), q: ({ m, dT }) => `How much heat is needed to raise the temperature of $${m}\\ \\mathrm{kg}$ of water by $${dT}\\ \\mathrm{K}$? ($c=4186\\ \\mathrm{J\\,kg^{-1}K^{-1}}$)`, val: ({ m, dT }) => m * 4186 * dT, unit: 'J', disp: 'J', x: ({ m, dT }, a) => `$Q=mc\\Delta T=(${m})(4186)(${dT})=${a.slice(1, -1)}\\ \\mathrm{J}$.`, m: 'p1', bad: ({ m, dT }) => [4186 * dT] })
}

TH['Thermal expansion'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ L: pk(r, [1, 10, 50, 200]), dT: pk(r, [20, 40, 80]) }), q: ({ L, dT }) => `A steel rail ($\\alpha=12\\times10^{-6}\\ \\mathrm{K^{-1}}$) is $${L}\\ \\mathrm{m}$ long. By how much does it expand when its temperature rises by $${dT}\\ \\mathrm{K}$?`, val: ({ L, dT }) => 12e-6 * L * dT, unit: 'm', disp: 'm', x: ({ L, dT }, a) => `$\\Delta L=\\alpha L\\Delta T=(12\\times10^{-6})(${L})(${dT})=${a.slice(1, -1)}\\ \\mathrm{m}$.`, m: 'p2', bad: ({ L, dT }) => [12e-6 * dT, 12e-6 * L] })
  gen(add, r, { n: 3, pick: (r) => ({ V: pk(r, [0.5, 1, 2]), dT: pk(r, [20, 50, 80]) }), q: ({ V, dT }) => `A liquid has volume expansion coefficient $\\beta=9.5\\times10^{-4}\\ \\mathrm{K^{-1}}$. A $${V}\\ \\mathrm{L}$ sample is heated by $${dT}\\ \\mathrm{K}$. By how many litres does it expand?`, val: ({ V, dT }) => 9.5e-4 * V * dT, unit: 'L', disp: 'L', x: ({ V, dT }, a) => `$\\Delta V=\\beta V\\Delta T=(9.5\\times10^{-4})(${V})(${dT})=${a.slice(1, -1)}\\ \\mathrm{L}$.`, m: 'p2', bad: ({ V, dT }) => [9.5e-4 * dT] })
}

TH['Specific heat capacity'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ m: pk(r, [0.2, 0.5, 1.5]), c: pk(r, [385, 900, 450]), dT: pk(r, [30, 50, 75]) }), q: ({ m, c, dT }) => `How much heat is needed to warm a $${m}\\ \\mathrm{kg}$ block (specific heat $${c}\\ \\mathrm{J\\,kg^{-1}K^{-1}}$) by $${dT}\\ \\mathrm{K}$?`, val: ({ m, c, dT }) => m * c * dT, unit: 'J', disp: 'J', x: ({ m, c, dT }, a) => `$Q=mc\\Delta T=(${m})(${c})(${dT})=${a.slice(1, -1)}\\ \\mathrm{J}$.`, m: 'p1', bad: ({ m, c, dT }) => [c * dT] })
  gen(add, r, { n: 3, pick: (r) => ({ m1: pk(r, [0.1, 0.2, 0.5]), T1: pk(r, [60, 80, 90]), m2: pk(r, [0.3, 0.5, 1]), T2: pk(r, [10, 15, 20]) }), q: ({ m1, T1, m2, T2 }) => `$${m1}\\ \\mathrm{kg}$ of water at $${T1}^\\circ\\mathrm{C}$ is mixed with $${m2}\\ \\mathrm{kg}$ of water at $${T2}^\\circ\\mathrm{C}$ in an insulated container. What is the final temperature (in $^\\circ\\mathrm{C}$)?`, val: ({ m1, T1, m2, T2 }) => (m1 * T1 + m2 * T2) / (m1 + m2), x: ({ m1, T1, m2, T2 }, a) => `Heat lost = heat gained, same $c$: $m_1(T_1-T_f)=m_2(T_f-T_2)\\Rightarrow T_f=\\dfrac{m_1T_1+m_2T_2}{m_1+m_2}=${a.slice(1, -1)}\\ ^\\circ\\mathrm{C}$.`, m: 'p2', tol: '0.5%', bad: ({ T1, T2 }) => [(T1 + T2) / 2 + 1, T1 + T2] })
  gen(add, r, { n: 2, pick: (r) => ({ P: pk(r, [100, 500, 1000]), t: pk(r, [60, 120, 300]) }), q: ({ P, t }) => `A $${P}\\ \\mathrm{W}$ heater warms $1\\ \\mathrm{kg}$ of water ($c=4186\\ \\mathrm{J\\,kg^{-1}K^{-1}}$) for $${t}\\ \\mathrm{s}$ with no losses. What is the temperature rise?`, val: ({ P, t }) => (P * t) / 4186, unit: 'K', disp: 'K', x: ({ P, t }, a) => `$Pt=mc\\Delta T\\Rightarrow\\Delta T=\\dfrac{(${P})(${t})}{(1)(4186)}=${a.slice(1, -1)}\\ \\mathrm{K}$.`, m: 'p2', bad: ({ P, t }) => [(P * t) / 418.6] })
}

TH['Latent heat'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ m: pk(r, [0.1, 0.25, 0.5, 2]) }), q: ({ m }) => `How much heat melts $${m}\\ \\mathrm{kg}$ of ice at $0^\\circ\\mathrm{C}$? ($L_f=3.34\\times10^5\\ \\mathrm{J/kg}$)`, val: ({ m }) => m * 3.34e5, unit: 'J', disp: 'J', x: ({ m }, a) => `$Q=mL_f=(${m})(3.34\\times10^5)=${a.slice(1, -1)}\\ \\mathrm{J}$ — the temperature stays at $0^\\circ\\mathrm{C}$ during the change of phase.`, m: 'p1', bad: ({ m }) => [m * 2.26e6, m * 4186 * 100] })
  gen(add, r, { n: 3, pick: (r) => ({ m: pk(r, [0.05, 0.2, 1, 1.5]) }), q: ({ m }) => `How much heat boils away $${m}\\ \\mathrm{kg}$ of water already at $100^\\circ\\mathrm{C}$? ($L_v=2.26\\times10^6\\ \\mathrm{J/kg}$)`, val: ({ m }) => m * 2.26e6, unit: 'J', disp: 'J', x: ({ m }, a) => `$Q=mL_v=(${m})(2.26\\times10^6)=${a.slice(1, -1)}\\ \\mathrm{J}$.`, m: 'p1', bad: ({ m }) => [m * 3.34e5] })
  gen(add, r, { n: 2, pick: (r) => ({ m: pk(r, [0.1, 0.2, 0.5]) }), q: ({ m }) => `How much heat turns $${m}\\ \\mathrm{kg}$ of ice at $0^\\circ\\mathrm{C}$ into water at $20^\\circ\\mathrm{C}$? ($L_f=3.34\\times10^5\\ \\mathrm{J/kg}$, $c_w=4186\\ \\mathrm{J\\,kg^{-1}K^{-1}}$)`, val: ({ m }) => m * 3.34e5 + m * 4186 * 20, unit: 'J', disp: 'J', x: ({ m }, a) => `Two stages: melt, then warm. $Q=mL_f+mc\\Delta T=(${m})(3.34\\times10^5)+(${m})(4186)(20)=${a.slice(1, -1)}\\ \\mathrm{J}$.`, m: 'p3', bad: ({ m }) => [m * 3.34e5, m * 4186 * 20] })
}

TH['Ideal gases'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ n: pk(r, [0.5, 1, 2, 3]), T: pk(r, [273, 300, 350, 500]), V: pk(r, [10, 22.4, 25, 50]) }), q: ({ n, T: t, V }) => `Find the pressure of $${n}\\ \\mathrm{mol}$ of an ideal gas at $${t}\\ \\mathrm{K}$ in a $${V}\\ \\mathrm{L}$ container. ($R=8.314\\ \\mathrm{J\\,mol^{-1}K^{-1}}$)`, val: ({ n, T: t, V }) => (n * 8.314 * t) / (V * 1e-3), unit: 'Pa', disp: 'Pa', x: ({ n, T: t, V }, a) => `$P=\\dfrac{nRT}{V}=\\dfrac{(${n})(8.314)(${t})}{${V}\\times10^{-3}}=${a.slice(1, -1)}\\ \\mathrm{Pa}$. Convert litres to $\\mathrm{m^3}$.`, m: 'p2', bad: ({ n, T: t, V }) => [(n * 8.314 * t) / V] })
  gen(add, r, { n: 3, pick: (r) => ({ T: pk(r, [200, 300, 400, 600]) }), q: ({ T: t }) => `What is the average translational kinetic energy of a gas molecule at $${t}\\ \\mathrm{K}$? ($k_B=1.381\\times10^{-23}\\ \\mathrm{J/K}$)`, val: ({ T: t }) => 1.5 * C.kB * t, unit: 'J', disp: 'J', x: ({ T: t }, a) => `$\\overline{KE}=\\tfrac32k_BT=\\tfrac32(1.381\\times10^{-23})(${t})=${a.slice(1, -1)}\\ \\mathrm{J}$.`, m: 'p2', bad: ({ T: t }) => [C.kB * t, 1.5 * C.kB * t * 1e3] })
  gen(add, r, { n: 3, pick: (r) => ({ T: pk(r, [273, 300, 400, 600]), M: pk(r, [0.002, 0.028, 0.032, 0.044]) }), q: ({ T: t, M }) => `Find the rms speed of gas molecules of molar mass $${M}\\ \\mathrm{kg/mol}$ at $${t}\\ \\mathrm{K}$.`, val: ({ T: t, M }) => Math.sqrt((3 * 8.314 * t) / M), unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ T: t, M }, a) => `$v_\\text{rms}=\\sqrt{\\dfrac{3RT}{M}}=\\sqrt{\\dfrac{3(8.314)(${t})}{${M}}}=${a.slice(1, -1)}\\ \\mathrm{m/s}$.`, m: 'p3', bad: ({ T: t, M }) => [(3 * 8.314 * t) / M, Math.sqrt((8.314 * t) / M)] })
  gen(add, r, { n: 2, pick: (r) => ({ P: pk(r, [1e5, 2e5]), V: pk(r, [1e-3, 5e-3]), T: pk(r, [300, 400]) }), q: ({ P, V, T: t }) => `How many molecules are in a gas at $${num3(P)}\\ \\mathrm{Pa}$, $${num3(V)}\\ \\mathrm{m^3}$ and $${t}\\ \\mathrm{K}$? ($k_B=1.381\\times10^{-23}\\ \\mathrm{J/K}$)`, val: ({ P, V, T: t }) => (P * V) / (C.kB * t), x: ({ P, V, T: t }, a) => `$PV=Nk_BT\\Rightarrow N=\\dfrac{PV}{k_BT}=\\dfrac{(${num3(P)})(${num3(V)})}{(1.381\\times10^{-23})(${t})}=${a.slice(1, -1)}$.`, m: 'p3', bad: ({ P, V, T: t }) => [(P * V) / (8.314 * t)] })
}

TH['Gas laws'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ P1: pk(r, [1, 2, 3]), V1: pk(r, [4, 6, 12]), V2: pk(r, [2, 3, 8]) }), q: ({ P1, V1, V2 }) => `A gas at $${P1}\\ \\mathrm{atm}$ in $${V1}\\ \\mathrm{L}$ is compressed isothermally to $${V2}\\ \\mathrm{L}$. What is the new pressure?`, val: ({ P1, V1, V2 }) => (P1 * V1) / V2, unit: 'atm', disp: 'atm', x: ({ P1, V1, V2 }, a) => `Boyle's law: $P_1V_1=P_2V_2\\Rightarrow P_2=\\dfrac{(${P1})(${V1})}{${V2}}=${a.slice(1, -1)}\\ \\mathrm{atm}$.`, m: 'p1', bad: ({ P1, V1, V2 }) => [(P1 * V2) / V1] })
  gen(add, r, { n: 3, pick: (r) => ({ V1: pk(r, [2, 5, 10]), T1: pk(r, [250, 300, 350]), T2: pk(r, [400, 500, 600]) }), q: ({ V1, T1, T2 }) => `A gas occupies $${V1}\\ \\mathrm{L}$ at $${T1}\\ \\mathrm{K}$. It is heated at constant pressure to $${T2}\\ \\mathrm{K}$. What is its new volume?`, val: ({ V1, T1, T2 }) => (V1 * T2) / T1, unit: 'L', disp: 'L', x: ({ V1, T1, T2 }, a) => `Charles's law: $V_1/T_1=V_2/T_2\\Rightarrow V_2=${V1}\\cdot\\dfrac{${T2}}{${T1}}=${a.slice(1, -1)}\\ \\mathrm{L}$ (temperatures in kelvin).`, m: 'p1', bad: ({ V1, T1, T2 }) => [(V1 * T1) / T2] })
  gen(add, r, { n: 3, pick: (r) => ({ P1: pk(r, [1, 2, 3]), T1: pk(r, [27, 20, 0]), T2: pk(r, [127, 100, 87]) }), q: ({ P1, T1, T2 }) => `A rigid container of gas at $${P1}\\ \\mathrm{atm}$ and $${T1}^\\circ\\mathrm{C}$ is heated to $${T2}^\\circ\\mathrm{C}$. What is the final pressure? (Remember to convert to kelvin.)`, val: ({ P1, T1, T2 }) => (P1 * (T2 + 273.15)) / (T1 + 273.15), unit: 'atm', disp: 'atm', x: ({ P1, T1, T2 }, a) => `Gay-Lussac: $P_1/T_1=P_2/T_2$ with $T$ in kelvin: $P_2=${P1}\\cdot\\dfrac{${T2 + 273.15}}{${T1 + 273.15}}=${a.slice(1, -1)}\\ \\mathrm{atm}$.`, m: 'p2', bad: ({ P1, T1, T2 }) => [(P1 * T2) / T1 || P1 * 2] })
  gen(add, r, { n: 2, pick: (r) => ({ P1: pk(r, [1, 2]), V1: pk(r, [3, 6]), T1: pk(r, [300]), P2: pk(r, [2, 4]), T2: pk(r, [450, 600]) }), q: ({ P1, V1, T1, P2, T2 }) => `A gas has $P_1=${P1}\\ \\mathrm{atm}$, $V_1=${V1}\\ \\mathrm{L}$ and $T_1=${T1}\\ \\mathrm{K}$. It changes to $P_2=${P2}\\ \\mathrm{atm}$ and $T_2=${T2}\\ \\mathrm{K}$. What is $V_2$?`, val: ({ P1, V1, T1, P2, T2 }) => (P1 * V1 * T2) / (T1 * P2), unit: 'L', disp: 'L', x: ({ P1, V1, T1, P2, T2 }, a) => `Combined gas law: $\\dfrac{P_1V_1}{T_1}=\\dfrac{P_2V_2}{T_2}\\Rightarrow V_2=\\dfrac{(${P1})(${V1})(${T2})}{(${T1})(${P2})}=${a.slice(1, -1)}\\ \\mathrm{L}$.`, m: 'p2', bad: ({ P1, V1, T1, P2, T2 }) => [(P2 * V1 * T2) / (T1 * P1)] })
}

TH['First law of thermodynamics'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ Q: pk(r, [500, 800, 1200, 2000]), W: pk(r, [100, 300, 450]) }), q: ({ Q, W }) => `A gas absorbs $${Q}\\ \\mathrm{J}$ of heat and does $${W}\\ \\mathrm{J}$ of work on its surroundings. What is the change in its internal energy?`, val: ({ Q, W }) => Q - W, unit: 'J', disp: 'J', x: ({ Q, W }, a) => `$\\Delta U=Q-W$ (with $W$ the work done *by* the gas): $${Q}-${W}=${a.slice(1, -1)}\\ \\mathrm{J}$.`, m: 'a2', bad: ({ Q, W }) => [Q + W] })
  gen(add, r, { n: 3, pick: (r) => ({ P: pk(r, [1e5, 2e5, 1.5e5]), dV: pk(r, [0.001, 0.003, 0.005]) }), q: ({ P, dV }) => `A gas expands at a constant pressure of $${num3(P)}\\ \\mathrm{Pa}$ by $${dV}\\ \\mathrm{m^3}$. How much work does it do?`, val: ({ P, dV }) => P * dV, unit: 'J', disp: 'J', x: ({ P, dV }, a) => `$W=P\\Delta V=(${num3(P)})(${dV})=${a.slice(1, -1)}\\ \\mathrm{J}$.`, m: 'p1', bad: ({ P, dV }) => [P / dV] })
  gen(add, r, { n: 2, pick: (r) => ({ U: pk(r, [300, 600]), W: pk(r, [200, 500]) }), q: ({ U, W }) => `In an adiabatic process the internal energy of a gas rises by $${U}\\ \\mathrm{J}$. How much work was done *on* the gas?`, val: ({ U }) => U, unit: 'J', disp: 'J', x: ({ U }, a) => `Adiabatic means $Q=0$, so $\\Delta U=-W_\\text{by}=W_\\text{on}$: $${a.slice(1, -1)}\\ \\mathrm{J}$ of work was done on the gas.`, m: 'c2', bad: ({ U }) => [-U * 2, U * 3] })
}

TH['Internal energy'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ n: pk(r, [1, 2, 3]), T: pk(r, [273, 300, 400]) }), q: ({ n, T: t }) => `What is the internal energy of $${n}\\ \\mathrm{mol}$ of a monatomic ideal gas at $${t}\\ \\mathrm{K}$?`, val: ({ n, T: t }) => 1.5 * n * 8.314 * t, unit: 'J', disp: 'J', x: ({ n, T: t }, a) => `$U=\\tfrac32nRT=\\tfrac32(${n})(8.314)(${t})=${a.slice(1, -1)}\\ \\mathrm{J}$.`, m: 'p2', bad: ({ n, T: t }) => [2.5 * n * 8.314 * t, n * 8.314 * t] })
  gen(add, r, { n: 3, pick: (r) => ({ n: pk(r, [1, 2, 4]), dT: pk(r, [20, 50, 100]) }), q: ({ n, dT }) => `The temperature of $${n}\\ \\mathrm{mol}$ of monatomic ideal gas rises by $${dT}\\ \\mathrm{K}$. What is $\\Delta U$?`, val: ({ n, dT }) => 1.5 * n * 8.314 * dT, unit: 'J', disp: 'J', x: ({ n, dT }, a) => `$\\Delta U=\\tfrac32nR\\Delta T=\\tfrac32(${n})(8.314)(${dT})=${a.slice(1, -1)}\\ \\mathrm{J}$ — for an ideal gas it depends only on the temperature change.`, m: 'p2', bad: ({ n, dT }) => [2.5 * n * 8.314 * dT] })
}

TH['Work and heat transfer'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ k: pk(r, [0.8, 205, 401]), A: pk(r, [0.01, 0.05, 2]), dT: pk(r, [10, 30, 50]), L: pk(r, [0.005, 0.02, 0.1, 0.2]) }), q: ({ k, A, dT, L }) => `Heat flows through a slab of conductivity $${k}\\ \\mathrm{W\\,m^{-1}K^{-1}}$, area $${A}\\ \\mathrm{m^2}$ and thickness $${L}\\ \\mathrm{m}$ with a temperature difference of $${dT}\\ \\mathrm{K}$ across it. What is the rate of heat transfer?`, val: ({ k, A, dT, L }) => (k * A * dT) / L, unit: 'W', disp: 'W', x: ({ k, A, dT, L }, a) => `Conduction: $\\dfrac{Q}{t}=\\dfrac{kA\\Delta T}{L}=\\dfrac{(${k})(${A})(${dT})}{${L}}=${a.slice(1, -1)}\\ \\mathrm{W}$.`, m: 'p2', bad: ({ k, A, dT, L }) => [(k * A * dT) * L] })
  gen(add, r, { n: 3, pick: (r) => ({ A: pk(r, [0.5, 1, 2]), T: pk(r, [300, 500, 1000]) }), q: ({ A, T: t }) => `A black body ($\\varepsilon=1$) of area $${A}\\ \\mathrm{m^2}$ is at $${t}\\ \\mathrm{K}$. What power does it radiate? ($\\sigma=5.67\\times10^{-8}\\ \\mathrm{W\\,m^{-2}K^{-4}}$)`, val: ({ A, T: t }) => C.sigSB * A * t ** 4, unit: 'W', disp: 'W', x: ({ A, T: t }, a) => `Stefan–Boltzmann: $P=\\sigma AT^4=(5.67\\times10^{-8})(${A})(${t})^4=${a.slice(1, -1)}\\ \\mathrm{W}$ (note the 4th power).`, m: 'p2', bad: ({ A, T: t }) => [C.sigSB * A * t ** 2, C.sigSB * A * t] })
  gen(add, r, { n: 2, pick: (r) => ({ f: pk(r, [2, 3, 4]) }), q: ({ f }) => `The absolute temperature of a radiating object is multiplied by $${f}$. By what factor does its radiated power increase?`, val: ({ f }) => f ** 4, x: ({ f }, a) => `$P\\propto T^4$, so the power increases by $${f}^4=${a.slice(1, -1)}$.`, m: 'c2', bad: ({ f }) => [f ** 2, f] })
}

TH['Entropy'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ Q: pk(r, [300, 1000, 5000]), T: pk(r, [273, 300, 400, 500]) }), q: ({ Q, T: t }) => `A reservoir at constant temperature $${t}\\ \\mathrm{K}$ absorbs $${Q}\\ \\mathrm{J}$ of heat reversibly. What is its entropy change?`, val: ({ Q, T: t }) => Q / t, unit: 'J/K', disp: 'J\\,K^{-1}', x: ({ Q, T: t }, a) => `$\\Delta S=\\dfrac{Q_\\text{rev}}{T}=\\dfrac{${Q}}{${t}}=${a.slice(1, -1)}\\ \\mathrm{J/K}$.`, m: 'p1', bad: ({ Q, T: t }) => [Q * t, t / Q] })
  gen(add, r, { n: 3, pick: (r) => ({ m: pk(r, [0.1, 0.5, 1]) }), q: ({ m }) => `Find the entropy change when $${m}\\ \\mathrm{kg}$ of ice melts at $273.15\\ \\mathrm{K}$. ($L_f=3.34\\times10^5\\ \\mathrm{J/kg}$)`, val: ({ m }) => (m * 3.34e5) / 273.15, unit: 'J/K', disp: 'J\\,K^{-1}', x: ({ m }, a) => `$\\Delta S=\\dfrac{mL_f}{T}=\\dfrac{(${m})(3.34\\times10^5)}{273.15}=${a.slice(1, -1)}\\ \\mathrm{J/K}$ (positive: melting increases disorder).`, m: 'p2', bad: ({ m }) => [(m * 3.34e5) / 373.15] })
  gen(add, r, { n: 2, pick: (r) => ({ Q: pk(r, [600, 1200]), Th: pk(r, [400, 600]), Tc: pk(r, [300, 200]) }), q: ({ Q, Th, Tc }) => `$${Q}\\ \\mathrm{J}$ of heat flows from a hot reservoir at $${Th}\\ \\mathrm{K}$ to a cold one at $${Tc}\\ \\mathrm{K}$. What is the total entropy change of the two reservoirs?`, val: ({ Q, Th, Tc }) => Q / Tc - Q / Th, unit: 'J/K', disp: 'J\\,K^{-1}', x: ({ Q, Th, Tc }, a) => `$\\Delta S=-\\dfrac{Q}{T_h}+\\dfrac{Q}{T_c}=-\\dfrac{${Q}}{${Th}}+\\dfrac{${Q}}{${Tc}}=${a.slice(1, -1)}\\ \\mathrm{J/K}$ — positive, as the second law demands for spontaneous heat flow.`, m: 'p3', bad: ({ Q, Th, Tc }) => [Q / Th - Q / Tc, Q / Tc] })
}

TH['Second law of thermodynamics'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ Th: pk(r, [400, 500, 600, 800]), Tc: pk(r, [250, 300, 350]) }), q: ({ Th, Tc }) => `What is the maximum (Carnot) efficiency of an engine operating between $${Th}\\ \\mathrm{K}$ and $${Tc}\\ \\mathrm{K}$? Give it as a percentage.`, val: ({ Th, Tc }) => (1 - Tc / Th) * 100, percent: true, x: ({ Th, Tc }, a) => `$e_\\text{max}=1-\\dfrac{T_c}{T_h}=1-\\dfrac{${Tc}}{${Th}}=${fx(1 - Tc / Th, 4)}=${a.slice(1, -1)}\\%$. Temperatures must be in kelvin.`, m: 'p2', bad: ({ Th, Tc }) => [(Tc / Th) * 100, (1 - Tc / Th) * 200 > 100 ? 95 : (1 - Tc / Th) * 200] })
  gen(add, r, { n: 3, pick: (r) => ({ Qh: pk(r, [500, 1000, 2000]), e: pk(r, [20, 30, 40]) }), q: ({ Qh, e }) => `An engine with efficiency $${e}\\%$ absorbs $${Qh}\\ \\mathrm{J}$ of heat per cycle. How much work does it do per cycle?`, val: ({ Qh, e }) => (Qh * e) / 100, unit: 'J', disp: 'J', x: ({ Qh, e }, a) => `$W=eQ_h=${e / 100}\\times${Qh}=${a.slice(1, -1)}\\ \\mathrm{J}$.`, m: 'a2', bad: ({ Qh, e }) => [(Qh * (100 - e)) / 100] })
  gen(add, r, { n: 3, pick: (r) => ({ Qh: pk(r, [600, 1000, 1500]), W: pk(r, [150, 200, 300]) }), q: ({ Qh, W }) => `An engine takes in $${Qh}\\ \\mathrm{J}$ and does $${W}\\ \\mathrm{J}$ of work in one cycle. How much heat does it reject to the cold reservoir?`, val: ({ Qh, W }) => Qh - W, unit: 'J', disp: 'J', x: ({ Qh, W }, a) => `Energy conservation per cycle: $Q_c=Q_h-W=${Qh}-${W}=${a.slice(1, -1)}\\ \\mathrm{J}$ — the second law forbids $Q_c=0$.`, m: 'a1', bad: ({ Qh, W }) => [Qh + W] })
  gen(add, r, { n: 2, pick: (r) => ({ Th: pk(r, [300, 310]), Tc: pk(r, [260, 270]) }), q: ({ Th, Tc }) => `What is the maximum coefficient of performance of a refrigerator working between a cold space at $${Tc}\\ \\mathrm{K}$ and surroundings at $${Th}\\ \\mathrm{K}$?`, val: ({ Th, Tc }) => Tc / (Th - Tc), x: ({ Th, Tc }, a) => `$\\mathrm{COP}_\\text{max}=\\dfrac{T_c}{T_h-T_c}=\\dfrac{${Tc}}{${Th - Tc}}=${a.slice(1, -1)}$.`, m: 'p3', bad: ({ Th, Tc }) => [Th / (Th - Tc), (Th - Tc) / Tc] })
}

// ================================================================================================
// RELATIVITY
// ================================================================================================
const gamma = (b: number) => 1 / Math.sqrt(1 - b * b)
const R_: Record<string, (r: Rng, add: Add) => void> = {}

R_['Classical versus relativistic mechanics'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ a: pk(r, [0.5, 0.8, 0.9]), b: pk(r, [0.5, 0.6, 0.9]) }), q: ({ a, b }) => `A spaceship moves at $${a}c$ relative to Earth and fires a probe forward at $${b}c$ relative to the ship. What speed does Earth measure for the probe, as a multiple of $c$? (Use relativistic velocity addition.)`, val: ({ a, b }) => (a + b) / (1 + a * b), unit: undefined, x: ({ a, b }, A) => `$u=\\dfrac{v+u'}{1+vu'/c^2}=\\dfrac{${a}+${b}}{1+(${a})(${b})}=${A.slice(1, -1)}\\,c$ — less than the classical $${fx(a + b, 2)}c$, and always below $c$.`, m: 'p3', bad: ({ a, b }) => [a + b, Math.abs(a - b)] })
  gen(add, r, { n: 3, pick: (r) => ({ v: pk(r, [3e3, 3e4, 3e6, 3e7]) }), q: ({ v }) => `What is $v/c$ for an object moving at $${num3(v)}\\ \\mathrm{m/s}$? (Take $c=3.00\\times10^8\\ \\mathrm{m/s}$.) Newtonian mechanics is accurate when this is very small.`, val: ({ v }) => v / 3e8, x: ({ v }, a) => `$\\beta=v/c=\\dfrac{${num3(v)}}{3.00\\times10^8}=${a.slice(1, -1)}$.`, m: 'a2', bad: ({ v }) => [v / 3e7, v * 3e8] })
}

R_["Einstein's postulates"] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ v: pk(r, [0.5, 0.8, 0.99]) }), q: ({ v }) => `A spaceship moving at $${v}c$ shines a laser pulse forward. What speed does an observer on Earth measure for the pulse, as a multiple of $c$?`, val: () => 1, x: () => `The second postulate: the speed of light in vacuum is the same ($c$) in all inertial frames, regardless of the motion of source or observer. The answer is $1\\,c$, not $(1+v/c)c$.`, m: 'c2', bad: ({ v }) => [1 + v, v, 2], tol: '0.5%' })
}

R_['Speed of light'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ d: pk(r, [3.84e8, 1.496e11, 7.78e11, 4.0e16]) }), q: ({ d }) => `How long does light take to travel $${num3(d)}\\ \\mathrm{m}$? ($c=2.998\\times10^8\\ \\mathrm{m/s}$)`, val: ({ d }) => d / C.c, unit: 's', disp: 's', x: ({ d }, a) => `$t=d/c=\\dfrac{${num3(d)}}{2.998\\times10^8}=${a.slice(1, -1)}\\ \\mathrm{s}$.`, m: 'a2', bad: ({ d }) => [d * C.c] })
  gen(add, r, { n: 2, pick: (r) => ({ y: pk(r, [1, 4.37, 8.6, 100]) }), q: ({ y }) => `How far is $${y}$ light-years in metres? (One year $=3.156\\times10^7\\ \\mathrm{s}$, $c=2.998\\times10^8\\ \\mathrm{m/s}$.)`, val: ({ y }) => y * 3.156e7 * C.c, unit: 'm', disp: 'm', x: ({ y }, a) => `$d=c\\,t=(2.998\\times10^8)(${y}\\times3.156\\times10^7)=${a.slice(1, -1)}\\ \\mathrm{m}$.`, m: 'a3', bad: ({ y }) => [y * 3.156e7, y * C.c] })
}

R_['Time dilation'] = (r, add) => {
  gen(add, r, { n: 5, pick: (r) => ({ b: pk(r, [0.5, 0.8, 0.9, 0.95, 0.99, 0.6]) }), q: ({ b }) => `Find the Lorentz factor $\\gamma$ for a speed of $${b}c$.`, val: ({ b }) => gamma(b), x: ({ b }, a) => `$\\gamma=\\dfrac1{\\sqrt{1-v^2/c^2}}=\\dfrac1{\\sqrt{1-${b}^2}}=${a.slice(1, -1)}$.`, m: 'p2', bad: ({ b }) => [Math.sqrt(1 - b * b), 1 / (1 - b * b)] })
  gen(add, r, { n: 4, pick: (r) => ({ b: pk(r, [0.6, 0.8, 0.9, 0.95]), t: pk(r, [1, 5, 10, 30]) }), q: ({ b, t }) => `A clock moves at $${b}c$ relative to you. When $${t}\\ \\mathrm{s}$ pass on it, how much time passes for you?`, val: ({ b, t }) => gamma(b) * t, unit: 's', disp: 's', x: ({ b, t }, a) => `Moving clocks run slow: $\\Delta t=\\gamma\\Delta t_0=\\dfrac{${t}}{\\sqrt{1-${b}^2}}=${a.slice(1, -1)}\\ \\mathrm{s}$ (the proper time $\\Delta t_0$ is on the moving clock).`, m: 'p3', bad: ({ b, t }) => [t / gamma(b), t * b] })
  gen(add, r, { n: 3, pick: (r) => ({ b: pk(r, [0.8, 0.9, 0.99]), T: pk(r, [4, 10, 20]) }), q: ({ b, T: t }) => `A traveller flies at $${b}c$ for a trip lasting $${t}$ years in Earth's frame. How many years pass for the traveller?`, val: ({ b, T: t }) => t / gamma(b), unit: 'yr', disp: 'yr', x: ({ b, T: t }, a) => `The traveller measures the proper time: $\\Delta t_0=\\dfrac{\\Delta t}{\\gamma}=${t}\\sqrt{1-${b}^2}=${a.slice(1, -1)}$ years.`, m: 'p3', bad: ({ b, T: t }) => [t * gamma(b)] })
}

R_['Length contraction'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ b: pk(r, [0.6, 0.8, 0.9, 0.99]), L: pk(r, [10, 50, 100, 200]) }), q: ({ b, L }) => `A rod of proper length $${L}\\ \\mathrm{m}$ moves lengthwise past you at $${b}c$. How long do you measure it to be?`, val: ({ b, L }) => L / gamma(b), unit: 'm', disp: 'm', x: ({ b, L }, a) => `$L=\\dfrac{L_0}{\\gamma}=L_0\\sqrt{1-v^2/c^2}=${L}\\sqrt{1-${b}^2}=${a.slice(1, -1)}\\ \\mathrm{m}$.`, m: 'p3', bad: ({ b, L }) => [L * gamma(b)] })
  gen(add, r, { n: 2, pick: (r) => ({ b: pk(r, [0.8, 0.9]), d: pk(r, [4, 8]) }), q: ({ b, d }) => `The distance between two stars is $${d}$ light-years in their rest frame. How far is it for a spaceship travelling between them at $${b}c$ (in light-years)?`, val: ({ b, d }) => d / gamma(b), unit: 'ly', disp: 'ly', x: ({ b, d }, a) => `$L=L_0/\\gamma=${d}\\sqrt{1-${b}^2}=${a.slice(1, -1)}$ light-years.`, m: 'p3', bad: ({ b, d }) => [d * gamma(b)] })
}

R_['Relativistic energy and momentum'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ b: pk(r, [0.6, 0.8, 0.9, 0.99]) }), q: ({ b }) => `What is the total energy of an electron moving at $${b}c$ in MeV? (Rest energy $0.511\\ \\mathrm{MeV}$.)`, val: ({ b }) => 0.511 * gamma(b), unit: 'MeV', disp: 'MeV', x: ({ b }, a) => `$E=\\gamma mc^2=\\dfrac{0.511}{\\sqrt{1-${b}^2}}=${a.slice(1, -1)}\\ \\mathrm{MeV}$.`, m: 'p3', bad: ({ b }) => [0.511 * (gamma(b) - 1), 0.511 * b] })
  gen(add, r, { n: 4, pick: (r) => ({ b: pk(r, [0.6, 0.8, 0.9, 0.99]) }), q: ({ b }) => `What is the kinetic energy of an electron moving at $${b}c$, in MeV? (Rest energy $0.511\\ \\mathrm{MeV}$.)`, val: ({ b }) => 0.511 * (gamma(b) - 1), unit: 'MeV', disp: 'MeV', x: ({ b }, a) => `$K=(\\gamma-1)mc^2=(${fx(gamma(b), 4)}-1)(0.511)=${a.slice(1, -1)}\\ \\mathrm{MeV}$. At high speed this far exceeds $\\tfrac12mv^2$.`, m: 'p3', bad: ({ b }) => [0.511 * gamma(b), 0.5 * 0.511 * b * b] })
  gen(add, r, { n: 3, pick: (r) => ({ b: pk(r, [0.6, 0.8, 0.9]) }), q: ({ b }) => `What is the momentum of an electron at $${b}c$, in units of $\\mathrm{MeV}/c$? (Rest energy $0.511\\ \\mathrm{MeV}$.)`, val: ({ b }) => gamma(b) * 0.511 * b, unit: 'MeV/c', disp: 'MeV/c', x: ({ b }, a) => `$pc=\\gamma mc^2\\beta=${fx(gamma(b), 4)}(0.511)(${b})$, so $p=${a.slice(1, -1)}\\ \\mathrm{MeV}/c$.`, m: 'p3', bad: ({ b }) => [0.511 * b, gamma(b) * 0.511] })
}

R_['Mass-energy equivalence'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ m: pk(r, [1e-3, 1, 1e-6, 0.5]) }), q: ({ m }) => `How much energy is equivalent to a mass of $${num3(m)}\\ \\mathrm{kg}$? ($c=2.998\\times10^8\\ \\mathrm{m/s}$)`, val: ({ m }) => m * C.c * C.c, unit: 'J', disp: 'J', x: ({ m }, a) => `$E=mc^2=(${num3(m)})(2.998\\times10^8)^2=${a.slice(1, -1)}\\ \\mathrm{J}$.`, m: 'p2', bad: ({ m }) => [m * C.c, m * C.c * C.c * 2] })
  gen(add, r, { n: 3, pick: (r) => ({ E: pk(r, [1e9, 4e13, 1e16, 3.6e6]) }), q: ({ E: e }) => `How much mass is converted to release $${num3(e)}\\ \\mathrm{J}$? ($c=2.998\\times10^8\\ \\mathrm{m/s}$)`, val: ({ E: e }) => e / (C.c * C.c), unit: 'kg', disp: 'kg', x: ({ E: e }, a) => `$m=E/c^2=\\dfrac{${num3(e)}}{(2.998\\times10^8)^2}=${a.slice(1, -1)}\\ \\mathrm{kg}$.`, m: 'p2', bad: ({ E: e }) => [e / C.c] })
  gen(add, r, { n: 2, pick: (r) => ({ m: pk(r, [1, 2, 0.5]) }), q: ({ m }) => `Convert a mass of $${m}\\ \\mathrm{u}$ to energy in MeV. ($1\\ \\mathrm{u}\\ \\leftrightarrow\\ 931.5\\ \\mathrm{MeV}/c^2$)`, val: ({ m }) => m * 931.5, unit: 'MeV', disp: 'MeV', x: ({ m }, a) => `$E=mc^2=${m}\\times931.5=${a.slice(1, -1)}\\ \\mathrm{MeV}$.`, m: 'a2', bad: ({ m }) => [m / 931.5] })
}

R_['Lorentz transformations at an introductory level'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ b: pk(r, [0.6, 0.8]), x: pk(r, [100, 300, 500]), t: pk(r, [0.2e-6, 1e-6, 2e-6]) }), q: ({ b, x, t }) => `In frame S an event occurs at $x=${x}\\ \\mathrm{m}$, $t=${num3(t)}\\ \\mathrm{s}$. Frame S$'$ moves at $${b}c$ along $+x$. What is $x'$ for the event? (Use $c=3.00\\times10^8\\ \\mathrm{m/s}$.)`, val: ({ b, x, t }) => gamma(b) * (x - b * 3e8 * t), unit: 'm', disp: 'm', x: ({ b, x, t }, a) => `$x'=\\gamma(x-vt)=${fx(gamma(b), 4)}\\big(${x}-(${b})(3\\times10^8)(${num3(t)})\\big)=${a.slice(1, -1)}\\ \\mathrm{m}$.`, m: 'p3', bad: ({ b, x, t }) => [gamma(b) * (x + b * 3e8 * t), x - b * 3e8 * t] })
  gen(add, r, { n: 2, pick: (r) => ({ b: pk(r, [0.6, 0.8]), u: pk(r, [0.5, 0.9]) }), q: ({ b, u }) => `Frame S$'$ moves at $${b}c$ relative to S. An object moves at $${u}c$ in S$'$ in the same direction. What is its speed in S, as a multiple of $c$?`, val: ({ b, u }) => (b + u) / (1 + b * u), x: ({ b, u }, a) => `$u=\\dfrac{u'+v}{1+u'v/c^2}=\\dfrac{${u}+${b}}{1+(${u})(${b})}=${a.slice(1, -1)}c$.`, m: 'p3', bad: ({ b, u }) => [b + u, b * u] })
}

// ================================================================================================
// INTRODUCTORY QUANTUM PHYSICS
// ================================================================================================
const Q: Record<string, (r: Rng, add: Add) => void> = {}
const hc = 1239.84 // eV nm

Q['Wave-particle duality'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ v: pk(r, [1e6, 2e6, 5e6]) }), q: ({ v }) => `Find the de Broglie wavelength of an electron moving at $${num3(v)}\\ \\mathrm{m/s}$. ($h=6.626\\times10^{-34}\\ \\mathrm{J\\,s}$, $m_e=9.109\\times10^{-31}\\ \\mathrm{kg}$)`, val: ({ v }) => C.hP / (C.me * v), unit: 'm', disp: 'm', x: ({ v }, a) => `$\\lambda=\\dfrac{h}{mv}=\\dfrac{6.626\\times10^{-34}}{(9.109\\times10^{-31})(${num3(v)})}=${a.slice(1, -1)}\\ \\mathrm{m}$ — comparable to atomic spacings, which is why electrons diffract from crystals.`, m: 'p2', bad: ({ v }) => [(C.hP * v) / C.me] })
  gen(add, r, { n: 2, pick: (r) => ({ m: pk(r, [0.145, 0.057]), v: pk(r, [40, 25]) }), q: ({ m, v }) => `What is the de Broglie wavelength of a $${m}\\ \\mathrm{kg}$ ball moving at $${v}\\ \\mathrm{m/s}$?`, val: ({ m, v }) => C.hP / (m * v), unit: 'm', disp: 'm', x: ({ m, v }, a) => `$\\lambda=\\dfrac{h}{mv}=\\dfrac{6.626\\times10^{-34}}{(${m})(${v})}=${a.slice(1, -1)}\\ \\mathrm{m}$ — far too small to observe, which is why everyday objects do not show wave behaviour.`, m: 'p2', bad: ({ m, v }) => [C.hP * m * v] })
}

Q['Photoelectric effect'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ l: pk(r, [200, 250, 300, 350]), w: pk(r, [2.1, 2.3, 4.3, 4.7]) }), q: ({ l, w }) => `Light of wavelength $${l}\\ \\mathrm{nm}$ falls on a metal of work function $${w}\\ \\mathrm{eV}$. What is the maximum kinetic energy of the emitted electrons, in eV? ($hc=1239.8\\ \\mathrm{eV\\,nm}$)`, val: ({ l, w }) => hc / l - w, unit: 'eV', disp: 'eV', x: ({ l, w }, a) => `$E_\\gamma=\\dfrac{hc}{\\lambda}=\\dfrac{1239.8}{${l}}=${fx(hc / l, 3)}\\ \\mathrm{eV}$, so $K_\\text{max}=E_\\gamma-\\phi=${fx(hc / l, 3)}-${w}=${a.slice(1, -1)}\\ \\mathrm{eV}$.`, m: 'p3', bad: ({ l, w }) => [hc / l, hc / l + w, w - hc / l] })
  gen(add, r, { n: 3, pick: (r) => ({ w: pk(r, [2.28, 4.08, 4.7, 5.1]) }), q: ({ w }) => `What is the threshold frequency for a metal with work function $${w}\\ \\mathrm{eV}$? ($h=4.136\\times10^{-15}\\ \\mathrm{eV\\,s}$)`, val: ({ w }) => w / 4.136e-15, unit: 'Hz', disp: 'Hz', x: ({ w }, a) => `$f_0=\\phi/h=\\dfrac{${w}}{4.136\\times10^{-15}}=${a.slice(1, -1)}\\ \\mathrm{Hz}$. Below $f_0$ no electrons are emitted, however intense the light.`, m: 'p2', bad: ({ w }) => [w * 4.136e-15, w / 6.626e-34] })
  gen(add, r, { n: 3, pick: (r) => ({ K: pk(r, [0.5, 1.2, 2.5]) }), q: ({ K }) => `Photoelectrons have a maximum kinetic energy of $${K}\\ \\mathrm{eV}$. What stopping potential is needed to halt them?`, val: ({ K }) => K, unit: 'V', disp: 'V', x: ({ K }, a) => `$eV_s=K_\\text{max}$, so $V_s=${a.slice(1, -1)}\\ \\mathrm{V}$ (numerically equal to $K$ in eV).`, m: 'c2', bad: ({ K }) => [K * 2, K / 2, K * 1.602e-19] })
}

Q["Planck's constant"] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ f: pk(r, [4.5e14, 6e14, 7.5e14, 1e15, 3e16]) }), q: ({ f }) => `Find the energy of a photon of frequency $${num3(f)}\\ \\mathrm{Hz}$, in joules. ($h=6.626\\times10^{-34}\\ \\mathrm{J\\,s}$)`, val: ({ f }) => C.hP * f, unit: 'J', disp: 'J', x: ({ f }, a) => `$E=hf=(6.626\\times10^{-34})(${num3(f)})=${a.slice(1, -1)}\\ \\mathrm{J}$.`, m: 'p1', bad: ({ f }) => [C.hP / f, f / C.hP] })
  gen(add, r, { n: 3, pick: (r) => ({ f: pk(r, [4.5e14, 6e14, 7.5e14, 1e15]) }), q: ({ f }) => `Find the energy of a photon of frequency $${num3(f)}\\ \\mathrm{Hz}$, in eV. ($h=4.136\\times10^{-15}\\ \\mathrm{eV\\,s}$)`, val: ({ f }) => 4.136e-15 * f, unit: 'eV', disp: 'eV', x: ({ f }, a) => `$E=hf=(4.136\\times10^{-15})(${num3(f)})=${a.slice(1, -1)}\\ \\mathrm{eV}$.`, m: 'p1', bad: ({ f }) => [4.136e-15 / f, f * 6.626e-34] })
}

Q['Photons'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ l: pk(r, [400, 500, 550, 650, 800]) }), q: ({ l }) => `What is the energy of a photon of wavelength $${l}\\ \\mathrm{nm}$, in eV? ($hc=1239.8\\ \\mathrm{eV\\,nm}$)`, val: ({ l }) => hc / l, unit: 'eV', disp: 'eV', x: ({ l }, a) => `$E=\\dfrac{hc}{\\lambda}=\\dfrac{1239.8}{${l}}=${a.slice(1, -1)}\\ \\mathrm{eV}$ — a handy shortcut: $E(\\mathrm{eV})\\approx1240/\\lambda(\\mathrm{nm})$.`, m: 'p1', bad: ({ l }) => [hc * l, l / hc] })
  gen(add, r, { n: 3, pick: (r) => ({ P: pk(r, [1, 5, 100]), l: pk(r, [500, 633, 1064]) }), q: ({ P, l }) => `A $${P}\\ \\mathrm{mW}$ laser emits light of wavelength $${l}\\ \\mathrm{nm}$. How many photons does it emit per second? ($h=6.626\\times10^{-34}\\ \\mathrm{J\\,s}$, $c=2.998\\times10^8\\ \\mathrm{m/s}$)`, val: ({ P, l }) => (P * 1e-3) / ((C.hP * C.c) / (l * 1e-9)), x: ({ P, l }, a) => `$E_\\gamma=\\dfrac{hc}{\\lambda}=${num3((C.hP * C.c) / (l * 1e-9))}\\ \\mathrm{J}$, so $N=\\dfrac{P}{E_\\gamma}=\\dfrac{${P}\\times10^{-3}}{${num3((C.hP * C.c) / (l * 1e-9))}}=${a.slice(1, -1)}\\ \\mathrm{s^{-1}}$.`, m: 'p3', bad: ({ P, l }) => [(P * 1e-3 * l * 1e-9) / (C.hP * C.c) * 1e3] })
  gen(add, r, { n: 3, pick: (r) => ({ l: pk(r, [400, 550, 700]) }), q: ({ l }) => `What is the momentum of a photon of wavelength $${l}\\ \\mathrm{nm}$? ($h=6.626\\times10^{-34}\\ \\mathrm{J\\,s}$)`, val: ({ l }) => C.hP / (l * 1e-9), unit: 'kg*m/s', disp: 'kg\\,m\\,s^{-1}', x: ({ l }, a) => `$p=\\dfrac{h}{\\lambda}=\\dfrac{6.626\\times10^{-34}}{${l}\\times10^{-9}}=${a.slice(1, -1)}\\ \\mathrm{kg\\,m/s}$.`, m: 'p2', bad: ({ l }) => [C.hP * l * 1e-9] })
}

Q['de Broglie wavelength'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ V: pk(r, [50, 100, 150, 1000, 10000]) }), q: ({ V }) => `Find the de Broglie wavelength of an electron accelerated from rest through $${V}\\ \\mathrm{V}$. (Use $\\lambda=h/\\sqrt{2m_eeV}$.)`, val: ({ V }) => (C.hP / Math.sqrt(2 * C.me * C.qe * V)) * 1e9, unit: 'nm', disp: 'nm', x: ({ V }, a) => `$p=\\sqrt{2m_eeV}$, so $\\lambda=\\dfrac{h}{\\sqrt{2m_eeV}}=\\dfrac{6.626\\times10^{-34}}{\\sqrt{2(9.109\\times10^{-31})(1.602\\times10^{-19})(${V})}}\\,\\mathrm{m}=${a.slice(1, -1)}\\ \\mathrm{nm}$. (Rule of thumb: $\\lambda\\approx1.226/\\sqrt{V}$ nm with $V$ in volts.)`, m: 'p3', bad: ({ V }) => [C.hP / Math.sqrt(C.me * C.qe * V) * 1e9, C.hP / (2 * C.me * C.qe * V) * 1e9] })
  gen(add, r, { n: 3, pick: (r) => ({ p: pk(r, [1e-24, 5e-25, 2e-23]) }), q: ({ p }) => `A particle has momentum $${num3(p)}\\ \\mathrm{kg\\,m/s}$. What is its de Broglie wavelength?`, val: ({ p }) => C.hP / p, unit: 'm', disp: 'm', x: ({ p }, a) => `$\\lambda=h/p=\\dfrac{6.626\\times10^{-34}}{${num3(p)}}=${a.slice(1, -1)}\\ \\mathrm{m}$.`, m: 'a2', bad: ({ p }) => [C.hP * p] })
}

Q['Atomic energy levels'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ n: pk(r, [1, 2, 3, 4, 5]) }), q: ({ n }) => `What is the energy of the $n=${n}$ level of hydrogen, in eV?`, val: ({ n }) => -13.6 / (n * n), unit: 'eV', disp: 'eV', x: ({ n }, a) => `$E_n=-\\dfrac{13.6}{n^2}\\ \\mathrm{eV}=-\\dfrac{13.6}{${n * n}}=${a.slice(1, -1)}\\ \\mathrm{eV}$ (negative: the electron is bound).`, m: 'a2', bad: ({ n }) => [13.6 / (n * n), -13.6 / n, -13.6 * n * n] })
  gen(add, r, { n: 4, pick: (r) => ({ hi: pk(r, [3, 4, 5, 6]), lo: pk(r, [1, 2]) }), q: ({ hi, lo }) => `A hydrogen atom drops from $n=${hi}$ to $n=${lo}$. What is the energy of the photon emitted, in eV?`, val: ({ hi, lo }) => 13.6 * (1 / (lo * lo) - 1 / (hi * hi)), unit: 'eV', disp: 'eV', x: ({ hi, lo }, a) => `$\\Delta E=13.6\\left(\\dfrac1{${lo}^2}-\\dfrac1{${hi}^2}\\right)=${a.slice(1, -1)}\\ \\mathrm{eV}$.`, m: 'p2', bad: ({ hi, lo }) => [13.6 * (1 / lo - 1 / hi), 13.6 * (1 / (lo * lo) + 1 / (hi * hi))] })
  gen(add, r, { n: 3, pick: (r) => ({ hi: pk(r, [3, 4, 5]), lo: pk(r, [2]) }), q: ({ hi, lo }) => `Find the wavelength of the photon emitted when hydrogen drops from $n=${hi}$ to $n=${lo}$ (in nm). ($hc=1239.8\\ \\mathrm{eV\\,nm}$)`, val: ({ hi, lo }) => hc / (13.6 * (1 / (lo * lo) - 1 / (hi * hi))), unit: 'nm', disp: 'nm', x: ({ hi, lo }, a) => `$\\Delta E=13.6\\left(\\tfrac14-\\tfrac1{${hi * hi}}\\right)=${fx(13.6 * (1 / (lo * lo) - 1 / (hi * hi)), 4)}\\ \\mathrm{eV}$, so $\\lambda=\\dfrac{1239.8}{\\Delta E}=${a.slice(1, -1)}\\ \\mathrm{nm}$ (a Balmer line, in the visible).`, m: 'p3', bad: ({ hi, lo }) => [hc * 13.6 * (1 / (lo * lo) - 1 / (hi * hi))] })
}

Q['Bohr model'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ n: pk(r, [1, 2, 3, 4]) }), q: ({ n }) => `What is the Bohr radius of the $n=${n}$ orbit of hydrogen, in nm? ($a_0=0.0529\\ \\mathrm{nm}$)`, val: ({ n }) => 0.0529 * n * n, unit: 'nm', disp: 'nm', x: ({ n }, a) => `$r_n=n^2a_0=${n * n}(0.0529)=${a.slice(1, -1)}\\ \\mathrm{nm}$.`, m: 'a2', bad: ({ n }) => [0.0529 * n, 0.0529 / (n * n)] })
  gen(add, r, { n: 3, pick: (r) => ({ n: pk(r, [1, 2, 3]) }), q: ({ n }) => `What is the orbital speed of the electron in the $n=${n}$ Bohr orbit of hydrogen? ($v_n=2.19\\times10^6/n\\ \\mathrm{m/s}$)`, val: ({ n }) => 2.19e6 / n, unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ n }, a) => `$v_n=\\dfrac{2.19\\times10^6}{n}=\\dfrac{2.19\\times10^6}{${n}}=${a.slice(1, -1)}\\ \\mathrm{m/s}$ (about $c/137$ for $n=1$).`, m: 'a2', bad: ({ n }) => [2.19e6 * n, 2.19e6 / (n * n)] })
  gen(add, r, { n: 3, pick: (r) => ({ n: pk(r, [1, 2, 3]) }), q: ({ n }) => `Bohr's quantisation rule fixes the angular momentum of the $n=${n}$ orbit. Express it in units of $\\hbar$.`, val: ({ n }) => n, x: ({ n }, a) => `$L_n=n\\hbar=${a.slice(1, -1)}\\hbar$ — angular momentum is quantised in whole multiples of $\\hbar=h/2\\pi$.`, m: 'm2', bad: ({ n }) => [n * n, n + 1, 2 * n] })
}

Q['Basic quantum numbers'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ n: pk(r, [1, 2, 3, 4]) }), q: ({ n }) => `How many orbitals (distinct $l,m_l$ combinations) are there in shell $n=${n}$?`, val: ({ n }) => n * n, x: ({ n }, a) => `Each $l=0,\\dots,n-1$ has $2l+1$ values of $m_l$; summing gives $n^2=${a.slice(1, -1)}$.`, m: 'c2', bad: ({ n }) => [2 * n * n, n, n + 1] })
  gen(add, r, { n: 4, pick: (r) => ({ n: pk(r, [1, 2, 3, 4]) }), q: ({ n }) => `What is the maximum number of electrons that can occupy shell $n=${n}$?`, val: ({ n }) => 2 * n * n, x: ({ n }, a) => `Two spin states per orbital: $2n^2=2(${n * n})=${a.slice(1, -1)}$ (Pauli exclusion principle).`, m: 'c2', bad: ({ n }) => [n * n, 2 * n, 4 * n] })
  gen(add, r, { n: 4, pick: (r) => ({ l: pk(r, [0, 1, 2, 3]) }), q: ({ l }) => `For orbital angular momentum quantum number $l=${l}$, how many values of $m_l$ are allowed?`, val: ({ l }) => 2 * l + 1, x: ({ l }, a) => `$m_l=-l,\\dots,+l$, which is $2l+1=${a.slice(1, -1)}$ values.`, m: 'm2', bad: ({ l }) => [2 * l, l, l + 1] })
}

Q['Heisenberg uncertainty principle'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ dx: pk(r, [1e-10, 1e-9, 1e-14]) }), q: ({ dx }) => `A particle is confined to a region of width $\\Delta x=${num3(dx)}\\ \\mathrm{m}$. Using $\\Delta x\\,\\Delta p\\ge\\hbar/2$, what is the minimum uncertainty in its momentum? ($\\hbar=1.055\\times10^{-34}\\ \\mathrm{J\\,s}$)`, val: ({ dx }) => 1.055e-34 / (2 * dx), unit: 'kg*m/s', disp: 'kg\\,m\\,s^{-1}', x: ({ dx }, a) => `$\\Delta p\\ge\\dfrac{\\hbar}{2\\Delta x}=\\dfrac{1.055\\times10^{-34}}{2(${num3(dx)})}=${a.slice(1, -1)}\\ \\mathrm{kg\\,m/s}$.`, m: 'p2', bad: ({ dx }) => [1.055e-34 / dx, 1.055e-34 * dx] })
  gen(add, r, { n: 2, pick: (r) => ({ dx: pk(r, [1e-10, 5e-11]) }), q: ({ dx }) => `An electron is confined to $\\Delta x=${num3(dx)}\\ \\mathrm{m}$ (about an atom). What is the minimum uncertainty in its velocity? ($\\hbar=1.055\\times10^{-34}$, $m_e=9.109\\times10^{-31}\\ \\mathrm{kg}$)`, val: ({ dx }) => 1.055e-34 / (2 * dx * C.me), unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ dx }, a) => `$\\Delta v\\ge\\dfrac{\\hbar}{2m\\Delta x}=\\dfrac{1.055\\times10^{-34}}{2(9.109\\times10^{-31})(${num3(dx)})}=${a.slice(1, -1)}\\ \\mathrm{m/s}$ — a large fraction of typical atomic electron speeds.`, m: 'p3', bad: ({ dx }) => [1.055e-34 / (dx * C.me), 1.055e-34 / (2 * dx)] })
  gen(add, r, { n: 2, pick: (r) => ({ dt: pk(r, [1e-8, 1e-15]) }), q: ({ dt }) => `An excited state lives for about $${num3(dt)}\\ \\mathrm{s}$. Using $\\Delta E\\,\\Delta t\\ge\\hbar/2$, what is the minimum energy uncertainty in eV? ($\\hbar=6.582\\times10^{-16}\\ \\mathrm{eV\\,s}$)`, val: ({ dt }) => 6.582e-16 / (2 * dt), unit: 'eV', disp: 'eV', x: ({ dt }, a) => `$\\Delta E\\ge\\dfrac{\\hbar}{2\\Delta t}=\\dfrac{6.582\\times10^{-16}}{2(${num3(dt)})}=${a.slice(1, -1)}\\ \\mathrm{eV}$ — short-lived states have broad spectral lines.`, m: 'p2', bad: ({ dt }) => [6.582e-16 / dt] })
}

Q['Introductory wave functions and probability'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ n: pk(r, [1, 2, 3]), L: pk(r, [0.1, 0.5, 1]) }), q: ({ n, L }) => `An electron is in a one-dimensional box of width $${L}\\ \\mathrm{nm}$. What is the energy of the $n=${n}$ state, in eV? ($E_n=n^2h^2/8mL^2$; $h=6.626\\times10^{-34}$, $m_e=9.109\\times10^{-31}$)`, val: ({ n, L }) => (n * n * C.hP * C.hP) / (8 * C.me * (L * 1e-9) ** 2) / C.qe, unit: 'eV', disp: 'eV', x: ({ n, L }, a) => `$E_n=\\dfrac{n^2h^2}{8mL^2}=\\dfrac{${n * n}(6.626\\times10^{-34})^2}{8(9.109\\times10^{-31})(${L}\\times10^{-9})^2}\\ \\mathrm{J}=${a.slice(1, -1)}\\ \\mathrm{eV}$. Halving the box quadruples every level.`, m: 'p3', bad: ({ n, L }) => [(n * C.hP * C.hP) / (8 * C.me * (L * 1e-9) ** 2) / C.qe * 3, ((n * n * C.hP * C.hP) / (8 * C.me * (L * 1e-9) ** 2) / C.qe) * 4] })
  gen(add, r, { n: 3, pick: (r) => ({ p: pk(r, [0.2, 0.05, 0.4]), dx: pk(r, [0.1, 0.5, 2]) }), q: ({ p, dx }) => `A normalised wave function gives $|\\psi|^2=${p}\\ \\mathrm{nm^{-1}}$ over a small interval of width $${dx}\\ \\mathrm{nm}$ (treat it as constant there). What is the probability of finding the particle in that interval?`, val: ({ p, dx }) => p * dx, x: ({ p, dx }, a) => `Probability $\\approx|\\psi|^2\\,\\Delta x=(${p})(${dx})=${a.slice(1, -1)}$. The probability *density* $|\\psi|^2$ has to be multiplied by a width.`, m: 'c2', bad: ({ p, dx }) => [p / dx, p + dx] })
  gen(add, r, { n: 2, pick: (r) => ({ L: pk(r, [2, 5, 10]) }), q: ({ L }) => `A particle in a box of width $${L}\\ \\mathrm{nm}$ has the normalised wave function $\\psi(x)=\\sqrt{2/L}\\,\\sin(\\pi x/L)$. What is $|\\psi|^2$ at the centre of the box, in $\\mathrm{nm^{-1}}$?`, val: ({ L }) => 2 / L, x: ({ L }, a) => `At $x=L/2$: $\\sin(\\pi/2)=1$, so $|\\psi|^2=\\dfrac2L=\\dfrac2{${L}}=${a.slice(1, -1)}\\ \\mathrm{nm^{-1}}$ (the density peak).`, m: 'p3', bad: ({ L }) => [Math.sqrt(2 / L), 1 / L] })
}

// ================================================================================================
// MODERN AND NUCLEAR PHYSICS
// ================================================================================================
const N: Record<string, (r: Rng, add: Add) => void> = {}
const U = 931.5 // MeV per u

N['Atomic structure'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => AZ(r, [[12, 6], [14, 7], [16, 8], [56, 26], [63, 29], [235, 92], [238, 92]] as Array<[number, number]>), q: ({ A, Z }) => `A nucleus has mass number $A=${A}$ and atomic number $Z=${Z}$. How many neutrons does it contain?`, val: ({ A, Z }) => A - Z, x: ({ A, Z }, a) => `$N=A-Z=${A}-${Z}=${a.slice(1, -1)}$.`, m: 'a1', bad: ({ A, Z }) => [A + Z, Z, A] })
  gen(add, r, { n: 3, pick: (r) => ({ A: pk(r, [4, 12, 27, 56, 208]) }), q: ({ A }) => `Estimate the radius of a nucleus with mass number $${A}$ using $r=r_0A^{1/3}$ with $r_0=1.2\\ \\mathrm{fm}$.`, val: ({ A }) => 1.2 * Math.cbrt(A), unit: 'fm', disp: 'fm', x: ({ A }, a) => `$r=r_0A^{1/3}=1.2(${A})^{1/3}=${a.slice(1, -1)}\\ \\mathrm{fm}$ — nuclear volume is proportional to $A$, so nuclear density is roughly constant.`, m: 'p2', bad: ({ A }) => [1.2 * A, 1.2 * Math.sqrt(A)] })
  gen(add, r, { n: 2, pick: (r) => ({ Z: pk(r, [6, 11, 17, 26]) }), q: ({ Z }) => `A neutral atom has atomic number $${Z}$. How many electrons does it have?`, val: ({ Z }) => Z, x: ({ Z }, a) => `Neutral means electrons = protons $=Z=${a.slice(1, -1)}$.`, m: 'a1', bad: ({ Z }) => [Z - 1, Z + 1, 2 * Z] })
}

N['Radioactivity'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ T: pk(r, [5.27, 8.02, 28.8, 1620]) }), q: ({ T: t }) => `A radioisotope has a half-life of $${t}$ years. What is its decay constant $\\lambda$ in $\\mathrm{yr^{-1}}$?`, val: ({ T: t }) => Math.LN2 / t, unit: '1/yr', disp: 'yr^{-1}', x: ({ T: t }, a) => `$\\lambda=\\dfrac{\\ln2}{T_{1/2}}=\\dfrac{0.693}{${t}}=${a.slice(1, -1)}\\ \\mathrm{yr^{-1}}$.`, m: 'p2', bad: ({ T: t }) => [1 / t, t / Math.LN2] })
  gen(add, r, { n: 3, pick: (r) => ({ N: pk(r, [1e12, 5e15, 2e20]), l: pk(r, [1e-5, 3.8e-3, 2e-8]) }), q: ({ N: n, l }) => `A sample contains $${num3(n)}$ radioactive nuclei with decay constant $${num3(l)}\\ \\mathrm{s^{-1}}$. What is its activity?`, val: ({ N: n, l }) => n * l, unit: 'Bq', disp: 'Bq', x: ({ N: n, l }, a) => `$A=\\lambda N=(${num3(l)})(${num3(n)})=${a.slice(1, -1)}\\ \\mathrm{Bq}$ ($1\\ \\mathrm{Bq}=1$ decay per second).`, m: 'p2', bad: ({ N: n, l }) => [n / l, l / n] })
  gen(add, r, { n: 2, pick: (r) => ({ A: pk(r, [3.7e10, 1e6, 5e8]) }), q: ({ A }) => `Express an activity of $${num3(A)}\\ \\mathrm{Bq}$ in curies. ($1\\ \\mathrm{Ci}=3.7\\times10^{10}\\ \\mathrm{Bq}$)`, val: ({ A }) => A / 3.7e10, unit: undefined, disp: 'Ci', x: ({ A }, a) => `$\\dfrac{${num3(A)}}{3.7\\times10^{10}}=${a.slice(1, -1)}\\ \\mathrm{Ci}$.`, m: 'a2', bad: ({ A }) => [A * 3.7e10] })
}

N['Half-life'] = (r, add) => {
  gen(add, r, { n: 5, pick: (r) => ({ N0: pk(r, [800, 1600, 640, 2000]), n: pk(r, [1, 2, 3, 4, 5]) }), q: ({ N0, n }) => `A sample has ${N0} undecayed nuclei. How many remain after ${n} half-lives?`, val: ({ N0, n }) => N0 / 2 ** n, x: ({ N0, n }, a) => `$N=N_0\\left(\\tfrac12\\right)^n=\\dfrac{${N0}}{2^{${n}}}=\\dfrac{${N0}}{${2 ** n}}=${a.slice(1, -1)}$.`, m: 'a2', bad: ({ N0, n }) => [N0 / (2 * n), N0 - N0 / 2 ** n, N0 / n] })
  gen(add, r, { n: 4, pick: (r) => ({ T: pk(r, [5, 12.3, 30, 138]), t: pk(r, [10, 25, 60, 100]) }), q: ({ T: t1, t }) => `A radioisotope has half-life $${t1}$ days. What fraction remains after $${t}$ days?`, val: ({ T: t1, t }) => 0.5 ** (t / t1), x: ({ T: t1, t }, a) => `$\\dfrac{N}{N_0}=\\left(\\tfrac12\\right)^{t/T_{1/2}}=\\left(\\tfrac12\\right)^{${t}/${t1}}=${a.slice(1, -1)}$.`, m: 'p3', bad: ({ T: t1, t }) => [1 - 0.5 ** (t / t1), 0.5 ** (t1 / t) , t1 / t] })
  gen(add, r, { n: 3, pick: (r) => ({ T: pk(r, [4, 8, 14]), f: pk(r, [8, 16, 32]) }), q: ({ T: t, f }) => `A radioisotope has half-life $${t}$ days. How long until only $1/${f}$ of the original sample is left (in days)?`, val: ({ T: t, f }) => t * Math.log2(f), unit: 'day', disp: 'day', x: ({ T: t, f }, a) => `$1/${f}=(1/2)^{${Math.log2(f)}}$, so ${Math.log2(f)} half-lives: $${Math.log2(f)}\\times${t}=${a.slice(1, -1)}$ days.`, m: 'p2', bad: ({ T: t, f }) => [t * f, t * f / 2] })
  gen(add, r, { n: 2, pick: (r) => ({ f: pk(r, [0.125, 0.25, 0.0625]) }), q: ({ f }) => `A wooden artefact has $${f}$ of the $^{14}\\mathrm{C}$ activity of living wood. How old is it? ($T_{1/2}=5730$ years.)`, val: ({ f }) => 5730 * Math.log2(1 / f), unit: 'yr', disp: 'yr', x: ({ f }, a) => `$f=(1/2)^n$ gives $n=\\log_2(1/${f})=${fx(Math.log2(1 / f), 3)}$ half-lives; $t=nT_{1/2}=${a.slice(1, -1)}$ years.`, m: 'p3', bad: ({ f }) => [5730 / f, 5730 * f] })
}

N['Nuclear reactions'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => AZ(r, [[238, 92], [226, 88], [222, 86], [210, 84], [241, 95]] as Array<[number, number]>), q: ({ A, Z }) => `A nucleus with $A=${A}$, $Z=${Z}$ undergoes alpha decay. What is the mass number $A$ of the daughter nucleus?`, val: ({ A }) => A - 4, x: ({ A, Z }, a) => `An alpha particle is $^4_2\\mathrm{He}$, so $A$ drops by 4 and $Z$ by 2: daughter $A=${A}-4=${a.slice(1, -1)}$, $Z=${Z - 2}$.`, m: 'a2', bad: ({ A }) => [A - 2, A + 4, A - 8] })
  gen(add, r, { n: 3, pick: (r) => AZ(r, [[14, 6], [60, 27], [137, 55], [90, 38]] as Array<[number, number]>), q: ({ A, Z }) => `A nucleus with $A=${A}$, $Z=${Z}$ undergoes $\\beta^-$ decay. What is the atomic number of the daughter nucleus?`, val: ({ Z }) => Z + 1, x: ({ A, Z }, a) => `In $\\beta^-$ decay a neutron becomes a proton ($n\\to p+e^-+\\bar\\nu_e$), so $Z\\to Z+1=${a.slice(1, -1)}$ while $A=${A}$ is unchanged.`, m: 'a2', bad: ({ Z }) => [Z - 1, Z + 2, Z] })
  gen(add, r, { n: 3, pick: (r) => AZ(r, [[22, 11], [11, 6], [18, 9]] as Array<[number, number]>), q: ({ A, Z }) => `A nucleus with $A=${A}$, $Z=${Z}$ undergoes $\\beta^+$ decay. What is the atomic number of the daughter nucleus?`, val: ({ Z }) => Z - 1, x: ({ A, Z }, a) => `In $\\beta^+$ decay a proton becomes a neutron ($p\\to n+e^++\\nu_e$), so $Z\\to Z-1=${a.slice(1, -1)}$ and $A=${A}$ stays the same.`, m: 'a2', bad: ({ Z }) => [Z + 1, Z - 2, Z] })
}

N['Mass defect'] = (r, add) => {
  const nuclei: Array<[string, number, number, number]> = [['^{2}\\mathrm{H}', 1, 1, 2.014102], ['^{4}\\mathrm{He}', 2, 2, 4.002603], ['^{12}\\mathrm{C}', 6, 6, 12.0], ['^{16}\\mathrm{O}', 8, 8, 15.994915], ['^{56}\\mathrm{Fe}', 26, 30, 55.934936]]
  gen(add, r, { n: 5, pick: (r) => pk(r, nuclei), q: ([s, Z, N_, M]) => `Find the mass defect of $${s}$ in atomic mass units, given the atomic mass is $${M}\\ \\mathrm{u}$. (Use $m_{^1\\mathrm{H}}=1.007825\\ \\mathrm{u}$ for each proton plus electron and $m_n=1.008665\\ \\mathrm{u}$.)`, val: ([, Z, N_, M]) => Z * 1.007825 + N_ * 1.008665 - M, unit: 'u', disp: 'u', x: ([, Z, N_, M], a) => `$\\Delta m=Zm_{^1\\mathrm{H}}+Nm_n-M=${Z}(1.007825)+${N_}(1.008665)-${M}=${a.slice(1, -1)}\\ \\mathrm{u}$. Using the hydrogen *atom* mass accounts for the electrons.`, m: 'p3', bad: ([, Z, N_, M]) => [Z * 1.007825 + N_ * 1.008665, M - Z * 1.007825 - N_ * 1.008665 + 0.5], tol: '1%' })
  gen(add, r, { n: 3, pick: (r) => ({ dm: pk(r, [0.0304, 0.1285, 0.0073, 0.5285]) }), q: ({ dm }) => `A nucleus has a mass defect of $${dm}\\ \\mathrm{u}$. What energy does this correspond to, in MeV? ($1\\ \\mathrm{u}\\to931.5\\ \\mathrm{MeV}$)`, val: ({ dm }) => dm * U, unit: 'MeV', disp: 'MeV', x: ({ dm }, a) => `$E=\\Delta m\\,c^2=${dm}\\times931.5=${a.slice(1, -1)}\\ \\mathrm{MeV}$.`, m: 'a2', bad: ({ dm }) => [dm / U] })
}

N['Binding energy'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ dm: pk(r, [0.0304, 0.1285, 0.0073, 0.5285, 0.0293]) }), q: ({ dm }) => `The mass defect of a nucleus is $${dm}\\ \\mathrm{u}$. What is its binding energy in MeV? ($1\\ \\mathrm{u}\\to931.5\\ \\mathrm{MeV}$)`, val: ({ dm }) => dm * U, unit: 'MeV', disp: 'MeV', x: ({ dm }, a) => `$E_b=\\Delta m\\,c^2=${dm}\\times931.5=${a.slice(1, -1)}\\ \\mathrm{MeV}$.`, m: 'a2', bad: ({ dm }) => [dm / U, dm * U * 2] })
  gen(add, r, { n: 4, pick: (r) => pk(r, [[28.3, 4, '^4\\mathrm{He}'], [92.2, 12, '^{12}\\mathrm{C}'], [127.6, 16, '^{16}\\mathrm{O}'], [492.3, 56, '^{56}\\mathrm{Fe}'], [7.07, 3, '^{3}\\mathrm{H}']] as Array<[number, number, string]>), q: ([E, A, s]) => `The total binding energy of $${s}$ is $${E}\\ \\mathrm{MeV}$. What is the binding energy per nucleon?`, val: ([E, A]) => E / A, unit: 'MeV', disp: 'MeV', x: ([E, A], a) => `$\\dfrac{E_b}{A}=\\dfrac{${E}}{${A}}=${a.slice(1, -1)}\\ \\mathrm{MeV}$ per nucleon. The curve peaks near $^{56}\\mathrm{Fe}$ at about $8.8$ MeV.`, m: 'a2', bad: ([E, A]) => [E * A, E / (A - 1) * 0.5 + 1] })
}

N['Fission and fusion'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ dm: pk(r, [0.0189, 0.215, 0.0305]) }), q: ({ dm }) => `A fusion reaction loses $${dm}\\ \\mathrm{u}$ of mass. How much energy is released per reaction, in MeV?`, val: ({ dm }) => dm * U, unit: 'MeV', disp: 'MeV', x: ({ dm }, a) => `$Q=\\Delta m\\,c^2=${dm}\\times931.5=${a.slice(1, -1)}\\ \\mathrm{MeV}$.`, m: 'a2', bad: ({ dm }) => [dm / U] })
  gen(add, r, { n: 3, pick: (r) => ({ E: pk(r, [200, 17.6, 3.27]) }), q: ({ E }) => `A reaction releases $${E}\\ \\mathrm{MeV}$. How many such reactions are needed to release $1\\ \\mathrm{J}$? ($1\\ \\mathrm{MeV}=1.602\\times10^{-13}\\ \\mathrm{J}$)`, val: ({ E }) => 1 / (E * 1.602e-13), x: ({ E }, a) => `$N=\\dfrac{1\\ \\mathrm{J}}{E}=\\dfrac{1}{(${E})(1.602\\times10^{-13})}=${a.slice(1, -1)}$ reactions.`, m: 'p3', bad: ({ E }) => [E * 1.602e-13] })
  gen(add, r, { n: 2, pick: (r) => ({ n: pk(r, [1, 2, 5]) }), q: ({ n }) => `Each fission of a uranium-235 nucleus releases about $200\\ \\mathrm{MeV}$. How much energy, in MJ, is released by $${n}\\times10^{20}$ fissions? ($1\\ \\mathrm{MeV}=1.602\\times10^{-13}\\ \\mathrm{J}$)`, val: ({ n }) => (n * 1e20 * 200 * 1.602e-13) / 1e6, unit: 'MJ', disp: 'MJ', x: ({ n }, a) => `$E=N\\times200\\ \\mathrm{MeV}=(${n}\\times10^{20})(200)(1.602\\times10^{-13})\\ \\mathrm{J}=${a.slice(1, -1)}\\ \\mathrm{MJ}$.`, m: 'p3', bad: ({ n }) => [n * 1e20 * 200 * 1.602e-13] })
}

N['Standard Model overview'] = (r, add) => {
  gen(add, r, { n: 1, pick: () => ({}), q: () => `A proton is made of two up quarks (charge $+\\tfrac23e$) and one down quark (charge $-\\tfrac13e$). What is its total charge in units of $e$?`, val: () => 1, x: () => `$\\tfrac23+\\tfrac23-\\tfrac13=1$, so the charge is $+1\\,e$.`, m: 'c2', bad: () => [0, 2, 1 / 3] })
}

N['Fundamental particles and interactions'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ n: pk(r, [3, 6, 12]) }), q: () => `How many flavours of quark are there in the Standard Model?`, val: () => 6, x: () => `Up, down, charm, strange, top and bottom: $6$ flavours (in three generations of two).`, m: 'm1', bad: () => [3, 4, 8] })
  gen(add, r, { n: 1, pick: () => ({}), q: () => `How many known fundamental forces are there? (Count gravity, electromagnetism, the weak and the strong interaction.)`, val: () => 4, x: () => `Gravity, electromagnetism, the weak interaction and the strong interaction — $4$.`, m: 'm1', bad: () => [2, 3, 5] })
}

// ================================================================================================
// CLASSICAL MECHANICS (g = 9.81 m/s^2)
// ================================================================================================
const M: Record<string, (r: Rng, add: Add) => void> = {}
const g0 = C.g
const rad = (d: number) => (d * Math.PI) / 180

M['SI units and dimensional analysis'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ v: pk(r, [36, 54, 90, 108, 126]) }), q: ({ v }) => `A speed limit is $${v}\\ \\mathrm{km/h}$. Express it in SI units ($\\mathrm{m/s}$).`, val: ({ v }) => v / 3.6, unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ v }, a) => `$\\dfrac{${v}\\times1000}{3600}=\\dfrac{${v}}{3.6}=${a.slice(1, -1)}\\ \\mathrm{m/s}$.`, m: 'a1', bad: ({ v }) => [v * 3.6, v / 36] })
  gen(add, r, { n: 3, pick: (r) => ({ d: pk(r, [2.5, 12, 0.75, 120]) }), q: ({ d }) => `Express $${d}\\ \\mathrm{cm^2}$ in $\\mathrm{m^2}$.`, val: ({ d }) => d * 1e-4, unit: 'm^2', disp: 'm^2', x: ({ d }, a) => `$1\\ \\mathrm{cm}=10^{-2}\\ \\mathrm{m}$, so $1\\ \\mathrm{cm^2}=10^{-4}\\ \\mathrm{m^2}$: $${a.slice(1, -1)}\\ \\mathrm{m^2}$. Squared units square the conversion factor.`, m: 'a2', bad: ({ d }) => [d * 1e-2, d * 1e4] })
  gen(add, r, { n: 3, pick: (r) => ({ d: pk(r, [1.2, 7.5, 0.3, 2400]) }), q: ({ d }) => `Convert a density of $${d}\\ \\mathrm{g/cm^3}$ to $\\mathrm{kg/m^3}$.`, val: ({ d }) => d * 1000, unit: 'kg/m^3', disp: 'kg\\,m^{-3}', x: ({ d }, a) => `$1\\ \\mathrm{g/cm^3}=10^3\\ \\mathrm{kg/m^3}$, so $${d}\\times1000=${a.slice(1, -1)}\\ \\mathrm{kg/m^3}$.`, m: 'a2', bad: ({ d }) => [d / 1000, d * 1e6] })
}

M['Scalars and vectors'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => pk(r, [[3, 4], [5, 12], [8, 15], [6, 8], [7, 24]] as Array<[number, number]>).slice(0, 2), q: (v) => `A displacement has components $${v[0]}\\ \\mathrm{m}$ east and $${v[1]}\\ \\mathrm{m}$ north. What is its magnitude?`, val: (v) => Math.hypot(v[0], v[1]), unit: 'm', disp: 'm', x: (v, a) => `$|\\vec d|=\\sqrt{${v[0]}^2+${v[1]}^2}=\\sqrt{${v[0] ** 2 + v[1] ** 2}}=${a.slice(1, -1)}\\ \\mathrm{m}$.`, m: 'a2', bad: (v) => [v[0] + v[1], Math.abs(v[0] - v[1])] })
  gen(add, r, { n: 3, pick: (r) => ({ F: pk(r, [10, 25, 40, 100]), th: pk(r, [30, 37, 45, 60]) }), q: ({ F, th }) => `A force of $${F}\\ \\mathrm{N}$ acts at $${th}^\\circ$ above the horizontal. What is its horizontal component?`, val: ({ F, th }) => F * Math.cos(rad(th)), unit: 'N', disp: 'N', x: ({ F, th }, a) => `$F_x=F\\cos\\theta=${F}\\cos${th}^\\circ=${a.slice(1, -1)}\\ \\mathrm{N}$ (the vertical component uses $\\sin\\theta$).`, m: 'p2', bad: ({ F, th }) => [F * Math.sin(rad(th)) + 0.3 * F, F * Math.tan(rad(th))] })
  gen(add, r, { n: 3, pick: (r) => ({ F: pk(r, [10, 25, 40, 100]), th: pk(r, [30, 37, 53, 60]) }), q: ({ F, th }) => `A force of $${F}\\ \\mathrm{N}$ acts at $${th}^\\circ$ above the horizontal. What is its vertical component?`, val: ({ F, th }) => F * Math.sin(rad(th)), unit: 'N', disp: 'N', x: ({ F, th }, a) => `$F_y=F\\sin\\theta=${F}\\sin${th}^\\circ=${a.slice(1, -1)}\\ \\mathrm{N}$.`, m: 'p2', bad: ({ F, th }) => [F * Math.cos(rad(th)) + 0.4 * F, F / Math.sin(rad(th))] })
}

M['Position, displacement, velocity and acceleration'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ d: pk(r, [100, 250, 480, 1200]), t: pk(r, [10, 25, 40, 60]) }), q: ({ d, t }) => `An object's displacement is $${d}\\ \\mathrm{m}$ in $${t}\\ \\mathrm{s}$. What is its average velocity?`, val: ({ d, t }) => d / t, unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ d, t }, a) => `$\\bar v=\\dfrac{\\Delta x}{\\Delta t}=\\dfrac{${d}}{${t}}=${a.slice(1, -1)}\\ \\mathrm{m/s}$.`, m: 'p1', bad: ({ d, t }) => [d * t, t / d] })
  gen(add, r, { n: 3, pick: (r) => ({ v0: pk(r, [0, 5, 12]), v1: pk(r, [20, 30, 45]), t: pk(r, [4, 5, 8, 10]) }), q: ({ v0, v1, t }) => `A car's velocity changes from $${v0}\\ \\mathrm{m/s}$ to $${v1}\\ \\mathrm{m/s}$ in $${t}\\ \\mathrm{s}$. What is its average acceleration?`, val: ({ v0, v1, t }) => (v1 - v0) / t, unit: 'm/s^2', disp: 'm\\,s^{-2}', x: ({ v0, v1, t }, a) => `$a=\\dfrac{\\Delta v}{\\Delta t}=\\dfrac{${v1}-${v0}}{${t}}=${a.slice(1, -1)}\\ \\mathrm{m/s^2}$.`, m: 'p1', bad: ({ v0, v1, t }) => [(v1 + v0) / t, (v1 - v0) * t] })
  gen(add, r, { n: 2, pick: (r) => ({ a: pk(r, [3, 4, 6]), b: pk(r, [2, 5, 8]) }), q: ({ a, b }) => `A particle's position is $x(t)=${a}t^2+${b}t$ (SI units). What is its velocity at $t=2\\ \\mathrm{s}$?`, val: ({ a, b }) => 2 * a * 2 + b, unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ a, b }, A) => `$v=\\dfrac{dx}{dt}=${2 * a}t+${b}$, so at $t=2$: $${2 * a * 2 + b}=${A.slice(1, -1)}\\ \\mathrm{m/s}$.`, m: 'p2', bad: ({ a, b }) => [a * 4 + b * 2, a * 2 + b] })
}

M['Linear motion'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ v: pk(r, [12, 25, 30, 60]), t: pk(r, [4, 10, 15, 30]) }), q: ({ v, t }) => `A cyclist travels at a constant $${v}\\ \\mathrm{m/s}$ for $${t}\\ \\mathrm{s}$. How far does she go?`, val: ({ v, t }) => v * t, unit: 'm', disp: 'm', x: ({ v, t }, a) => `$d=vt=(${v})(${t})=${a.slice(1, -1)}\\ \\mathrm{m}$.`, m: 'a1', bad: ({ v, t }) => [v / t] })
  gen(add, r, { n: 3, pick: (r) => ({ d1: pk(r, [100, 150, 200]), v1: pk(r, [10, 20, 25]), d2: pk(r, [100, 300, 400]), v2: pk(r, [5, 15, 40]) }), q: ({ d1, v1, d2, v2 }) => `A runner covers $${d1}\\ \\mathrm{m}$ at $${v1}\\ \\mathrm{m/s}$ and then $${d2}\\ \\mathrm{m}$ at $${v2}\\ \\mathrm{m/s}$. What is the average speed over the whole trip?`, val: ({ d1, v1, d2, v2 }) => (d1 + d2) / (d1 / v1 + d2 / v2), unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ d1, v1, d2, v2 }, a) => `Average speed $=\\dfrac{\\text{total distance}}{\\text{total time}}=\\dfrac{${d1 + d2}}{${d1}/${v1}+${d2}/${v2}}=${a.slice(1, -1)}\\ \\mathrm{m/s}$ — not the mean of the two speeds.`, m: 'p3', bad: ({ v1, v2 }) => [(v1 + v2) / 2 + 3] })
  gen(add, r, { n: 2, pick: (r) => ({ v1: pk(r, [20, 30]), v2: pk(r, [25, 35]), gap: pk(r, [100, 250, 400]) }), q: ({ v1, v2, gap }) => `Two cars approach each other head-on on a straight road at $${v1}\\ \\mathrm{m/s}$ and $${v2}\\ \\mathrm{m/s}$, starting $${gap}\\ \\mathrm{m}$ apart. How long until they meet?`, val: ({ v1, v2, gap }) => gap / (v1 + v2), unit: 's', disp: 's', x: ({ v1, v2, gap }, a) => `The gap closes at the sum of the speeds: $t=\\dfrac{${gap}}{${v1}+${v2}}=${a.slice(1, -1)}\\ \\mathrm{s}$.`, m: 'p2', bad: ({ v1, v2, gap }) => [gap / Math.abs(v2 - v1)] })
}

M['Uniformly accelerated motion'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ u: pk(r, [0, 5, 10, 20]), a: pk(r, [2, 3, 4, 9.81]), t: pk(r, [3, 5, 8]) }), q: ({ u, a, t }) => `A body with initial speed $${u}\\ \\mathrm{m/s}$ accelerates uniformly at $${a}\\ \\mathrm{m/s^2}$ for $${t}\\ \\mathrm{s}$. What is its final speed?`, val: ({ u, a, t }) => u + a * t, unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ u, a, t }, A) => `$v=u+at=${u}+(${a})(${t})=${A.slice(1, -1)}\\ \\mathrm{m/s}$.`, m: 'p1', bad: ({ u, a, t }) => [u + a / t, a * t] })
  gen(add, r, { n: 4, pick: (r) => ({ u: pk(r, [0, 3, 8, 15]), a: pk(r, [1.5, 2, 4, 6]), t: pk(r, [4, 6, 10]) }), q: ({ u, a, t }) => `How far does a body travel in $${t}\\ \\mathrm{s}$ starting at $${u}\\ \\mathrm{m/s}$ and accelerating at $${a}\\ \\mathrm{m/s^2}$?`, val: ({ u, a, t }) => u * t + 0.5 * a * t * t, unit: 'm', disp: 'm', x: ({ u, a, t }, A) => `$s=ut+\\tfrac12at^2=(${u})(${t})+\\tfrac12(${a})(${t})^2=${A.slice(1, -1)}\\ \\mathrm{m}$.`, m: 'p2', bad: ({ u, a, t }) => [u * t + a * t * t, 0.5 * a * t * t] })
  gen(add, r, { n: 3, pick: (r) => ({ v: pk(r, [20, 30, 40]), s: pk(r, [50, 80, 100]) }), q: ({ v, s }) => `A car moving at $${v}\\ \\mathrm{m/s}$ brakes uniformly and stops in $${s}\\ \\mathrm{m}$. What is the magnitude of its deceleration?`, val: ({ v, s }) => (v * v) / (2 * s), unit: 'm/s^2', disp: 'm\\,s^{-2}', x: ({ v, s }, a) => `$v^2=u^2+2as$ with $v=0$: $a=-\\dfrac{u^2}{2s}=-\\dfrac{${v}^2}{2(${s})}$, magnitude $${a.slice(1, -1)}\\ \\mathrm{m/s^2}$. No time is given, so use this equation.`, m: 'p2', bad: ({ v, s }) => [(v * v) / s, v / (2 * s)] })
  gen(add, r, { n: 3, pick: (r) => ({ h: pk(r, [5, 20, 45, 80]) }), q: ({ h }) => `A stone is dropped from rest from a height of $${h}\\ \\mathrm{m}$. How long does it take to hit the ground? (Ignore air resistance; $g=9.81\\ \\mathrm{m/s^2}$.)`, val: ({ h }) => Math.sqrt((2 * h) / g0), unit: 's', disp: 's', x: ({ h }, a) => `$h=\\tfrac12gt^2\\Rightarrow t=\\sqrt{\\dfrac{2h}{g}}=\\sqrt{\\dfrac{2(${h})}{9.81}}=${a.slice(1, -1)}\\ \\mathrm{s}$.`, m: 'p2', bad: ({ h }) => [(2 * h) / g0, Math.sqrt(h / g0)] })
  gen(add, r, { n: 3, pick: (r) => ({ h: pk(r, [5, 20, 45, 80]) }), q: ({ h }) => `A stone is dropped from rest from a height of $${h}\\ \\mathrm{m}$. With what speed does it hit the ground? ($g=9.81\\ \\mathrm{m/s^2}$)`, val: ({ h }) => Math.sqrt(2 * g0 * h), unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ h }, a) => `$v^2=2gh\\Rightarrow v=\\sqrt{2(9.81)(${h})}=${a.slice(1, -1)}\\ \\mathrm{m/s}$.`, m: 'p2', bad: ({ h }) => [2 * g0 * h, Math.sqrt(g0 * h)] })
}

M['Projectile motion'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ v: pk(r, [10, 20, 30, 40]), th: pk(r, [30, 45, 60]) }), q: ({ v, th }) => `A ball is launched at $${v}\\ \\mathrm{m/s}$ at $${th}^\\circ$ above the horizontal over level ground. What is its range? ($g=9.81\\ \\mathrm{m/s^2}$)`, val: ({ v, th }) => (v * v * Math.sin(rad(2 * th))) / g0, unit: 'm', disp: 'm', x: ({ v, th }, a) => `$R=\\dfrac{v^2\\sin2\\theta}{g}=\\dfrac{(${v})^2\\sin${2 * th}^\\circ}{9.81}=${a.slice(1, -1)}\\ \\mathrm{m}$.`, m: 'p3', bad: ({ v, th }) => [(v * v * Math.sin(rad(th))) / g0, (v * v * Math.sin(rad(2 * th))) / (2 * g0)] })
  gen(add, r, { n: 3, pick: (r) => ({ v: pk(r, [12, 20, 30]), th: pk(r, [30, 45, 60, 90]) }), q: ({ v, th }) => `A ball is launched at $${v}\\ \\mathrm{m/s}$ at $${th}^\\circ$ above the horizontal. What maximum height does it reach? ($g=9.81\\ \\mathrm{m/s^2}$)`, val: ({ v, th }) => (v * Math.sin(rad(th))) ** 2 / (2 * g0), unit: 'm', disp: 'm', x: ({ v, th }, a) => `At the top $v_y=0$: $H=\\dfrac{(v\\sin\\theta)^2}{2g}=\\dfrac{(${v}\\sin${th}^\\circ)^2}{2(9.81)}=${a.slice(1, -1)}\\ \\mathrm{m}$.`, m: 'p3', bad: ({ v, th }) => [(v * Math.sin(rad(th))) ** 2 / g0, (v * Math.cos(rad(th))) ** 2 / (2 * g0) + 3] })
  gen(add, r, { n: 3, pick: (r) => ({ v: pk(r, [10, 20, 40]), h: pk(r, [20, 45, 80]) }), q: ({ v, h }) => `A ball is thrown horizontally at $${v}\\ \\mathrm{m/s}$ from a cliff $${h}\\ \\mathrm{m}$ high. How far from the base does it land? ($g=9.81\\ \\mathrm{m/s^2}$)`, val: ({ v, h }) => v * Math.sqrt((2 * h) / g0), unit: 'm', disp: 'm', x: ({ v, h }, a) => `Fall time from $h=\\tfrac12gt^2$: $t=\\sqrt{2h/g}=${fx(Math.sqrt((2 * h) / g0), 3)}\\ \\mathrm{s}$. Horizontal speed is constant: $x=vt=${a.slice(1, -1)}\\ \\mathrm{m}$.`, m: 'p3', bad: ({ v, h }) => [v * Math.sqrt(h / g0), v * (2 * h) / g0] })
}

M['Circular motion'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ v: pk(r, [5, 10, 20, 30]), R: pk(r, [10, 25, 50, 100]) }), q: ({ v, R }) => `What is the centripetal acceleration of an object moving at $${v}\\ \\mathrm{m/s}$ on a circle of radius $${R}\\ \\mathrm{m}$?`, val: ({ v, R }) => (v * v) / R, unit: 'm/s^2', disp: 'm\\,s^{-2}', x: ({ v, R }, a) => `$a_c=\\dfrac{v^2}{r}=\\dfrac{${v}^2}{${R}}=${a.slice(1, -1)}\\ \\mathrm{m/s^2}$, directed towards the centre.`, m: 'p1', bad: ({ v, R }) => [v / R, v * v * R] })
  gen(add, r, { n: 3, pick: (r) => ({ T: pk(r, [2, 4, 10, 60]), R: pk(r, [0.5, 2, 5, 20]) }), q: ({ T: t, R }) => `An object completes a circle of radius $${R}\\ \\mathrm{m}$ every $${t}\\ \\mathrm{s}$. What is its speed?`, val: ({ T: t, R }) => (2 * Math.PI * R) / t, unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ T: t, R }, a) => `$v=\\dfrac{2\\pi r}{T}=\\dfrac{2\\pi(${R})}{${t}}=${a.slice(1, -1)}\\ \\mathrm{m/s}$.`, m: 'p2', bad: ({ T: t, R }) => [(Math.PI * R) / t, (2 * R) / t] })
  gen(add, r, { n: 3, pick: (r) => ({ m: pk(r, [0.2, 1, 1200]), v: pk(r, [4, 10, 15]), R: pk(r, [0.5, 2, 30]) }), q: ({ m, v, R }) => `What centripetal force keeps a $${m}\\ \\mathrm{kg}$ mass moving at $${v}\\ \\mathrm{m/s}$ in a circle of radius $${R}\\ \\mathrm{m}$?`, val: ({ m, v, R }) => (m * v * v) / R, unit: 'N', disp: 'N', x: ({ m, v, R }, a) => `$F_c=\\dfrac{mv^2}{r}=\\dfrac{(${m})(${v})^2}{${R}}=${a.slice(1, -1)}\\ \\mathrm{N}$.`, m: 'p2', bad: ({ m, v, R }) => [(m * v) / R, (m * v * v) * R] })
  gen(add, r, { n: 2, pick: (r) => ({ f: pk(r, [3, 33.3, 45, 120]) }), q: ({ f }) => `A wheel turns at $${f}$ revolutions per minute. What is its angular velocity in rad/s?`, val: ({ f }) => (f * 2 * Math.PI) / 60, unit: 'rad/s', disp: 'rad\\,s^{-1}', x: ({ f }, a) => `$\\omega=${f}\\times\\dfrac{2\\pi}{60}=${a.slice(1, -1)}\\ \\mathrm{rad/s}$.`, m: 'a2', bad: ({ f }) => [f * 2 * Math.PI, f / 60] })
}

M["Newton's laws"] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ m: pk(r, [2, 5, 12, 80]), a: pk(r, [1.5, 3, 4, 9]) }), q: ({ m, a }) => `What net force gives a $${m}\\ \\mathrm{kg}$ object an acceleration of $${a}\\ \\mathrm{m/s^2}$?`, val: ({ m, a }) => m * a, unit: 'N', disp: 'N', x: ({ m, a }, A) => `$F=ma=(${m})(${a})=${A.slice(1, -1)}\\ \\mathrm{N}$.`, m: 'p1', bad: ({ m, a }) => [m / a] })
  gen(add, r, { n: 3, pick: (r) => ({ F: pk(r, [20, 60, 150]), m: pk(r, [4, 10, 30]) }), q: ({ F, m }) => `A net force of $${F}\\ \\mathrm{N}$ acts on a $${m}\\ \\mathrm{kg}$ mass. Find its acceleration.`, val: ({ F, m }) => F / m, unit: 'm/s^2', disp: 'm\\,s^{-2}', x: ({ F, m }, a) => `$a=F/m=${F}/${m}=${a.slice(1, -1)}\\ \\mathrm{m/s^2}$.`, m: 'p1', bad: ({ F, m }) => [F * m] })
  gen(add, r, { n: 3, pick: (r) => ({ m: pk(r, [1, 5, 70, 1000]) }), q: ({ m }) => `What is the weight of a $${m}\\ \\mathrm{kg}$ mass near the Earth's surface? ($g=9.81\\ \\mathrm{m/s^2}$)`, val: ({ m }) => m * g0, unit: 'N', disp: 'N', x: ({ m }, a) => `$W=mg=(${m})(9.81)=${a.slice(1, -1)}\\ \\mathrm{N}$ — weight is a force, mass is not.`, m: 'a2', bad: ({ m }) => [m / g0] })
  gen(add, r, { n: 2, pick: (r) => ({ m: pk(r, [60, 75, 90]), a: pk(r, [1, 2, 3]) }), q: ({ m, a }) => `A $${m}\\ \\mathrm{kg}$ person stands on a scale in a lift accelerating upward at $${a}\\ \\mathrm{m/s^2}$. What force does the scale read? ($g=9.81\\ \\mathrm{m/s^2}$)`, val: ({ m, a }) => m * (g0 + a), unit: 'N', disp: 'N', x: ({ m, a }, A) => `$N-mg=ma\\Rightarrow N=m(g+a)=${m}(9.81+${a})=${A.slice(1, -1)}\\ \\mathrm{N}$ — heavier than at rest when accelerating upward.`, m: 'p3', bad: ({ m, a }) => [m * (g0 - a), m * g0] })
}

M['Free-body diagrams'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ m: pk(r, [2, 5, 10]), T: pk(r, [30, 60, 120]) }), q: ({ m, T: t }) => `A $${m}\\ \\mathrm{kg}$ block hangs from a rope with tension $${t}\\ \\mathrm{N}$. What is the block's acceleration (upward positive)? ($g=9.81\\ \\mathrm{m/s^2}$)`, val: ({ m, T: t }) => (t - m * g0) / m, unit: 'm/s^2', disp: 'm\\,s^{-2}', x: ({ m, T: t }, a) => `Forces: tension up, weight $mg=${fx(m * g0, 2)}\\ \\mathrm{N}$ down. $a=\\dfrac{T-mg}{m}=\\dfrac{${t}-${fx(m * g0, 2)}}{${m}}=${a.slice(1, -1)}\\ \\mathrm{m/s^2}$.`, m: 'p3', bad: ({ m, T: t }) => [(t + m * g0) / m, t / m] })
  gen(add, r, { n: 3, pick: (r) => ({ F1: pk(r, [30, 50, 80]), F2: pk(r, [10, 20, 40]) }), q: ({ F1, F2 }) => `Two people push a crate in opposite directions with forces of $${F1}\\ \\mathrm{N}$ and $${F2}\\ \\mathrm{N}$ (no friction). What is the net force on the crate?`, val: ({ F1, F2 }) => F1 - F2, unit: 'N', disp: 'N', x: ({ F1, F2 }, a) => `Opposite directions subtract: $${F1}-${F2}=${a.slice(1, -1)}\\ \\mathrm{N}$ in the direction of the larger push.`, m: 'a1', bad: ({ F1, F2 }) => [F1 + F2] })
}

M['Friction and inclined planes'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ mu: pk(r, [0.2, 0.3, 0.5, 0.8]), m: pk(r, [5, 10, 20, 50]) }), q: ({ mu, m }) => `What is the maximum static friction force on a $${m}\\ \\mathrm{kg}$ block on a horizontal surface with $\\mu_s=${mu}$? ($g=9.81\\ \\mathrm{m/s^2}$)`, val: ({ mu, m }) => mu * m * g0, unit: 'N', disp: 'N', x: ({ mu, m }, a) => `$f_{s,\\max}=\\mu_sN=\\mu_smg=(${mu})(${m})(9.81)=${a.slice(1, -1)}\\ \\mathrm{N}$.`, m: 'p2', bad: ({ mu, m }) => [m * g0, mu * m] })
  gen(add, r, { n: 4, pick: (r) => ({ th: pk(r, [15, 25, 30, 40]), m: pk(r, [2, 5, 10]) }), q: ({ th, m }) => `What is the component of a $${m}\\ \\mathrm{kg}$ block's weight parallel to a frictionless incline of $${th}^\\circ$? ($g=9.81\\ \\mathrm{m/s^2}$)`, val: ({ th, m }) => m * g0 * Math.sin(rad(th)), unit: 'N', disp: 'N', x: ({ th, m }, a) => `$mg\\sin\\theta=(${m})(9.81)\\sin${th}^\\circ=${a.slice(1, -1)}\\ \\mathrm{N}$ (the normal component is $mg\\cos\\theta$).`, m: 'p2', bad: ({ th, m }) => [m * g0 * Math.cos(rad(th)), m * g0 * Math.tan(rad(th))] })
  gen(add, r, { n: 3, pick: (r) => ({ th: pk(r, [20, 30, 45]) }), q: ({ th }) => `Find the acceleration of a block sliding down a frictionless $${th}^\\circ$ incline. ($g=9.81\\ \\mathrm{m/s^2}$)`, val: ({ th }) => g0 * Math.sin(rad(th)), unit: 'm/s^2', disp: 'm\\,s^{-2}', x: ({ th }, a) => `$a=g\\sin\\theta=9.81\\sin${th}^\\circ=${a.slice(1, -1)}\\ \\mathrm{m/s^2}$, independent of mass.`, m: 'p2', bad: ({ th }) => [g0 * Math.cos(rad(th)), g0] })
  gen(add, r, { n: 3, pick: (r) => ({ mu: pk(r, [0.1, 0.2, 0.3]), th: pk(r, [30, 37, 45]) }), q: ({ mu, th }) => `A block slides down a $${th}^\\circ$ incline with kinetic friction coefficient $${mu}$. What is its acceleration? ($g=9.81\\ \\mathrm{m/s^2}$)`, val: ({ mu, th }) => g0 * (Math.sin(rad(th)) - mu * Math.cos(rad(th))), unit: 'm/s^2', disp: 'm\\,s^{-2}', x: ({ mu, th }, a) => `$a=g(\\sin\\theta-\\mu_k\\cos\\theta)=9.81(\\sin${th}^\\circ-${mu}\\cos${th}^\\circ)=${a.slice(1, -1)}\\ \\mathrm{m/s^2}$.`, m: 'p3', bad: ({ mu, th }) => [g0 * (Math.sin(rad(th)) + mu * Math.cos(rad(th))), g0 * Math.sin(rad(th))] })
}

M['Work, energy and power'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ F: pk(r, [20, 50, 120]), d: pk(r, [3, 8, 15]), th: pk(r, [0, 30, 60]) }), q: ({ F, d, th }) => `How much work does a $${F}\\ \\mathrm{N}$ force do moving an object $${d}\\ \\mathrm{m}$ when the force is $${th}^\\circ$ from the displacement?`, val: ({ F, d, th }) => F * d * Math.cos(rad(th)), unit: 'J', disp: 'J', x: ({ F, d, th }, a) => `$W=Fd\\cos\\theta=(${F})(${d})\\cos${th}^\\circ=${a.slice(1, -1)}\\ \\mathrm{J}$.`, m: 'p2', bad: ({ F, d, th }) => [F * d * Math.sin(rad(th)) + 5, F * d * 2] })
  gen(add, r, { n: 4, pick: (r) => ({ m: pk(r, [0.5, 2, 1200]), v: pk(r, [4, 10, 25]) }), q: ({ m, v }) => `What is the kinetic energy of a $${m}\\ \\mathrm{kg}$ object moving at $${v}\\ \\mathrm{m/s}$?`, val: ({ m, v }) => 0.5 * m * v * v, unit: 'J', disp: 'J', x: ({ m, v }, a) => `$K=\\tfrac12mv^2=\\tfrac12(${m})(${v})^2=${a.slice(1, -1)}\\ \\mathrm{J}$.`, m: 'p1', bad: ({ m, v }) => [m * v * v, 0.5 * m * v] })
  gen(add, r, { n: 3, pick: (r) => ({ W: pk(r, [600, 4500, 36000]), t: pk(r, [5, 12, 60]) }), q: ({ W, t }) => `A machine does $${W}\\ \\mathrm{J}$ of work in $${t}\\ \\mathrm{s}$. What is its average power?`, val: ({ W, t }) => W / t, unit: 'W', disp: 'W', x: ({ W, t }, a) => `$P=W/t=${W}/${t}=${a.slice(1, -1)}\\ \\mathrm{W}$.`, m: 'p1', bad: ({ W, t }) => [W * t] })
  gen(add, r, { n: 3, pick: (r) => ({ m: pk(r, [50, 70, 1000]), h: pk(r, [3, 10, 25]), t: pk(r, [5, 10, 20]) }), q: ({ m, h, t }) => `A motor lifts a $${m}\\ \\mathrm{kg}$ load through $${h}\\ \\mathrm{m}$ at constant speed in $${t}\\ \\mathrm{s}$. What power does it deliver? ($g=9.81\\ \\mathrm{m/s^2}$)`, val: ({ m, h, t }) => (m * g0 * h) / t, unit: 'W', disp: 'W', x: ({ m, h, t }, a) => `$P=\\dfrac{mgh}{t}=\\dfrac{(${m})(9.81)(${h})}{${t}}=${a.slice(1, -1)}\\ \\mathrm{W}$.`, m: 'p2', bad: ({ m, h, t }) => [(m * h) / t, m * g0 * h * t] })
}

M['Conservation of energy'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ h: pk(r, [2, 10, 30, 80]) }), q: ({ h }) => `A frictionless roller-coaster car starts from rest at a height of $${h}\\ \\mathrm{m}$. What is its speed at ground level? ($g=9.81\\ \\mathrm{m/s^2}$)`, val: ({ h }) => Math.sqrt(2 * g0 * h), unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ h }, a) => `$mgh=\\tfrac12mv^2\\Rightarrow v=\\sqrt{2gh}=\\sqrt{2(9.81)(${h})}=${a.slice(1, -1)}\\ \\mathrm{m/s}$ (mass cancels).`, m: 'p2', bad: ({ h }) => [Math.sqrt(g0 * h), 2 * g0 * h] })
  gen(add, r, { n: 3, pick: (r) => ({ k: pk(r, [100, 400, 2000]), x: pk(r, [0.05, 0.1, 0.2]) }), q: ({ k, x }) => `A spring ($k=${k}\\ \\mathrm{N/m}$) is compressed by $${x}\\ \\mathrm{m}$. How much energy does it store?`, val: ({ k, x }) => 0.5 * k * x * x, unit: 'J', disp: 'J', x: ({ k, x }, a) => `$U=\\tfrac12kx^2=\\tfrac12(${k})(${x})^2=${a.slice(1, -1)}\\ \\mathrm{J}$.`, m: 'p2', bad: ({ k, x }) => [0.5 * k * x, k * x * x] })
  gen(add, r, { n: 3, pick: (r) => ({ v: pk(r, [6, 12, 20]) }), q: ({ v }) => `A ball is thrown straight up at $${v}\\ \\mathrm{m/s}$. Use energy conservation to find its maximum height. ($g=9.81\\ \\mathrm{m/s^2}$)`, val: ({ v }) => (v * v) / (2 * g0), unit: 'm', disp: 'm', x: ({ v }, a) => `$\\tfrac12mv^2=mgh\\Rightarrow h=\\dfrac{v^2}{2g}=\\dfrac{${v}^2}{2(9.81)}=${a.slice(1, -1)}\\ \\mathrm{m}$.`, m: 'p2', bad: ({ v }) => [(v * v) / g0, v / (2 * g0)] })
}

M['Momentum and impulse'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ m: pk(r, [0.15, 2, 70, 1500]), v: pk(r, [3, 12, 25]) }), q: ({ m, v }) => `What is the momentum of a $${m}\\ \\mathrm{kg}$ object moving at $${v}\\ \\mathrm{m/s}$?`, val: ({ m, v }) => m * v, unit: 'kg*m/s', disp: 'kg\\,m\\,s^{-1}', x: ({ m, v }, a) => `$p=mv=(${m})(${v})=${a.slice(1, -1)}\\ \\mathrm{kg\\,m/s}$.`, m: 'p1', bad: ({ m, v }) => [0.5 * m * v * v, m / v] })
  gen(add, r, { n: 3, pick: (r) => ({ F: pk(r, [50, 200, 1200]), t: pk(r, [0.02, 0.1, 0.5]) }), q: ({ F, t }) => `A constant force of $${F}\\ \\mathrm{N}$ acts for $${t}\\ \\mathrm{s}$. What impulse does it deliver?`, val: ({ F, t }) => F * t, unit: 'N*s', disp: 'N\\,s', x: ({ F, t }, a) => `$J=F\\Delta t=(${F})(${t})=${a.slice(1, -1)}\\ \\mathrm{N\\,s}$, which equals the change in momentum.`, m: 'p1', bad: ({ F, t }) => [F / t] })
  gen(add, r, { n: 3, pick: (r) => ({ m: pk(r, [0.057, 0.145, 0.45]), v: pk(r, [20, 40, 30]), t: pk(r, [0.002, 0.005, 0.01]) }), q: ({ m, v, t }) => `A $${m}\\ \\mathrm{kg}$ ball moving at $${v}\\ \\mathrm{m/s}$ is brought to rest by a wall in $${t}\\ \\mathrm{s}$. What is the average force on it?`, val: ({ m, v, t }) => (m * v) / t, unit: 'N', disp: 'N', x: ({ m, v, t }, a) => `$F=\\dfrac{\\Delta p}{\\Delta t}=\\dfrac{(${m})(${v})}{${t}}=${a.slice(1, -1)}\\ \\mathrm{N}$ — a longer stopping time would mean a smaller force.`, m: 'p2', bad: ({ m, v, t }) => [m * v * t, (m * v) / (2 * t)] })
}

M['Collisions'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ m1: pk(r, [1, 2, 3]), v1: pk(r, [4, 6, 10]), m2: pk(r, [1, 2, 4]) }), q: ({ m1, v1, m2 }) => `A $${m1}\\ \\mathrm{kg}$ cart moving at $${v1}\\ \\mathrm{m/s}$ collides and sticks to a stationary $${m2}\\ \\mathrm{kg}$ cart. What is their common speed afterwards?`, val: ({ m1, v1, m2 }) => (m1 * v1) / (m1 + m2), unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ m1, v1, m2 }, a) => `Perfectly inelastic: $m_1v_1=(m_1+m_2)v'$, so $v'=\\dfrac{(${m1})(${v1})}{${m1 + m2}}=${a.slice(1, -1)}\\ \\mathrm{m/s}$ (momentum is conserved, kinetic energy is not).`, m: 'p2', bad: ({ m1, v1, m2 }) => [(m1 * v1) / m2, v1] })
  gen(add, r, { n: 3, pick: (r) => ({ m: pk(r, [1, 2, 5]), v: pk(r, [3, 8, 12]) }), q: ({ m, v }) => `A $${m}\\ \\mathrm{kg}$ ball moving at $${v}\\ \\mathrm{m/s}$ collides head-on elastically with an identical stationary ball. What is the speed of the second ball afterwards?`, val: ({ v }) => v, unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ v }, a) => `Equal masses in a 1-D elastic collision exchange velocities: the first ball stops and the second leaves at $${a.slice(1, -1)}\\ \\mathrm{m/s}$.`, m: 'c2', bad: ({ v }) => [v / 2, 2 * v] })
  gen(add, r, { n: 3, pick: (r) => ({ m1: pk(r, [2, 3]), v1: pk(r, [6, 8]), m2: pk(r, [1, 2]), v2: pk(r, [-4, -2]) }), q: ({ m1, v1, m2, v2 }) => `A $${m1}\\ \\mathrm{kg}$ cart at $+${v1}\\ \\mathrm{m/s}$ hits and sticks to a $${m2}\\ \\mathrm{kg}$ cart moving at $${v2}\\ \\mathrm{m/s}$. What is the final velocity (sign gives direction)?`, val: ({ m1, v1, m2, v2 }) => (m1 * v1 + m2 * v2) / (m1 + m2), unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ m1, v1, m2, v2 }, a) => `$p_\\text{before}=(${m1})(${v1})+(${m2})(${v2})=${m1 * v1 + m2 * v2}\\ \\mathrm{kg\\,m/s}$; $v'=\\dfrac{${m1 * v1 + m2 * v2}}{${m1 + m2}}=${a.slice(1, -1)}\\ \\mathrm{m/s}$.`, m: 'p3', bad: ({ m1, v1, m2, v2 }) => [(m1 * v1 - m2 * v2) / (m1 + m2)] })
}

M['Centre of mass'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ m1: pk(r, [1, 2, 3]), x1: pk(r, [0, 1, 2]), m2: pk(r, [2, 4, 6]), x2: pk(r, [4, 6, 9]) }), q: ({ m1, x1, m2, x2 }) => `A $${m1}\\ \\mathrm{kg}$ mass sits at $x=${x1}\\ \\mathrm{m}$ and a $${m2}\\ \\mathrm{kg}$ mass at $x=${x2}\\ \\mathrm{m}$. Where is their centre of mass?`, val: ({ m1, x1, m2, x2 }) => (m1 * x1 + m2 * x2) / (m1 + m2) + 0, unit: 'm', disp: 'm', x: ({ m1, x1, m2, x2 }, a) => `$x_\\text{cm}=\\dfrac{m_1x_1+m_2x_2}{m_1+m_2}=\\dfrac{${m1 * x1}+${m2 * x2}}{${m1 + m2}}=${a.slice(1, -1)}\\ \\mathrm{m}$ — closer to the heavier mass.`, m: 'p2', bad: ({ x1, x2 }) => [(x1 + x2) / 2 + 0.7] })
}

M['Rotational motion'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ w0: pk(r, [0, 5, 10]), al: pk(r, [2, 4, 6]), t: pk(r, [3, 5, 10]) }), q: ({ w0, al, t }) => `A wheel spinning at $${w0}\\ \\mathrm{rad/s}$ gets a constant angular acceleration of $${al}\\ \\mathrm{rad/s^2}$ for $${t}\\ \\mathrm{s}$. What is its final angular velocity?`, val: ({ w0, al, t }) => w0 + al * t, unit: 'rad/s', disp: 'rad\\,s^{-1}', x: ({ w0, al, t }, a) => `$\\omega=\\omega_0+\\alpha t=${w0}+(${al})(${t})=${a.slice(1, -1)}\\ \\mathrm{rad/s}$ — the same form as $v=u+at$.`, m: 'p1', bad: ({ w0, al, t }) => [w0 + al / t] })
  gen(add, r, { n: 3, pick: (r) => ({ m: pk(r, [0.5, 2, 5]), R: pk(r, [0.1, 0.3, 0.5]) }), q: ({ m, R }) => `What is the moment of inertia of a uniform solid disc of mass $${m}\\ \\mathrm{kg}$ and radius $${R}\\ \\mathrm{m}$ about its central axis?`, val: ({ m, R }) => 0.5 * m * R * R, unit: 'kg*m^2', disp: 'kg\\,m^2', x: ({ m, R }, a) => `$I=\\tfrac12MR^2=\\tfrac12(${m})(${R})^2=${a.slice(1, -1)}\\ \\mathrm{kg\\,m^2}$.`, m: 'p2', bad: ({ m, R }) => [m * R * R, 0.4 * m * R * R * 1.5 + 0.2 * m * R * R] })
  gen(add, r, { n: 3, pick: (r) => ({ I: pk(r, [0.5, 2, 8]), w: pk(r, [4, 10, 30]) }), q: ({ I, w }) => `What is the rotational kinetic energy of a body with $I=${I}\\ \\mathrm{kg\\,m^2}$ spinning at $${w}\\ \\mathrm{rad/s}$?`, val: ({ I, w }) => 0.5 * I * w * w, unit: 'J', disp: 'J', x: ({ I, w }, a) => `$K=\\tfrac12I\\omega^2=\\tfrac12(${I})(${w})^2=${a.slice(1, -1)}\\ \\mathrm{J}$.`, m: 'p2', bad: ({ I, w }) => [I * w * w, 0.5 * I * w] })
}

M['Torque'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ F: pk(r, [10, 40, 120]), r: pk(r, [0.2, 0.5, 1.5]), th: pk(r, [90, 60, 30]) }), q: ({ F, r: rr, th }) => `A force of $${F}\\ \\mathrm{N}$ is applied at a distance $${rr}\\ \\mathrm{m}$ from a pivot, at $${th}^\\circ$ to the lever arm. What is the torque?`, val: ({ F, r: rr, th }) => F * rr * Math.sin(rad(th)), unit: 'N*m', disp: 'N\\,m', x: ({ F, r: rr, th }, a) => `$\\tau=rF\\sin\\theta=(${rr})(${F})\\sin${th}^\\circ=${a.slice(1, -1)}\\ \\mathrm{N\\,m}$.`, m: 'p2', bad: ({ F, r: rr, th }) => [F * rr * Math.cos(rad(th)) + 1, F / rr] })
  gen(add, r, { n: 3, pick: (r) => ({ m: pk(r, [20, 30, 50]), d1: pk(r, [1, 1.5, 2]), d2: pk(r, [0.5, 1, 3]) }), q: ({ m, d1, d2 }) => `A seesaw balances with a $${m}\\ \\mathrm{kg}$ child $${d1}\\ \\mathrm{m}$ from the pivot. How heavy must a child $${d2}\\ \\mathrm{m}$ from the pivot on the other side be (in kg)?`, val: ({ m, d1, d2 }) => (m * d1) / d2, unit: 'kg', disp: 'kg', x: ({ m, d1, d2 }, a) => `Torques balance: $m_1d_1=m_2d_2\\Rightarrow m_2=\\dfrac{(${m})(${d1})}{${d2}}=${a.slice(1, -1)}\\ \\mathrm{kg}$.`, m: 'p2', bad: ({ m, d1, d2 }) => [(m * d2) / d1] })
}

M['Angular momentum'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ I: pk(r, [0.5, 2, 8]), w: pk(r, [3, 10, 25]) }), q: ({ I, w }) => `What is the angular momentum of a body with $I=${I}\\ \\mathrm{kg\\,m^2}$ spinning at $${w}\\ \\mathrm{rad/s}$?`, val: ({ I, w }) => I * w, unit: 'kg*m^2/s', disp: 'kg\\,m^2\\,s^{-1}', x: ({ I, w }, a) => `$L=I\\omega=(${I})(${w})=${a.slice(1, -1)}\\ \\mathrm{kg\\,m^2/s}$.`, m: 'p1', bad: ({ I, w }) => [I * w * w, w / I] })
  gen(add, r, { n: 3, pick: (r) => ({ I1: pk(r, [4, 6, 8]), w1: pk(r, [2, 3, 5]), I2: pk(r, [1, 2, 3]) }), q: ({ I1, w1, I2 }) => `A skater spinning with $I=${I1}\\ \\mathrm{kg\\,m^2}$ at $${w1}\\ \\mathrm{rad/s}$ pulls in her arms so $I=${I2}\\ \\mathrm{kg\\,m^2}$. What is her new angular velocity?`, val: ({ I1, w1, I2 }) => (I1 * w1) / I2, unit: 'rad/s', disp: 'rad\\,s^{-1}', x: ({ I1, w1, I2 }, a) => `Angular momentum is conserved: $I_1\\omega_1=I_2\\omega_2$, so $\\omega_2=\\dfrac{(${I1})(${w1})}{${I2}}=${a.slice(1, -1)}\\ \\mathrm{rad/s}$.`, m: 'p2', bad: ({ I1, w1, I2 }) => [(I2 * w1) / I1] })
}

M['Gravitation and orbital motion'] = (r, add) => {
  gen(add, r, { n: 3, pick: (r) => ({ m1: pk(r, [5.97e24, 7.35e22, 1.0e3]), m2: pk(r, [7.35e22, 70, 2.0e3]), d: pk(r, [3.84e8, 6.4e6, 10]) }), q: ({ m1, m2, d }) => `What is the gravitational force between masses of $${num3(m1)}\\ \\mathrm{kg}$ and $${num3(m2)}\\ \\mathrm{kg}$ separated by $${num3(d)}\\ \\mathrm{m}$? ($G=6.674\\times10^{-11}\\ \\mathrm{N\\,m^2\\,kg^{-2}}$)`, val: ({ m1, m2, d }) => (C.G * m1 * m2) / (d * d), unit: 'N', disp: 'N', x: ({ m1, m2, d }, a) => `$F=\\dfrac{Gm_1m_2}{r^2}=\\dfrac{(6.674\\times10^{-11})(${num3(m1)})(${num3(m2)})}{(${num3(d)})^2}=${a.slice(1, -1)}\\ \\mathrm{N}$.`, m: 'p2', bad: ({ m1, m2, d }) => [(C.G * m1 * m2) / d] })
  gen(add, r, { n: 3, pick: (r) => ({ M: pk(r, [5.97e24, 6.42e23, 1.99e30]), R: pk(r, [6.37e6, 3.39e6, 6.96e8]) }), q: ({ M: mm, R }) => `Find $g$ at the surface of a body of mass $${num3(mm)}\\ \\mathrm{kg}$ and radius $${num3(R)}\\ \\mathrm{m}$. ($G=6.674\\times10^{-11}$)`, val: ({ M: mm, R }) => (C.G * mm) / (R * R), unit: 'm/s^2', disp: 'm\\,s^{-2}', x: ({ M: mm, R }, a) => `$g=\\dfrac{GM}{R^2}=\\dfrac{(6.674\\times10^{-11})(${num3(mm)})}{(${num3(R)})^2}=${a.slice(1, -1)}\\ \\mathrm{m/s^2}$.`, m: 'p2', bad: ({ M: mm, R }) => [(C.G * mm) / R] })
  gen(add, r, { n: 3, pick: (r) => ({ h: pk(r, [4e5, 3.6e7, 1e6]) }), q: ({ h }) => `What is the orbital speed of a satellite $${num3(h)}\\ \\mathrm{m}$ above the Earth's surface? ($M_E=5.97\\times10^{24}\\ \\mathrm{kg}$, $R_E=6.37\\times10^6\\ \\mathrm{m}$, $G=6.674\\times10^{-11}$)`, val: ({ h }) => Math.sqrt((C.G * 5.97e24) / (6.37e6 + h)), unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ h }, a) => `Gravity provides the centripetal force: $v=\\sqrt{\\dfrac{GM}{r}}$ with $r=R_E+h=${num3(6.37e6 + h)}\\ \\mathrm{m}$, giving $${a.slice(1, -1)}\\ \\mathrm{m/s}$.`, m: 'p3', bad: ({ h }) => [Math.sqrt((C.G * 5.97e24) / h), Math.sqrt((C.G * 5.97e24) / 6.37e6)] })
  gen(add, r, { n: 2, pick: (r) => ({ f: pk(r, [2, 3, 4]) }), q: ({ f }) => `The distance from a planet's centre is multiplied by $${f}$. By what factor does the gravitational force on a satellite change? (Give the factor as a decimal.)`, val: ({ f }) => 1 / (f * f), x: ({ f }, a) => `Inverse-square law: $F\\propto1/r^2$, so the force becomes $1/${f * f}\\approx${a.slice(1, -1)}$ of its value.`, m: 'c2', bad: ({ f }) => [1 / f, f * f, f] })
}

M['Simple harmonic motion'] = (r, add) => {
  gen(add, r, { n: 4, pick: (r) => ({ k: pk(r, [20, 80, 500]), m: pk(r, [0.5, 2, 5]) }), q: ({ k, m }) => `What is the period of a mass of $${m}\\ \\mathrm{kg}$ on a spring with $k=${k}\\ \\mathrm{N/m}$?`, val: ({ k, m }) => 2 * Math.PI * Math.sqrt(m / k), unit: 's', disp: 's', x: ({ k, m }, a) => `$T=2\\pi\\sqrt{\\dfrac{m}{k}}=2\\pi\\sqrt{\\dfrac{${m}}{${k}}}=${a.slice(1, -1)}\\ \\mathrm{s}$.`, m: 'p2', bad: ({ k, m }) => [2 * Math.PI * Math.sqrt(k / m), Math.sqrt(m / k)] })
  gen(add, r, { n: 3, pick: (r) => ({ L: pk(r, [0.25, 1, 2.5]) }), q: ({ L }) => `Find the period of a simple pendulum of length $${L}\\ \\mathrm{m}$ (small oscillations). ($g=9.81\\ \\mathrm{m/s^2}$)`, val: ({ L }) => 2 * Math.PI * Math.sqrt(L / g0), unit: 's', disp: 's', x: ({ L }, a) => `$T=2\\pi\\sqrt{\\dfrac{L}{g}}=2\\pi\\sqrt{\\dfrac{${L}}{9.81}}=${a.slice(1, -1)}\\ \\mathrm{s}$ (independent of mass).`, m: 'p2', bad: ({ L }) => [2 * Math.PI * Math.sqrt(g0 / L), Math.sqrt(L / g0)] })
  gen(add, r, { n: 3, pick: (r) => ({ A: pk(r, [0.02, 0.1, 0.5]), f: pk(r, [1, 2, 5]) }), q: ({ A, f }) => `An oscillator has amplitude $${A}\\ \\mathrm{m}$ and frequency $${f}\\ \\mathrm{Hz}$. What is its maximum speed?`, val: ({ A, f }) => A * 2 * Math.PI * f, unit: 'm/s', disp: 'm\\,s^{-1}', x: ({ A, f }, a) => `$v_{\\max}=A\\omega=A(2\\pi f)=(${A})(2\\pi)(${f})=${a.slice(1, -1)}\\ \\mathrm{m/s}$ (at the equilibrium position).`, m: 'p2', bad: ({ A, f }) => [A * f, A * (2 * Math.PI * f) ** 2] })
  gen(add, r, { n: 2, pick: (r) => ({ A: pk(r, [0.02, 0.1]), f: pk(r, [1, 3]) }), q: ({ A, f }) => `An oscillator has amplitude $${A}\\ \\mathrm{m}$ and frequency $${f}\\ \\mathrm{Hz}$. What is its maximum acceleration?`, val: ({ A, f }) => A * (2 * Math.PI * f) ** 2, unit: 'm/s^2', disp: 'm\\,s^{-2}', x: ({ A, f }, a) => `$a_{\\max}=A\\omega^2=(${A})(2\\pi\\cdot${f})^2=${a.slice(1, -1)}\\ \\mathrm{m/s^2}$ (at the turning points).`, m: 'p3', bad: ({ A, f }) => [A * 2 * Math.PI * f] })
}

// ----------------------------------------------------------------------------------------------
const SUBJECTS: Record<string, Record<string, (r: Rng, add: Add) => void>> = {
  mech: M,
  em: E,
  waves: W,
  thermo: TH,
  rel: R_,
  qm: Q,
  nuclear: N,
}
void T
void def
void sci
void SUB

export function genPhysics(subject: string): Array<[string, (rng: Rng) => G[]]> {
  return Object.entries(SUBJECTS[subject] ?? {}).map(([name, fn]) => [
    name,
    (rng: Rng) => {
      const cards: G[] = []
      const seen = new Set<string>()
      fn(rng, (g) => {
        if (seen.has(g.q)) return
        seen.add(g.q)
        cards.push(g)
      })
      return cards
    },
  ])
}
