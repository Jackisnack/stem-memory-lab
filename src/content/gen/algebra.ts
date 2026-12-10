import { Rng, gcd } from '../../lib/util'
import { solve2, steps, surd } from './steps'
import { type G, type TopicGen, distinctInts, ev, fx, nearMisses, polyMachine, polyTex, tex } from './kit'

const T: Record<string, TopicGen> = {}
const times = '\\times'

/** "x+3" / "x-3" / "2x+3" */
const bin = (p: number, q: number, v = 'x') => `${p === 1 ? '' : p}${v}${q < 0 ? '-' : '+'}${Math.abs(q)}`
const paren = (p: number, q: number, v = 'x') => `(${bin(p, q, v)})`
const mbin = (p: number, q: number, v = 'x') => `(${p}*${v}+(${q}))`
const sgn = (n: number) => (n < 0 ? `-${Math.abs(n)}` : `+${n}`)

function expand(add: (g: G) => void, q: string, coefs: number[], x: string, m: string) {
  add({ q, a: tex(polyTex(coefs)), chk: `expr :: ${polyMachine(coefs)}`, x, m })
}
function factor(add: (g: G) => void, q: string, display: string, machine: string, x: string, m: string) {
  add({ q, a: tex(display), chk: `expr fact :: ${machine}`, x, m })
}
function numAns(add: (g: G) => void, rng: Rng, q: string, v: number, x: string, m: string, o: { unit?: string; tol?: string; display?: string } = {}) {
  add({
    q,
    a: tex(o.display ?? fx(v)),
    chk: `num${o.unit ? ` u=${o.unit}` : ''}${o.tol ? ` tol=${o.tol}` : ''}`,
    calc: fx(v, 10),
    x,
    m,
    w: nearMisses(v, rng, Number.isInteger(v)).map((s) => tex(s)),
  })
}

// ----------------------------------------------------------------------------------------------
// Algebraic identities
// ----------------------------------------------------------------------------------------------
T['Square of a sum'] = (r, add) => {
  for (let i = 0; i < 6; i++) {
    const p = r.int(1, 3)
    const q = r.int(2, 9)
    expand(add, `Expand $(${bin(p, q)})^2$.`, [q * q, 2 * p * q, p * p], `$(a+b)^2=a^2+2ab+b^2$ with $a=${p === 1 ? '' : p}x$ and $b=${q}$: $${polyTex([q * q, 2 * p * q, p * p])}$.`, 'p1')
  }
  for (const n of [21, 31, 52, 71, 102, 53]) {
    const tens = Math.floor(n / 10) * 10 || 100
    const u = n - tens
    numAns(add, r, `Use $(a+b)^2$ to compute $${n}^2$.`, n * n, `$${n}^2=(${tens}+${u})^2=${tens * tens}+${2 * tens * u}+${u * u}=${n * n}$.`, 'a2')
  }
  add({ q: 'Write the expansion of $(a+b)^2$.', a: '$a^2+2ab+b^2$', chk: 'expr :: a^2+2*a*b+b^2', x: 'The middle term $2ab$ is the one most often forgotten: $(a+b)^2\\ne a^2+b^2$.', w: ['$a^2+b^2$', '$a^2+ab+b^2$', '$a^2+2a+b^2$'], m: 'm1*' })
  add({ q: 'Complete the square: $x^2+10x+\\square=(x+5)^2$. What goes in the box?', a: '$25$', chk: 'num val=25', x: 'The constant is $\\left(\\tfrac{10}{2}\\right)^2=25$.', m: 'p1*' })
}

T['Square of a difference'] = (r, add) => {
  for (let i = 0; i < 6; i++) {
    const p = r.int(1, 3)
    const q = r.int(2, 9)
    expand(add, `Expand $(${p === 1 ? '' : p}x-${q})^2$.`, [q * q, -2 * p * q, p * p], `$(a-b)^2=a^2-2ab+b^2$ with $a=${p === 1 ? '' : p}x$ and $b=${q}$: $${polyTex([q * q, -2 * p * q, p * p])}$.`, 'p1')
  }
  for (const n of [19, 29, 49, 99, 38, 198]) {
    const up = Math.ceil(n / 10) * 10 || 10
    const d = up - n
    numAns(add, r, `Use $(a-b)^2$ to compute $${n}^2$.`, n * n, `$${n}^2=(${up}-${d})^2=${up * up}-${2 * up * d}+${d * d}=${n * n}$.`, 'a2')
  }
  add({ q: 'Write the expansion of $(a-b)^2$.', a: '$a^2-2ab+b^2$', chk: 'expr :: a^2-2*a*b+b^2', x: 'Same as $(a+b)^2$ but with the middle term negative. The last term is always $+b^2$.', w: ['$a^2-b^2$', '$a^2-2ab-b^2$', '$a^2+2ab+b^2$'], m: 'm1*' })
  add({ q: 'Factor $x^2-12x+36$ as a perfect square.', a: '$(x-6)^2$', chk: 'expr fact :: (x-6)^2', x: '$36=6^2$ and $12=2\\cdot6$, so it is $(x-6)^2$.', m: 'p2' })
}

T['Difference of squares'] = (r, add) => {
  for (let i = 0; i < 6; i++) {
    const p = r.int(1, 4)
    const q = r.int(2, 9)
    expand(add, `Expand $(${bin(p, q)})(${bin(p, -q)})$.`, [-q * q, 0, p * p], `$(a+b)(a-b)=a^2-b^2$: $(${p === 1 ? '' : p}x)^2-${q}^2=${polyTex([-q * q, 0, p * p])}$.`, 'p1')
  }
  for (const [a, b] of [[47, 53], [38, 42], [99, 101], [68, 72], [29, 31]] as Array<[number, number]>) {
    const mid = (a + b) / 2
    numAns(add, r, `Use a difference of squares to compute $${a}${times}${b}$.`, a * b, `$${a}${times}${b}=(${mid}-${mid - a})(${mid}+${mid - a})=${mid * mid}-${(mid - a) ** 2}=${a * b}$.`, 'a2')
  }
  for (const n of [49, 81, 100, 144, 169, 25, 64]) {
    const k = Math.round(Math.sqrt(n))
    factor(add, `Factor $x^2-${n}$.`, `(x-${k})(x+${k})`, `(x-${k})*(x+${k})`, `$x^2-${k}^2=(x-${k})(x+${k})$.`, 'p1')
  }
  for (const [p, q] of [[4, 9], [9, 25], [4, 25], [16, 9]] as Array<[number, number]>) {
    const a = Math.sqrt(p)
    const b = Math.sqrt(q)
    factor(add, `Factor $${p}x^2-${q}$.`, `(${a}x-${b})(${a}x+${b})`, `(${a}*x-${b})*(${a}*x+${b})`, `$${p}x^2-${q}=(${a}x)^2-${b}^2=(${a}x-${b})(${a}x+${b})$.`, 'p2')
  }
  add({ q: 'State the difference-of-squares identity.', a: '$a^2-b^2=(a-b)(a+b)$', chk: 'expr fact :: (a-b)*(a+b)', x: 'There is no real factorisation of a *sum* of two squares $a^2+b^2$.', w: ['$a^2-b^2=(a-b)^2$', '$a^2+b^2=(a+b)(a-b)$', '$a^2-b^2=a-b$'], m: 'm1*' })
}

T['Cube of a sum and difference'] = (r, add) => {
  for (const q of [1, 2, 3, 4, 5]) {
    expand(add, `Expand $(x+${q})^3$.`, [q ** 3, 3 * q * q, 3 * q, 1], `$(a+b)^3=a^3+3a^2b+3ab^2+b^3$ with $a=x,\\ b=${q}$: $${polyTex([q ** 3, 3 * q * q, 3 * q, 1])}$.`, 'p2')
  }
  for (const q of [1, 2, 3, 4]) {
    expand(add, `Expand $(x-${q})^3$.`, [-(q ** 3), 3 * q * q, -3 * q, 1], `$(a-b)^3=a^3-3a^2b+3ab^2-b^3$ with $a=x,\\ b=${q}$: $${polyTex([-(q ** 3), 3 * q * q, -3 * q, 1])}$.`, 'p2')
  }
  for (const n of [11, 12, 21, 9, 19]) {
    const up = Math.round(n / 10) * 10
    const d = n - up
    numAns(add, r, `Use $(a${d < 0 ? '-' : '+'}b)^3$ to compute $${n}^3$.`, n ** 3, `$${n}^3=(${up}${sgn(d)})^3=${n ** 3}$.`, 'a3')
  }
  add({ q: 'State the expansion of $(a+b)^3$.', a: '$a^3+3a^2b+3ab^2+b^3$', chk: 'expr :: a^3+3*a^2*b+3*a*b^2+b^3', x: 'The coefficients $1,3,3,1$ come from Pascal\'s triangle.', w: ['$a^3+b^3$', '$a^3+3ab+b^3$', '$a^3+2a^2b+2ab^2+b^3$'], m: 'm2*' })
}

