import { Rng, gcd } from '../../lib/util'
import { type G, type TopicGen, distinctInts, ev, fracTex, frPlain, fx, nearMisses, numCard, tex } from './kit'

const times = '\\times'
const money = (n: number) => fx(n, 2)

/** Add exact-number card with automatic near-miss distractors. */
function exact(add: (g: G) => void, rng: Rng, q: string, v: number, x: string, m: string, o: { unit?: string; display?: string; tol?: string; h?: string } = {}) {
  const g = numCard(q, v, x, m, o)
  g.w = nearMisses(v, rng, Number.isInteger(v)).map((s) => (o.unit ? tex(`${s}\\ \\mathrm{${o.unit.replace(/\*/g, '\\,')}}`) : tex(s)))
  add(g)
}

const T: Record<string, TopicGen> = {}

// ----------------------------------------------------------------------------------------------
// Arithmetic
// ----------------------------------------------------------------------------------------------
T['Addition and subtraction'] = (r, add) => {
  for (let i = 0; i < 6; i++) {
    const a = r.int(120, 899)
    const b = r.int(120, 899)
    exact(add, r, `Compute $${a}+${b}$.`, a + b, `Add hundreds, tens and units separately: $${a}+${b}=${a + b}$. A quick check: the last digits $${a % 10}+${b % 10}$ give a units digit of ${(a + b) % 10}.`, 'a1', { h: 'Split one number into hundreds, tens and ones.' })
  }
  for (let i = 0; i < 5; i++) {
    const a = r.int(500, 999)
    const b = r.int(120, 499)
    exact(add, r, `Compute $${a}-${b}$.`, a - b, `Count up from ${b}: to reach ${a} add ${a - b}. Or subtract in parts: $${a}-${b}=${a - b}$.`, 'a1')
  }
  for (const [a, b] of [[998, 457], [1999, 743], [4.8, 3.75], [999, 999], [10000, 3678]] as Array<[number, number]>) {
    exact(add, r, `Compute $${a}+${b}$ using a shortcut (round, then adjust).`, a + b, `Round to a friendly number and compensate: $${a}+${b}=${a + b}$.`, 'a2')
  }
  for (let i = 0; i < 3; i++) {
    const a = r.int(11, 49)
    const b = r.int(11, 49)
    const c = r.int(11, 49)
    exact(add, r, `Compute $${a}+${b}+${c}$.`, a + b + c, `Group friendly pairs first, e.g. tens then ones: $${a}+${b}+${c}=${a + b + c}$.`, 'a1')
  }
}

T['Multiplication tables'] = (r, add) => {
  for (let a = 3; a <= 12; a++) {
    for (let b = a; b <= 12; b++) {
      exact(add, r, `$${a}${times}${b}$`, a * b, `$${a}${times}${b}=${a * b}$.${a === 9 ? ' Nines trick: the digits of a multiple of 9 add to 9.' : ''}${b === 11 ? ' Elevens trick: repeat the digit for single-digit multiples.' : ''}`, a >= 6 && b >= 7 ? 'a2' : 'a1')
    }
  }
}

T['Division'] = (r, add) => {
  for (let i = 0; i < 8; i++) {
    const d = r.int(3, 12)
    const q = r.int(6, 15)
    exact(add, r, `$${d * q}\\div${d}$`, q, `Think of the multiplication fact: $${d}${times}${q}=${d * q}$, so $${d * q}\\div${d}=${q}$.`, 'a1')
  }
  for (let i = 0; i < 4; i++) {
    const d = r.int(4, 9)
    const q = r.int(12, 29)
    exact(add, r, `$${d * q}\\div${d}$`, q, `Split the dividend: $${d * q}=${d * (q - (q % 10))}+${d * (q % 10)}$, so the quotient is $${q - (q % 10)}+${q % 10}=${q}$.`, 'a2')
  }
  for (const [n, d] of [[45, 4], [7, 8], [9, 5], [33, 4], [1, 16]] as Array<[number, number]>) {
    exact(add, r, `Write $${n}\\div${d}$ as a decimal.`, n / d, `$${n}\\div${d}=${fx(n / d)}$. Halve repeatedly when dividing by $4$ or $8$.`, 'a2')
  }
  for (const [n, d] of [[100, 8], [250, 4], [90, 12], [150, 6]] as Array<[number, number]>) {
    exact(add, r, `Divide: $${n}\\div${d}$ (give a decimal).`, n / d, `$${n}\\div${d}=${fx(n / d)}$.`, 'a2')
  }
}

T['Multiplication of two-digit numbers'] = (r, add) => {
  for (let i = 0; i < 8; i++) {
    const a = r.int(12, 49)
    const b = r.int(12, 29)
    exact(add, r, `$${a}${times}${b}$`, a * b, `Split $${b}$: $${a}${times}${b}=${a}${times}${Math.floor(b / 10) * 10}+${a}${times}${b % 10}=${a * Math.floor(b / 10) * 10}+${a * (b % 10)}=${a * b}$.`, 'a2')
  }
  for (let i = 0; i < 3; i++) {
    const a = r.int(12, 99)
    exact(add, r, `Multiply by $11$: $${a}${times}11$.`, a * 11, `$${a}${times}11=${a}${times}10+${a}=${a * 10}+${a}=${a * 11}$.`, 'a1')
  }
  for (const a of [18, 24, 36, 44, 52, 68]) exact(add, r, `$${a}${times}25$`, a * 25, `Multiplying by $25$ is dividing by $4$ then multiplying by $100$: $${a}\\div4=${a / 4}$, so $${a * 25}$.`, 'a2')
  for (const [a, b] of [[47, 53], [38, 42], [61, 59], [74, 66]] as Array<[number, number]>) {
    const mid = (a + b) / 2
    exact(add, r, `$${a}${times}${b}$ (hint: they are symmetric about ${mid}).`, a * b, `Difference of squares: $${a}${times}${b}=(${mid}-${mid - a})(${mid}+${mid - a})=${mid}^2-${(mid - a) ** 2}=${a * b}$.`, 'a3')
  }
}

T['Squaring small integers'] = (r, add) => {
  for (let n = 11; n <= 25; n++) exact(add, r, `$${n}^2$`, n * n, `$${n}^2=(${n - 10}+10)^2$ split as $${n}${times}${n}=${n * n}$.`, n <= 15 ? 'a1' : 'a2')
  for (const n of [35, 45, 55, 65, 75, 85, 95]) {
    const t = (n - 5) / 10
    exact(add, r, `$${n}^2$`, n * n, `Numbers ending in 5: multiply the tens digit $${t}$ by $${t + 1}$ and append $25$: $${t * (t + 1)}\\,25=${n * n}$.`, 'a2')
  }
  for (const n of [101, 102, 99, 98, 49, 51]) exact(add, r, `$${n}^2$`, n * n, `Use $(a\\pm b)^2$ around a round number: $${n}^2=${n * n}$.`, 'a2')
}

