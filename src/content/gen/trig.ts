/**
 * Computed trigonometry problems (angles, triangles, identities evaluated at given values).
 * Numeric answers are calculated in code from the numbers printed in each question.
 */
import { Rng, gcd } from '../../lib/util'
import { type G, type TopicGen, autoHint, fx, nearMisses, tex } from './kit'

const T: Record<string, TopicGen> = {}
const rad = (d: number) => (d * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI
const pick = <X>(r: Rng, xs: X[]): X => xs[r.int(0, xs.length - 1)]

/** plain numeric answer with a tolerance; wrong options are near misses or the supplied slips */
function numAns(add: (g: G) => void, rng: Rng, q: string, v: number, x: string, m: string, o: { unit?: string; disp?: string; tol?: string; bad?: number[]; dec?: number } = {}) {
  const dec = o.dec ?? 3
  const shown = Number(v.toFixed(dec))
  const a = o.disp ?? (o.unit === 'deg' ? `${fx(shown, dec)}^\\circ` : fx(shown, dec))
  const wrong = (o.bad ?? []).filter((b) => Number.isFinite(b) && Math.abs(b - shown) / (Math.abs(shown) || 1) > 0.03).map((b) => (o.unit === 'deg' ? `${fx(Number(b.toFixed(dec)), dec)}^\\circ` : fx(Number(b.toFixed(dec)), dec)))
  const fill = nearMisses(shown, rng, false).map((s) => (o.unit === 'deg' ? `${s}^\\circ` : s))
  const w = [...new Set([...wrong, ...fill])].filter((t) => t !== a).slice(0, 3)
  const card: G = { q, a: tex(a), chk: `num${o.unit ? ` u=${o.unit}` : ''} tol=${o.tol ?? '0.5%'}`, calc: fx(v, 12), x, m, w: w.map(tex) }
  card.h = autoHint(card)
  add(card)
}

/** an exact angle as k*pi/n, reduced */
function piFrac(num: number, den: number): { tex: string; mach: string } {
  const g = gcd(Math.abs(num), den) || 1
  const n = num / g
  const d = den / g
  if (n === 0) return { tex: '0', mach: '0' }
  const top = n === 1 ? '\\pi' : `${n}\\pi`
  return d === 1 ? { tex: top, mach: n === 1 ? 'pi' : `${n}*pi` } : { tex: `\\dfrac{${top}}{${d}}`, mach: `${n}*pi/${d}` }
}

T['Degrees and radians'] = (r, add) => {
  for (const d of [30, 45, 60, 90, 120, 135, 150, 210, 225, 240, 270, 300, 315, 330, 15, 75, 100, 36, 72]) {
    if (r.next() < 0.4) continue
    const f = piFrac(d, 180)
    add({
      q: `Express $${d}^\\circ$ in radians (as a multiple of $\\pi$).`,
      a: tex(f.tex),
      chk: `expr :: ${f.mach}`,
      x: `Multiply by $\\dfrac{\\pi}{180}$: $${d}\\cdot\\dfrac{\\pi}{180}=${f.tex}$.`,
      m: 'a1',
      w: [piFrac(d, 90).tex, piFrac(d * 2, 180).tex === f.tex ? piFrac(d + 30, 180).tex : piFrac(d * 2, 180).tex, piFrac(d, 360).tex].filter((t, i, a) => t !== f.tex && a.indexOf(t) === i).map(tex),
    })
  }
  for (const [n, d] of [[2, 3], [5, 6], [7, 4], [3, 5], [11, 6], [4, 9], [7, 12]] as Array<[number, number]>) {
    if (r.next() < 0.35) continue
    const v = (n * 180) / d
    numAns(add, r, `Convert $\\dfrac{${n}\\pi}{${d}}$ radians to degrees.`, v, `Multiply by $\\dfrac{180}{\\pi}$: $\\dfrac{${n}\\pi}{${d}}\\cdot\\dfrac{180}{\\pi}=${fx(v, 3)}^\\circ$.`, 'a2', { unit: 'deg', dec: 1, bad: [v * (Math.PI / 180), (n * 180) / (d * 2)] })
  }
  for (const [rr, th] of [[5, 1.2], [8, 0.75], [12, 2], [3.5, 1.6], [20, 0.4]] as Array<[number, number]>) {
    numAns(add, r, `An arc subtends an angle of $${th}\\ \\mathrm{rad}$ at the centre of a circle of radius $${rr}\\ \\mathrm{cm}$. What is the arc length (in cm)?`, rr * th, `$s=r\\theta=(${rr})(${th})=${fx(rr * th, 3)}\\ \\mathrm{cm}$ — valid only with $\\theta$ in radians.`, 'p1', { dec: 2, bad: [rr * deg(th), rr / th] })
  }
  for (const [rr, th] of [[4, 1.5], [10, 0.8], [6, 2.2]] as Array<[number, number]>) {
    numAns(add, r, `Find the area of a sector with radius $${rr}\\ \\mathrm{cm}$ and angle $${th}\\ \\mathrm{rad}$ (in $\\mathrm{cm^2}$).`, 0.5 * rr * rr * th, `$A=\\tfrac12r^2\\theta=\\tfrac12(${rr})^2(${th})=${fx(0.5 * rr * rr * th, 3)}\\ \\mathrm{cm^2}$.`, 'p2', { dec: 2, bad: [rr * rr * th, 0.5 * rr * th] })
  }
}

T['Unit circle'] = (r, add) => {
  const pts: Array<[number, string, string]> = [[150, '-\\dfrac{\\sqrt3}{2}', 'cos'], [210, '-\\dfrac12', 'sin'], [240, '-\\dfrac12', 'cos'], [300, '-\\dfrac{\\sqrt3}{2}', 'sin'], [315, '\\dfrac{\\sqrt2}{2}', 'cos'], [225, '-\\dfrac{\\sqrt2}{2}', 'sin']]
  for (const [d, val, fn] of pts) {
    const v = fn === 'sin' ? Math.sin(rad(d)) : Math.cos(rad(d))
    numAns(add, r, `Give $\\${fn}\\,${d}^\\circ$ as a decimal to 3 decimal places.`, v, `The reference angle is $${d > 180 ? (d > 270 ? 360 - d : d - 180) : 180 - d}^\\circ$ and the sign comes from the quadrant: $\\${fn}\\,${d}^\\circ=${val}=${fx(v, 3)}$.`, 'a2', { dec: 3, tol: '0.5%', bad: [-v, fn === 'sin' ? Math.cos(rad(d)) : Math.sin(rad(d))] })
  }
  for (const d of [100, 130, 160, 200, 250, 280, 340]) {
    const q = d < 90 ? 'I' : d < 180 ? 'II' : d < 270 ? 'III' : 'IV'
    const sinSign = Math.sin(rad(d)) > 0 ? 'positive' : 'negative'
    add({ q: `In which quadrant does $${d}^\\circ$ lie, and is $\\sin${d}^\\circ$ positive or negative? (Answer e.g. "III, negative".)`, a: `${q}, ${sinSign}`, chk: `kw :: ${q === 'I' ? '(^i[^iv]|i,|^i$|first|quadrant i)' : q === 'II' ? '(ii[^i]|ii,|second)' : q === 'III' ? '(iii|third)' : '(iv|fourth)'} ; ${sinSign === 'positive' ? '(positive|\\+)' : '(negative|neg|-)'}`, x: `$${d}^\\circ$ lies in quadrant ${q}. Sine is the $y$-coordinate on the unit circle: ${sinSign} there (ASTC: All, Sin, Tan, Cos).`, m: 'm1', w: [`${q === 'I' ? 'II' : 'I'}, ${sinSign}`, `${q}, ${sinSign === 'positive' ? 'negative' : 'positive'}`, `${q === 'III' ? 'IV' : 'III'}, ${sinSign === 'positive' ? 'negative' : 'positive'}`] })
  }
}

T['Sine, cosine and tangent'] = (r, add) => {
  for (const [h, th] of [[10, 30], [12, 40], [25, 53], [8, 25], [15, 65], [50, 36]] as Array<[number, number]>) {
    numAns(add, r, `In a right triangle the hypotenuse is $${h}$ and one acute angle is $${th}^\\circ$. What is the side opposite that angle?`, h * Math.sin(rad(th)), `$\\sin\\theta=\\dfrac{\\text{opp}}{\\text{hyp}}$, so $\\text{opp}=${h}\\sin${th}^\\circ=${fx(h * Math.sin(rad(th)), 3)}$.`, 'p2', { dec: 2, bad: [h * Math.cos(rad(th)), h / Math.sin(rad(th))] })
  }
  for (const [adj, th] of [[8, 35], [20, 50], [6, 20], [14, 62]] as Array<[number, number]>) {
    numAns(add, r, `In a right triangle the side adjacent to an angle of $${th}^\\circ$ is $${adj}$. What is the hypotenuse?`, adj / Math.cos(rad(th)), `$\\cos\\theta=\\dfrac{\\text{adj}}{\\text{hyp}}$, so $\\text{hyp}=\\dfrac{${adj}}{\\cos${th}^\\circ}=${fx(adj / Math.cos(rad(th)), 3)}$.`, 'p2', { dec: 2, bad: [adj * Math.cos(rad(th)), adj / Math.sin(rad(th))] })
  }
  for (const [o, a] of [[3, 7], [5, 12], [9, 4], [6, 6.5], [11, 8]] as Array<[number, number]>) {
    numAns(add, r, `A right triangle has legs $${o}$ (opposite) and $${a}$ (adjacent) to the angle $\\theta$. Find $\\theta$ in degrees.`, deg(Math.atan(o / a)), `$\\tan\\theta=\\dfrac{${o}}{${a}}$, so $\\theta=\\arctan\\dfrac{${o}}{${a}}=${fx(deg(Math.atan(o / a)), 2)}^\\circ$.`, 'p2', { unit: 'deg', dec: 1, bad: [deg(Math.atan(a / o)), deg(Math.asin(o / a > 1 ? 0.5 : o / a))] })
  }
  for (const [d, h] of [[30, 20], [45, 12], [60, 50]] as Array<[number, number]>) {
    numAns(add, r, `A ladder leans against a wall making $${d}^\\circ$ with the ground. The top reaches $${h}\\ \\mathrm{m}$ up. How long is the ladder (in m)?`, h / Math.sin(rad(d)), `$\\sin${d}^\\circ=\\dfrac{${h}}{L}$, so $L=\\dfrac{${h}}{\\sin${d}^\\circ}=${fx(h / Math.sin(rad(d)), 3)}\\ \\mathrm{m}$.`, 'p2', { dec: 2, bad: [h * Math.sin(rad(d)), h / Math.cos(rad(d))] })
  }
}

T['Reciprocal trigonometric functions'] = (r, add) => {
  for (const [fn, d] of [['sec', 30], ['sec', 60], ['csc', 30], ['csc', 45], ['cot', 60], ['cot', 25], ['sec', 20], ['csc', 70], ['cot', 35]] as Array<[string, number]>) {
    const base = fn === 'sec' ? Math.cos(rad(d)) : fn === 'csc' ? Math.sin(rad(d)) : Math.tan(rad(d))
    const v = 1 / base
    numAns(add, r, `Evaluate $\\${fn}\\,${d}^\\circ$ to 3 decimal places.`, v, `$\\${fn}\\theta=\\dfrac1{\\${fn === 'sec' ? 'cos' : fn === 'csc' ? 'sin' : 'tan'}\\theta}$, so $\\${fn}\\,${d}^\\circ=\\dfrac{1}{${fx(base, 4)}}=${fx(v, 3)}$.`, 'a2', { dec: 3, bad: [base, -v] })
  }
}

T['Standard angles and their exact values'] = (r, add) => {
  const vals: Array<[string, number, string]> = [['\\sin 30^\\circ', 0.5, '\\dfrac12'], ['\\cos 60^\\circ', 0.5, '\\dfrac12'], ['\\tan 45^\\circ', 1, '1'], ['\\sin 60^\\circ', Math.sqrt(3) / 2, '\\dfrac{\\sqrt3}{2}'], ['\\cos 30^\\circ', Math.sqrt(3) / 2, '\\dfrac{\\sqrt3}{2}'], ['\\sin 45^\\circ', Math.SQRT1_2, '\\dfrac{\\sqrt2}{2}'], ['\\tan 30^\\circ', 1 / Math.sqrt(3), '\\dfrac{1}{\\sqrt3}'], ['\\tan 60^\\circ', Math.sqrt(3), '\\sqrt3']]
  for (const [f, v, exact] of vals) {
    numAns(add, r, `Give the value of $${f}$ as a decimal (3 d.p.).`, v, `The exact value is $${exact}\\approx${fx(v, 3)}$ — worth knowing from the 30–60–90 and 45–45–90 triangles.`, 'm1', { dec: 3 })
  }
  for (const [a, b] of [[30, 60], [45, 45], [60, 30]] as Array<[number, number]>) {
    const v = Math.sin(rad(a)) * Math.cos(rad(b)) + Math.cos(rad(a)) * Math.sin(rad(b))
    numAns(add, r, `Evaluate $\\sin${a}^\\circ\\cos${b}^\\circ+\\cos${a}^\\circ\\sin${b}^\\circ$.`, v, `This is $\\sin(${a}^\\circ+${b}^\\circ)=\\sin${a + b}^\\circ=${fx(v, 3)}$ by the angle-addition formula (or evaluate each exact value and combine).`, 'c2', { dec: 3 })
  }
}

T['Special triangles'] = (r, add) => {
  for (const s of [4, 6, 10, 12]) {
    numAns(add, r, `In a $45^\\circ$–$45^\\circ$–$90^\\circ$ triangle each leg is $${s}$. What is the hypotenuse?`, s * Math.SQRT2, `The sides are in ratio $1:1:\\sqrt2$, so the hypotenuse is $${s}\\sqrt2\\approx${fx(s * Math.SQRT2, 3)}$.`, 'p1', { dec: 2, bad: [s * 2, s * Math.sqrt(3)] })
  }
  for (const s of [3, 5, 8, 10]) {
    numAns(add, r, `In a $30^\\circ$–$60^\\circ$–$90^\\circ$ triangle the shortest side is $${s}$. What is the longest leg (opposite $60^\\circ$)?`, s * Math.sqrt(3), `The sides are in ratio $1:\\sqrt3:2$, so the side opposite $60^\\circ$ is $${s}\\sqrt3\\approx${fx(s * Math.sqrt(3), 3)}$.`, 'p1', { dec: 2, bad: [s * 2, s * Math.SQRT2] })
  }
  for (const h of [10, 14, 20]) {
    numAns(add, r, `In a $30^\\circ$–$60^\\circ$–$90^\\circ$ triangle the hypotenuse is $${h}$. How long is the shortest side?`, h / 2, `The shortest side is half the hypotenuse: $${h}/2=${h / 2}$.`, 'a1', { dec: 1, bad: [h * 2, h * Math.sqrt(3) / 2] })
  }
}

T['Pythagorean identity'] = (r, add) => {
  for (const [s, c] of [[3, 5], [5, 13], [8, 17], [7, 25], [20, 29]] as Array<[number, number]>) {
    const cosv = Math.sqrt(c * c - s * s) / c
    numAns(add, r, `If $\\sin\\theta=\\dfrac{${s}}{${c}}$ and $\\theta$ is acute, find $\\cos\\theta$ (3 d.p.).`, cosv, `$\\cos^2\\theta=1-\\sin^2\\theta=1-\\dfrac{${s * s}}{${c * c}}=\\dfrac{${c * c - s * s}}{${c * c}}$, so $\\cos\\theta=${fx(cosv, 4)}$ (positive for an acute angle).`, 'p2', { dec: 3, bad: [-cosv, s / c, 1 - s / c] })
  }
  for (const [co, c] of [[4, 5], [12, 13], [15, 17]] as Array<[number, number]>) {
    const t = Math.sqrt(c * c - co * co) / co
    numAns(add, r, `If $\\cos\\theta=\\dfrac{${co}}{${c}}$ and $\\theta$ is acute, find $\\tan\\theta$ (3 d.p.).`, t, `$\\sin\\theta=\\sqrt{1-\\dfrac{${co * co}}{${c * c}}}=\\dfrac{${Math.sqrt(c * c - co * co)}}{${c}}$, so $\\tan\\theta=\\dfrac{\\sin\\theta}{\\cos\\theta}=${fx(t, 3)}$.`, 'p2', { dec: 3, bad: [1 / t, -t] })
  }
  for (const d of [25, 40, 70, 110]) {
    numAns(add, r, `Evaluate $\\sin^2${d}^\\circ+\\cos^2${d}^\\circ$.`, 1, `The Pythagorean identity $\\sin^2\\theta+\\cos^2\\theta=1$ holds for every angle, so the value is $1$.`, 'm1', { dec: 0, bad: [0, 2, 0.5] })
  }
}

T['Fundamental trigonometric identities'] = (r, add) => {
  for (const [s, c] of [[3, 5], [5, 13], [8, 17]] as Array<[number, number]>) {
    const cv = Math.sqrt(c * c - s * s) / c
    numAns(add, r, `If $\\sin\\theta=\\dfrac{${s}}{${c}}$ and $\\theta$ is acute, find $\\sec\\theta$ (3 d.p.).`, 1 / cv, `$\\cos\\theta=\\dfrac{${Math.sqrt(c * c - s * s)}}{${c}}$, so $\\sec\\theta=\\dfrac1{\\cos\\theta}=${fx(1 / cv, 3)}$.`, 'p2', { dec: 3, bad: [cv, 1 / (s / c)] })
  }
  for (const d of [20, 35, 50, 65]) {
    numAns(add, r, `Evaluate $\\dfrac{\\sin${d}^\\circ}{\\cos${d}^\\circ}$ to 3 decimal places.`, Math.tan(rad(d)), `$\\dfrac{\\sin\\theta}{\\cos\\theta}=\\tan\\theta$, so this is $\\tan${d}^\\circ=${fx(Math.tan(rad(d)), 3)}$.`, 'a2', { dec: 3, bad: [Math.sin(rad(d)) * Math.cos(rad(d)), 1 / Math.tan(rad(d))] })
  }
  for (const d of [20, 35, 50]) {
    numAns(add, r, `Evaluate $1+\\tan^2${d}^\\circ$ to 3 decimal places.`, 1 / Math.cos(rad(d)) ** 2, `$1+\\tan^2\\theta=\\sec^2\\theta=\\dfrac1{\\cos^2${d}^\\circ}=${fx(1 / Math.cos(rad(d)) ** 2, 3)}$.`, 'c2', { dec: 3, bad: [1 / Math.cos(rad(d)), Math.tan(rad(d)) ** 2] })
  }
}

T['Angle addition and subtraction formulas'] = (r, add) => {
  for (const [a, b] of [[45, 30], [60, 45], [30, 15], [120, 45], [135, 30]] as Array<[number, number]>) {
    numAns(add, r, `Use $\\sin(A+B)$ to find $\\sin${a + b}^\\circ$ with $A=${a}^\\circ$, $B=${b}^\\circ$ (3 d.p.).`, Math.sin(rad(a + b)), `$\\sin(A+B)=\\sin A\\cos B+\\cos A\\sin B=(${fx(Math.sin(rad(a)), 4)})(${fx(Math.cos(rad(b)), 4)})+(${fx(Math.cos(rad(a)), 4)})(${fx(Math.sin(rad(b)), 4)})=${fx(Math.sin(rad(a + b)), 3)}$.`, 'c2', { dec: 3, bad: [Math.sin(rad(a)) + Math.sin(rad(b)), Math.sin(rad(a)) * Math.sin(rad(b))] })
  }
  for (const [a, b] of [[60, 15], [45, 15], [75, 30], [90, 30]] as Array<[number, number]>) {
    numAns(add, r, `Use $\\cos(A-B)$ to find $\\cos${a - b}^\\circ$ with $A=${a}^\\circ$, $B=${b}^\\circ$ (3 d.p.).`, Math.cos(rad(a - b)), `$\\cos(A-B)=\\cos A\\cos B+\\sin A\\sin B=${fx(Math.cos(rad(a - b)), 3)}$ (the sign between the terms is $+$ for $\\cos(A-B)$).`, 'c2', { dec: 3, bad: [Math.cos(rad(a)) * Math.cos(rad(b)) - Math.sin(rad(a)) * Math.sin(rad(b)), Math.cos(rad(a)) - Math.cos(rad(b))] })
  }
  for (const [sa, sb] of [[3 / 5, 5 / 13], [4 / 5, 8 / 17], [5 / 13, 3 / 5]] as Array<[number, number]>) {
    const ca = Math.sqrt(1 - sa * sa)
    const cb = Math.sqrt(1 - sb * sb)
    numAns(add, r, `Angles $A$ and $B$ are acute with $\\sin A=${fx(sa, 4)}$ and $\\sin B=${fx(sb, 4)}$. Find $\\sin(A+B)$ (3 d.p.).`, sa * cb + ca * sb, `$\\cos A=${fx(ca, 4)}$ and $\\cos B=${fx(cb, 4)}$, so $\\sin(A+B)=\\sin A\\cos B+\\cos A\\sin B=${fx(sa * cb + ca * sb, 3)}$.`, 'p3', { dec: 3, bad: [sa + sb, sa * sb + ca * cb] })
  }
}

T['Double-angle formulas'] = (r, add) => {
  for (const [s, c] of [[3, 5], [5, 13], [8, 17], [4, 5], [12, 13]] as Array<[number, number]>) {
    const cv = Math.sqrt(c * c - s * s) / c
    numAns(add, r, `If $\\sin\\theta=\\dfrac{${s}}{${c}}$ with $\\theta$ acute, find $\\sin2\\theta$ (3 d.p.).`, 2 * (s / c) * cv, `$\\sin2\\theta=2\\sin\\theta\\cos\\theta=2\\cdot\\dfrac{${s}}{${c}}\\cdot${fx(cv, 4)}=${fx(2 * (s / c) * cv, 3)}$.`, 'p2', { dec: 3, bad: [2 * (s / c), (s / c) ** 2] })
    numAns(add, r, `If $\\sin\\theta=\\dfrac{${s}}{${c}}$, find $\\cos2\\theta$ (3 d.p.) using $\\cos2\\theta=1-2\\sin^2\\theta$.`, 1 - 2 * (s / c) ** 2, `$\\cos2\\theta=1-2\\left(\\dfrac{${s}}{${c}}\\right)^2=${fx(1 - 2 * (s / c) ** 2, 3)}$.`, 'p2', { dec: 3, bad: [1 - (s / c) ** 2, 2 * (s / c) ** 2 - 1] })
  }
  for (const d of [15, 20, 22.5, 40]) {
    numAns(add, r, `Use a double-angle formula to evaluate $2\\sin${d}^\\circ\\cos${d}^\\circ$ (3 d.p.).`, Math.sin(rad(2 * d)), `$2\\sin\\theta\\cos\\theta=\\sin2\\theta$, so this is $\\sin${2 * d}^\\circ=${fx(Math.sin(rad(2 * d)), 3)}$.`, 'a2', { dec: 3, bad: [Math.sin(rad(d)) * Math.cos(rad(d)), Math.sin(rad(d))] })
  }
  for (const d of [15, 22.5, 30]) {
    numAns(add, r, `Evaluate $\\cos^2${d}^\\circ-\\sin^2${d}^\\circ$ (3 d.p.).`, Math.cos(rad(2 * d)), `$\\cos^2\\theta-\\sin^2\\theta=\\cos2\\theta$, giving $\\cos${2 * d}^\\circ=${fx(Math.cos(rad(2 * d)), 3)}$.`, 'a2', { dec: 3, bad: [Math.cos(rad(d)) ** 2 + Math.sin(rad(d)) ** 2, Math.cos(rad(d)) - Math.sin(rad(d))] })
  }
}

T['Half-angle formulas'] = (r, add) => {
  for (const d of [30, 60, 90, 120, 150, 210]) {
    numAns(add, r, `Use $\\cos\\dfrac\\theta2=\\sqrt{\\dfrac{1+\\cos\\theta}{2}}$ to find $\\cos${d / 2}^\\circ$ from $\\theta=${d}^\\circ$ (3 d.p.).`, Math.cos(rad(d / 2)), `$\\cos${d / 2}^\\circ=\\sqrt{\\dfrac{1+\\cos${d}^\\circ}{2}}=\\sqrt{\\dfrac{1+${fx(Math.cos(rad(d)), 4)}}{2}}=${fx(Math.cos(rad(d / 2)), 3)}$ (positive root: $${d / 2}^\\circ$ is in quadrant I).`, 'c2', { dec: 3, bad: [Math.cos(rad(d)) / 2, Math.sqrt((1 - Math.cos(rad(d))) / 2)] })
  }
  for (const d of [60, 90, 120]) {
    numAns(add, r, `Find $\\sin${d / 2}^\\circ$ from $\\theta=${d}^\\circ$ using $\\sin\\dfrac\\theta2=\\sqrt{\\dfrac{1-\\cos\\theta}{2}}$ (3 d.p.).`, Math.sin(rad(d / 2)), `$\\sin${d / 2}^\\circ=\\sqrt{\\dfrac{1-\\cos${d}^\\circ}{2}}=\\sqrt{\\dfrac{1-${fx(Math.cos(rad(d)), 4)}}{2}}=${fx(Math.sin(rad(d / 2)), 3)}$.`, 'c2', { dec: 3, bad: [Math.sqrt((1 + Math.cos(rad(d))) / 2), (1 - Math.cos(rad(d))) / 2] })
  }
}

T['Sum-to-product and product-to-sum identities'] = (r, add) => {
  for (const [a, b] of [[75, 15], [70, 20], [80, 40], [100, 20]] as Array<[number, number]>) {
    numAns(add, r, `Evaluate $\\sin${a}^\\circ+\\sin${b}^\\circ$ using $\\sin A+\\sin B=2\\sin\\dfrac{A+B}{2}\\cos\\dfrac{A-B}{2}$ (3 d.p.).`, Math.sin(rad(a)) + Math.sin(rad(b)), `$2\\sin${(a + b) / 2}^\\circ\\cos${(a - b) / 2}^\\circ=${fx(Math.sin(rad(a)) + Math.sin(rad(b)), 3)}$.`, 'c2', { dec: 3, bad: [Math.sin(rad(a + b)), 2 * Math.sin(rad((a + b) / 2)) * Math.sin(rad((a - b) / 2))] })
  }
  for (const [a, b] of [[75, 15], [60, 30], [50, 10]] as Array<[number, number]>) {
    numAns(add, r, `Evaluate $2\\cos${a}^\\circ\\cos${b}^\\circ$ using $2\\cos A\\cos B=\\cos(A+B)+\\cos(A-B)$ (3 d.p.).`, 2 * Math.cos(rad(a)) * Math.cos(rad(b)), `$\\cos${a + b}^\\circ+\\cos${a - b}^\\circ=${fx(Math.cos(rad(a + b)), 4)}+${fx(Math.cos(rad(a - b)), 4)}=${fx(2 * Math.cos(rad(a)) * Math.cos(rad(b)), 3)}$.`, 'c2', { dec: 3, bad: [Math.cos(rad(a + b)) - Math.cos(rad(a - b)), Math.cos(rad(a)) * Math.cos(rad(b))] })
  }
}

T['Inverse trigonometric functions'] = (r, add) => {
  for (const v of [0.5, 0.8, 0.2, -0.3, 0.9, 0.35]) {
    numAns(add, r, `Find $\\arcsin(${v})$ in degrees (principal value, 1 d.p.).`, deg(Math.asin(v)), `$\\arcsin$ returns an angle in $[-90^\\circ,90^\\circ]$: $\\arcsin(${v})=${fx(deg(Math.asin(v)), 2)}^\\circ$.`, 'a3', { unit: 'deg', dec: 1, bad: [180 - deg(Math.asin(v)), deg(Math.acos(v))] })
  }
  for (const v of [0.5, 0.8, -0.5, 0.1, 0.6]) {
    numAns(add, r, `Find $\\arccos(${v})$ in degrees (principal value, 1 d.p.).`, deg(Math.acos(v)), `$\\arccos$ returns an angle in $[0^\\circ,180^\\circ]$: $\\arccos(${v})=${fx(deg(Math.acos(v)), 2)}^\\circ$.`, 'a3', { unit: 'deg', dec: 1, bad: [deg(Math.asin(v)), -deg(Math.acos(v))] })
  }
  for (const v of [1, 2, 0.5, 3, -1]) {
    numAns(add, r, `Find $\\arctan(${v})$ in degrees (principal value, 1 d.p.).`, deg(Math.atan(v)), `$\\arctan$ returns an angle in $(-90^\\circ,90^\\circ)$: $\\arctan(${v})=${fx(deg(Math.atan(v)), 2)}^\\circ$.`, 'a3', { unit: 'deg', dec: 1, bad: [deg(Math.atan(1 / v)), 90 - deg(Math.atan(v))] })
  }
}

T['Trigonometric equations'] = (r, add) => {
  for (const v of [0.5, 0.8, 0.3, 0.6]) {
    const a = deg(Math.asin(v))
    add({ q: `Solve $\\sin x=${v}$ for $0^\\circ\\le x<360^\\circ$ (answers to 1 d.p.).`, a: tex(`x=${fx(Number(a.toFixed(1)), 1)}^\\circ,\\ ${fx(Number((180 - a).toFixed(1)), 1)}^\\circ`), chk: `list :: ${fx(a, 6)}, ${fx(180 - a, 6)}`, x: `Principal value $\\arcsin(${v})=${fx(a, 2)}^\\circ$ (quadrant I); sine is also positive in quadrant II: $180^\\circ-${fx(a, 2)}^\\circ=${fx(180 - a, 2)}^\\circ$.`, m: 'p2', w: [tex(`x=${fx(Number(a.toFixed(1)), 1)}^\\circ,\\ ${fx(Number((180 + a).toFixed(1)), 1)}^\\circ`), tex(`x=${fx(Number(a.toFixed(1)), 1)}^\\circ\\text{ only}`), tex(`x=${fx(Number((90 - a).toFixed(1)), 1)}^\\circ,\\ ${fx(Number((270 - a).toFixed(1)), 1)}^\\circ`)] })
  }
  for (const v of [0.5, 0.2, -0.4]) {
    const a = deg(Math.acos(v))
    add({ q: `Solve $\\cos x=${v}$ for $0^\\circ\\le x<360^\\circ$ (answers to 1 d.p.).`, a: tex(`x=${fx(Number(a.toFixed(1)), 1)}^\\circ,\\ ${fx(Number((360 - a).toFixed(1)), 1)}^\\circ`), chk: `list :: ${fx(a, 6)}, ${fx(360 - a, 6)}`, x: `Principal value $\\arccos(${v})=${fx(a, 2)}^\\circ$; cosine is symmetric about $0^\\circ$, so the second solution is $360^\\circ-${fx(a, 2)}^\\circ=${fx(360 - a, 2)}^\\circ$.`, m: 'p2', w: [tex(`x=${fx(Number(a.toFixed(1)), 1)}^\\circ,\\ ${fx(Number((180 - a).toFixed(1)), 1)}^\\circ`), tex(`x=${fx(Number(a.toFixed(1)), 1)}^\\circ\\text{ only}`), tex(`x=${fx(Number((180 + a).toFixed(1)), 1)}^\\circ,\\ ${fx(Number((360 - a + 20).toFixed(1)), 1)}^\\circ`)] })
  }
  for (const v of [1, 2, 0.5]) {
    const a = deg(Math.atan(v))
    add({ q: `Solve $\\tan x=${v}$ for $0^\\circ\\le x<360^\\circ$ (answers to 1 d.p.).`, a: tex(`x=${fx(Number(a.toFixed(1)), 1)}^\\circ,\\ ${fx(Number((a + 180).toFixed(1)), 1)}^\\circ`), chk: `list :: ${fx(a, 6)}, ${fx(a + 180, 6)}`, x: `Tangent has period $180^\\circ$: $x=${fx(a, 2)}^\\circ$ and $${fx(a, 2)}^\\circ+180^\\circ=${fx(a + 180, 2)}^\\circ$.`, m: 'p2', w: [tex(`x=${fx(Number(a.toFixed(1)), 1)}^\\circ,\\ ${fx(Number((360 - a).toFixed(1)), 1)}^\\circ`), tex(`x=${fx(Number(a.toFixed(1)), 1)}^\\circ\\text{ only}`), tex(`x=${fx(Number((180 - a).toFixed(1)), 1)}^\\circ,\\ ${fx(Number((360 - a).toFixed(1)), 1)}^\\circ`)] })
  }
}

T['Graphs and periodicity'] = (r, add) => {
  for (const b of [2, 3, 4, 0.5, 5]) {
    numAns(add, r, `What is the period (in radians) of $y=\\sin(${b}x)$? Give a decimal to 3 d.p.`, (2 * Math.PI) / b, `$T=\\dfrac{2\\pi}{|B|}=\\dfrac{2\\pi}{${b}}=${fx((2 * Math.PI) / b, 3)}$.`, 'c2', { dec: 3, bad: [2 * Math.PI * b, Math.PI / b] })
  }
  for (const b of [2, 3, 4, 6]) {
    numAns(add, r, `What is the period (in radians) of $y=\\tan(${b}x)$? Give a decimal to 3 d.p.`, Math.PI / b, `Tangent has period $\\pi$, so $T=\\dfrac{\\pi}{|B|}=\\dfrac{\\pi}{${b}}=${fx(Math.PI / b, 3)}$ (half the sine/cosine period).`, 'c2', { dec: 3, bad: [(2 * Math.PI) / b, Math.PI * b] })
  }
  for (const a of [2, 3, 5, 0.5]) {
    numAns(add, r, `What is the amplitude of $y=${a}\\sin x-1$?`, a, `The amplitude is $|A|=${a}$; the $-1$ shifts the midline to $y=-1$ without changing the amplitude.`, 'c1', { dec: 1, bad: [a + 1, a - 1, 2 * a] })
  }
  for (const [a, k] of [[3, 1], [2, 2], [4, 0]] as Array<[number, number]>) {
    numAns(add, r, `What is the maximum value of $y=${a}\\cos x+${k}$?`, a + k, `The maximum of $\\cos x$ is $1$, so $y_{\\max}=${a}+${k}=${a + k}$.`, 'c2', { dec: 0, bad: [a - k, a * k + 1, a] })
  }
}

T['Sine and cosine rules'] = (r, add) => {
  for (const [A, B, a] of [[30, 45, 10], [40, 70, 12], [50, 60, 8], [25, 100, 15]] as Array<[number, number, number]>) {
    const b = (a * Math.sin(rad(B))) / Math.sin(rad(A))
    numAns(add, r, `In triangle $ABC$, $A=${A}^\\circ$, $B=${B}^\\circ$ and $a=${a}$. Find side $b$ (2 d.p.).`, b, `Sine rule: $\\dfrac{a}{\\sin A}=\\dfrac{b}{\\sin B}$, so $b=\\dfrac{${a}\\sin${B}^\\circ}{\\sin${A}^\\circ}=${fx(b, 2)}$.`, 'p2', { dec: 2, bad: [(a * Math.sin(rad(A))) / Math.sin(rad(B)), a * Math.sin(rad(B))] })
  }
  for (const [a, b, C] of [[5, 8, 60], [7, 9, 45], [10, 6, 120], [4, 11, 30]] as Array<[number, number, number]>) {
    const c = Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(rad(C)))
    numAns(add, r, `In triangle $ABC$, $a=${a}$, $b=${b}$ and $C=${C}^\\circ$. Find side $c$ (2 d.p.).`, c, `Cosine rule: $c^2=a^2+b^2-2ab\\cos C=${a * a}+${b * b}-2(${a})(${b})\\cos${C}^\\circ=${fx(c * c, 3)}$, so $c=${fx(c, 2)}$.`, 'p2', { dec: 2, bad: [Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(rad(C))), a + b - 2 * Math.cos(rad(C))] })
  }
  for (const [a, b, c] of [[7, 8, 9], [6, 9, 12], [10, 13, 15], [5, 5, 6]] as Array<[number, number, number]>) {
    const C = deg(Math.acos((a * a + b * b - c * c) / (2 * a * b)))
    numAns(add, r, `A triangle has sides $a=${a}$, $b=${b}$, $c=${c}$. Find angle $C$ in degrees (1 d.p.).`, C, `$\\cos C=\\dfrac{a^2+b^2-c^2}{2ab}=\\dfrac{${a * a + b * b - c * c}}{${2 * a * b}}$, so $C=${fx(C, 2)}^\\circ$.`, 'p3', { unit: 'deg', dec: 1, bad: [deg(Math.acos((a * a + b * b + c * c) / (2 * a * b > 0 ? 2 * a * b * 3 : 1))), 180 - C] })
  }
}