T['Sum and difference of cubes'] = (r, add) => {
  for (const q of [1, 2, 3, 4, 5]) {
    factor(add, `Factor $x^3+${q ** 3}$.`, `(x+${q})(x^2-${q === 1 ? '' : q}x+${q * q})`, `(x+${q})*(x^2-${q}*x+${q * q})`, `$a^3+b^3=(a+b)(a^2-ab+b^2)$ with $a=x,\\ b=${q}$.`, 'p2')
  }
  for (const q of [1, 2, 3, 4, 5]) {
    factor(add, `Factor $x^3-${q ** 3}$.`, `(x-${q})(x^2+${q === 1 ? '' : q}x+${q * q})`, `(x-${q})*(x^2+${q}*x+${q * q})`, `$a^3-b^3=(a-b)(a^2+ab+b^2)$ with $a=x,\\ b=${q}$.`, 'p2')
  }
  add({ q: 'State the factorisation of $a^3+b^3$.', a: '$(a+b)(a^2-ab+b^2)$', chk: 'expr fact :: (a+b)*(a^2-a*b+b^2)', x: 'Mnemonic "SOAP": the signs go Same, Opposite, Always Positive. $a^3+b^3$: same sign $(a+b)$, opposite sign $-ab$, always positive $+b^2$.', w: ['$(a+b)(a^2+ab+b^2)$', '$(a+b)^3$', '$(a-b)(a^2+ab+b^2)$'], m: 'm2*' })
  add({ q: 'State the factorisation of $a^3-b^3$.', a: '$(a-b)(a^2+ab+b^2)$', chk: 'expr fact :: (a-b)*(a^2+a*b+b^2)', x: 'SOAP again: Same sign $(a-b)$, Opposite sign $+ab$, Always Positive $+b^2$.', w: ['$(a-b)(a^2-ab+b^2)$', '$(a-b)^3$', '$(a+b)(a^2-ab+b^2)$'], m: 'm2*' })
}

T['Basic factorization identities'] = (r, add) => {
  for (let i = 0; i < 6; i++) {
    const g = r.int(2, 6)
    const a = r.int(1, 5)
    const b = r.int(1, 7)
    factor(add, `Factor out the common factor: $${g * a}x^2+${g * b}x$.`, `${g}x(${a === 1 ? '' : a}x+${b})`, `${g}*x*(${a}*x+${b})`, `The HCF of $${g * a}x^2$ and $${g * b}x$ is $${g}x$.`, 'p1')
  }
  for (const [a, b] of [[2, 3], [3, 4], [1, 5], [2, 7]] as Array<[number, number]>) {
    factor(add, `Factor by grouping: $x^3+${a}x^2+${b}x+${a * b}$.`, `(x+${a})(x^2+${b})`, `(x+${a})*(x^2+${b})`, `Group: $x^2(x+${a})+${b}(x+${a})=(x+${a})(x^2+${b})$.`, 'p3')
  }
  for (const [p, q] of [[2, 3], [1, 6], [4, 5]] as Array<[number, number]>) {
    factor(add, `Factor $x^2+${p + q}x+${p * q}$.`, `(x+${p})(x+${q})`, `(x+${p})*(x+${q})`, `Find two numbers with sum $${p + q}$ and product $${p * q}$: $${p}$ and $${q}$.`, 'p2')
  }
  add({ q: 'State the first step in factorising any expression.', a: 'Take out the highest common factor.', chk: 'kw :: (common|hcf|gcf|greatest|highest) ; (factor)', x: 'Always look for a common factor first; it simplifies everything after it.', w: ['Complete the square', 'Use the quadratic formula', 'Expand the brackets'], m: 'c1' })
}

// ----------------------------------------------------------------------------------------------
// Algebra fundamentals
// ----------------------------------------------------------------------------------------------
T['Order of operations'] = (r, add) => {
  for (let i = 0; i < 8; i++) {
    const a = r.int(2, 5)
    const b = r.int(2, 5)
    const c = r.int(2, 6)
    const form = i % 4
    const src = form === 0 ? `3*a+2*b^2` : form === 1 ? `(a+b)*c-a*b` : form === 2 ? `a*b^2-c*(a-b)` : `a^2+b^2-c`
    const tx = form === 0 ? '3a+2b^2' : form === 1 ? '(a+b)c-ab' : form === 2 ? 'ab^2-c(a-b)' : 'a^2+b^2-c'
    numAns(add, r, `Evaluate $${tx}$ when $a=${a},\\ b=${b},\\ c=${c}$.`, ev(src, { a, b, c }), `Substitute then follow BODMAS: brackets, orders (powers), division/multiplication, addition/subtraction.`, 'a2')
  }
}

T['Distributive property'] = (r, add) => {
  for (let i = 0; i < 4; i++) {
    const k = r.int(2, 8)
    const p = r.int(1, 5)
    const q = r.int(1, 9)
    expand(add, `Expand $${k}(${p === 1 ? '' : p}x-${q})$.`, [-k * q, k * p], `Multiply every term inside by $${k}$: $${polyTex([-k * q, k * p])}$.`, 'p1')
  }
  for (let i = 0; i < 4; i++) {
    const k = r.int(2, 6)
    const p = r.int(1, 4)
    const q = r.int(1, 8)
    expand(add, `Expand $-${k}(${p === 1 ? '' : p}x+${q})$.`, [-k * q, -k * p], `The negative sign multiplies both terms: $${polyTex([-k * q, -k * p])}$.`, 'p1')
  }
  for (const [a, b, c, d] of [[1, 3, 1, 5], [1, 4, 1, -2], [2, 1, 1, 3], [2, -1, 1, 4], [3, 2, 1, -1], [2, 3, 3, 1]] as Array<[number, number, number, number]>) {
    expand(add, `Expand $(${bin(a, b)})(${bin(c, d)})$.`, [b * d, a * d + b * c, a * c], `FOIL: $${a * c}x^2${sgn(a * d + b * c)}x${sgn(b * d)}$.`, 'p2')
  }
  add({ q: 'State the distributive law for multiplication over addition.', a: '$a(b+c)=ab+ac$', chk: 'expr :: a*b+a*c', x: 'Multiplication distributes over addition and subtraction. It does *not* distribute over multiplication: $a(bc)\\ne ab\\cdot ac$.', w: ['$a(b+c)=ab+c$', '$a(b+c)=a+bc$', '$a(b+c)=ab\\cdot ac$'], m: 'm1' })
}

T['Simplification of expressions'] = (r, add) => {
  for (const [a, b, c] of [[6, 2, 3], [12, 4, 2], [15, 5, 3], [8, 2, 4]] as Array<[number, number, number]>) {
    add({ q: `Simplify $\\dfrac{${a}x^{${c + 1}}}{${b}x}$.`, a: tex(`${a / b}x^{${c}}`), chk: `expr :: ${a / b}*x^${c}`, x: `Divide coefficients ($${a}\\div${b}=${a / b}$) and subtract exponents ($${c + 1}-1=${c}$).`, m: 'p1' })
  }
  for (const [a, b] of [[2, 3], [3, 2], [4, 2]] as Array<[number, number]>) {
    add({ q: `Simplify $(${a}x^{${b}})^{2}\\cdot x$.`, a: tex(`${a * a}x^{${2 * b + 1}}`), chk: `expr :: ${a * a}*x^${2 * b + 1}`, x: `Square the coefficient and multiply the exponent: $${a * a}x^{${2 * b}}\\cdot x=${a * a}x^{${2 * b + 1}}$.`, m: 'p2' })
  }
  add({ q: 'Simplify $2(x+3)+3(x-1)$.', a: '$5x+3$', chk: 'expr :: 5*x+3', x: '$2x+6+3x-3=5x+3$.', m: 'p1' })
  add({ q: 'Simplify $x(x+2)-x^2$.', a: '$2x$', chk: 'expr :: 2*x', x: '$x^2+2x-x^2=2x$.', m: 'p1' })
}