T['Squares and cubes'] = (r, add) => {
  for (let n = 2; n <= 12; n++) exact(add, r, `$${n}^3$`, n ** 3, `$${n}^3=${n}\\times${n}^2=${n}${times}${n * n}=${n ** 3}$.`, n <= 6 ? 'a1' : 'a2')
  for (const n of [27, 64, 125, 216, 343, 512, 729, 1000]) {
    const k = Math.round(Math.cbrt(n))
    exact(add, r, `$\\sqrt[3]{${n}}$`, k, `$${k}^3=${n}$, so the cube root is $${k}$.`, 'a2')
  }
  add({
    q: 'Is $144$ a perfect square, a perfect cube, both or neither?',
    a: 'Perfect square only',
    chk: 'kw :: square',
    x: '$12^2=144$ but $5^3=125$ and $6^3=216$, so $144$ is not a cube.',
    w: ['Perfect cube only', 'Both', 'Neither'],
    m: 'c2',
  })
  add({
    q: 'Which is the only number that is both a perfect square and a perfect cube among $1$, $8$, $27$, $64$?',
    a: '$64$',
    chk: 'num val=64',
    x: '$64=8^2=4^3$. Sixth powers are squares and cubes at once: $2^6=64$.',
    w: ['$8$', '$27$', '$1$ and $64$ are not both'],
    m: 'c2',
  })
}

T['Square roots of common perfect squares'] = (r, add) => {
  for (let n = 2; n <= 25; n++) exact(add, r, `$\\sqrt{${n * n}}$`, n, `$${n}^2=${n * n}$, so $\\sqrt{${n * n}}=${n}$.`, n <= 12 ? 'a1' : 'a2')
  for (const [n, v] of [[2, 1.41421356], [3, 1.7320508], [5, 2.236068]] as Array<[number, number]>) {
    add({
      q: `Give $\\sqrt{${n}}$ to 3 decimal places.`,
      a: tex(fx(v, 3)),
      chk: 'num tol=0.1%',
      calc: fx(v, 8),
      x: `$\\sqrt{${n}}\\approx${fx(v, 4)}$. Worth memorising: $\\sqrt2\\approx1.414$, $\\sqrt3\\approx1.732$, $\\sqrt5\\approx2.236$.`,
      m: 'm1*',
    })
  }
}

T['Powers of 2 and 10'] = (r, add) => {
  for (let n = 1; n <= 16; n++) exact(add, r, `$2^{${n}}$`, 2 ** n, `Double repeatedly: $2^{${n}}=${2 ** n}$. Landmarks: $2^{10}=1024\\approx10^3$.`, n <= 8 ? 'a1' : 'a2')
  for (const n of [2, 3, 4, 5, 6]) exact(add, r, `$10^{-${n}}$ as a decimal`, 10 ** -n, `A negative exponent moves the decimal point left: $10^{-${n}}=${fx(10 ** -n, 8)}$.`, 'a1')
  for (const [n, name] of [[3, 'thousand'], [6, 'million'], [9, 'billion']] as Array<[number, string]>) {
    add({ q: `What power of ten is one ${name}?`, a: tex(`10^{${n}}`), chk: `num val=${10 ** n}`, x: `One ${name} is $1$ followed by ${n} zeros: $10^{${n}}$.`, m: 'm1' })
  }
  for (const [a, b] of [[10, 2], [8, 3], [32, 5]] as Array<[number, number]>) {
    exact(add, r, `Compute $\\log_2 ${a === 10 ? 1024 : 2 ** (a === 8 ? 8 : 32)}$ — what power of $2$ gives it?`, a === 10 ? 10 : a === 8 ? 8 : 32, `Count the doublings: $2^{${a === 10 ? 10 : a === 8 ? 8 : 32}}$.`, 'a2')
    void b
  }
}