T['Triangle area formulas'] = (r, add) => {
  for (const [a, b, C] of [[6, 9, 30], [8, 5, 60], [10, 12, 45], [7, 7, 100]] as Array<[number, number, number]>) {
    numAns(add, r, `Find the area of a triangle with sides $${a}$ and $${b}$ enclosing an angle of $${C}^\\circ$ (2 d.p.).`, 0.5 * a * b * Math.sin(rad(C)), `$A=\\tfrac12ab\\sin C=\\tfrac12(${a})(${b})\\sin${C}^\\circ=${fx(0.5 * a * b * Math.sin(rad(C)), 2)}$.`, 'p2', { dec: 2, bad: [0.5 * a * b * Math.cos(rad(C)), a * b * Math.sin(rad(C))] })
  }
  for (const [a, b, c] of [[5, 6, 7], [7, 8, 9], [13, 14, 15], [9, 10, 17]] as Array<[number, number, number]>) {
    const s = (a + b + c) / 2
    const A = Math.sqrt(s * (s - a) * (s - b) * (s - c))
    numAns(add, r, `Use Heron's formula to find the area of a triangle with sides $${a}$, $${b}$ and $${c}$ (2 d.p.).`, A, `$s=\\dfrac{${a}+${b}+${c}}{2}=${s}$, and $A=\\sqrt{s(s-a)(s-b)(s-c)}=\\sqrt{${s}(${s - a})(${s - b})(${s - c})}=${fx(A, 2)}$.`, 'p3', { dec: 2, bad: [Math.sqrt(s * (s - a) * (s - b)), 0.5 * a * b] })
  }
}