T['Combining like terms'] = (r, add) => {
  for (let i = 0; i < 8; i++) {
    const a = r.int(2, 9)
    const b = r.int(-9, 9) || 4
    const c = r.int(1, 8)
    const d = r.int(-9, 9) || -3
    expand(add, `Simplify $${a}x${sgn(b)}${sgn(c).replace(/^([+-])/, '$1')}x${sgn(d)}$.`, [b + d, a + c], `Collect the $x$ terms ($${a}+${c}=${a + c}$) and the constants ($${b}+(${d})=${b + d}$).`, 'p1')
  }
  add({ q: 'Simplify $3a+2b-a+5b$.', a: '$2a+7b$', chk: 'expr :: 2*a+7*b', x: 'Collect the $a$ terms ($3a-a=2a$) and the $b$ terms ($2b+5b=7b$).', m: 'p1' })
}

T['Negative signs and brackets'] = (r, add) => {
  for (let i = 0; i < 6; i++) {
    const a = r.int(2, 6)
    const b = r.int(1, 9)
    const c = r.int(2, 5)
    const d = r.int(1, 7)
    expand(add, `Simplify $-(${a}x-${b})+${c}(x-${d})$.`, [b - c * d, c - a], `$-(${a}x-${b})=${-a}x+${b}$ and $${c}(x-${d})=${c}x-${c * d}$. Add: $${polyTex([b - c * d, c - a])}$.`, 'p2')
  }
  add({ q: 'What is $-(a-b)$ in expanded form?', a: '$-a+b$', chk: 'expr :: -a+b', alt: ['b-a'], x: 'The minus sign flips *every* sign inside the bracket.', w: ['$-a-b$', '$a+b$', '$a-b$'], m: 'm1*' })
  add({ q: 'Evaluate $5-(3-7)$.', a: '$9$', chk: 'num val=9', x: '$3-7=-4$ and $5-(-4)=9$.', m: 'a1' })
}

T['Fractions containing variables'] = (r, add) => {
  for (const [a, b] of [[2, 3], [3, 4], [5, 2]] as Array<[number, number]>) {
    add({ q: `Simplify $\\dfrac{x^2-${a * a}}{x+${a}}$.`, a: tex(`x-${a}`), chk: `expr :: x-${a}`, x: `Factor the numerator as a difference of squares: $\\dfrac{(x-${a})(x+${a})}{x+${a}}=x-${a}$ (for $x\\ne-${a}$).`, m: 'p2' })
    void b
  }
  for (const [a, b] of [[2, 3], [3, 5], [4, 7]] as Array<[number, number]>) {
    add({ q: `Write $\\dfrac1x+\\dfrac1${a}$ as a single fraction.`, a: tex(`\\dfrac{${a}+x}{${a}x}`), chk: `expr :: (${a}+x)/(${a}*x)`, x: `Common denominator $${a}x$: $\\dfrac{${a}}{${a}x}+\\dfrac{x}{${a}x}=\\dfrac{${a}+x}{${a}x}$.`, m: 'p2' })
    add({ q: `Simplify $\\dfrac{${a}x+${a * b}}{${a}}$.`, a: tex(`x+${b}`), chk: `expr :: x+${b}`, x: `Divide every term of the numerator: $x+${b}$. (Never cancel a term in a sum with a factor of the denominator unless every term shares it.)`, m: 'p1' })
  }
  add({ q: 'Simplify $\\dfrac{x^2+3x}{x}$.', a: '$x+3$', chk: 'expr :: x+3', x: 'Factor $x$ out of the numerator: $\\dfrac{x(x+3)}{x}=x+3$.', m: 'p1' })
  add({ q: 'Why can you NOT cancel the $x$s in $\\dfrac{x+3}{x}$?', a: 'Because $x$ is a term in the sum, not a common factor of the whole numerator.', chk: 'kw :: (term|sum|add|plus|factor|whole)', x: 'Only factors can be cancelled: $\\dfrac{x+3}{x}=1+\\dfrac3x$, not $3$.', w: ['You can cancel them: the answer is $3$', 'Because $x$ could be zero in the denominator and numerator both', 'It depends on whether $x$ is positive'], m: 'c2*' })
}

T['Exponents and exponent rules'] = (r, add) => {
  for (let i = 0; i < 5; i++) {
    const a = r.int(2, 8)
    const b = r.int(2, 8)
    add({ q: `Simplify $x^{${a}}\\cdot x^{${b}}$.`, a: tex(`x^{${a + b}}`), chk: `expr :: x^${a + b}`, x: `Add exponents: $x^{${a}+${b}}=x^{${a + b}}$.`, m: 'p1' })
    add({ q: `Simplify $\\dfrac{x^{${a + b}}}{x^{${b}}}$.`, a: tex(`x^{${a}}`), chk: `expr :: x^${a}`, x: `Subtract exponents: $x^{${a + b}-${b}}=x^{${a}}$.`, m: 'p1' })
    add({ q: `Simplify $(x^{${a}})^{${b}}$.`, a: tex(`x^{${a * b}}`), chk: `expr :: x^${a * b}`, x: `Multiply exponents: $x^{${a}${times}${b}}=x^{${a * b}}$.`, m: 'p1' })
  }
  for (const [b, n] of [[2, -3], [3, -2], [5, -2], [10, -3], [4, -1]] as Array<[number, number]>) {
    numAns(add, r, `Evaluate $${b}^{${n}}$.`, b ** n, `$${b}^{${n}}=\\dfrac1{${b}^{${-n}}}=${fx(b ** n)}$.`, 'a2', { tol: '0.1%' })
  }
  for (const [b, p, q] of [[8, 2, 3], [27, 2, 3], [16, 3, 4], [4, 3, 2], [9, 1, 2], [125, 2, 3]] as Array<[number, number, number]>) {
    numAns(add, r, `Evaluate $${b}^{${p}/${q}}$.`, b ** (p / q), `$${b}^{${p}/${q}}=(\\sqrt[${q}]{${b}})^{${p}}=${fx(Math.round(b ** (1 / q)))}^{${p}}=${fx(b ** (p / q))}$.`, 'a3', { tol: '0.01%' })
  }
  add({ q: 'What is $x^0$ for $x\\ne0$?', a: '$1$', chk: 'num val=1', x: '$x^0=x^{n-n}=\\dfrac{x^n}{x^n}=1$.', w: ['$0$', '$x$', 'Undefined'], m: 'm1*' })
  add({ q: 'What does a negative exponent mean: $x^{-n}$?', a: '$\\dfrac1{x^n}$', chk: 'expr :: 1/x^n', x: 'A negative exponent is a reciprocal, not a negative number.', w: ['$-x^n$', '$x^{1/n}$', '$-\\dfrac1{x^n}$'], m: 'm1*' })
}

T['Roots and radicals'] = (r, add) => {
  for (const [a, b] of [[4, 2], [9, 2], [4, 3], [16, 3], [25, 2], [36, 5], [49, 3], [9, 5]] as Array<[number, number]>) {
    add({ q: `Simplify $\\sqrt{${a * a * b}}$.`, a: tex(`${a}\\sqrt{${b}}`), chk: `expr :: ${a}*sqrt(${b})`, x: surd(a * a * b).text, m: 'p2' })
  }
  for (const [a, b] of [[2, 8], [3, 12], [5, 20], [2, 18]] as Array<[number, number]>) {
    numAns(add, r, `Evaluate $\\sqrt{${a}}\\cdot\\sqrt{${b}}$.`, Math.sqrt(a * b), `$\\sqrt a\\sqrt b=\\sqrt{ab}=\\sqrt{${a * b}}=${fx(Math.sqrt(a * b))}$.`, 'p2')
  }
  add({ q: 'Is $\\sqrt{a+b}=\\sqrt a+\\sqrt b$?', a: 'No, roots do not distribute over addition.', chk: 'kw :: no', x: 'For example $\\sqrt{9+16}=5$ but $\\sqrt9+\\sqrt{16}=7$.', w: ['Yes, always', 'Yes, but only when $a=b$', 'Yes if both are positive'], m: 'c1*' })
  add({ q: 'Simplify $\\sqrt{x^2}$ for any real $x$.', a: '$|x|$', chk: 'expr :: abs(x)', x: 'The square root returns the non-negative root, so $\\sqrt{x^2}=|x|$, which equals $x$ only for $x\\ge0$.', w: ['$x$', '$\\pm x$', '$x^2$'], m: 'c2*' })
  for (const n of [180, 288, 500, 720, 1008, 2700, 3528, 6480]) {
    const s = surd(n)
    add({ q: `Simplify $\\sqrt{${n}}$ completely.`, a: tex(`${s.out}\\sqrt{${s.inside}}`), chk: `expr :: ${s.out}*sqrt(${s.inside})`, x: s.text, w: [tex(`${s.out * s.out}\\sqrt{${s.inside}}`), tex(`${s.out}\\sqrt{${s.inside * s.out}}`), tex(`${s.inside}\\sqrt{${s.out}}`)], m: n > 1000 ? 'p3' : 'p2' })
  }
  for (const [p, q, op] of [[75, 12, '+'], [98, 18, '-'], [48, 27, '+'], [200, 32, '-']] as Array<[number, number, '+' | '-']>) {
    const s = surd(p)
    const t = surd(q)
    const k = op === '+' ? s.out + t.out : s.out - t.out
    add({ q: `Simplify $\\sqrt{${p}}${op}\\sqrt{${q}}$.`, a: tex(`${k}\\sqrt{${s.inside}}`), chk: `expr :: ${k}*sqrt(${s.inside})`, x: steps([['Simplify the first root', `$\\sqrt{${p}}=${s.out}\\sqrt{${s.inside}}$`], ['Simplify the second root', `$\\sqrt{${q}}=${t.out}\\sqrt{${t.inside}}$`], ['Combine the like surds', `$(${s.out}${op}${t.out})\\sqrt{${s.inside}}=${k}\\sqrt{${s.inside}}$`]]), w: [tex(`\\sqrt{${op === '+' ? p + q : p - q}}`), tex(`${k}\\sqrt{${2 * s.inside}}`), tex(`${s.out * t.out}\\sqrt{${s.inside}}`)], m: 'p3' })
  }
}