T['Order of operations'] = (r, add) => {
  const ops = ['+', '-', '*']
  const fmt = (s: string) => s.replace(/\*/g, times).replace(/\//g, '\\div')
  const made = new Set<string>()
  let guard = 0
  while (made.size < 12 && guard++ < 200) {
    const a = r.int(2, 12)
    const b = r.int(2, 9)
    const c = r.int(2, 9)
    const d = r.int(1, 9)
    const form = r.int(0, 5)
    const o1 = r.pick(ops)
    const o2 = r.pick(ops)
    const src =
      form === 0 ? `${a}${o1}${b}*${c}`
      : form === 1 ? `(${a}${o1}${b})*${c}`
      : form === 2 ? `${a}*${b}${o1}${c}*${d}`
      : form === 3 ? `${a}${o1}${b}^2${o2}${c}`
      : form === 4 ? `${a}*(${b}${o1}${c})${o2}${d}`
      : `(${a}${o1}${b}*${c})${o2}${d}`
    if (made.has(src)) continue
    made.add(src)
    const v = ev(src)
    exact(add, r, `Evaluate $${fmt(src.replace(/\^2/g, '^{2}'))}$.`, v, `Order: brackets, then powers, then ${'\\times'} and $\\div$, then $+$ and $-$ left to right. Result: $${fx(v)}$.`, form >= 3 ? 'a3' : 'a2', { h: 'BODMAS / PEMDAS' })
  }
  for (const [a, b, c] of [[24, 6, 2], [48, 4, 3], [36, 3, 2]] as Array<[number, number, number]>) {
    exact(add, r, `Evaluate $${a}\\div${b}\\div${c}$.`, a / b / c, `Left to right: $(${a}\\div${b})\\div${c}=${a / b}\\div${c}=${a / b / c}$. Division is not associative.`, 'a2')
  }
}

T['Negative numbers'] = (r, add) => {
  for (let i = 0; i < 5; i++) {
    const a = r.int(2, 20)
    const b = r.int(2, 20)
    exact(add, r, `$-${a}+${b}$`, -a + b, `Start at $-${a}$ and move ${b} to the right: $${-a + b}$.`, 'a1')
  }
  for (let i = 0; i < 4; i++) {
    const a = r.int(2, 20)
    const b = r.int(2, 20)
    exact(add, r, `$-${a}-${b}$`, -a - b, `Subtracting a positive moves further left: $-${a}-${b}=${-a - b}$.`, 'a1')
  }
  for (let i = 0; i < 4; i++) {
    const a = r.int(2, 20)
    const b = r.int(2, 20)
    exact(add, r, `$${a}-(-${b})$`, a + b, `Subtracting a negative is adding: $${a}-(-${b})=${a}+${b}=${a + b}$.`, 'a1')
  }
  for (let i = 0; i < 4; i++) {
    const a = r.int(2, 12)
    const b = r.int(2, 12)
    exact(add, r, `$(-${a})${times}(-${b})$`, a * b, `Negative times negative is positive: $${a * b}$.`, 'a1')
    exact(add, r, `$(-${a})${times}${b}$`, -a * b, `One negative factor makes the product negative: $${-a * b}$.`, 'a1')
  }
  for (let i = 0; i < 3; i++) {
    const d = r.int(2, 9)
    const q = r.int(2, 12)
    exact(add, r, `$${-d * q}\\div${d}$`, -q, `Signs differ, so the quotient is negative: $-${q}$.`, 'a1')
  }
  add({ q: 'What is $(-3)^2$ and how does it differ from $-3^2$?', a: '$(-3)^2=9$ and $-3^2=-9$', chk: 'kw :: 9 ; -9', x: 'Brackets include the sign in the base. Without them the power binds first and the minus applies afterwards.', w: ['Both equal $9$', 'Both equal $-9$', '$(-3)^2=-9$ and $-3^2=9$'], m: 'c2*' })
}

T['Scientific notation'] = (r, add) => {
  for (const n of [45000, 6200000, 0.0072, 0.00005, 830, 12000000, 0.34]) {
    const e = Math.floor(Math.log10(n))
    const mant = Number((n / 10 ** e).toPrecision(6))
    add({ q: `Write $${n < 1 ? fx(n, 8) : n.toLocaleString('en').replace(/,/g, '\\,')}$ in scientific notation.`, a: tex(`${fx(mant)}${times}10^{${e}}`), chk: `num val=${n}`, x: `Move the decimal point so one non-zero digit remains in front: $${fx(mant)}${times}10^{${e}}$.`, m: 'a1' })
  }
  for (let i = 0; i < 4; i++) {
    const a = r.int(2, 9)
    const b = r.int(2, 9)
    const p = r.int(2, 8)
    const q = r.int(2, 8)
    const prod = a * b
    const mant = prod >= 10 ? prod / 10 : prod
    const e = p + q + (prod >= 10 ? 1 : 0)
    add({ q: `Compute $(${a}${times}10^{${p}})(${b}${times}10^{${q}})$ in scientific notation.`, a: tex(`${fx(mant)}${times}10^{${e}}`), chk: `num val=${mant}e${e}`, x: `Multiply the coefficients and add the exponents: $${a}${times}${b}=${prod}$ and $${p}+${q}=${p + q}$, giving $${fx(mant)}${times}10^{${e}}$.`, m: 'a2' })
  }
  for (const [a, p, b, q] of [[8, 9, 2, 3], [6, 5, 3, 8], [9, 4, 3, 7]] as Array<[number, number, number, number]>) {
    const v = (a / b) * 10 ** (p - q)
    const e = Math.floor(Math.log10(v))
    const mant = Number((v / 10 ** e).toPrecision(6))
    add({ q: `Compute $\\dfrac{${a}${times}10^{${p}}}{${b}${times}10^{${q}}}$ in scientific notation.`, a: tex(`${fx(mant)}${times}10^{${e}}`), chk: `num val=${v}`, x: `Divide coefficients, subtract exponents: $${fx(a / b, 4)}${times}10^{${p - q}}=${fx(mant, 4)}${times}10^{${e}}$.`, m: 'a2' })
  }
}

// ----------------------------------------------------------------------------------------------
// Fractions
// ----------------------------------------------------------------------------------------------
const simpCard = (add: (g: G) => void, q: string, n: number, d: number, x: string, m: string) => {
  add({ q, a: tex(fracTex(n, d)), chk: 'num simp', calc: `${n}/${d}`, alt: [frPlain(n, d)], x, m })
}

T['Fraction simplification'] = (r, add) => {
  const pairs: Array<[number, number]> = []
  while (pairs.length < 10) {
    const g = r.int(2, 9)
    const n = r.int(1, 9)
    const d = r.int(n + 1, 12)
    if (gcd(n, d) !== 1) continue
    pairs.push([n * g, d * g])
  }
  for (const [n, d] of pairs) {
    const g = gcd(n, d)
    simpCard(add, `Simplify $\\dfrac{${n}}{${d}}$.`, n / g, d / g, `The highest common factor of $${n}$ and $${d}$ is $${g}$; dividing both gives $\\dfrac{${n / g}}{${d / g}}$.`, 'a1')
  }
  add({ q: 'How do you check that a fraction is fully simplified?', a: 'Numerator and denominator share no common factor greater than $1$ (HCF $=1$).', chk: 'kw :: (common|hcf|gcd|factor) ; (no|1|one|none|only)', x: 'Divide top and bottom by their highest common factor, or keep dividing by small primes until none divides both.', w: ['The denominator is prime', 'The numerator is smaller than the denominator', 'The decimal form terminates'], m: 'c1' })
}

T['Equivalent fractions'] = (r, add) => {
  for (let i = 0; i < 8; i++) {
    const n = r.int(1, 7)
    const d = r.int(n + 1, 9)
    const k = r.int(2, 9)
    exact(add, r, `Find $x$: $\\dfrac{${n}}{${d}}=\\dfrac{x}{${d * k}}$.`, n * k, `The denominator was multiplied by $${k}$, so multiply the numerator the same: $${n}${times}${k}=${n * k}$.`, 'a1')
  }
  for (const [n, d] of [[2, 3], [3, 5], [5, 8]] as Array<[number, number]>) {
    const k = r.int(3, 6)
    exact(add, r, `Find $y$: $\\dfrac{${n}}{${d}}=\\dfrac{${n * k}}{y}$.`, d * k, `The numerator was multiplied by $${k}$, so the denominator is $${d}${times}${k}=${d * k}$.`, 'a1')
  }
  add({ q: 'Why does multiplying the numerator and denominator by the same non-zero number leave a fraction unchanged?', a: 'It multiplies the fraction by $\\frac kk=1$.', chk: 'kw :: (1|one|unity|identity) ; (multipl|times)', x: '$\\dfrac{a}{b}\\cdot\\dfrac{k}{k}=\\dfrac{ak}{bk}$ and $\\dfrac kk=1$.', w: ['It adds the same amount to both parts', 'Because fractions only compare numerators', 'It does change the value, but only slightly'], m: 'c1' })
}

T['Fraction addition and subtraction'] = (r, add) => {
  const ds = [2, 3, 4, 5, 6, 8, 9, 10, 12]
  let count = 0
  let guard = 0
  while (count < 8 && guard++ < 100) {
    const d1 = r.pick(ds)
    const d2 = r.pick(ds)
    if (d1 === d2) continue
    const n1 = r.int(1, d1 - 1)
    const n2 = r.int(1, d2 - 1)
    const sub = r.next() < 0.4
    const num = n1 * d2 + (sub ? -1 : 1) * n2 * d1
    const den = d1 * d2
    if (num <= 0) continue
    const l = (d1 * d2) / gcd(d1, d2)
    simpCard(add, `Compute $\\dfrac{${n1}}{${d1}}${sub ? '-' : '+'}\\dfrac{${n2}}{${d2}}$ as a fraction in lowest terms.`, num, den, `Use the common denominator $${l}$: $\\dfrac{${(n1 * l) / d1}}{${l}}${sub ? '-' : '+'}\\dfrac{${(n2 * l) / d2}}{${l}}=\\dfrac{${(n1 * l) / d1 + (sub ? -1 : 1) * ((n2 * l) / d2)}}{${l}}=${fracTex(num, den)}$.`, 'a2')
    count++
  }
  for (const [a, b, c, d] of [[1, 2, 1, 3], [3, 4, 1, 6], [2, 5, 1, 4]] as Array<[number, number, number, number]>) {
    simpCard(add, `Compute $\\dfrac{${a}}{${b}}+\\dfrac{${c}}{${d}}$ as a fraction in lowest terms.`, a * d + c * b, b * d, `$\\dfrac{${a}}{${b}}+\\dfrac{${c}}{${d}}=\\dfrac{${a * d}+${c * b}}{${b * d}}=${fracTex(a * d + c * b, b * d)}$.`, 'a2')
  }
}

T['Fraction multiplication and division'] = (r, add) => {
  let count = 0
  let guard = 0
  while (count < 10 && guard++ < 100) {
    const n1 = r.int(1, 8)
    const d1 = r.int(2, 9)
    const n2 = r.int(1, 8)
    const d2 = r.int(2, 9)
    const div = count % 2 === 1
    const num = div ? n1 * d2 : n1 * n2
    const den = div ? d1 * n2 : d1 * d2
    simpCard(add, `Compute $\\dfrac{${n1}}{${d1}}${div ? '\\div' : times}\\dfrac{${n2}}{${d2}}$ in lowest terms.`, num, den, div ? `Dividing is multiplying by the reciprocal: $\\dfrac{${n1}}{${d1}}${times}\\dfrac{${d2}}{${n2}}=${fracTex(num, den)}$.` : `Multiply tops and bottoms: $\\dfrac{${n1}${times}${n2}}{${d1}${times}${d2}}=${fracTex(num, den)}$.`, div ? 'a2' : 'a1')
    count++
  }
  add({ q: 'What is the rule for dividing by a fraction?', a: 'Multiply by its reciprocal (flip and multiply).', chk: 'kw :: (reciprocal|flip|invert|inverse|upside)', x: '$\\dfrac ab\\div\\dfrac cd=\\dfrac ab\\cdot\\dfrac dc$.', w: ['Divide numerators and denominators separately but add the results', 'Cross-add the numerators', 'Subtract the denominators'], m: 'm1*' })
}

T['Converting fractions to decimals'] = (r, add) => {
  for (const [n, d] of [[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [1, 8], [3, 8], [5, 8], [7, 8], [1, 10], [1, 20], [1, 25], [3, 20], [7, 20], [1, 16]] as Array<[number, number]>) {
    exact(add, r, `Write $\\dfrac{${n}}{${d}}$ as a decimal.`, n / d, `$\\dfrac{${n}}{${d}}=${fx(n / d)}$.${d === 8 ? ' Eighths: $\\frac18=0.125$, so multiply by the numerator.' : ''}`, d === 8 || d === 16 ? 'a2' : 'a1')
  }
  for (const [n, d, s] of [[1, 3, '0.3333'], [2, 3, '0.6667'], [1, 6, '0.1667'], [1, 9, '0.1111'], [1, 7, '0.1429']] as Array<[number, number, string]>) {
    add({ q: `Write $\\dfrac{${n}}{${d}}$ as a decimal to 3 significant figures.`, a: tex(fx(Number((n / d).toPrecision(3)))), chk: 'num tol=0.3%', calc: fx(n / d, 8), alt: [`${n}/${d}`], x: `$\\dfrac{${n}}{${d}}=${s}\\ldots$ (a recurring decimal). To 3 s.f. it is $${fx(Number((n / d).toPrecision(3)))}$.`, m: 'a2' })
  }
}

T['Converting decimals to fractions'] = (r, add) => {
  for (const v of [0.5, 0.25, 0.75, 0.2, 0.4, 0.6, 0.8, 0.125, 0.375, 0.625, 0.05, 0.35, 0.45, 0.04, 0.12, 0.28]) {
    const den = 10 ** String(v).split('.')[1].length
    const num = Math.round(v * den)
    simpCard(add, `Write $${v}$ as a fraction in lowest terms.`, num, den, `$${v}=\\dfrac{${num}}{${den}}=${fracTex(num, den)}$ after dividing by the HCF $${gcd(num, den)}$.`, 'a1')
  }
  for (const [d, s] of [[0.3333333, '0.\\overline{3}'], [0.6666667, '0.\\overline{6}']] as Array<[number, string]>) {
    add({ q: `Write $${s}$ as a fraction.`, a: tex(fracTex(Math.round(d * 3), 3)), chk: 'num simp', calc: `${Math.round(d * 3)}/3`, alt: [frPlain(Math.round(d * 3), 3)], x: `Recurring digits come from thirds: $${s}=\\dfrac{${Math.round(d * 3)}}{3}$.`, m: 'a2*' })
  }
}

T['Fractions of quantities'] = (r, add) => {
  for (let i = 0; i < 10; i++) {
    const d = r.pick([3, 4, 5, 6, 8, 10])
    const n = r.int(1, d - 1)
    if (gcd(n, d) !== 1) continue
    const k = r.int(2, 12)
    const total = d * k * (d === 10 ? 1 : 1)
    exact(add, r, `Find $\\dfrac{${n}}{${d}}$ of $${total}$.`, (n * total) / d, `Divide by the denominator, multiply by the numerator: $${total}\\div${d}=${total / d}$, then $${total / d}${times}${n}=${(n * total) / d}$.`, 'a1')
  }
  for (const [n, d, tot, unit] of [[2, 3, 45, 'minutes'], [3, 8, 64, 'litres'], [5, 6, 3, 'hours (give the answer in minutes)']] as Array<[number, number, number, string]>) {
    const v = unit.startsWith('hours') ? (n / d) * tot * 60 : (n / d) * tot
    exact(add, r, `A tank holds ${tot} ${unit.startsWith('hours') ? 'hours of work' : unit}. What is $\\dfrac{${n}}{${d}}$ of it${unit.startsWith('hours') ? ' in minutes' : ''}?`, v, `$\\dfrac{${n}}{${d}}${times}${unit.startsWith('hours') ? tot * 60 : tot}=${fx(v)}$.`, 'a2')
  }
}

T['Ratios and proportions'] = (r, add) => {
  for (let i = 0; i < 6; i++) {
    const a = r.int(1, 5)
    const b = r.int(a + 1, 8)
    if (gcd(a, b) !== 1) continue
    const k = r.int(3, 12)
    const total = (a + b) * k
    exact(add, r, `Share $${total}$ in the ratio $${a}:${b}$. What is the larger share?`, b * k, `Total parts $=${a}+${b}=${a + b}$; one part $=${total}\\div${a + b}=${k}$; larger share $=${b}${times}${k}=${b * k}$.`, 'a2')
  }
  for (let i = 0; i < 4; i++) {
    const a = r.int(2, 7)
    const b = r.int(2, 7)
    if (a === b) continue
    const k = r.int(3, 9)
    exact(add, r, `Two quantities are in ratio $${a}:${b}$. If the first is $${a * k}$, what is the second?`, b * k, `The first part scales by $${k}$, so the second is $${b}${times}${k}=${b * k}$.`, 'a1')
  }
  add({ q: 'Quantities $A$ and $B$ are in the ratio $2:5$. What fraction of the total is $A$?', a: tex('\\dfrac{2}{7}'), chk: 'num simp', calc: '2/7', alt: ['2/7'], x: 'The total is $2+5=7$ parts and $A$ has $2$ of them.', m: 'a2*' })
}

// ----------------------------------------------------------------------------------------------
// Percentages and ratios
// ----------------------------------------------------------------------------------------------
T['Percentage calculations'] = (r, add) => {
  for (let i = 0; i < 6; i++) {
    const p = r.pick([5, 10, 12, 15, 20, 25, 30, 40, 60, 75])
    const n = r.pick([40, 60, 80, 120, 160, 200, 240, 360, 480])
    exact(add, r, `Find $${p}\\%$ of $${n}$.`, (p * n) / 100, `$${p}\\%$ of $${n}$ is $\\dfrac{${p}}{100}${times}${n}=${fx((p * n) / 100)}$. Shortcut: $10\\%$ is $${n / 10}$; scale from there.`, 'a1')
  }
  for (let i = 0; i < 4; i++) {
    const total = r.pick([20, 40, 50, 80, 200])
    const part = (total * r.pick([15, 35, 45, 60, 85])) / 100
    exact(add, r, `What percentage is $${fx(part)}$ of $${total}$?`, (part / total) * 100, `$\\dfrac{${fx(part)}}{${total}}${times}100=${fx((part / total) * 100)}\\%$.`, 'a2', { unit: undefined })
  }
  for (const [p, v] of [[20, 30], [25, 45], [40, 56], [15, 12]] as Array<[number, number]>) {
    exact(add, r, `$${v}$ is $${p}\\%$ of a number. Find the number.`, (v * 100) / p, `Divide by the percentage as a decimal: $${v}\\div${p / 100}=${fx((v * 100) / p)}$.`, 'a2')
  }
}

T['Percentage increase and decrease'] = (r, add) => {
  for (let i = 0; i < 5; i++) {
    const base = r.pick([40, 60, 80, 120, 200, 250])
    const p = r.pick([10, 15, 20, 25, 30, 50])
    exact(add, r, `Increase $${base}$ by $${p}\\%$.`, base * (1 + p / 100), `Multiply by $${fx(1 + p / 100)}$: $${base}${times}${fx(1 + p / 100)}=${fx(base * (1 + p / 100))}$.`, 'a2')
  }
  for (let i = 0; i < 5; i++) {
    const base = r.pick([40, 60, 80, 120, 200, 250])
    const p = r.pick([10, 15, 20, 25, 30, 50])
    exact(add, r, `Decrease $${base}$ by $${p}\\%$.`, base * (1 - p / 100), `Multiply by $${fx(1 - p / 100)}$: $${base}${times}${fx(1 - p / 100)}=${fx(base * (1 - p / 100))}$.`, 'a2')
  }
  for (const [a, b] of [[50, 40], [80, 100], [200, 150], [60, 66], [250, 200]] as Array<[number, number]>) {
    const ch = ((b - a) / a) * 100
    exact(add, r, `A value changes from $${a}$ to $${b}$. What is the percentage ${ch > 0 ? 'increase' : 'decrease'}?`, Math.abs(ch), `$\\dfrac{|${b}-${a}|}{${a}}${times}100=${fx(Math.abs(ch))}\\%$. The percentage change is always relative to the *original* value.`, 'a2*')
  }
  add({ q: 'A price rises by $20\\%$ and then falls by $20\\%$. Is the final price above, below or equal to the start?', a: 'Below (it is $96\\%$ of the start)', chk: 'kw :: below|less|lower|96', x: '$1.2\\times0.8=0.96$: the fall is applied to a bigger number, so it removes more than the rise added.', w: ['Equal to the start', 'Above (104%)', 'It depends on the starting price'], m: 'c2*' })
}

T['Direct and inverse proportionality'] = (r, add) => {
  for (let i = 0; i < 5; i++) {
    const x1 = r.int(2, 6)
    const k = r.int(2, 9)
    const x2 = r.int(7, 15)
    exact(add, r, `$y$ is directly proportional to $x$. When $x=${x1}$, $y=${k * x1}$. Find $y$ when $x=${x2}$.`, k * x2, `$y=kx$ with $k=${k * x1}\\div${x1}=${k}$, so $y=${k}${times}${x2}=${k * x2}$.`, 'a2')
  }
  for (let i = 0; i < 5; i++) {
    const x1 = r.pick([2, 3, 4, 6])
    const k = r.int(2, 9) * 12
    const x2 = r.pick([12, 8, 24, 9].filter((v) => k % v === 0 && v !== x1))
    exact(add, r, `$y$ is inversely proportional to $x$. When $x=${x1}$, $y=${k / x1}$. Find $y$ when $x=${x2}$.`, k / x2, `$y=k/x$ with $k=xy=${k}$, so $y=${k}\\div${x2}=${fx(k / x2)}$.`, 'a2')
  }
  for (const [w, d, w2] of [[4, 6, 3], [6, 8, 12], [5, 12, 10]] as Array<[number, number, number]>) {
    exact(add, r, `${w} workers finish a job in ${d} days. How many days would ${w2} workers take (same pace)?`, (w * d) / w2, `Total work is $${w}${times}${d}=${w * d}$ worker-days, so ${w2} workers need $${w * d}\\div${w2}=${fx((w * d) / w2)}$ days.`, 'a2*')
  }
  add({ q: 'If $y\\propto x^2$ and $x$ is tripled, by what factor does $y$ change?', a: '$9$', chk: 'num val=9', x: '$y=kx^2\\Rightarrow y\'=k(3x)^2=9y$.', m: 'c1*' })
  add({ q: 'If $y\\propto1/x$ and $x$ is doubled, what happens to $y$?', a: 'It is halved.', chk: 'kw :: (half|1/2|0.5|divid)', x: '$y=k/x$, so $y\'=k/(2x)=y/2$.', w: ['It doubles', 'It is unchanged', 'It quadruples'], m: 'c1' })
}

T['Ratios'] = (r, add) => {
  for (let i = 0; i < 8; i++) {
    const a = r.int(2, 9)
    const b = r.int(2, 9)
    if (a === b || gcd(a, b) !== 1) continue
    const g = r.int(2, 8)
    add({ q: `Simplify the ratio $${a * g}:${b * g}$.`, a: tex(`${a}:${b}`), chk: `tuple :: ${a}, ${b}`, x: `Divide both terms by their HCF $${g}$: $${a}:${b}$.`, m: 'a1' })
  }
  for (let i = 0; i < 3; i++) {
    const a = r.pick([0.5, 1.5, 2.5])
    const b = r.pick([2, 3, 4])
    add({ q: `Write $${a}:${b}$ with whole numbers in lowest terms.`, a: tex(`${a * 2}:${b * 2}`), chk: `tuple :: ${a * 2}, ${b * 2}`, x: `Multiply by $2$ to clear the decimal: $${a * 2}:${b * 2}$ (already in lowest terms).`, m: 'a2' })
  }
  for (const [a, b, c] of [[2, 3, 4], [1, 2, 5], [3, 4, 5]] as Array<[number, number, number]>) {
    exact(add, r, `Quantities are in ratio $${a}:${b}:${c}$ and total $${(a + b + c) * 6}$. Find the middle quantity.`, b * 6, `One part $=${(a + b + c) * 6}\\div${a + b + c}=6$, so the middle is $${b}${times}6=${b * 6}$.`, 'a2')
  }
}

T['Rule of three'] = (r, add) => {
  for (let i = 0; i < 9; i++) {
    const unit = r.pick([2, 3, 4, 5, 6, 8, 12])
    const n1 = r.int(3, 9)
    const n2 = r.int(10, 20)
    const price = unit * n1
    exact(add, r, `${n1} pens cost $${price}$. How much do ${n2} pens cost?`, unit * n2, `One pen costs $${price}\\div${n1}=${unit}$; ${n2} pens cost $${unit}${times}${n2}=${unit * n2}$. This is the *unitary method*.`, 'a2')
  }
  for (const [d, v, d2] of [[3, 180, 5], [4, 280, 7], [2, 90, 9]] as Array<[number, number, number]>) {
    exact(add, r, `A car travels $${v}$ km in ${d} hours at constant speed. How far in ${d2} hours?`, (v / d) * d2, `Speed $=${v}\\div${d}=${fx(v / d)}$ km/h, so distance $=${fx(v / d)}${times}${d2}=${fx((v / d) * d2)}$ km.`, 'a2')
  }
  add({ q: 'State the rule of three in words.', a: 'If $a$ corresponds to $b$, then $c$ corresponds to $\\dfrac{bc}{a}$.', chk: 'kw :: (proportion|ratio|corresponds|b c|bc|cross)', x: 'Set up $\\dfrac ab=\\dfrac cx$ and cross-multiply: $x=\\dfrac{bc}{a}$.', w: ['$x=\\dfrac{a+b}{c}$', '$x=\\dfrac{ac}{b}$ for any set-up', 'Always divide the larger by the smaller'], m: 'm1' })
}

T['Estimation and approximation'] = (r, add) => {
  for (const [a, b] of [[19.8, 5.1], [4.9, 20.2], [31, 2.9], [48.7, 9.8], [0.52, 398], [7.1, 6.9]] as Array<[number, number]> ) {
    const ra = Number(a.toPrecision(1))
    const rb = Number(b.toPrecision(1))
    exact(add, r, `Estimate $${a}${times}${b}$ by rounding each number to 1 significant figure.`, ra * rb, `$${a}\\approx${ra}$ and $${b}\\approx${rb}$, so the estimate is $${ra}${times}${rb}=${fx(ra * rb)}$ (exact value $${fx(a * b, 3)}$).`, 'a2')
  }
  for (const [a, b] of [[612, 29.8], [4.2, 0.19], [89, 3.1]] as Array<[number, number]> ) {
    const ra = Number(a.toPrecision(1))
    const rb = Number(b.toPrecision(1))
    exact(add, r, `Estimate $${a}\\div${b}$ by rounding each number to 1 significant figure.`, ra / rb, `$${ra}\\div${rb}=${fx(ra / rb)}$.`, 'a2')
  }
  add({ q: 'Why is estimation a useful check on a calculation?', a: 'It catches errors of the wrong magnitude (misplaced decimal point, wrong operation).', chk: 'kw :: (error|mistake|wrong|check|sanity|magnitude|reasonable)', x: 'A quick estimate to 1 s.f. tells you roughly what the answer must be, so slips like $4.2\\times0.19=7.98$ (should be $0.798$) are obvious.', w: ['Estimates are always exact when the numbers are small', 'It replaces the need for an exact answer in every case', 'It is only useful for subtraction'], m: 'c1' })
}

// ----------------------------------------------------------------------------------------------
// Useful numerical skills
// ----------------------------------------------------------------------------------------------
T['Decimal arithmetic'] = (r, add) => {
  for (let i = 0; i < 4; i++) {
    const a = r.int(11, 99) / 10
    const b = r.int(11, 99) / 10
    exact(add, r, `$${a}+${b}$`, a + b, `Line up the decimal points: $${a}+${b}=${fx(a + b)}$.`, 'a1')
  }
  for (let i = 0; i < 3; i++) {
    const a = r.int(5, 12) / 10
    const b = r.int(2, 9) / 100
    exact(add, r, `$${a}${times}${b}$`, a * b, `Multiply the integers ($${fx(a * 10)}${times}${fx(b * 100)}=${fx(a * 10 * b * 100)}$) and count $3$ decimal places: $${fx(a * b, 4)}$.`, 'a2')
  }
  for (const [a, b] of [[4.5, 0.5], [3.6, 0.9], [12, 0.25], [2.4, 0.04], [7.5, 1.5]] as Array<[number, number]>) {
    exact(add, r, `$${a}\\div${b}$`, a / b, `Multiply both by a power of 10 to clear the decimals: $${fx(a / b)}$.`, 'a2')
  }
  for (const [a, b] of [[10, 3.75], [5, 2.08], [1, 0.357]] as Array<[number, number]>) {
    exact(add, r, `$${a}-${b}$`, a - b, `Write $${a}$ as $${a}.${'0'.repeat(String(b).split('.')[1].length)}$ and subtract column by column: $${fx(a - b)}$.`, 'a2')
  }
}

T['Significant figures'] = (r, add) => {
  const sf = (s: string) => s.replace(/^[-+]?0*\.?0*/, '').replace('.', '').replace(/^0+/, '').length
  for (const s of ['0.00340', '4050', '4050.', '0.0705', '12.30', '600', '0.1', '3.0200']) {
    const n = s === '4050' ? 3 : s === '600' ? 1 : s === '4050.' ? 4 : sf(s)
    add({ q: `How many significant figures does $${s}$ have?`, a: tex(String(n)), chk: `num val=${n}`, x: s === '4050' || s === '600' ? 'Trailing zeros with no decimal point are ambiguous; by convention they are *not* significant.' : 'Leading zeros are never significant; zeros between digits and trailing zeros after the decimal point are.', m: 'm1*' })
  }
  for (const [v, k] of [[3.14159, 3], [0.0045678, 2], [8765, 2], [0.99951, 3], [26.45, 3]] as Array<[number, number]>) {
    const p = Number(v.toPrecision(k))
    add({ q: `Round $${v}$ to ${k} significant figures.`, a: tex(fx(p)), chk: `num val=${fx(p)} tol=0.0001%`, x: `Keep the first ${k} significant digits and round on the next: $${fx(p)}$.`, m: 'a2' })
  }
  add({ q: 'When multiplying measured values, to how many significant figures should the result be quoted?', a: 'The least number of significant figures in any input.', chk: 'kw :: (least|fewest|smallest|lowest) ; (significant|figures|sf|s.f)', x: 'The result cannot be more precise than the least precise input.', w: ['The greatest number of significant figures in any input', 'Exactly 3 significant figures', 'The sum of the significant figures of the inputs'], m: 'm1' })
}

T['Rounding'] = (r, add) => {
  for (let i = 0; i < 5; i++) {
    const v = r.int(10000, 99999) / 10000
    exact(add, r, `Round $${fx(v, 4)}$ to 2 decimal places.`, Number(v.toFixed(2)), `Look at the third decimal place: ${String(v.toFixed(4))[String(v.toFixed(4)).indexOf('.') + 3]} — round up if 5 or more. Result $${v.toFixed(2)}$.`, 'a1')
  }
  for (const n of [4567, 1349, 8651, 3250, 7448]) {
    exact(add, r, `Round $${n}$ to the nearest ten.`, Math.round(n / 10) * 10, `Look at the units digit $${n % 10}$: ${n % 10 >= 5 ? 'round up' : 'round down'}, giving $${Math.round(n / 10) * 10}$.`, 'a1')
    exact(add, r, `Round $${n}$ to the nearest hundred.`, Math.round(n / 100) * 100, `Look at the tens digit $${Math.floor((n % 100) / 10)}$: result $${Math.round(n / 100) * 100}$.`, 'a1')
  }
  add({ q: 'What is $2.5$ rounded to the nearest integer using the usual "round half up" convention?', a: '$3$', chk: 'num val=3', x: 'A digit $5$ rounds up in the usual convention ($2.5\\to3$). Some systems use "round half to even", which gives $2$.', w: ['$2$', '$2.5$', '$4$'], m: 'm1' })
}

T['Powers of ten'] = (r, add) => {
  for (let i = 0; i < 6; i++) {
    const a = r.int(-6, 8)
    const b = r.int(-6, 8)
    add({ q: `Simplify $10^{${a}}${times}10^{${b}}$ as a single power of ten.`, a: tex(`10^{${a + b}}`), chk: `num val=${fx(10 ** (a + b), 12)}`, x: `Add exponents when multiplying: $${a}+(${b})=${a + b}$.`, m: 'a1' })
  }
  for (let i = 0; i < 5; i++) {
    const a = r.int(-4, 9)
    const b = r.int(-4, 9)
    if (a - b === 0) continue
    add({ q: `Simplify $\\dfrac{10^{${a}}}{10^{${b}}}$ as a single power of ten.`, a: tex(`10^{${a - b}}`), chk: `num val=${fx(10 ** (a - b), 12)}`, x: `Subtract exponents when dividing: $${a}-(${b})=${a - b}$.`, m: 'a1' })
  }
  for (const [p, name] of [[-3, 'milli'], [-6, 'micro'], [-9, 'nano'], [3, 'kilo'], [6, 'mega'], [9, 'giga'], [-12, 'pico']] as Array<[number, string]>) {
    add({ q: `Which power of ten does the SI prefix "${name}" represent?`, a: tex(`10^{${p}}`), chk: `num val=${fx(10 ** p, 12)}`, x: `${name} $=10^{${p}}$.`, m: 'm1*' })
  }
}

T['Common logarithms'] = (r, add) => {
  for (const n of [10, 100, 1000, 10000, 0.1, 0.01, 0.001, 1]) {
    exact(add, r, `$\\log_{10}${fx(n)}$`, Math.round(Math.log10(n)), `$\\log_{10}x$ is the power of $10$ giving $x$: $10^{${Math.round(Math.log10(n))}}=${fx(n)}$.`, 'a1')
  }
  for (const [n, v] of [[2, 0.301], [3, 0.477], [5, 0.699], [20, 1.301], [200, 2.301], [0.5, -0.301], [30, 1.477], [4, 0.602]] as Array<[number, number]>) {
    add({ q: `Give $\\log_{10}${n}$ to 3 decimal places.`, a: tex(fx(v, 3)), chk: 'num tol=0.2%', calc: fx(Math.log10(n), 8), x: `Memorise $\\log_{10}2\\approx0.301$ and $\\log_{10}3\\approx0.477$. Then $\\log_{10}${n}=${fx(v, 3)}$ using $\\log(ab)=\\log a+\\log b$.`, m: 'm2*' })
  }
  add({ q: 'What is $10^{\\log_{10}x}$ equal to?', a: '$x$', chk: 'expr :: x', x: 'Logarithm and exponential are inverses: $10^{\\log_{10}x}=x$ for $x>0$.', w: ['$10x$', '$\\log_{10}10x$', '$x^{10}$'], m: 'm1' })
  add({ q: 'State the log laws for $\\log(ab)$ and $\\log(a/b)$.', a: '$\\log(ab)=\\log a+\\log b$ and $\\log(a/b)=\\log a-\\log b$', chk: 'kw :: (add|sum|\\+) ; (subtract|difference|-)', x: 'Logs turn multiplication into addition. Also $\\log a^k=k\\log a$.', w: ['$\\log(ab)=\\log a\\cdot\\log b$', '$\\log(a/b)=\\dfrac{\\log a}{\\log b}$', '$\\log(ab)=\\log a-\\log b$'], m: 'm1*' })
}

T['Unit conversions'] = (r, add) => {
  const cases: Array<[string, number, string, string, number, string]> = [
    ['km/h', 36, 'm/s', 'm/s', 10, 'Divide km/h by $3.6$: $36\\div3.6=10$.'],
    ['m/s', 25, 'km/h', 'km/h', 90, 'Multiply m/s by $3.6$: $25\\times3.6=90$.'],
    ['h', 2.5, 'min', 'min', 150, '$1\\ \\mathrm{h}=60\\ \\mathrm{min}$, so $2.5\\times60=150$.'],
    ['min', 45, 's', 's', 2700, '$1\\ \\mathrm{min}=60\\ \\mathrm{s}$, so $45\\times60=2700$.'],
    ['km', 3.2, 'm', 'm', 3200, '$1\\ \\mathrm{km}=1000\\ \\mathrm{m}$, so $3.2\\times1000=3200$.'],
    ['cm', 450, 'm', 'm', 4.5, '$1\\ \\mathrm{m}=100\\ \\mathrm{cm}$, so $450\\div100=4.5$.'],
    ['g', 2500, 'kg', 'kg', 2.5, '$1\\ \\mathrm{kg}=1000\\ \\mathrm{g}$, so $2500\\div1000=2.5$.'],
    ['L', 0.75, 'mL', 'mL', 750, '$1\\ \\mathrm{L}=1000\\ \\mathrm{mL}$, so $0.75\\times1000=750$.'],
    ['mm', 36, 'cm', 'cm', 3.6, '$10\\ \\mathrm{mm}=1\\ \\mathrm{cm}$, so $36\\div10=3.6$.'],
    ['ns', 250, 's', 's', 2.5e-7, '$1\\ \\mathrm{ns}=10^{-9}\\ \\mathrm{s}$, so $250\\times10^{-9}=2.5\\times10^{-7}$.'],
    ['km', 5, 'cm', 'cm', 500000, '$5\\times1000\\times100=5\\times10^5$.'],
    ['h', 0.2, 's', 's', 720, '$0.2\\times3600=720$.'],
  ]
  for (const [from, v, to, u, ans, x] of cases) {
    add({ q: `Convert $${fx(v)}\\ \\mathrm{${from}}$ to $\\mathrm{${to}}$.`, a: tex(`${fx(ans)}\\ \\mathrm{${to}}`), chk: `num u=${u} tol=0.005%`, calc: fx(ans, 12), x, m: 'a2', w: nearMisses(ans, r, Number.isInteger(ans)).map((s) => tex(`${s}\\ \\mathrm{${to}}`)) })
  }
  add({ q: 'How many square centimetres are in one square metre?', a: '$10000$', chk: 'num val=10000', x: 'Areas scale as the square of the length factor: $100^2=10^4$. (Volumes: $100^3=10^6$ cm³ per m³.)', w: ['$100$', '$1000$', '$1\\,000\\,000$'], m: 'c2*' })
}

T['Mental estimation'] = (r, add) => {
  for (const [p, n] of [[17, 240], [9, 410], [21, 198], [32, 59], [48, 82]] as Array<[number, number]>) {
    const est = Math.round(p / 100 * n)
    add({ q: `Estimate $${p}\\%$ of $${n}$ to the nearest whole number.`, a: tex(String(est)), chk: `num val=${fx(p / 100 * n, 8)} tol=6%`, x: `Round to a friendly percentage: $${p}\\%\\approx${Math.round(p / 5) * 5}\\%$, so the estimate is about $${est}$ (exact $${fx(p / 100 * n, 2)}$).`, m: 'a2' })
  }
  for (const n of [50, 80, 150, 600, 22]) {
    const est = Math.sqrt(n)
    add({ q: `Estimate $\\sqrt{${n}}$ to 1 decimal place.`, a: tex(fx(est, 1)), chk: 'num tol=2%', calc: fx(est, 8), x: `Locate between perfect squares: $\\sqrt{${n}}\\approx${fx(est, 1)}$.`, m: 'a2*' })
  }
  for (const [a, b] of [[39, 41], [98, 102], [19, 21]] as Array<[number, number]>) {
    exact(add, r, `Calculate $${a}${times}${b}$ quickly.`, a * b, `Both are $${(a + b) / 2}$ away by the same amount: $(${(a + b) / 2})^2-${((b - a) / 2) ** 2}=${a * b}$.`, 'a3')
  }
  add({ q: 'Estimate $\\pi^2$.', a: '$10$', chk: 'num val=9.8696 tol=2%', x: '$\\pi^2\\approx9.87\\approx10$, which is why $g\\approx\\pi^2\\ \\mathrm{m/s^2}$ for the seconds pendulum.', w: ['$6$', '$8$', '$15$'], m: 'a1' })
}

export function genMental(): Array<[string, (rng: Rng) => G[]]> {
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
void money
void distinctInts