T['Basic trigonometric limits'] = (r, add) => {
  for (const k of [2, 3, 5, 7, -2]) {
    numAns(add, r, `Evaluate $\\displaystyle\\lim_{x\\to0}\\dfrac{\\sin(${k}x)}{x}$.`, k, `Write $\\dfrac{\\sin(${k}x)}{x}=${k}\\cdot\\dfrac{\\sin(${k}x)}{${k}x}\\to${k}\\cdot1=${k}$ using $\\lim_{u\\to0}\\dfrac{\\sin u}{u}=1$.`, 'c2', { dec: 0, bad: [1, 0, 1 / k] })
  }
  for (const [p, q] of [[2, 3], [3, 4], [5, 2], [1, 4]] as Array<[number, number]>) {
    numAns(add, r, `Evaluate $\\displaystyle\\lim_{x\\to0}\\dfrac{\\sin(${p}x)}{\\sin(${q}x)}$ (as a decimal).`, p / q, `Divide top and bottom by $x$: the limit is $\\dfrac{${p}}{${q}}=${fx(p / q, 4)}$.`, 'c3', { dec: 3, bad: [q / p, 1, p * q] })
  }
  for (const k of [2, 4, 6]) {
    numAns(add, r, `Evaluate $\\displaystyle\\lim_{x\\to0}\\dfrac{1-\\cos x}{x^2}\\cdot${k}$.`, k / 2, `$\\lim_{x\\to0}\\dfrac{1-\\cos x}{x^2}=\\dfrac12$, so the answer is $\\dfrac{${k}}{2}=${k / 2}$.`, 'c3', { dec: 1, bad: [k, 0, k / 4] })
  }
}

export function genTrig(): Array<[string, (rng: Rng) => G[]]> {
  return Object.entries(T).map(([name, fn]) => [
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
void pick