T['Rationalization'] = (r, add) => {
  for (const a of [2, 3, 5, 7]) {
    add({ q: `Rationalise the denominator: $\\dfrac1{\\sqrt{${a}}}$.`, a: tex(`\\dfrac{\\sqrt{${a}}}{${a}}`), chk: `expr :: sqrt(${a})/${a}`, x: `Multiply top and bottom by $\\sqrt{${a}}$: $\\dfrac{\\sqrt{${a}}}{${a}}$.`, m: 'p2' })
  }
  for (const [p, q] of [[1, 3], [2, 3], [1, 5], [3, 2]] as Array<[number, number]>) {
    const num = p
    const den = q * q - 2
    const gg = gcd(Math.abs(num), Math.abs(den)) || 1
    void gg
    add({ q: `Rationalise the denominator: $\\dfrac{${num}}{${q}+\\sqrt2}$.`, a: tex(`\\dfrac{${num}(${q}-\\sqrt2)}{${den}}`), chk: `expr :: ${num}*(${q}-sqrt(2))/${den}`, x: `Multiply by the conjugate $${q}-\\sqrt2$: the denominator becomes $${q}^2-2=${den}$.`, m: 'p3' })
  }
  add({ q: 'What is the conjugate of $a+\\sqrt b$?', a: '$a-\\sqrt b$', chk: 'expr :: a-sqrt(b)', x: 'The product $(a+\\sqrt b)(a-\\sqrt b)=a^2-b$ is rational.', w: ['$-a+\\sqrt b$', '$\\dfrac1{a+\\sqrt b}$', '$a+\\sqrt b$'], m: 'm1*' })
}

T['Absolute values'] = (r, add) => {
  for (const n of [-7, 3, -12, -0.5, 8]) numAns(add, r, `Evaluate $|${n}|$.`, Math.abs(n), `Absolute value is the distance from zero: $${fx(Math.abs(n))}$.`, 'a1')
  for (const [a, b] of [[3, 8], [-2, 5], [4, 9], [-6, -1]] as Array<[number, number]>) {
    numAns(add, r, `Evaluate $|${a}-${b < 0 ? `(${b})` : b}|$.`, Math.abs(a - b), `$${a}-${b < 0 ? `(${b})` : b}=${a - b}$ and $|${a - b}|=${Math.abs(a - b)}$.`, 'a1')
  }
  add({ q: 'Write $|x|$ as a piecewise function.', a: '$|x|=x$ if $x\\ge0$, and $|x|=-x$ if $x<0$', chk: 'kw :: (x) ; (-x|negative|minus|opposite)', x: '$|x|\\ge0$ always, and $|x|=0$ only when $x=0$.', w: ['$|x|=x$ for all $x$', '$|x|=-x$ for $x>0$ and $x$ for $x<0$', '$|x|=x^2$'], m: 'm1*' })
  add({ q: 'Geometrically, what does $|a-b|$ represent on the number line?', a: 'The distance between $a$ and $b$.', chk: 'kw :: distance', x: 'This is why $|x-3|<2$ means "within $2$ of $3$": $1<x<5$.', w: ['The midpoint of $a$ and $b$', 'The sum of $a$ and $b$', 'The product of $a$ and $b$'], m: 'c1*' })
}

T['Scientific notation'] = (r, add) => {
  for (const [a, p] of [[2, 3], [3, 2], [5, 4], [4, 3]] as Array<[number, number]>) {
    const v = (a * 10 ** p) ** 2
    add({ q: `Evaluate $(${a}${times}10^{${p}})^2$ in scientific notation.`, a: tex(`${fx(a * a >= 10 ? (a * a) / 10 : a * a)}${times}10^{${2 * p + (a * a >= 10 ? 1 : 0)}}`), chk: `num val=${fx(v, 0)}`, x: `Square the coefficient and double the exponent: $${a * a}${times}10^{${2 * p}}$.`, m: 'a2' })
  }
  for (const [a, b] of [[3.0e8, 6.0e-9], [1.5e6, 4.0e3], [9.0e-3, 3.0e-5]] as Array<[number, number]>) {
    const v = a * b
    const e = Math.floor(Math.log10(Math.abs(v)))
    add({ q: `Compute $(${(a / 10 ** Math.floor(Math.log10(a))).toFixed(1)}${times}10^{${Math.floor(Math.log10(a))}})(${(b / 10 ** Math.floor(Math.log10(b))).toFixed(1)}${times}10^{${Math.floor(Math.log10(b))}})$.`, a: tex(`${fx(Number((v / 10 ** e).toPrecision(6)))}${times}10^{${e}}`), chk: `num val=${v} tol=0.1%`, x: 'Multiply the coefficients and add the exponents; renormalise to one digit before the decimal point.', m: 'a2' })
  }
  add({ q: 'Why is scientific notation useful in physics?', a: 'It handles very large and very small numbers compactly and shows significant figures clearly.', chk: 'kw :: (large|small|big|compact|huge|tiny|order of magnitude|significant)', x: 'It also makes the order of magnitude obvious and avoids counting zeros.', w: ['It makes all numbers exact', 'It removes the need for units', 'It is required for integers'], m: 'c1' })
}

// ----------------------------------------------------------------------------------------------
// Equations
// ----------------------------------------------------------------------------------------------
T['Linear equations'] = (r, add) => {
  for (let i = 0; i < 6; i++) {
    const x = r.int(-9, 12)
    const a = r.int(2, 9)
    const b = r.int(-9, 12)
    numAns(add, r, `Solve $${a}x${sgn(b)}=${a * x + b}$.`, x, `Subtract $${b}$: $${a}x=${a * x}$, so $x=${x}$.`, 'p1')
  }
  for (let i = 0; i < 4; i++) {
    const x = r.int(2, 15)
    const a = r.int(2, 5)
    const b = r.int(1, 8)
    const c = r.int(1, 4)
    const lhs = a * x + b
    const rhs = x + (lhs - x)
    void rhs
    numAns(add, r, `Solve $${a}x+${b}=x+${lhs - x}$.`, x, `Collect $x$ terms: $${a - 1}x=${lhs - x - b}$, so $x=${x}$.`, 'p2')
    void c
  }
  for (const [d, x, k] of [[3, 12, 2], [4, 8, 5], [5, 15, 1]] as Array<[number, number, number]>) {
    numAns(add, r, `Solve $\\dfrac{x}{${d}}+${k}=${x / d + k}$.`, x, `Subtract $${k}$: $\\dfrac x${d}=${x / d}$, then multiply by $${d}$: $x=${x}$.`, 'p2')
  }
  for (const [a, b, c, d] of [[3, 2, 1, 5], [5, 4, 2, 13]] as Array<[number, number, number, number]>) {
    const x = (d + a * 0 + b) / (a - c)
    void x
  }
  add({ q: 'Solve $3(x-2)=2x+5$.', a: '$11$', chk: 'num val=11', x: '$3x-6=2x+5\\Rightarrow x=11$.', m: 'p2' })
  add({ q: 'What operations are allowed when solving an equation?', a: 'Do the same operation (add, subtract, multiply by a non-zero number, divide by a non-zero number) to both sides.', chk: 'kw :: (both|each|same) ; (side)', x: 'An equation is a balance: whatever you do to one side must be done to the other. Never multiply or divide by something that could be zero.', w: ['Operate on one side only', 'Only add and subtract', 'Divide by $x$ to simplify'], m: 'm1' })
}

T['Quadratic equations'] = (r, add) => {
  const seen = new Set<string>()
  let n = 0
  while (n < 8) {
    const [p, q] = distinctInts(r, 2, -9, 9, [0])
    if (p === q) continue
    const key = [p, q].sort().join(',')
    if (seen.has(key)) continue
    seen.add(key)
    const b = -(p + q)
    const c = p * q
    add({ q: `Solve $x^2${b === 0 ? '' : sgn(b) + 'x'}${c === 0 ? '' : sgn(c)}=0$ (give both roots).`, a: tex(`${p},\\ ${q}`), chk: `list :: ${p}, ${q}`, x: `Factor: $(x${sgn(-p)})(x${sgn(-q)})=0$, so $x=${p}$ or $x=${q}$.`, m: 'p2' })
    n++
  }
  for (const k of [4, 9, 16, 25, 49]) {
    const s = Math.sqrt(k)
    add({ q: `Solve $x^2=${k}$ (give both roots).`, a: tex(`${s},\\ -${s}`), chk: `list :: ${s}, ${-s}`, x: `Take square roots of both sides, remembering the $\\pm$: $x=\\pm${s}$.`, m: 'p1' })
  }
  add({ q: 'How many real solutions does a quadratic have if its discriminant $b^2-4ac$ is negative?', a: 'None (no real solutions)', chk: 'kw :: (none|no real|no solution|zero|0|no root)', x: 'A negative discriminant means no real square root, so no real roots. Positive: two roots. Zero: one repeated root.', w: ['One', 'Two', 'Infinitely many'], m: 'c1*' })
  add({ q: 'What is the zero-product property?', a: 'If $ab=0$ then $a=0$ or $b=0$.', chk: 'kw :: (zero|0) ; (or)', x: 'This is why we factor and set each factor to zero. It only works when the other side is exactly $0$.', w: ['If $ab=1$ then $a=1$ or $b=1$', 'If $a+b=0$ then $a=0$ and $b=0$', 'If $ab=0$ then $a=b=0$'], m: 'm1*' })
}

T['Factoring quadratics'] = (r, add) => {
  const seen = new Set<string>()
  let n = 0
  while (n < 8) {
    const [p, q] = distinctInts(r, 2, -9, 9, [0])
    const key = [p, q].sort().join(',')
    if (seen.has(key)) continue
    seen.add(key)
    const b = p + q
    const c = p * q
    factor(add, `Factor $x^2${b === 0 ? '' : sgn(b) + 'x'}${sgn(c)}$.`, `(x${sgn(p)})(x${sgn(q)})`, `(x+(${p}))*(x+(${q}))`, `Find two numbers with sum $${b}$ and product $${c}$: $${p}$ and $${q}$.`, 'p2')
    n++
  }
  for (const [a, p, q] of [[2, 1, 3], [3, 2, 1], [2, 3, -1], [3, 1, -2], [2, -1, -3]] as Array<[number, number, number]>) {
    const A = a
    const B = a * q + p
    const C = p * q
    factor(add, `Factor $${A}x^2${B === 0 ? '' : sgn(B) + 'x'}${sgn(C)}$.`, `(${a}x${sgn(p)})(x${sgn(q)})`, `(${a}*x+(${p}))*(x+(${q}))`, `Find numbers multiplying to $${A * C}$ and adding to $${B}$ and split the middle term, or test $(${a}x${sgn(p)})(x${sgn(q)})=${polyTex([C, B, A])}$.`, 'p3')
  }
  add({ q: 'To factor $x^2+bx+c$, what two numbers do you look for?', a: 'Two numbers whose sum is $b$ and product is $c$.', chk: 'kw :: (sum|add) ; b ; (product|multiply) ; c', x: '$(x+p)(x+q)=x^2+(p+q)x+pq$.', w: ['Two numbers whose product is $b$ and sum is $c$', 'Two numbers whose sum is $c$ only', 'The square roots of $b$ and $c$'], m: 'm1*' })
}

T['Quadratic formula'] = (r, add) => {
  add({ q: 'State the quadratic formula for $ax^2+bx+c=0$.', a: '$x=\\dfrac{-b\\pm\\sqrt{b^2-4ac}}{2a}$', chk: 'expr :: (-b+sqrt(b^2-4*a*c))/(2*a)', x: 'It is derived by completing the square. The expression under the root is the discriminant $\\Delta=b^2-4ac$.', w: ['$x=\\dfrac{b\\pm\\sqrt{b^2-4ac}}{2a}$', '$x=\\dfrac{-b\\pm\\sqrt{b^2+4ac}}{2a}$', '$x=\\dfrac{-b\\pm\\sqrt{b^2-4ac}}{a}$'], m: 'm1*' })
  const seen = new Set<string>()
  let n = 0
  while (n < 7) {
    const a = r.int(1, 3)
    const b = r.int(-9, 9)
    const c = r.int(-6, 6)
    const D = b * b - 4 * a * c
    if (D <= 0 || Number.isInteger(Math.sqrt(D))) continue
    const key = `${a},${b},${c}`
    if (seen.has(key)) continue
    seen.add(key)
    const x1 = (-b + Math.sqrt(D)) / (2 * a)
    const x2 = (-b - Math.sqrt(D)) / (2 * a)
    add({ q: `Solve $${polyTex([c, b, a])}=0$. Give both roots to 3 decimal places.`, a: tex(`${fx(x1, 3)},\\ ${fx(x2, 3)}`), chk: `list tol=0.5% :: ${fx(x1, 6)}, ${fx(x2, 6)}`, x: `$\\Delta=${b}^2-4(${a})(${c})=${D}$, so $x=\\dfrac{${-b}\\pm\\sqrt{${D}}}{${2 * a}}$, i.e. $${fx(x1, 3)}$ and $${fx(x2, 3)}$.`, m: 'p3' })
    n++
  }
  for (const [a, b, c] of [[1, -5, 6], [2, -3, -2], [1, 2, -15], [3, 5, -2]] as Array<[number, number, number]>) {
    const D = b * b - 4 * a * c
    const x1 = (-b + Math.sqrt(D)) / (2 * a)
    const x2 = (-b - Math.sqrt(D)) / (2 * a)
    add({ q: `Use the quadratic formula to solve $${polyTex([c, b, a])}=0$.`, a: tex(`${fx(x1)},\\ ${fx(x2)}`), chk: `list :: ${fx(x1, 8)}, ${fx(x2, 8)}`, x: `$\\Delta=${D}=${Math.round(Math.sqrt(D))}^2$, so $x=\\dfrac{${-b}\\pm${Math.round(Math.sqrt(D))}}{${2 * a}}=${fx(x1)}$ or $${fx(x2)}$.`, m: 'p2' })
  }
  for (const [a, b, c] of [[1, 2, 5], [2, 1, 3]] as Array<[number, number, number]>) {
    add({ q: `Find the discriminant of $${polyTex([c, b, a])}=0$ and say how many real roots it has.`, a: `$\\Delta=${b * b - 4 * a * c}<0$: no real roots`, chk: `kw :: ${b * b - 4 * a * c} ; (no|zero|0|none)`, x: `$\\Delta=b^2-4ac=${b}^2-4(${a})(${c})=${b * b - 4 * a * c}$. Negative, so no real roots.`, m: 'p2' })
  }
}

T['Systems of equations'] = (r, add) => {
  let n = 0
  while (n < 8) {
    const x = r.int(-5, 7)
    const y = r.int(-5, 7)
    const a1 = r.int(1, 4)
    const b1 = r.int(1, 4)
    const a2 = r.int(1, 4)
    const b2 = -r.int(1, 4)
    if (a1 * b2 - a2 * b1 === 0) continue
    const c1 = a1 * x + b1 * y
    const c2 = a2 * x + b2 * y
    add({ q: `Solve the system: $${a1 === 1 ? '' : a1}x+${b1 === 1 ? '' : b1}y=${c1}$ and $${a2 === 1 ? '' : a2}x-${-b2 === 1 ? '' : -b2}y=${c2}$. Give $(x,\\,y)$.`, a: tex(`(${x},\\ ${y})`), chk: `tuple :: (${x}, ${y})`, x: solve2([[a1, b1], [a2, b2]], [c1, c2], [x, y]), m: 'p2' })
    n++
  }
  add({ q: 'A system of two linear equations has no solution when the lines are...', a: 'Parallel (same slope, different intercepts).', chk: 'kw :: parallel', x: 'Intersecting lines: one solution. Coincident lines: infinitely many. Parallel: none.', w: ['Perpendicular', 'Coincident', 'Intersecting at the origin'], m: 'c2*' })
  add({ q: 'Which method is quickest for $y=2x+1$ and $3x+y=11$: substitution or elimination?', a: 'Substitution', chk: 'kw :: substitut', x: '$y$ is already isolated, so substitute: $3x+2x+1=11\\Rightarrow x=2$, $y=5$.', w: ['Elimination', 'Graphing only', 'Cross-multiplication'], m: 'c2' })
}

T['Inequalities'] = (r, add) => {
  for (let i = 0; i < 6; i++) {
    const a = r.int(2, 6)
    const b = r.int(1, 9)
    const x = r.int(-4, 8)
    add({ q: `Solve $${a}x-${b}>${a * x - b}$.`, a: tex(`x>${x}`), chk: `expr :: x>${x}`, x: `Add $${b}$: $${a}x>${a * x}$; divide by the positive $${a}$: $x>${x}$.`, m: 'p1' })
  }
  for (let i = 0; i < 4; i++) {
    const a = r.int(2, 6)
    const x = r.int(-5, 6)
    add({ q: `Solve $-${a}x<${-a * x}$.`, a: tex(`x>${x}`), chk: `expr :: x>${x}`, x: `Divide by the negative $-${a}$ and **reverse** the inequality: $x>${x}$.`, m: 'p2*' })
  }
  add({ q: 'What must you do to the inequality sign when multiplying or dividing both sides by a negative number?', a: 'Reverse it.', chk: 'kw :: (revers|flip|switch|change|opposite)', x: '$2<3$ but $-2>-3$. Multiplying by a negative reflects the number line.', w: ['Keep it unchanged', 'Replace it with an equals sign', 'Square both sides'], m: 'm1*' })
  add({ q: 'Solve $-3<2x+1\\le9$.', a: '$-2<x\\le4$', chk: 'expr :: -2<x<=4', x: 'Operate on all three parts: subtract $1$: $-4<2x\\le8$; divide by $2$: $-2<x\\le4$.', m: 'p2' })
}

T['Absolute-value equations'] = (r, add) => {
  for (let i = 0; i < 6; i++) {
    const c = r.int(-4, 6)
    const k = r.int(2, 8)
    add({ q: `Solve $|x${sgn(-c)}|=${k}$ (give both solutions).`, a: tex(`${c + k},\\ ${c - k}`), chk: `list :: ${c + k}, ${c - k}`, x: `$x${sgn(-c)}=\\pm${k}$, so $x=${c}\\pm${k}$: $${c + k}$ or $${c - k}$.`, m: 'p2' })
  }
  for (const [a, b, k] of [[2, 1, 7], [3, -2, 10], [2, -3, 5]] as Array<[number, number, number]>) {
    const x1 = (k - b) / a
    const x2 = (-k - b) / a
    add({ q: `Solve $|${a}x${sgn(b)}|=${k}$ (give both solutions).`, a: tex(`${fx(x1)},\\ ${fx(x2)}`), chk: `list :: ${fx(x1)}, ${fx(x2)}`, x: `Split into $${a}x${sgn(b)}=${k}$ and $${a}x${sgn(b)}=-${k}$.`, m: 'p2' })
  }
  add({ q: 'How many solutions does $|x-2|=-3$ have?', a: 'None, because an absolute value is never negative.', chk: 'kw :: (no|none|zero|0)', x: '$|x-2|\\ge0$ for every $x$, so it cannot equal $-3$.', w: ['One', 'Two', 'Infinitely many'], m: 'c2*' })
}

T['Basic polynomial manipulation'] = (r, add) => {
  for (let i = 0; i < 4; i++) {
    const p = [r.int(-5, 5), r.int(-5, 5), r.int(1, 4)]
    const q = [r.int(-5, 5), r.int(-5, 5), r.int(-3, 3)]
    const sum = p.map((v, k) => v + q[k])
    add({ q: `Add $(${polyTex(p)})+(${polyTex(q)})$.`, a: tex(polyTex(sum)), chk: `expr :: ${polyMachine(sum)}`, x: 'Add like terms: coefficients of $x^2$, $x$ and constants separately.', m: 'p1' })
  }
  for (const [p, q] of [[2, 3], [1, 4], [2, -1], [3, -2]] as Array<[number, number]>) {
    add({ q: `Divide $x^2${sgn(-(p + q))}x${sgn(p * q)}$ by $(x-${p})$.`, a: tex(`x-${q}`), chk: `expr :: x-${q}`, x: `$x^2-${p + q}x+${p * q}=(x-${p})(x-${q})$, so the quotient is $x-${q}$.`, m: 'p2' })
  }
  for (const [c1, c2, c3, a] of [[1, -3, 2, 2], [2, 0, -5, 3], [1, 1, 1, -2], [3, -1, 4, 1]] as Array<[number, number, number, number]>) {
    const v = c1 * a * a + c2 * a + c3
    numAns(add, r, `Find the remainder when $p(x)=${polyTex([c3, c2, c1])}$ is divided by $(x${sgn(-a)})$.`, v, `Remainder theorem: the remainder is $p(${a})=${v}$.`, 'p2*')
  }
  add({ q: 'State the factor theorem.', a: '$(x-a)$ is a factor of $p(x)$ if and only if $p(a)=0$.', chk: 'kw :: (factor) ; (p\\(a\\)|0|zero)', x: 'It follows from the remainder theorem: $p(a)$ is the remainder on division by $(x-a)$.', w: ['$(x+a)$ is a factor if $p(a)=0$', '$(x-a)$ is a factor if $p(a)=1$', '$p(x)$ is always divisible by $(x-1)$'], m: 'm1*' })
  add({ q: 'What is the degree of $3x^4-2x^2+7$?', a: '$4$', chk: 'num val=4', x: 'The degree is the highest power of the variable.', w: ['$3$', '$2$', '$7$'], m: 'm1' })
}

// ----------------------------------------------------------------------------------------------
// Functions
// ----------------------------------------------------------------------------------------------
T['Function notation'] = (r, add) => {
  for (let i = 0; i < 6; i++) {
    const a = r.int(1, 4)
    const b = r.int(-5, 5)
    const c = r.int(-5, 5)
    const x = r.int(-3, 4)
    numAns(add, r, `If $f(x)=${polyTex([c, b, a])}$, find $f(${x})$.`, a * x * x + b * x + c, `Substitute $x=${x}$: $${a}(${x})^2${sgn(b)}(${x})${sgn(c)}=${a * x * x + b * x + c}$.`, 'p1')
  }
  for (const [a, b] of [[2, 1], [3, -2], [1, 4]] as Array<[number, number]>) {
    add({ q: `If $f(x)=${polyTex([b, a])}$, simplify $f(x+1)$.`, a: tex(polyTex([a + b, a])), chk: `expr :: ${a + b}+${a}*x`, x: `Replace $x$ by $(x+1)$: $${a}(x+1)${sgn(b)}=${polyTex([a + b, a])}$.`, m: 'p2' })
  }
  add({ q: 'In $y=f(x)$, which variable is the input and which is the output?', a: '$x$ is the input (independent), $y=f(x)$ is the output (dependent).', chk: 'kw :: (x) ; (input|independent) ; (y) ; (output|dependent)', x: 'A function assigns exactly one output to each input.', w: ['$y$ is the input and $x$ the output', 'Both are inputs', 'The notation $f(x)$ means $f$ times $x$'], m: 'm1' })
  add({ q: 'Is $f(x)=\\dfrac{1}{x}$ a valid function from $\\mathbb R\\setminus\\{0\\}$ to $\\mathbb R$? What does "valid function" require?', a: 'Yes, every allowed input has exactly one output.', chk: 'kw :: (yes) ; (one|single|exactly|unique|each)', x: 'The vertical line test: no vertical line hits the graph twice.', w: ['No, because it has an asymptote', 'No, because $f(0)$ is undefined, so it is not a function', 'Only if $x>0$'], m: 'c2' })
}

T['Domain and range'] = (r, add) => {
  for (const a of [3, -2, 5, 1]) {
    add({ q: `State the domain of $f(x)=\\dfrac{1}{x${sgn(-a)}}$.`, a: tex(`x\\neq${a}`), chk: `kw :: ${a} ; (not|neq|≠|except|all|ne|!=)`, x: `The denominator cannot be zero: $x${sgn(-a)}\\ne0$, so $x\\ne${a}$.`, m: 'c2' })
  }
  for (const a of [2, 4, -3]) {
    add({ q: `State the domain of $f(x)=\\sqrt{x${sgn(-a)}}$.`, a: tex(`x\\ge${a}`), chk: `expr :: x>=${a}`, x: `We need $x${sgn(-a)}\\ge0$, so $x\\ge${a}$.`, m: 'c2' })
  }
  for (const k of [1, 3, -2]) {
    add({ q: `State the range of $f(x)=x^2${sgn(k)}$.`, a: tex(`y\\ge${k}`), chk: `expr :: y>=${k}`, x: `$x^2\\ge0$, so $f(x)\\ge${k}$, with minimum value $${k}$ at $x=0$.`, m: 'c2' })
  }
  add({ q: 'Define the domain and the range of a function.', a: 'Domain: the set of allowed inputs. Range: the set of outputs actually produced.', chk: 'kw :: (domain) ; (input|x) ; (range) ; (output|y|value)', x: 'Domain restrictions arise from division by zero, even roots of negatives, and logarithms of non-positives.', w: ['Domain: the set of outputs. Range: the set of inputs', 'Domain: all integers. Range: all reals', 'They are always equal'], m: 'm1*' })
  add({ q: 'What is the domain of $\\ln x$?', a: '$x>0$', chk: 'expr :: x>0', x: 'The logarithm is only defined for positive arguments because $e^y>0$ for all $y$.', w: ['$x\\ge0$', 'All real $x$', '$x\\ne0$'], m: 'm1*' })
}

T['Linear functions'] = (r, add) => {
  for (let i = 0; i < 5; i++) {
    const x1 = r.int(-4, 3)
    const x2 = x1 + r.int(1, 5)
    const m = r.int(-4, 5) || 2
    const c = r.int(-6, 6)
    const y1 = m * x1 + c
    const y2 = m * x2 + c
    numAns(add, r, `Find the gradient of the line through $(${x1},\\ ${y1})$ and $(${x2},\\ ${y2})$.`, m, `$m=\\dfrac{y_2-y_1}{x_2-x_1}=\\dfrac{${y2}-(${y1})}{${x2}-(${x1})}=${m}$.`, 'p1')
    add({ q: `Find the equation of the line through $(${x1},\\ ${y1})$ with gradient $${m}$ in the form $y=mx+c$.`, a: tex(`y=${polyTex([c, m])}`), chk: `expr :: ${m}*x+(${c})`, x: `$c=y_1-mx_1=${y1}-${m}(${x1})=${c}$, so $y=${polyTex([c, m])}$.`, m: 'p2' })
  }
  add({ q: 'In $y=mx+c$, what do $m$ and $c$ represent?', a: '$m$ is the gradient (slope); $c$ is the $y$-intercept.', chk: 'kw :: (gradient|slope) ; (intercept)', x: '$c=f(0)$ and $m$ is the change in $y$ per unit increase in $x$.', w: ['$m$ is the intercept; $c$ is the gradient', 'Both are intercepts', '$m$ is the angle with the axis'], m: 'm1*' })
  add({ q: 'Two lines with gradients $m_1$ and $m_2$ are perpendicular. How are $m_1$ and $m_2$ related?', a: '$m_1m_2=-1$', chk: 'expr :: m_1*m_2 = -1', alt: ['m_2=-1/m_1'], x: 'The perpendicular gradient is the negative reciprocal: if $m_1=2$ then $m_2=-\\frac12$. Parallel lines have equal gradients.', w: ['$m_1=m_2$', '$m_1+m_2=0$', '$m_1m_2=1$'], m: 'm1*' })
}

T['Quadratic functions'] = (r, add) => {
  for (const [h, k] of [[3, -4], [2, 1], [-1, -5], [4, 3]] as Array<[number, number]>) {
    const b = -2 * h
    const c = h * h + k
    add({ q: `Find the vertex of $y=x^2${b === 0 ? '' : sgn(b) + 'x'}${sgn(c)}$.`, a: tex(`(${h},\\ ${k})`), chk: `tuple :: (${h}, ${k})`, x: `Complete the square: $y=(x${sgn(-h)})^2${sgn(k)}$, so the vertex is $(${h},${k})$. The axis is $x=-\\dfrac b{2a}=${h}$.`, m: 'p2' })
  }
  for (const [a, b, c] of [[1, -6, 5], [2, 4, 1], [-1, 2, 3]] as Array<[number, number, number]>) {
    numAns(add, r, `What is the axis of symmetry $x=-\\dfrac{b}{2a}$ for $y=${polyTex([c, b, a])}$?`, -b / (2 * a), `$x=-\\dfrac{${b}}{2(${a})}=${fx(-b / (2 * a))}$.`, 'p1')
  }
  add({ q: 'What does the sign of $a$ tell you about $y=ax^2+bx+c$?', a: 'If $a>0$ the parabola opens upward (has a minimum); if $a<0$ it opens downward (has a maximum).', chk: 'kw :: (up|min) ; (down|max)', x: 'The vertex is the minimum for $a>0$ and the maximum for $a<0$.', w: ['$a>0$ means it opens downward', 'The sign of $a$ only decides the $y$-intercept', 'It decides how many roots there are'], m: 'm1*' })
  add({ q: 'A ball is thrown with height $h(t)=-5t^2+20t$ metres. At what time $t$ (seconds) is its height maximum?', a: '$2$ s', chk: 'num u=s val=2', x: 'The vertex is at $t=-\\dfrac{20}{2(-5)}=2$ s, where $h=20$ m.', w: ['$4$ s', '$1$ s', '$20$ s'], m: 'p2*' })
}

T['Polynomial functions'] = (r, add) => {
  for (const [a, b, c] of [[1, -2, 3], [-1, 2, 4], [2, -3, 1]] as Array<[number, number, number]>) {
    add({ q: `Find the zeros of $f(x)=(x${sgn(-a)})(x${sgn(-b)})(x${sgn(-c)})$.`, a: tex(`${a},\\ ${b},\\ ${c}`), chk: `list :: ${a}, ${b}, ${c}`, x: `Set each factor to zero: $x=${a}$, $x=${b}$, $x=${c}$.`, m: 'p1' })
  }
  add({ q: 'What is the maximum number of real roots of a polynomial of degree $n$?', a: '$n$', chk: 'expr :: n', x: 'A degree-$n$ polynomial has exactly $n$ roots over the complex numbers (counting multiplicity), so at most $n$ real ones.', w: ['$n-1$', '$n+1$', '$2n$'], m: 'm1*' })
  add({ q: 'What is the end behaviour of $f(x)=-x^3$ as $x\\to+\\infty$?', a: '$f(x)\\to-\\infty$', chk: 'kw :: (-|negative|minus) ; (inf)', x: 'The leading term dominates for large $|x|$: $-x^3\\to-\\infty$ as $x\\to+\\infty$ and $\\to+\\infty$ as $x\\to-\\infty$.', w: ['$f(x)\\to+\\infty$', '$f(x)\\to0$', '$f(x)$ stays bounded'], m: 'c2' })
  add({ q: 'How does the multiplicity of a root affect the graph at that root?', a: 'Odd multiplicity: the graph crosses the axis. Even multiplicity: it touches and turns back.', chk: 'kw :: (odd|cross) ; (even|touch|turn|tangent|bounce)', x: 'E.g. $(x-1)^2$ touches the axis at $x=1$; $(x-1)^3$ crosses with a flattened shape.', w: ['Odd multiplicity: touches; even: crosses', 'Multiplicity does not affect the graph', 'Multiplicity changes only the $y$-intercept'], m: 'c3' })
}

T['Exponential functions'] = (r, add) => {
  for (const [a, b, x] of [[2, 3, 3], [3, 2, 4], [5, 2, 2], [1, 10, 3]] as Array<[number, number, number]>) {
    numAns(add, r, `If $f(x)=${a}\\cdot${b}^x$, find $f(${x})$.`, a * b ** x, `$f(${x})=${a}${times}${b}^{${x}}=${a}${times}${b ** x}=${a * b ** x}$.`, 'p1')
  }
  for (const [P, rate, t] of [[1000, 5, 10], [500, 8, 5], [2000, 3, 20]] as Array<[number, number, number]>) {
    const v = P * (1 + rate / 100) ** t
    add({ q: `$${P}$ is invested at $${rate}\\%$ compound interest per year. What is it worth after ${t} years (to the nearest whole unit)?`, a: tex(String(Math.round(v))), chk: `num val=${fx(v, 6)} tol=0.05%`, x: `$A=P(1+r)^t=${P}(${fx(1 + rate / 100)})^{${t}}\\approx${Math.round(v)}$.`, m: 'p2' })
  }
  add({ q: 'For $f(x)=a\\cdot b^x$ with $a>0$, when is it exponential growth and when decay?', a: 'Growth if $b>1$; decay if $0<b<1$.', chk: 'kw :: (b>1|greater than 1|more than 1|above 1) ; (decay|0<b<1|less than 1|between)', x: 'Each unit increase in $x$ multiplies the value by $b$.', w: ['Growth if $b<0$; decay if $b>0$', 'Growth if $a>1$; decay if $a<1$', 'Always growth'], m: 'm1*' })
  add({ q: 'What is the value of $b^0$ for any $b>0$, and what does it say about the graph of $y=b^x$?', a: '$b^0=1$, so the graph passes through $(0,1)$.', chk: 'kw :: (1|one) ; (0,1|\\(0|y-intercept|intercept)', x: 'Every exponential $y=b^x$ passes through $(0,1)$ and has the $x$-axis as a horizontal asymptote.', w: ['$b^0=0$; it passes through the origin', '$b^0=b$', '$b^0$ is undefined'], m: 'm1' })
  add({ q: 'A quantity doubles every $3$ hours. By what factor does it grow in $12$ hours?', a: '$16$', chk: 'num val=16', x: '$12/3=4$ doublings, so the factor is $2^4=16$.', w: ['$8$', '$4$', '$24$'], m: 'p2' })
}

T['Logarithmic functions'] = (r, add) => {
  for (const [b, n] of [[2, 3], [2, 5], [3, 4], [5, 3], [10, 4], [2, 10]] as Array<[number, number]>) {
    numAns(add, r, `Evaluate $\\log_{${b}}${b ** n}$.`, n, `$\\log_{${b}}${b ** n}=${n}$ because $${b}^{${n}}=${b ** n}$.`, 'a2')
  }
  for (const [b, x] of [[2, 32], [3, 81], [5, 125], [4, 64]] as Array<[number, number]>) {
    const n = Math.round(Math.log(x) / Math.log(b))
    numAns(add, r, `Solve $${b}^x=${x}$.`, n, `Take $\\log_{${b}}$ of both sides: $x=\\log_{${b}}${x}=${n}$.`, 'p2')
  }
  add({ q: 'State the change-of-base formula.', a: '$\\log_ba=\\dfrac{\\ln a}{\\ln b}$', chk: 'expr :: ln(a)/ln(b)', alt: ['log(a)/log(b)'], x: 'It lets you evaluate any logarithm with a calculator: $\\log_25=\\dfrac{\\ln5}{\\ln2}\\approx2.32$.', w: ['$\\log_ba=\\dfrac{\\ln b}{\\ln a}$', '$\\log_ba=\\ln a-\\ln b$', '$\\log_ba=\\ln a\\cdot\\ln b$'], m: 'm2*' })
  add({ q: 'Write $\\ln a+\\ln b-\\ln c$ as a single logarithm.', a: '$\\ln\\dfrac{ab}{c}$', chk: 'expr :: ln(a*b/c)', x: 'Sum becomes product, difference becomes quotient: $\\ln\\dfrac{ab}{c}$.', w: ['$\\ln(a+b-c)$', '$\\ln\\dfrac{a+b}{c}$', '$\\dfrac{\\ln a\\ln b}{\\ln c}$'], m: 'p2' })
  add({ q: 'How are $y=\\ln x$ and $y=e^x$ related graphically?', a: 'They are inverse functions: reflections in the line $y=x$.', chk: 'kw :: (inverse|revers|mirror|reflect)', x: '$\\ln(e^x)=x$ and $e^{\\ln x}=x$.', w: ['They are the same curve', 'They are reflections in the $y$-axis', 'They are reflections in the $x$-axis'], m: 'c1*' })
}

T['Inverse functions'] = (r, add) => {
  for (const [a, b] of [[3, -2], [2, 5], [4, 1], [-2, 3]] as Array<[number, number]>) {
    add({ q: `Find the inverse of $f(x)=${polyTex([b, a])}$.`, a: tex(`f^{-1}(x)=\\dfrac{x${sgn(-b)}}{${a}}`), chk: `expr :: (x-(${b}))/(${a})`, x: `Let $y=${polyTex([b, a], 'x')}$ and solve for $x$: $x=\\dfrac{y${sgn(-b)}}{${a}}$. Swap names: $f^{-1}(x)=\\dfrac{x${sgn(-b)}}{${a}}$.`, m: 'p2' })
  }
  for (const k of [1, 2, 5]) {
    add({ q: `Find the inverse of $f(x)=x^3+${k}$.`, a: tex(`f^{-1}(x)=\\sqrt[3]{x-${k}}`), chk: `expr :: (x-${k})^(1/3)`, x: `$y=x^3+${k}\\Rightarrow x=\\sqrt[3]{y-${k}}$.`, m: 'p2' })
  }
  add({ q: 'What is the graphical relationship between $f$ and $f^{-1}$?', a: 'They are reflections in the line $y=x$.', chk: 'kw :: (y=x|reflect|mirror)', x: 'Swapping $x$ and $y$ reflects the graph in $y=x$.', w: ['Reflections in the $x$-axis', 'Reflections in the $y$-axis', 'They are rotations by $90^\\circ$'], m: 'm1*' })
  add({ q: 'What condition must a function satisfy to have an inverse (over its whole domain)?', a: 'It must be one-to-one (pass the horizontal line test).', chk: 'kw :: (one-to-one|one to one|injective|horizontal|bijective|1-1)', x: '$f(x)=x^2$ has no inverse on $\\mathbb R$, but restricting to $x\\ge0$ gives $\\sqrt x$.', w: ['It must be continuous', 'It must be linear', 'It must have a vertical asymptote'], m: 'c2*' })
  add({ q: 'What is $f(f^{-1}(x))$?', a: '$x$', chk: 'expr :: x', x: 'A function followed by its inverse returns the input unchanged.', w: ['$1$', '$f(x)^2$', '$0$'], m: 'm1' })
}

T['Composition of functions'] = (r, add) => {
  for (const [a, b, c] of [[2, 1, 2], [3, -1, 2], [1, 4, 2], [2, 3, 3]] as Array<[number, number, number]>) {
    add({ q: `If $f(x)=${polyTex([b, a])}$ and $g(x)=x^${c}$, find $f(g(x))$.`, a: tex(`${a}x^{${c}}${sgn(b)}`), chk: `expr :: ${a}*x^${c}+(${b})`, x: `Substitute $g(x)$ into $f$: $f(g(x))=${a}x^{${c}}${sgn(b)}$.`, m: 'p2' })
    add({ q: `If $f(x)=${polyTex([b, a])}$ and $g(x)=x^${c}$, find $g(f(x))$.`, a: tex(`(${bin(a, b)})^{${c}}`), chk: `expr :: (${a}*x+(${b}))^${c}`, x: `Substitute $f(x)$ into $g$: $g(f(x))=(${polyTex([b, a])})^{${c}}$. Note $f\\circ g\\ne g\\circ f$ in general.`, m: 'p2' })
  }
  for (const [x, a, b] of [[2, 3, 1], [3, 2, 5], [-1, 4, 2]] as Array<[number, number, number]>) {
    numAns(add, r, `If $f(x)=${a}x+${b}$ and $g(x)=x^2$, find $f(g(${x}))$.`, a * x * x + b, `$g(${x})=${x * x}$ and $f(${x * x})=${a * x * x + b}$.`, 'p1')
  }
  add({ q: 'In $(f\\circ g)(x)$, which function is applied first?', a: '$g$', chk: 'kw :: g', x: '$(f\\circ g)(x)=f(g(x))$: work from the inside out.', w: ['$f$', 'Both at the same time', 'It depends on the domain'], m: 'm1*' })
}

export function genAlgebra(): Array<[string, (rng: Rng) => G[]]> {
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
