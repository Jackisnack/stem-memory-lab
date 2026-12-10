import { Rng, gcd } from '../../lib/util'
import { type G, type TopicGen, fx, nearMisses, polyMachine, polyTex, tex } from './kit'

const T: Record<string, TopicGen> = {}
const sgn = (n: number) => (n < 0 ? `-${Math.abs(n)}` : `+${n}`)

function numAns(add: (g: G) => void, rng: Rng, q: string, v: number, x: string, m: string, o: { tol?: string; display?: string } = {}) {
  add({
    q,
    a: tex(o.display ?? fx(v, 4)),
    chk: `num${o.tol ? ` tol=${o.tol}` : ''}`,
    calc: fx(v, 10),
    x,
    m,
    w: nearMisses(v, rng, Number.isInteger(v)).map((s) => tex(s)),
  })
}
const expr = (add: (g: G) => void, q: string, display: string, machine: string, x: string, m: string, opts = '') => add({ q, a: tex(display), chk: `expr${opts ? ' ' + opts : ''} :: ${machine}`, x, m })

/** (c/d) as tex term coefficient prefix, reduced. */
function rat(n: number, d: number): { tex: string; mach: string } {
  const g = gcd(Math.abs(n), Math.abs(d)) || 1
  const nn = n / g
  const dd = d / g
  if (dd === 1) return { tex: String(nn), mach: `(${nn})` }
  return { tex: `${nn < 0 ? '-' : ''}\\dfrac{${Math.abs(nn)}}{${dd}}`, mach: `(${nn}/${dd})` }
}

/** Antiderivative of a polynomial (coefs[i] for x^i) as tex + machine, constant of integration omitted. */
function antiPoly(coefs: number[]): { tex: string; mach: string } {
  let t = ''
  const m: string[] = []
  for (let i = coefs.length - 1; i >= 0; i--) {
    const c = coefs[i]
    if (!c) continue
    const k = rat(c, i + 1)
    const sign = c < 0 ? '-' : '+'
    const abs = rat(Math.abs(c), i + 1)
    const body = `${abs.tex === '1' ? '' : abs.tex}x${i + 1 === 1 ? '' : `^{${i + 1}}`}`
    t += t ? ` ${sign} ${body}` : `${c < 0 ? '-' : ''}${body}`
    m.push(`${k.mach}*x^${i + 1}`)
  }
  return { tex: t || '0', mach: m.join('+') || '0' }
}

const deriv = (c: number[]) => c.slice(1).map((v, i) => v * (i + 1))
const evalPoly = (c: number[], x: number) => c.reduce((s, v, i) => s + v * x ** i, 0)

// ----------------------------------------------------------------------------------------------
// Limits
// ----------------------------------------------------------------------------------------------
T['Concept of a limit'] = (r, add) => {
  for (const a of [2, 3, 4, 5, -1, -3]) {
    numAns(add, r, `Find $\\displaystyle\\lim_{x\\to${a}}\\dfrac{x^2-${a * a}}{x-${a}}$.`, 2 * a, `Factor: $\\dfrac{(x-${a})(x+${a})}{x-${a}}=x+${a}$ for $x\\ne${a}$, so the limit is $${2 * a}$. The limit depends on the values *near* $${a}$, not at it.`, 'p2')
  }
  add({ q: 'In words, what does $\\displaystyle\\lim_{x\\to a}f(x)=L$ mean?', a: 'As $x$ gets arbitrarily close to $a$ (but not equal to $a$), $f(x)$ gets arbitrarily close to $L$.', chk: 'kw :: (close|approach|near|arbitrar) ; (l) ', x: 'The value of $f(a)$ itself is irrelevant to the limit; the function may not even be defined at $a$.', w: ['$f(a)=L$', '$f(x)$ equals $L$ for every $x$ near $a$', '$x$ equals $a$ and $f(x)$ equals $L$'], m: 'm1*' })
  add({ q: 'Does $\\displaystyle\\lim_{x\\to a}f(x)$ depend on the value of $f(a)$?', a: 'No — only on the values of $f$ near $a$.', chk: 'kw :: (no|not|doesn)', x: 'Example: $f(x)=\\dfrac{\\sin x}{x}$ is undefined at $0$ yet $\\lim_{x\\to0}f(x)=1$.', w: ['Yes, they must be equal', 'Yes, but only if $f$ is a polynomial', 'It depends on the sign of $a$'], m: 'c1*' })
  add({ q: 'Evaluate $\\displaystyle\\lim_{x\\to 3}(2x+1)$.', a: '$7$', chk: 'num val=7', x: 'For continuous functions such as polynomials, substitute: $2(3)+1=7$.', m: 'p1' })
}

T['Limit laws'] = (r, add) => {
  for (let i = 0; i < 5; i++) {
    const a = r.int(1, 4)
    const b = r.int(-3, 5)
    const c = r.int(-4, 6)
    const x0 = r.int(-2, 3)
    numAns(add, r, `Find $\\displaystyle\\lim_{x\\to${x0}}\\left(${polyTex([c, b, a])}\\right)$.`, a * x0 * x0 + b * x0 + c, `Polynomials are continuous, so substitute $x=${x0}$: $${a * x0 * x0 + b * x0 + c}$ (sum and constant-multiple laws).`, 'p1')
  }
  for (const [f, g] of [[3, 2], [4, -1], [-2, 5], [6, 3]] as Array<[number, number]>) {
    numAns(add, r, `If $\\lim_{x\\to a}f(x)=${f}$ and $\\lim_{x\\to a}g(x)=${g}$, find $\\lim_{x\\to a}\\left(2f(x)+3g(x)\\right)$.`, 2 * f + 3 * g, `Limits of sums and constant multiples: $2(${f})+3(${g})=${2 * f + 3 * g}$.`, 'p1')
    numAns(add, r, `If $\\lim_{x\\to a}f(x)=${f}$ and $\\lim_{x\\to a}g(x)=${g}$, find $\\lim_{x\\to a}f(x)g(x)$.`, f * g, `Product law: $(${f})(${g})=${f * g}$.`, 'p1')
  }
  add({ q: 'When can you use the quotient law $\\lim\\frac{f}{g}=\\frac{\\lim f}{\\lim g}$?', a: 'When both limits exist and $\\lim g\\ne0$.', chk: 'kw :: (denominator|g|lim g) ; (not zero|nonzero|non-zero|≠0|neq 0|ne 0|not 0)', x: 'If the denominator limit is $0$, the form may be indeterminate and needs factoring or L\'Hôpital.', w: ['Always', 'Only when $f$ and $g$ are polynomials', 'Only when $\\lim f=\\lim g$'], m: 'm1*' })
}

T['One-sided limits'] = (r, add) => {
  for (const [k, b] of [[1, 2], [2, -1], [3, 4]] as Array<[number, number]>) {
    numAns(add, r, `Let $f(x)=\\begin{cases}${k}x+${b}&x<1\\\\ x^2+${b + 3}&x\\ge1\\end{cases}$. Find $\\displaystyle\\lim_{x\\to1^-}f(x)$.`, k + b, `From the left use the first piece: $${k}(1)+${b}=${k + b}$.`, 'p1')
    numAns(add, r, `Let $f(x)=\\begin{cases}${k}x+${b}&x<1\\\\ x^2+${b + 3}&x\\ge1\\end{cases}$. Find $\\displaystyle\\lim_{x\\to1^+}f(x)$.`, 1 + b + 3, `From the right use the second piece: $1^2+${b + 3}=${b + 4}$.`, 'p1')
  }
  add({ q: 'Evaluate $\\displaystyle\\lim_{x\\to0^+}\\dfrac{|x|}{x}$ and $\\displaystyle\\lim_{x\\to0^-}\\dfrac{|x|}{x}$.', a: '$1$ from the right and $-1$ from the left', chk: 'kw :: 1 ; -1', x: 'For $x>0$, $|x|/x=1$; for $x<0$, $|x|/x=-1$. The two-sided limit does not exist.', w: ['$1$ from both sides', '$0$ from both sides', '$-1$ from the right and $1$ from the left'], m: 'p2*' })
  add({ q: 'What is $\\displaystyle\\lim_{x\\to0^+}\\dfrac1x$?', a: '$+\\infty$ (it grows without bound)', chk: 'kw :: (inf|∞|\\+inf|unbound|grows)', x: 'As $x\\to0^+$, $1/x$ gets arbitrarily large and positive. As $x\\to0^-$ it goes to $-\\infty$, so the two-sided limit does not exist.', w: ['$0$', '$1$', '$-\\infty$'], m: 'c1*' })
  add({ q: 'When does the two-sided limit $\\displaystyle\\lim_{x\\to a}f(x)$ exist?', a: 'When the left-hand and right-hand limits both exist and are equal.', chk: 'kw :: (left) ; (right) ; (equal|same)', x: 'Jump discontinuities have different one-sided limits, so the two-sided limit fails to exist.', w: ['When $f(a)$ is defined', 'When $f$ is increasing near $a$', 'When the left limit exists'], m: 'm1*' })
}

T['Continuity'] = (r, add) => {
  add({ q: 'State the three conditions for $f$ to be continuous at $x=a$.', a: '$f(a)$ is defined, $\\lim_{x\\to a}f(x)$ exists, and the limit equals $f(a)$.', chk: 'kw :: (defined|exist) ; (limit) ; (equal|=|same)', x: 'Equivalently $\\lim_{x\\to a}f(x)=f(a)$. Failure of any condition gives a discontinuity (removable, jump or infinite).', w: ['$f(a)$ is defined and $f$ is differentiable at $a$', '$f(a)=0$', 'The left limit exists'], m: 'm1*' })
  for (const [a, b] of [[2, 1], [3, -2], [4, 5]] as Array<[number, number]>) {
    const k = a * 2 + b - 4
    numAns(add, r, `Find $k$ so that $f(x)=\\begin{cases}${a}x${sgn(b)}&x<2\\\\ x^2+k&x\\ge2\\end{cases}$ is continuous at $x=2$.`, k, `Left limit $=${a}(2)${sgn(b)}=${a * 2 + b}$; right value $=4+k$. Set equal: $k=${k}$.`, 'p2')
  }
  add({ q: 'What kind of discontinuity does $f(x)=\\dfrac{x^2-1}{x-1}$ have at $x=1$?', a: 'Removable (a hole); the limit is $2$.', chk: 'kw :: removable|hole', x: '$\\dfrac{(x-1)(x+1)}{x-1}=x+1$ except at $x=1$; defining $f(1)=2$ removes the discontinuity.', w: ['Jump', 'Infinite (vertical asymptote)', 'It is continuous at $1$'], m: 'c2' })
  add({ q: 'State the Intermediate Value Theorem.', a: 'If $f$ is continuous on $[a,b]$ and $N$ is between $f(a)$ and $f(b)$, there is a $c\\in[a,b]$ with $f(c)=N$.', chk: 'kw :: (continuous) ; (between) ; (exist|there is|some|c)', x: 'It guarantees roots: if $f(a)<0<f(b)$ for continuous $f$, then $f$ has a zero in $(a,b)$.', w: ['Every continuous function has a maximum', 'If $f(a)=f(b)$ there is a point with $f\'(c)=0$', 'Every function is continuous on a closed interval'], m: 'm2' })
  add({ q: 'Are polynomial functions continuous everywhere?', a: 'Yes.', chk: 'kw :: yes', x: 'Polynomials are built from sums and products of continuous functions, so they are continuous on all of $\\mathbb R$.', w: ['No, they have jumps at integers', 'Only if their degree is even', 'Only on closed intervals'], m: 'm1' })
}

T['Standard trigonometric limits'] = (r, add) => {
  add({ q: 'State $\\displaystyle\\lim_{x\\to0}\\dfrac{\\sin x}{x}$.', a: '$1$', chk: 'num val=1', x: 'This is the fundamental trigonometric limit (with $x$ in radians). It underlies $\\frac{d}{dx}\\sin x=\\cos x$.', w: ['$0$', '$\\infty$', 'It does not exist'], m: 'm1*' })
  add({ q: 'State $\\displaystyle\\lim_{x\\to0}\\dfrac{1-\\cos x}{x^2}$.', a: '$\\dfrac12$', chk: 'num val=0.5', alt: ['1/2'], x: '$1-\\cos x\\approx\\tfrac{x^2}{2}$ for small $x$.', w: ['$1$', '$0$', '$2$'], m: 'm2*' })
  for (const [a, b] of [[3, 1], [5, 2], [2, 7], [4, 3], [6, 5]] as Array<[number, number]>) {
    numAns(add, r, `Find $\\displaystyle\\lim_{x\\to0}\\dfrac{\\sin ${a}x}{${b}x}$.`, a / b, `Write $\\dfrac{\\sin ${a}x}{${b}x}=\\dfrac{${a}}{${b}}\\cdot\\dfrac{\\sin ${a}x}{${a}x}\\to\\dfrac{${a}}{${b}}\\cdot1=${fx(a / b, 4)}$.`, 'p2', { tol: '0.1%' })
  }
  for (const [a, b] of [[2, 1], [5, 3], [3, 4]] as Array<[number, number]>) {
    numAns(add, r, `Find $\\displaystyle\\lim_{x\\to0}\\dfrac{\\tan ${a}x}{${b}x}$.`, a / b, `$\\tan ${a}x=\\dfrac{\\sin ${a}x}{\\cos ${a}x}$ and $\\cos0=1$, so the limit is $\\dfrac{${a}}{${b}}$.`, 'p2', { tol: '0.1%' })
  }
  add({ q: 'Why must $x$ be in radians for $\\lim_{x\\to0}\\frac{\\sin x}{x}=1$?', a: 'In degrees the limit is $\\pi/180$; only radians make the small-angle approximation $\\sin x\\approx x$ hold.', chk: 'kw :: (radian) ; (small|approx|pi|180)', x: 'The arc-length definition of a radian gives $\\sin x\\approx x$ for small $x$.', w: ['It works equally well in degrees', 'Radians make $\\cos x$ equal $1$', 'Because $\\sin x$ is only defined in radians for $x>0$'], m: 'c2' })
}

T['Limits at infinity'] = (r, add) => {
  for (const [a, b, c, d] of [[3, 1, 1, -2], [5, 2, 2, 1], [4, -1, 8, 3], [7, 0, 1, 5], [2, 3, 6, -4]] as Array<[number, number, number, number]>) {
    numAns(add, r, `Find $\\displaystyle\\lim_{x\\to\\infty}\\dfrac{${a}x^2${sgn(b)}}{${c}x^2${sgn(d)}}$.`, a / c, `Divide numerator and denominator by $x^2$: the lower-order terms vanish, leaving $\\dfrac{${a}}{${c}}=${fx(a / c, 4)}$.`, 'p2', { tol: '0.1%' })
  }
  numAns(add, r, 'Find $\\displaystyle\\lim_{x\\to\\infty}\\dfrac{x}{x^2+1}$.', 0, 'The denominator grows faster than the numerator (higher degree), so the limit is $0$.', 'p1')
  add({ q: 'Find $\\displaystyle\\lim_{x\\to\\infty}\\dfrac{x^3+1}{x^2+5}$ (state whether finite).', a: '$\\infty$ (the numerator has a higher degree)', chk: 'kw :: (inf|∞|diverg|no limit|unbound)', x: 'When $\\deg(\\text{top})>\\deg(\\text{bottom})$ the quotient grows without bound.', w: ['$1$', '$0$', '$5$'], m: 'p2' })
  add({ q: 'State the rule for rational functions: limit as $x\\to\\infty$ when degrees of numerator and denominator are equal.', a: 'The ratio of the leading coefficients.', chk: 'kw :: (ratio|quotient|divid) ; (leading) ; (coefficient)', x: 'Smaller degree in the numerator: limit $0$. Larger: $\\pm\\infty$.', w: ['Always $1$', 'Always $0$', 'The ratio of the constant terms'], m: 'm1*' })
  numAns(add, r, 'Find $\\displaystyle\\lim_{x\\to\\infty}e^{-x}$.', 0, '$e^{-x}=1/e^x\\to0$ as $x\\to\\infty$.', 'p1')
}

T['Indeterminate forms'] = (r, add) => {
  add({ q: 'List the standard indeterminate forms.', a: '$\\dfrac00,\\ \\dfrac\\infty\\infty,\\ 0\\cdot\\infty,\\ \\infty-\\infty,\\ 1^\\infty,\\ 0^0,\\ \\infty^0$', chk: 'kw :: (0/0|0 over 0|zero over zero) ; (inf)', x: 'An indeterminate form does not tell you the limit: it might be any value (or not exist) and needs further work.', w: ['$\\dfrac10$ and $\\dfrac{1}{\\infty}$', '$0+\\infty$ and $\\infty+\\infty$', '$1\\cdot\\infty$ and $2^\\infty$'], m: 'm1*' })
  for (const a of [2, 3, 4, 5, 6]) {
    numAns(add, r, `Evaluate $\\displaystyle\\lim_{x\\to${a}}\\dfrac{x^2-${a + 2}x+${2 * a}}{x-${a}}$.`, a - 2, `At $x=${a}$ this is $\\frac00$. Factor: $x^2-${a + 2}x+${2 * a}=(x-${a})(x-2)$, so the quotient is $x-2\\to${a - 2}$.`, 'p2')
  }
  for (const [a, v] of [[4, 0.25], [9, 1 / 6], [16, 0.125]] as Array<[number, number]>) {
    numAns(add, r, `Evaluate $\\displaystyle\\lim_{x\\to${a}}\\dfrac{\\sqrt{x}-${Math.sqrt(a)}}{x-${a}}$.`, v, `Multiply by the conjugate: $\\dfrac{(\\sqrt x-${Math.sqrt(a)})(\\sqrt x+${Math.sqrt(a)})}{(x-${a})(\\sqrt x+${Math.sqrt(a)})}=\\dfrac{1}{\\sqrt x+${Math.sqrt(a)}}\\to\\dfrac1{${2 * Math.sqrt(a)}}$.`, 'p3', { tol: '0.1%' })
  }
  add({ q: 'Is $\\dfrac{1}{0}$ (as a limit form) indeterminate?', a: 'No — it signals an infinite limit ($\\pm\\infty$) or non-existence.', chk: 'kw :: (no|not)', x: 'Indeterminate forms (like $0/0$) can have any limit; $\\frac{c}{0}$ with $c\\ne0$ diverges.', w: ['Yes, it equals $0$', 'Yes, it equals $1$', 'Yes, it equals $\\infty-\\infty$'], m: 'c2' })
}

T["Basic L'Hôpital's rule"] = (r, add) => {
  add({ q: "State L'Hôpital's rule.", a: '$\\displaystyle\\lim\\frac{f}{g}=\\lim\\frac{f\'}{g\'}$ when $\\frac f g$ is $\\frac00$ or $\\frac\\infty\\infty$ and the right limit exists.', chk: "kw :: (derivative|f'|differentiate) ; (0/0|infin|indeterminate|zero)", x: 'Differentiate numerator and denominator *separately* (not the quotient rule). You may need to apply it more than once.', w: ["$\\lim\\frac fg=\\lim\\left(\\frac fg\\right)'$ always", "It applies to any limit of a quotient", "$\\lim\\frac fg=\\frac{\\lim f'}{\\lim g}$"], m: 'm1*' })
  for (const [k, a] of [[1, 1], [2, 1], [3, 1], [1, 2], [5, 2]] as Array<[number, number]>) {
    numAns(add, r, `Use L'Hôpital's rule: $\\displaystyle\\lim_{x\\to0}\\dfrac{e^{${k}x}-1}{${a}x}$.`, k / a, `$\\frac00$, so differentiate: $\\dfrac{${k}e^{${k}x}}{${a}}\\to\\dfrac{${k}}{${a}}=${fx(k / a, 4)}$.`, 'p2', { tol: '0.1%' })
  }
  for (const [a, b] of [[3, 5], [2, 7], [4, 9]] as Array<[number, number]>) {
    numAns(add, r, `Use L'Hôpital's rule: $\\displaystyle\\lim_{x\\to0}\\dfrac{\\sin ${a}x}{\\sin ${b}x}$.`, a / b, `$\\frac00$; differentiate: $\\dfrac{${a}\\cos${a}x}{${b}\\cos${b}x}\\to\\dfrac{${a}}{${b}}$.`, 'p2', { tol: '0.1%' })
  }
  numAns(add, r, "Use L'Hôpital's rule: $\\displaystyle\\lim_{x\\to\\infty}\\dfrac{\\ln x}{x}$.", 0, '$\\frac\\infty\\infty$; differentiate: $\\dfrac{1/x}{1}=\\dfrac1x\\to0$. Logarithms grow more slowly than any positive power.', 'p2*')
  numAns(add, r, "Use L'Hôpital's rule: $\\displaystyle\\lim_{x\\to0}\\dfrac{1-\\cos x}{x^2}$.", 0.5, '$\\frac00$; one step gives $\\frac{\\sin x}{2x}$, still $\\frac00$; a second step gives $\\frac{\\cos x}{2}\\to\\frac12$.', 'p3', { tol: '0.1%' })
}

// ----------------------------------------------------------------------------------------------
// Differential calculus
// ----------------------------------------------------------------------------------------------
T['Definition of a derivative'] = (r, add) => {
  add({ q: 'Write the limit definition of $f\'(x)$.', a: "$f'(x)=\\displaystyle\\lim_{h\\to0}\\dfrac{f(x+h)-f(x)}{h}$", chk: 'kw :: (f\\(x\\+h\\)|x\\+h|x+h) ; (f\\(x\\)|f(x)) ; (h|limit)', x: 'It is the slope of the tangent line, obtained as the limit of secant slopes. An equivalent form is $\\lim_{x\\to a}\\frac{f(x)-f(a)}{x-a}$.', w: ["$f'(x)=\\dfrac{f(x+h)-f(x)}{h}$ (no limit)", "$f'(x)=\\displaystyle\\lim_{h\\to0}\\dfrac{f(x+h)+f(x)}{h}$", "$f'(x)=\\displaystyle\\lim_{h\\to\\infty}\\dfrac{f(x+h)-f(x)}{h}$"], m: 'm1*' })
  for (const a of [1, 2, 3, 4]) {
    numAns(add, r, `Use the definition to find the derivative of $f(x)=x^2$ at $x=${a}$.`, 2 * a, `$\\dfrac{(${a}+h)^2-${a * a}}{h}=\\dfrac{${2 * a}h+h^2}{h}=${2 * a}+h\\to${2 * a}$.`, 'p2')
  }
  for (const k of [2, 3, 5]) {
    numAns(add, r, `Use the definition to find the derivative of $f(x)=${k}x+1$ at any point.`, k, `$\\dfrac{${k}(x+h)+1-(${k}x+1)}{h}=${k}$. The derivative of a straight line is its gradient.`, 'p1')
  }
  add({ q: 'Geometrically, what does the derivative $f\'(a)$ represent?', a: 'The slope (gradient) of the tangent line to $y=f(x)$ at $x=a$ — the instantaneous rate of change.', chk: 'kw :: (slope|gradient) ; (tangent) ', x: 'Physically: if $f$ is position, $f\'$ is velocity.', w: ['The area under the curve at $a$', 'The value $f(a)$', 'The average rate of change over $[0,a]$'], m: 'm1*' })
}

T['Derivatives of powers'] = (r, add) => {
  for (const n of [2, 3, 4, 5, 6, 7, 10]) {
    expr(add, `Differentiate $x^{${n}}$ with respect to $x$.`, `${n}x^{${n - 1}}`, `${n}*x^${n - 1}`, `Power rule: $\\dfrac{d}{dx}x^n=nx^{n-1}$, so $${n}x^{${n - 1}}$.`, 'p1')
  }
  for (const n of [-1, -2, -3, -5]) {
    expr(add, `Differentiate $x^{${n}}$.`, `${n}x^{${n - 1}}`, `${n}*x^(${n - 1})`, `The power rule holds for negative exponents: $${n}x^{${n - 1}}$.`, 'p1')
  }
  add({ q: 'Differentiate $\\sqrt{x}$.', a: '$\\dfrac{1}{2\\sqrt{x}}$', chk: 'expr :: 1/(2*sqrt(x))', x: '$\\sqrt x=x^{1/2}$, so the derivative is $\\tfrac12x^{-1/2}=\\dfrac1{2\\sqrt x}$.', m: 'p1*' })
  add({ q: 'Differentiate $\\dfrac1x$.', a: '$-\\dfrac1{x^2}$', chk: 'expr :: -1/x^2', x: '$\\frac1x=x^{-1}$, so the derivative is $-x^{-2}=-\\dfrac1{x^2}$.', m: 'p1*' })
  add({ q: 'Differentiate $\\sqrt[3]{x}$.', a: '$\\dfrac{1}{3x^{2/3}}$', chk: 'expr :: 1/(3*x^(2/3))', x: '$x^{1/3}\\to\\tfrac13x^{-2/3}$.', m: 'p2' })
  add({ q: 'What is the derivative of a constant $c$?', a: '$0$', chk: 'num val=0', x: 'A constant function has zero slope everywhere.', w: ['$c$', '$1$', '$cx$'], m: 'm1' })
}

T['Polynomial derivatives'] = (r, add) => {
  for (let i = 0; i < 8; i++) {
    const deg = r.int(2, 4)
    const c = Array.from({ length: deg + 1 }, (_, k) => (k === deg ? r.int(1, 5) : r.int(-6, 6)))
    const d = deriv(c)
    expr(add, `Differentiate $y=${polyTex(c)}$.`, polyTex(d), polyMachine(d), `Apply the power rule term by term: $${polyTex(d)}$.`, 'p1')
  }
  for (const [c, x] of [[[1, -3, 2], 2], [[0, 1, 0, -1], 3], [[5, 0, 1], -2]] as Array<[number[], number]>) {
    numAns(add, r, `If $f(x)=${polyTex(c)}$, find $f'(${x})$.`, evalPoly(deriv(c), x), `$f'(x)=${polyTex(deriv(c))}$, so $f'(${x})=${evalPoly(deriv(c), x)}$.`, 'p1')
  }
  add({ q: "State the sum and constant-multiple rules for derivatives.", a: "$(af+bg)'=af'+bg'$", chk: "expr :: a*f'+b*g'", x: 'Differentiation is linear: differentiate term by term and pull out constants.', w: ["$(fg)'=f'g'$", "$(af)'=af$", "$(f+g)'=f'g'$"], m: 'm1' })
}

T['Trigonometric derivatives'] = (r, add) => {
  for (const [f, d, m] of [['\\sin x', '\\cos x', 'cos(x)'], ['\\cos x', '-\\sin x', '-sin(x)'], ['\\tan x', '\\sec^2 x', '1/cos(x)^2'], ['\\sec x', '\\sec x\\tan x', 'sin(x)/cos(x)^2'], ['\\cot x', '-\\csc^2 x', '-1/sin(x)^2'], ['\\csc x', '-\\csc x\\cot x', '-cos(x)/sin(x)^2']] as Array<[string, string, string]>) {
    expr(add, `Differentiate $${f}$.`, d, m, `Standard result: $\\dfrac{d}{dx}${f}=${d}$.`, f === '\\sin x' || f === '\\cos x' ? 'm1*' : 'm2')
  }
  for (const k of [2, 3, 5]) {
    expr(add, `Differentiate $\\sin ${k}x$.`, `${k}\\cos ${k}x`, `${k}*cos(${k}*x)`, `Chain rule: $${k}\\cos${k}x$.`, 'p2')
    expr(add, `Differentiate $\\cos ${k}x$.`, `-${k}\\sin ${k}x`, `-${k}*sin(${k}*x)`, `Chain rule: $-${k}\\sin${k}x$.`, 'p2')
  }
  for (const a of [3, 4, 7]) expr(add, `Differentiate $${a}\\sin x-2\\cos x$.`, `${a}\\cos x+2\\sin x`, `${a}*cos(x)+2*sin(x)`, `Term by term: $${a}\\cos x+2\\sin x$.`, 'p1')
  add({ q: 'Why are the derivative formulas for $\\sin x$ and $\\cos x$ only valid when $x$ is in radians?', a: 'The limit $\\sin h/h\\to1$ holds only in radians; in degrees a factor of $\\pi/180$ appears.', chk: 'kw :: (radian) ; (limit|sin h|h|small|pi|180)', x: 'In degrees $\\frac{d}{dx}\\sin x^\\circ=\\frac{\\pi}{180}\\cos x^\\circ$.', w: ['They are valid in any angle unit', 'Because $\\sin$ is defined only in radians', 'Degrees give the derivative $-\\cos x$'], m: 'c2' })
}

T['Exponential and logarithmic derivatives'] = (r, add) => {
  expr(add, 'Differentiate $e^x$.', 'e^x', 'e^x', 'The exponential function is its own derivative.', 'm1*')
  expr(add, 'Differentiate $\\ln x$.', '\\dfrac1x', '1/x', '$\\dfrac{d}{dx}\\ln x=\\dfrac1x$ for $x>0$.', 'm1*')
  for (const k of [2, 3, -1, 5]) {
    expr(add, `Differentiate $e^{${k}x}$.`, `${k}e^{${k}x}`, `${k}*e^(${k}*x)`, `Chain rule: $${k}e^{${k}x}$.`, 'p1')
  }
  for (const a of [2, 3, 10]) {
    expr(add, `Differentiate $${a}^x$.`, `${a}^x\\ln ${a}`, `${a}^x*ln(${a})`, `$\\dfrac{d}{dx}a^x=a^x\\ln a$ (here $a=${a}$).`, 'p2*')
  }
  for (const k of [2, 3, 5]) {
    expr(add, `Differentiate $\\ln ${k}x$.`, '\\dfrac1x', '1/x', `$\\ln ${k}x=\\ln${k}+\\ln x$, so the derivative is $\\dfrac1x$, not $\\dfrac1{${k}x}$.`, 'p2')
  }
  for (const a of [1, 2, 3]) {
    expr(add, `Differentiate $\\ln(x^2+${a})$.`, `\\dfrac{2x}{x^2+${a}}`, `2*x/(x^2+${a})`, `Chain rule: $\\dfrac{1}{x^2+${a}}\\cdot2x$.`, 'p2')
  }
  add({ q: 'Differentiate $e^{x^2}$.', a: '$2xe^{x^2}$', chk: 'expr :: 2*x*e^(x^2)', x: 'Chain rule: the outer derivative $e^{u}$ times the inner derivative $2x$.', m: 'p2*' })
}

T['Product rule'] = (r, add) => {
  add({ q: 'State the product rule.', a: "$(fg)'=f'g+fg'$", chk: "expr :: f'*g+f*g'", x: 'Derivative of the first times the second, plus the first times the derivative of the second.', w: ["$(fg)'=f'g'$", "$(fg)'=f'g-fg'$", "$(fg)'=fg'$"], m: 'm1*' })
  for (const n of [1, 2, 3, 4]) {
    expr(add, `Differentiate $x^{${n}}e^x$.`, `e^x(x^{${n}}+${n}x^{${n - 1}})`, `e^x*(x^${n}+${n}*x^${n - 1})`, `$(x^{${n}})'e^x+x^{${n}}(e^x)'=${n}x^{${n - 1}}e^x+x^{${n}}e^x$.`, 'p2')
    expr(add, `Differentiate $x^{${n}}\\sin x$.`, `${n}x^{${n - 1}}\\sin x+x^{${n}}\\cos x`, `${n}*x^${n - 1}*sin(x)+x^${n}*cos(x)`, `Product rule with $f=x^{${n}}$, $g=\\sin x$.`, 'p2')
  }
  for (const n of [2, 3, 4]) {
    expr(add, `Differentiate $x^{${n}}\\ln x$.`, `${n}x^{${n - 1}}\\ln x+x^{${n - 1}}`, `${n}*x^${n - 1}*ln(x)+x^${n - 1}`, `$(x^{${n}})'\\ln x+x^{${n}}\\cdot\\frac1x=${n}x^{${n - 1}}\\ln x+x^{${n - 1}}$.`, 'p2')
  }
  expr(add, 'Differentiate $\\sin x\\cos x$.', '\\cos^2 x-\\sin^2 x', 'cos(x)^2-sin(x)^2', '$\\cos x\\cdot\\cos x+\\sin x\\cdot(-\\sin x)=\\cos^2x-\\sin^2x=\\cos2x$.', 'p2*')
  expr(add, 'Differentiate $(x^2+1)(x^3-x)$.', '5x^4-1', '5*x^4-1', 'Product rule: $2x(x^3-x)+(x^2+1)(3x^2-1)=2x^4-2x^2+3x^4+2x^2-1=5x^4-1$. Check by expanding first: $(x^2+1)(x^3-x)=x^5-x$, whose derivative is $5x^4-1$.', 'p3')
}

T['Quotient rule'] = (r, add) => {
  add({ q: 'State the quotient rule.', a: "$\\left(\\dfrac fg\\right)'=\\dfrac{f'g-fg'}{g^2}$", chk: "expr :: (f'*g-f*g')/g^2", x: 'Low d-high minus high d-low, over low squared (note the order in the numerator).', w: ["$\\left(\\dfrac fg\\right)'=\\dfrac{f'}{g'}$", "$\\left(\\dfrac fg\\right)'=\\dfrac{fg'-f'g}{g^2}$", "$\\left(\\dfrac fg\\right)'=\\dfrac{f'g+fg'}{g^2}$"], m: 'm1*' })
  for (const [a, b] of [[1, 2], [2, 3], [3, 1], [1, 5]] as Array<[number, number]>) {
    expr(add, `Differentiate $\\dfrac{x+${a}}{x-${b}}$.`, `\\dfrac{-${a + b}}{(x-${b})^2}`, `-${a + b}/(x-${b})^2`, `$\\dfrac{1(x-${b})-(x+${a})(1)}{(x-${b})^2}=\\dfrac{-${a + b}}{(x-${b})^2}$.`, 'p2')
  }
  expr(add, 'Differentiate $\\dfrac{\\sin x}{x}$.', '\\dfrac{x\\cos x-\\sin x}{x^2}', '(x*cos(x)-sin(x))/x^2', '$\\dfrac{\\cos x\\cdot x-\\sin x\\cdot1}{x^2}$.', 'p2')
  expr(add, 'Differentiate $\\dfrac{e^x}{x}$.', '\\dfrac{e^x(x-1)}{x^2}', 'e^x*(x-1)/x^2', '$\\dfrac{e^xx-e^x}{x^2}=\\dfrac{e^x(x-1)}{x^2}$.', 'p2')
  expr(add, 'Differentiate $\\dfrac{x^2}{x+1}$.', '\\dfrac{x^2+2x}{(x+1)^2}', '(x^2+2*x)/(x+1)^2', '$\\dfrac{2x(x+1)-x^2}{(x+1)^2}=\\dfrac{x^2+2x}{(x+1)^2}$.', 'p3')
  expr(add, 'Differentiate $\\tan x$ using the quotient rule on $\\sin x/\\cos x$.', '\\sec^2 x', '1/cos(x)^2', '$\\dfrac{\\cos^2x+\\sin^2x}{\\cos^2x}=\\dfrac1{\\cos^2x}=\\sec^2x$.', 'p3*')
}

T['Chain rule'] = (r, add) => {
  add({ q: 'State the chain rule.', a: "$\\dfrac{d}{dx}f(g(x))=f'(g(x))\\,g'(x)$", chk: "kw :: (outer|f'|derivative of the outer) ; (inner|g'|derivative of the inner|times)", alt: ['\\dfrac{dy}{dx}=\\dfrac{dy}{du}\\cdot\\dfrac{du}{dx}'], x: 'Differentiate the outer function (leaving the inner alone), then multiply by the derivative of the inner function.', w: ["$\\dfrac{d}{dx}f(g(x))=f'(x)g'(x)$", "$\\dfrac{d}{dx}f(g(x))=f'(g(x))+g'(x)$", "$\\dfrac{d}{dx}f(g(x))=f(g'(x))$"], m: 'm1*' })
  for (const [a, b, n] of [[2, 1, 3], [3, -2, 4], [5, 1, 2], [1, 4, 5]] as Array<[number, number, number]>) {
    expr(add, `Differentiate $(${a === 1 ? '' : a}x${sgn(b)})^{${n}}$.`, `${n * a}(${a === 1 ? '' : a}x${sgn(b)})^{${n - 1}}`, `${n * a}*(${a}*x+(${b}))^${n - 1}`, `Outer: $${n}u^{${n - 1}}$, inner derivative $${a}$: $${n * a}(${a === 1 ? '' : a}x${sgn(b)})^{${n - 1}}$.`, 'p2')
  }
  for (const [a, b] of [[2, 1], [3, 4], [5, 2]] as Array<[number, number]>) {
    expr(add, `Differentiate $\\sqrt{${a}x+${b}}$.`, `\\dfrac{${a}}{2\\sqrt{${a}x+${b}}}`, `${a}/(2*sqrt(${a}*x+${b}))`, `$\\tfrac12(${a}x+${b})^{-1/2}\\cdot${a}$.`, 'p2')
  }
  for (const a of [2, 3]) {
    expr(add, `Differentiate $\\sin(x^${a})$.`, `${a}x^{${a - 1}}\\cos(x^${a})`, `${a}*x^${a - 1}*cos(x^${a})`, `Outer $\\cos(u)$ times inner derivative $${a}x^{${a - 1}}$.`, 'p2')
    expr(add, `Differentiate $\\sin^${a}x$.`, `${a}\\sin^{${a - 1}}x\\cos x`, `${a}*sin(x)^${a - 1}*cos(x)`, `Outer $${a}u^{${a - 1}}$ with $u=\\sin x$, inner derivative $\\cos x$.`, 'p2')
  }
  expr(add, 'Differentiate $\\ln(\\sin x)$.', '\\cot x', 'cos(x)/sin(x)', '$\\dfrac{1}{\\sin x}\\cdot\\cos x=\\cot x$.', 'p2*')
  expr(add, 'Differentiate $e^{\\sin x}$.', 'e^{\\sin x}\\cos x', 'e^(sin(x))*cos(x)', 'Outer derivative $e^u$, inner $\\cos x$.', 'p2')
}

T['Implicit differentiation'] = (r, add) => {
  add({ q: 'Find $\\dfrac{dy}{dx}$ for $x^2+y^2=25$.', a: '$\\dfrac{dy}{dx}=-\\dfrac xy$', chk: 'expr :: -x/y', x: 'Differentiate both sides w.r.t. $x$: $2x+2y\\dfrac{dy}{dx}=0\\Rightarrow\\dfrac{dy}{dx}=-\\dfrac xy$.', w: ['$\\dfrac{dy}{dx}=\\dfrac xy$', '$\\dfrac{dy}{dx}=-\\dfrac yx$', '$\\dfrac{dy}{dx}=-2x$'], m: 'p2*' })
  add({ q: 'Find $\\dfrac{dy}{dx}$ for $xy=1$.', a: '$\\dfrac{dy}{dx}=-\\dfrac yx$', chk: 'expr :: -y/x', x: 'Product rule: $y+x\\dfrac{dy}{dx}=0\\Rightarrow\\dfrac{dy}{dx}=-\\dfrac yx$.', m: 'p2' })
  for (const a of [2, 3, 4]) {
    add({ q: `Find $\\dfrac{dy}{dx}$ for $y^2=${4 * a}x$.`, a: tex(`\\dfrac{dy}{dx}=\\dfrac{${2 * a}}{y}`), chk: `expr :: ${2 * a}/y`, x: `$2y\\dfrac{dy}{dx}=${4 * a}\\Rightarrow\\dfrac{dy}{dx}=\\dfrac{${2 * a}}{y}$.`, m: 'p2' })
  }
  add({ q: 'Find $\\dfrac{dy}{dx}$ for $x^3+y^3=6xy$.', a: '$\\dfrac{dy}{dx}=\\dfrac{2y-x^2}{y^2-2x}$', chk: 'expr :: (2*y-x^2)/(y^2-2*x)', x: '$3x^2+3y^2y\'=6y+6xy\'$, so $y\'(3y^2-6x)=6y-3x^2$, giving $\\dfrac{2y-x^2}{y^2-2x}$.', m: 'p3' })
  numAns(add, r, 'On $x^2+y^2=25$, find the slope of the tangent at $(3,4)$.', -0.75, '$\\dfrac{dy}{dx}=-\\dfrac xy=-\\dfrac34$.', 'p2', { tol: '0.1%' })
  add({ q: 'When is implicit differentiation needed?', a: 'When $y$ is not given explicitly as a function of $x$ (or is hard to solve for).', chk: 'kw :: (not|cannot|hard|difficult|implicit|isolat|solve|explicit)', x: 'Treat $y$ as a function of $x$ and use the chain rule on every $y$-term: $\\dfrac{d}{dx}y^n=ny^{n-1}\\dfrac{dy}{dx}$.', w: ['Only when the equation has a circle', 'Whenever $y$ appears in the equation', 'When the function is a polynomial'], m: 'c1' })
}

T['Higher derivatives'] = (r, add) => {
  for (let i = 0; i < 5; i++) {
    const deg = r.int(3, 5)
    const c = Array.from({ length: deg + 1 }, (_, k) => (k === deg ? r.int(1, 3) : r.int(-5, 5)))
    const d2 = deriv(deriv(c))
    expr(add, `Find $f''(x)$ for $f(x)=${polyTex(c)}$.`, polyTex(d2), polyMachine(d2), `Differentiate twice: $f'(x)=${polyTex(deriv(c))}$ and $f''(x)=${polyTex(d2)}$.`, 'p1')
  }
  for (const [c, x] of [[[0, 0, 0, 1], 2], [[1, 2, 3, 4], 1], [[0, 0, 1, 0, 1], 3]] as Array<[number[], number]>) {
    numAns(add, r, `Find $f''(${x})$ for $f(x)=${polyTex(c)}$.`, evalPoly(deriv(deriv(c)), x), `$f''(x)=${polyTex(deriv(deriv(c)))}$; at $x=${x}$ this is $${evalPoly(deriv(deriv(c)), x)}$.`, 'p1')
  }
  expr(add, 'Find $\\dfrac{d^2}{dx^2}\\sin x$.', '-\\sin x', '-sin(x)', '$\\sin x\\to\\cos x\\to-\\sin x$. The derivatives of $\\sin$ cycle with period 4.', 'p1*')
  expr(add, 'Find the 4th derivative of $\\sin x$.', '\\sin x', 'sin(x)', 'The cycle $\\sin\\to\\cos\\to-\\sin\\to-\\cos\\to\\sin$ returns after four steps.', 'p2')
  expr(add, "Find $\\dfrac{d^n}{dx^n}e^{2x}$.", '2^ne^{2x}', '2^n*e^(2*x)', 'Each derivative multiplies by $2$.', 'p2')
  add({ q: 'If $s(t)$ is position, what do $s\'(t)$ and $s\'\'(t)$ represent?', a: 'Velocity and acceleration.', chk: 'kw :: velocity ; acceleration', x: '$v=\\dfrac{ds}{dt}$ and $a=\\dfrac{dv}{dt}=\\dfrac{d^2s}{dt^2}$.', w: ['Acceleration and jerk', 'Speed and distance', 'Displacement and velocity'], m: 'm1*' })
}

T['Tangents and normals'] = (r, add) => {
  for (const a of [1, 2, 3, -1, -2]) {
    expr(add, `Find the tangent line to $y=x^2$ at $x=${a}$ in the form $y=mx+c$.`, `y=${polyTex([-a * a, 2 * a])}`, `${2 * a}*x-${a * a}`, `Slope $=2a=${2 * a}$; passes through $(${a},${a * a})$: $y-${a * a}=${2 * a}(x${sgn(-a)})$, i.e. $y=${polyTex([-a * a, 2 * a])}$.`, 'p2')
  }
  for (const a of [1, 2, 4]) {
    numAns(add, r, `Find the gradient of the normal to $y=x^2$ at $x=${a}$.`, -1 / (2 * a), `Tangent gradient $=${2 * a}$; the normal's gradient is the negative reciprocal: $-\\dfrac1{${2 * a}}=${fx(-1 / (2 * a), 4)}$.`, 'p2', { tol: '0.1%' })
  }
  for (const [c, x] of [[[0, 0, 0, 1], 2], [[1, -2, 1], 3]] as Array<[number[], number]>) {
    numAns(add, r, `Find the gradient of the tangent to $y=${polyTex(c)}$ at $x=${x}$.`, evalPoly(deriv(c), x), `$y'=${polyTex(deriv(c))}$; at $x=${x}$: $${evalPoly(deriv(c), x)}$.`, 'p1')
  }
  add({ q: 'How are the gradients of a tangent and a normal at the same point related?', a: 'They are negative reciprocals: $m_nm_t=-1$.', chk: 'kw :: (negative|opposite) ; (reciprocal|-1|product)', x: 'The normal is perpendicular to the tangent.', w: ['They are equal', 'They are opposites: $m_n=-m_t$', 'They are reciprocals: $m_nm_t=1$'], m: 'm1*' })
  add({ q: 'At which point on $y=x^2-4x+5$ is the tangent horizontal?', a: '$(2,\\ 1)$', chk: 'tuple :: (2, 1)', x: '$y\'=2x-4=0\\Rightarrow x=2$, $y=4-8+5=1$.', m: 'p2' })
}

T['Critical points'] = (r, add) => {
  add({ q: 'Define a critical point of $f$.', a: 'A point in the domain where $f\'(x)=0$ or $f\'(x)$ does not exist.', chk: "kw :: (f'|derivative) ; (0|zero|undefined|not exist|does not exist)", x: 'Local maxima and minima occur only at critical points (or endpoints).', w: ["A point where $f(x)=0$", "A point where $f''(x)=0$", 'Any point on the graph'], m: 'm1*' })
  for (const [a, b] of [[1, 2], [2, 3], [-1, 4], [3, 1], [-2, 5]] as Array<[number, number]>) {
    const c = [b, -2 * a, 1]
    numAns(add, r, `Find the $x$-coordinate of the critical point of $f(x)=${polyTex(c)}$.`, a, `$f'(x)=2x${sgn(-2 * a)}=0\\Rightarrow x=${a}$.`, 'p1')
  }
  for (const k of [3, 12, 27, 48]) {
    const s = Math.sqrt(k / 3)
    add({ q: `Find all critical points of $f(x)=x^3-${k}x$.`, a: tex(`x=${fx(s)},\\ x=${fx(-s)}`), chk: `list :: ${fx(s)}, ${fx(-s)}`, x: `$f'(x)=3x^2-${k}=0\\Rightarrow x^2=${k / 3}$, so $x=\\pm${fx(s)}$.`, m: 'p2' })
  }
  add({ q: 'Does a critical point always give a local maximum or minimum?', a: 'No — e.g. $f(x)=x^3$ has $f\'(0)=0$ but no extremum there (an inflection point).', chk: 'kw :: (no|not)', x: 'You must still test the sign of $f\'$ on both sides, or use the second derivative.', w: ['Yes, always a maximum', 'Yes, always a minimum', 'Yes, either a maximum or a minimum'], m: 'c2*' })
}

T['Increasing and decreasing functions'] = (r, add) => {
  for (const [a, b] of [[1, 3], [2, 1], [-1, 5], [3, 0]] as Array<[number, number]>) {
    add({ q: `For $f(x)=x^2${sgn(-2 * a)}x${sgn(b)}$, on which interval is $f$ increasing?`, a: tex(`x>${a}`), chk: `expr :: x>${a}`, x: `$f'(x)=2x${sgn(-2 * a)}>0\\iff x>${a}$.`, m: 'p2' })
    add({ q: `For $f(x)=x^2${sgn(-2 * a)}x${sgn(b)}$, on which interval is $f$ decreasing?`, a: tex(`x<${a}`), chk: `expr :: x<${a}`, x: `$f'(x)<0\\iff x<${a}$.`, m: 'p2' })
  }
  add({ q: 'What does $f\'(x)>0$ on an interval tell you about $f$?', a: '$f$ is increasing on that interval.', chk: 'kw :: increas', x: 'Positive slope means the function rises as $x$ increases. $f\'<0$ means decreasing.', w: ['$f$ is decreasing', '$f$ is constant', '$f$ is concave up'], m: 'm1*' })
  add({ q: 'Find where $f(x)=x^3-3x$ is decreasing.', a: '$-1<x<1$', chk: 'expr :: -1<x<1', x: "$f'(x)=3x^2-3=3(x-1)(x+1)<0$ for $-1<x<1$.", m: 'p2' })
  add({ q: 'Is $f(x)=e^x$ increasing or decreasing?', a: 'Increasing everywhere (since $e^x>0$).', chk: 'kw :: increas', x: "$f'(x)=e^x>0$ for all $x$.", w: ['Decreasing everywhere', 'Increasing only for $x>0$', 'Neither'], m: 'p1' })
}

T['Maxima and minima'] = (r, add) => {
  add({ q: 'State the second derivative test at a critical point $c$.', a: "If $f''(c)>0$ it is a local minimum; if $f''(c)<0$ a local maximum; if $f''(c)=0$ the test is inconclusive.", chk: "kw :: (>0|positive) ; (min) ; (<0|negative) ; (max)", x: 'Concave up at a stationary point means a valley (minimum); concave down a hill (maximum).', w: ["$f''(c)>0$ gives a maximum and $f''(c)<0$ a minimum", "$f''(c)=0$ always means a minimum", "The test works only when $f'(c)\\ne0$"], m: 'm1*' })
  for (const [p, q] of [[3, 0], [12, 2], [27, 1]] as Array<[number, number]>) {
    const s = Math.sqrt(p / 3)
    const c = [q, -p, 0, 1]
    const fmax = evalPoly(c, -s)
    numAns(add, r, `Find the local maximum value of $f(x)=x^3-${p}x${q ? `+${q}` : ''}$.`, fmax, `$f'(x)=3x^2-${p}=0\\Rightarrow x=\\pm${fx(s)}$; $f''(x)=6x<0$ at $x=-${fx(s)}$ (maximum). $f(-${fx(s)})=${fx(fmax)}$.`, 'p3')
  }
  for (const [a, b, c] of [[1, -6, 5], [2, -8, 3], [1, -4, 7]] as Array<[number, number, number]>) {
    const x = -b / (2 * a)
    numAns(add, r, `Find the minimum value of $f(x)=${polyTex([c, b, a])}$.`, a * x * x + b * x + c, `$f'(x)=${2 * a}x${sgn(b)}=0$ at $x=${fx(x)}$; $f(${fx(x)})=${fx(a * x * x + b * x + c)}$.`, 'p2')
  }
  add({ q: 'A farmer has $100$ m of fence for a rectangular pen. What is the maximum area (in m²)?', a: '$625\\ \\mathrm{m^2}$', chk: 'num u=m^2 val=625', x: 'Let sides $x$ and $50-x$: $A=x(50-x)$, $A\'=50-2x=0\\Rightarrow x=25$, $A=625$. The optimum is a square.', w: ['$500$ m²', '$1000$ m²', '$2500$ m²'], m: 'p3*' })
  add({ q: 'Why must you check the endpoints when finding the absolute maximum on a closed interval $[a,b]$?', a: 'The extreme value may occur at an endpoint, where $f\'$ need not be zero.', chk: 'kw :: (endpoint|end point|boundary|end) ', x: 'Compare $f$ at all critical points *and* at $x=a$ and $x=b$.', w: ['Endpoints are never extrema', 'Because $f\'$ is always zero at endpoints', 'Only open intervals have extrema'], m: 'c2' })
}

T['Concavity and inflection points'] = (r, add) => {
  add({ q: "What does $f''(x)>0$ tell you about the graph of $f$?", a: 'It is concave up (curves upward, like a cup).', chk: 'kw :: (concave up|upward|up|convex|cup)', x: "$f''<0$ means concave down. An inflection point is where the concavity changes.", w: ['It is concave down', 'It is decreasing', 'It has a maximum'], m: 'm1*' })
  for (const k of [3, 6, 9, 12]) {
    numAns(add, r, `Find the $x$-coordinate of the inflection point of $f(x)=x^3-${k}x^2+x$.`, k / 3, `$f''(x)=6x-${2 * k}=0\\Rightarrow x=${k / 3}$, and $f''$ changes sign there.`, 'p2')
  }
  add({ q: 'Is $x=0$ an inflection point of $f(x)=x^4$? ($f\'\'(0)=0$)', a: 'No — $f\'\'(x)=12x^2\\ge0$ on both sides, so the concavity does not change.', chk: 'kw :: (no|not)', x: '$f\'\'(0)=0$ is necessary but not sufficient: the sign of $f\'\'$ must change.', w: ['Yes, because $f\'\'(0)=0$', 'Yes, because $f\'(0)=0$', 'It depends on the domain'], m: 'c3*' })
  add({ q: 'Where is $f(x)=x^3-3x$ concave up?', a: '$x>0$', chk: 'expr :: x>0', x: "$f''(x)=6x>0\\iff x>0$.", m: 'p2' })
  add({ q: 'Define an inflection point.', a: 'A point on the curve where the concavity changes.', chk: 'kw :: (concav) ; (chang)', x: "At an inflection point of a smooth function, $f''(x)=0$ (or is undefined) and changes sign.", w: ['A point where $f\'=0$', 'A point where the function has a maximum', 'A point where the function crosses the $x$-axis'], m: 'm1' })
}

T['Related rates'] = (r, add) => {
  for (const [rad, dr] of [[5, 0.2], [10, 0.5], [3, 2]] as Array<[number, number]>) {
    numAns(add, r, `The radius of a circle grows at $${dr}$ cm/s. How fast is the area increasing when $r=${rad}$ cm (in cm²/s)?`, 2 * Math.PI * rad * dr, `$A=\\pi r^2\\Rightarrow\\dfrac{dA}{dt}=2\\pi r\\dfrac{dr}{dt}=2\\pi(${rad})(${dr})=${fx(2 * Math.PI * rad * dr, 3)}$.`, 'p3', { tol: '0.5%' })
  }
  for (const [rad, dr] of [[3, 0.5], [2, 1], [5, 0.1]] as Array<[number, number]>) {
    numAns(add, r, `A spherical balloon's radius increases at $${dr}$ cm/s. How fast is its volume increasing when $r=${rad}$ cm (in cm³/s)?`, 4 * Math.PI * rad * rad * dr, `$V=\\tfrac43\\pi r^3\\Rightarrow\\dfrac{dV}{dt}=4\\pi r^2\\dfrac{dr}{dt}=4\\pi(${rad})^2(${dr})=${fx(4 * Math.PI * rad * rad * dr, 3)}$.`, 'p3', { tol: '0.5%' })
  }
  add({ q: 'Outline the steps for a related-rates problem.', a: 'Draw and label; write an equation relating the variables; differentiate with respect to time; substitute the known values; solve.', chk: 'kw :: (equation|relat) ; (differentiat) ; (time|t) ; (substitut)', x: 'Substitute numbers *after* differentiating, never before — otherwise quantities that change would be treated as constants.', w: ['Substitute the numbers first, then differentiate', 'Integrate the relation with respect to time', 'Take the limit as the rates tend to zero'], m: 'c2*' })
  numAns(add, r, 'A $5$ m ladder leans on a wall. The foot slides away at $0.5$ m/s. How fast is the top sliding down when the foot is $3$ m from the wall (in m/s)?', -0.375, '$x^2+y^2=25\\Rightarrow x\\dot x+y\\dot y=0$. With $x=3$, $y=4$, $\\dot x=0.5$: $\\dot y=-\\dfrac{3(0.5)}{4}=-0.375$ m/s (downward).', 'p3', { tol: '0.5%' })
}

// ----------------------------------------------------------------------------------------------
// Integral calculus
// ----------------------------------------------------------------------------------------------
T['Antiderivatives'] = (r, add) => {
  add({ q: 'What is an antiderivative of $f$? Why is it not unique?', a: 'A function $F$ with $F\'=f$; adding any constant $C$ gives another antiderivative.', chk: "kw :: (F'|derivative) ; (constant|c|\\+ c)", x: 'This is why indefinite integrals carry "$+C$".', w: ['A function with $F=f\'$; it is unique', 'The area under $f$; it is unique', 'A function that equals zero when $f=0$'], m: 'm1*' })
  for (let i = 0; i < 6; i++) {
    const deg = r.int(1, 4)
    const c = Array.from({ length: deg + 1 }, (_, k) => (k === deg ? (k + 1) * r.int(1, 3) : (k + 1) * r.int(-3, 3)))
    const A = antiPoly(c)
    expr(add, `Find $\\displaystyle\\int\\left(${polyTex(c)}\\right)dx$.`, `${A.tex}+C`, A.mach, `Increase each power by $1$ and divide by the new power: $${A.tex}+C$.`, 'p1', 'intc')
  }
  numAns(add, r, "If $F'(x)=6x^2$ and $F(0)=3$, find $F(1)$.", 5, '$F(x)=2x^3+C$ and $F(0)=3\\Rightarrow C=3$, so $F(1)=2+3=5$.', 'p2')
  numAns(add, r, "If $F'(x)=4x-1$ and $F(2)=7$, find $F(0)$.", 1, '$F(x)=2x^2-x+C$; $F(2)=8-2+C=7\\Rightarrow C=1$; $F(0)=1$.', 'p2')
  add({ q: 'How can you check an antiderivative?', a: 'Differentiate it: you should get back the original function.', chk: 'kw :: (differentiat|derivative)', x: 'Differentiation is the inverse of antidifferentiation (up to the constant).', w: ['Integrate it again', 'Set it equal to zero', 'Evaluate it at $x=0$'], m: 'c1' })
}

T['Basic integration formulas'] = (r, add) => {
  for (const [f, F, m, nm] of [
    ['e^x', 'e^x', 'e^x', ''],
    ['\\cos x', '\\sin x', 'sin(x)', ''],
    ['\\sin x', '-\\cos x', '-cos(x)', ''],
    ['\\sec^2x', '\\tan x', 'sin(x)/cos(x)', ''],
    ['\\dfrac1{1+x^2}', '\\arctan x', 'atan(x)', ''],
    ['\\dfrac1{\\sqrt{1-x^2}}', '\\arcsin x', 'asin(x)', ''],
  ] as Array<[string, string, string, string]>) {
    expr(add, `Find $\\displaystyle\\int ${f}\\,dx$.`, `${F}+C`, m, `Standard integral: $${F}+C$.`, 'm1*', 'intc')
    void nm
  }
  add({ q: 'Find $\\displaystyle\\int\\dfrac1x\\,dx$.', a: '$\\ln|x|+C$', chk: 'expr intc :: ln(abs(x))', alt: ['ln(x)+C'], x: 'This is the exception to the power rule ($n=-1$). The absolute value covers $x<0$.', w: ['$-\\dfrac1{x^2}+C$', '$\\dfrac{1}{2}x^2+C$', '$\\ln x^2+C$'], m: 'm1*' })
  add({ q: 'Find $\\displaystyle\\int 0\\,dx$.', a: '$C$', chk: 'expr :: C', x: 'The derivative of any constant is zero.', w: ['$0$', '$x$', '$1$'], m: 'm1' })
  for (const k of [2, 3, 4, 5]) {
    expr(add, `Find $\\displaystyle\\int ${k}\\,dx$.`, `${k}x+C`, `${k}*x`, `The integral of a constant $k$ is $kx+C$.`, 'p1', 'intc')
  }
}

T['Power rule for integration'] = (r, add) => {
  add({ q: 'State the power rule for integration.', a: '$\\displaystyle\\int x^n\\,dx=\\dfrac{x^{n+1}}{n+1}+C\\quad(n\\neq-1)$', chk: 'expr intc :: x^(n+1)/(n+1)', x: 'Add one to the exponent, then divide by the new exponent. It fails at $n=-1$, where the integral is $\\ln|x|$.', w: ['$\\displaystyle\\int x^n\\,dx=nx^{n-1}+C$', '$\\displaystyle\\int x^n\\,dx=\\dfrac{x^{n}}{n}+C$', '$\\displaystyle\\int x^n\\,dx=\\dfrac{x^{n+1}}{n}+C$'], m: 'm1*' })
  for (const n of [2, 3, 4, 5, 6, 9]) {
    const k = rat(1, n + 1)
    expr(add, `Find $\\displaystyle\\int x^{${n}}\\,dx$.`, `${k.tex === '1' ? '' : k.tex}x^{${n + 1}}+C`, `${k.mach}*x^${n + 1}`, `$\\dfrac{x^{${n + 1}}}{${n + 1}}+C$.`, 'p1', 'intc')
  }
  for (const n of [-2, -3, -4]) {
    const k = rat(1, n + 1)
    expr(add, `Find $\\displaystyle\\int x^{${n}}\\,dx$.`, `${k.tex}x^{${n + 1}}+C`, `${k.mach}*x^(${n + 1})`, `Add one: exponent $${n + 1}$, divide by $${n + 1}$.`, 'p2', 'intc')
  }
  expr(add, 'Find $\\displaystyle\\int\\sqrt x\\,dx$.', '\\dfrac23x^{3/2}+C', '(2/3)*x^(3/2)', '$\\sqrt x=x^{1/2}\\to\\dfrac{x^{3/2}}{3/2}=\\dfrac23x^{3/2}$.', 'p2*', 'intc')
  expr(add, 'Find $\\displaystyle\\int\\dfrac1{x^2}\\,dx$.', '-\\dfrac1x+C', '-1/x', '$x^{-2}\\to\\dfrac{x^{-1}}{-1}=-\\dfrac1x$.', 'p2', 'intc')
  expr(add, 'Find $\\displaystyle\\int\\dfrac1{\\sqrt x}\\,dx$.', '2\\sqrt x+C', '2*sqrt(x)', '$x^{-1/2}\\to\\dfrac{x^{1/2}}{1/2}=2\\sqrt x$.', 'p2', 'intc')
}

T['Trigonometric integrals'] = (r, add) => {
  for (const k of [2, 3, 4, 5]) {
    expr(add, `Find $\\displaystyle\\int\\sin ${k}x\\,dx$.`, `-\\dfrac{\\cos ${k}x}{${k}}+C`, `-cos(${k}*x)/${k}`, `Reverse of the chain rule: divide by the inner derivative $${k}$.`, 'p2', 'intc')
    expr(add, `Find $\\displaystyle\\int\\cos ${k}x\\,dx$.`, `\\dfrac{\\sin ${k}x}{${k}}+C`, `sin(${k}*x)/${k}`, `Divide by $${k}$: $\\dfrac{\\sin${k}x}{${k}}+C$.`, 'p2', 'intc')
  }
  expr(add, 'Find $\\displaystyle\\int\\sec^2x\\,dx$.', '\\tan x+C', 'sin(x)/cos(x)', '$\\dfrac{d}{dx}\\tan x=\\sec^2x$.', 'm1*', 'intc')
  expr(add, 'Find $\\displaystyle\\int\\sin^2x\\,dx$.', '\\dfrac x2-\\dfrac{\\sin2x}{4}+C', 'x/2-sin(2*x)/4', 'Use $\\sin^2x=\\dfrac{1-\\cos2x}{2}$.', 'p3*', 'intc')
  expr(add, 'Find $\\displaystyle\\int\\cos^2x\\,dx$.', '\\dfrac x2+\\dfrac{\\sin2x}{4}+C', 'x/2+sin(2*x)/4', 'Use $\\cos^2x=\\dfrac{1+\\cos2x}{2}$.', 'p3*', 'intc')
  expr(add, 'Find $\\displaystyle\\int\\tan x\\,dx$.', '-\\ln|\\cos x|+C', '-ln(abs(cos(x)))', '$\\tan x=\\dfrac{\\sin x}{\\cos x}$; with $u=\\cos x$: $-\\ln|\\cos x|$.', 'p3', 'intc')
}

T['Exponential and logarithmic integrals'] = (r, add) => {
  for (const k of [2, 3, 4, -1, 5]) {
    expr(add, `Find $\\displaystyle\\int e^{${k}x}\\,dx$.`, `\\dfrac{e^{${k}x}}{${k}}+C`, `e^(${k}*x)/(${k})`, `Divide by the inner derivative $${k}$.`, 'p1', 'intc')
  }
  for (const a of [2, 3, 10]) {
    expr(add, `Find $\\displaystyle\\int ${a}^x\\,dx$.`, `\\dfrac{${a}^x}{\\ln${a}}+C`, `${a}^x/ln(${a})`, `$\\int a^x\\,dx=\\dfrac{a^x}{\\ln a}+C$.`, 'p2*', 'intc')
  }
  for (const [a, b] of [[2, 1], [3, 5], [4, -1]] as Array<[number, number]>) {
    expr(add, `Find $\\displaystyle\\int\\dfrac{1}{${a}x${sgn(b)}}\\,dx$.`, `\\dfrac1{${a}}\\ln|${a}x${sgn(b)}|+C`, `ln(abs(${a}*x+(${b})))/${a}`, `Divide by the inner derivative $${a}$: $\\dfrac1{${a}}\\ln|${a}x${sgn(b)}|$.`, 'p2', 'intc')
  }
  expr(add, 'Find $\\displaystyle\\int\\ln x\\,dx$.', 'x\\ln x-x+C', 'x*ln(x)-x', 'By parts with $u=\\ln x$, $dv=dx$: $x\\ln x-\\int1\\,dx$.', 'p3*', 'intc')
  expr(add, 'Find $\\displaystyle\\int\\dfrac{3}{x}\\,dx$.', '3\\ln|x|+C', '3*ln(abs(x))', 'Pull out the constant.', 'p1', 'intc')
}

T['Substitution'] = (r, add) => {
  add({ q: 'Describe the method of $u$-substitution.', a: 'Choose $u=g(x)$ so that the integrand contains $g\'(x)\\,dx=du$, then integrate in terms of $u$.', chk: "kw :: (u) ; (substitut|du|g'|derivative|replace)", x: 'It reverses the chain rule. Always convert $dx$ and (for definite integrals) the limits, or change back to $x$ at the end.', w: ['Integrate each factor separately', 'Differentiate $u$ twice and integrate', 'Replace $x$ with $u^2$ in every case'], m: 'm1*' })
  for (const [n, k] of [[2, 1], [3, 1], [4, 2], [5, 3]] as Array<[number, number]>) {
    expr(add, `Find $\\displaystyle\\int 2x(x^2+${k})^{${n}}\\,dx$.`, `\\dfrac{(x^2+${k})^{${n + 1}}}{${n + 1}}+C`, `(x^2+${k})^${n + 1}/${n + 1}`, `Let $u=x^2+${k}$, $du=2x\\,dx$: $\\int u^{${n}}du=\\dfrac{u^{${n + 1}}}{${n + 1}}$.`, 'p2', 'intc')
  }
  for (const n of [2, 3, 4]) {
    expr(add, `Find $\\displaystyle\\int\\sin^{${n}}x\\cos x\\,dx$.`, `\\dfrac{\\sin^{${n + 1}}x}{${n + 1}}+C`, `sin(x)^${n + 1}/${n + 1}`, `Let $u=\\sin x$, $du=\\cos x\\,dx$.`, 'p2', 'intc')
  }
  expr(add, 'Find $\\displaystyle\\int xe^{x^2}\\,dx$.', '\\dfrac12e^{x^2}+C', 'e^(x^2)/2', 'Let $u=x^2$, $du=2x\\,dx$, so $x\\,dx=\\tfrac12du$.', 'p2*', 'intc')
  expr(add, 'Find $\\displaystyle\\int\\dfrac{2x}{x^2+1}\\,dx$.', '\\ln(x^2+1)+C', 'ln(x^2+1)', 'Let $u=x^2+1$: $\\int\\dfrac{du}u=\\ln|u|$ (and $x^2+1>0$).', 'p2*', 'intc')
  expr(add, 'Find $\\displaystyle\\int\\dfrac{\\ln x}{x}\\,dx$.', '\\dfrac{(\\ln x)^2}{2}+C', 'ln(x)^2/2', 'Let $u=\\ln x$, $du=\\dfrac1x\\,dx$.', 'p2', 'intc')
  expr(add, 'Find $\\displaystyle\\int\\tan x\\,dx$ using $u=\\cos x$.', '-\\ln|\\cos x|+C', '-ln(abs(cos(x)))', '$\\int\\dfrac{\\sin x}{\\cos x}dx$, $u=\\cos x$, $du=-\\sin x\\,dx$: $-\\ln|u|$.', 'p3', 'intc')
}

T['Integration by parts'] = (r, add) => {
  add({ q: 'State the integration-by-parts formula.', a: '$\\displaystyle\\int u\\,dv=uv-\\int v\\,du$', chk: 'kw :: (uv) ; (v du|vdu|v\\*du|int v)', x: 'It reverses the product rule. Choose $u$ using LIATE: Logarithmic, Inverse trig, Algebraic, Trigonometric, Exponential.', w: ['$\\displaystyle\\int u\\,dv=u\\,v+\\int v\\,du$', '$\\displaystyle\\int u\\,dv=\\int u\\int dv$', '$\\displaystyle\\int u\\,dv=vu\'-\\int uv\'$'], m: 'm1*' })
  expr(add, 'Find $\\displaystyle\\int xe^x\\,dx$.', '(x-1)e^x+C', '(x-1)*e^x', '$u=x,\\ dv=e^xdx$: $xe^x-\\int e^xdx=xe^x-e^x$.', 'p2*', 'intc')
  expr(add, 'Find $\\displaystyle\\int x\\sin x\\,dx$.', '\\sin x-x\\cos x+C', 'sin(x)-x*cos(x)', '$u=x,\\ dv=\\sin x\\,dx$: $-x\\cos x+\\int\\cos x\\,dx$.', 'p2*', 'intc')
  expr(add, 'Find $\\displaystyle\\int x\\cos x\\,dx$.', '\\cos x+x\\sin x+C', 'cos(x)+x*sin(x)', '$u=x,\\ dv=\\cos x\\,dx$: $x\\sin x-\\int\\sin x\\,dx$.', 'p2', 'intc')
  expr(add, 'Find $\\displaystyle\\int x\\ln x\\,dx$.', '\\dfrac{x^2}{2}\\ln x-\\dfrac{x^2}{4}+C', 'x^2*ln(x)/2-x^2/4', '$u=\\ln x,\\ dv=x\\,dx$: $\\dfrac{x^2}2\\ln x-\\int\\dfrac x2dx$.', 'p3', 'intc')
  expr(add, 'Find $\\displaystyle\\int x^2e^x\\,dx$.', '(x^2-2x+2)e^x+C', '(x^2-2*x+2)*e^x', 'Apply by parts twice: $x^2e^x-2\\int xe^xdx$.', 'p3', 'intc')
  expr(add, 'Find $\\displaystyle\\int\\arctan x\\,dx$.', 'x\\arctan x-\\tfrac12\\ln(1+x^2)+C', 'x*atan(x)-ln(1+x^2)/2', '$u=\\arctan x,\\ dv=dx$ gives $x\\arctan x-\\int\\dfrac{x}{1+x^2}dx$.', 'p3', 'intc')
  add({ q: 'When should you choose integration by parts instead of substitution?', a: 'When the integrand is a product of different types of function (e.g. $x e^x$, $x\\sin x$, $\\ln x$) and no inner function\'s derivative appears.', chk: 'kw :: (product) ', x: 'If a factor is the derivative of an inner function, substitute. Otherwise try parts.', w: ['Whenever the integral has a square root', 'Whenever the limits are infinite', 'Only for definite integrals'], m: 'c2' })
}

T['Definite integrals'] = (r, add) => {
  for (let i = 0; i < 6; i++) {
    const deg = r.int(1, 3)
    const c = Array.from({ length: deg + 1 }, (_, k) => (k + 1) * r.int(-3, 4) || (k + 1))
    const a = r.int(0, 2)
    const b = a + r.int(1, 3)
    const F = (x: number) => c.reduce((s, v, k) => s + (v * x ** (k + 1)) / (k + 1), 0)
    numAns(add, r, `Evaluate $\\displaystyle\\int_{${a}}^{${b}}\\left(${polyTex(c)}\\right)dx$.`, F(b) - F(a), `Antiderivative $F(x)=${antiPoly(c).tex}$; $F(${b})-F(${a})=${fx(F(b) - F(a), 4)}$.`, 'p2', { tol: '0.1%' })
  }
  numAns(add, r, 'Evaluate $\\displaystyle\\int_0^\\pi\\sin x\\,dx$.', 2, '$[-\\cos x]_0^\\pi=1-(-1)=2$.', 'p2*')
  numAns(add, r, 'Evaluate $\\displaystyle\\int_0^1e^x\\,dx$.', Math.E - 1, '$[e^x]_0^1=e-1\\approx1.718$.', 'p2', { tol: '0.2%' })
  numAns(add, r, 'Evaluate $\\displaystyle\\int_1^e\\dfrac1x\\,dx$.', 1, '$[\\ln x]_1^e=1-0=1$.', 'p2')
  numAns(add, r, 'Evaluate $\\displaystyle\\int_0^{\\pi/2}\\cos x\\,dx$.', 1, '$[\\sin x]_0^{\\pi/2}=1-0=1$.', 'p1')
  numAns(add, r, 'Evaluate $\\displaystyle\\int_{-2}^{2}x^3\\,dx$.', 0, 'The integrand is odd, so the signed areas cancel: $\\left[\\tfrac{x^4}4\\right]_{-2}^2=4-4=0$.', 'p2*')
  add({ q: 'What does $\\displaystyle\\int_a^bf(x)\\,dx$ represent geometrically?', a: 'The signed area between the curve and the $x$-axis from $a$ to $b$.', chk: 'kw :: (area) ', x: 'Area above the axis counts positive, below counts negative.', w: ['The slope of $f$ at $b$', 'The average value of $f$', 'The length of the curve'], m: 'm1*' })
}

T['Fundamental theorem of calculus'] = (r, add) => {
  add({ q: 'State Part 1 of the Fundamental Theorem of Calculus.', a: "If $F(x)=\\displaystyle\\int_a^xf(t)\\,dt$ with $f$ continuous, then $F'(x)=f(x)$.", chk: "kw :: (F'|derivative) ; (f\\(x\\)|f(x)|integrand)", x: 'Differentiation undoes integration: the rate of change of accumulated area is the height of the function.', w: ["$F'(x)=f(a)$", "$F'(x)=f'(x)$", "$F'(x)=\\int f(x)\\,dx$"], m: 'm1*' })
  add({ q: 'State Part 2 of the Fundamental Theorem of Calculus.', a: '$\\displaystyle\\int_a^bf(x)\\,dx=F(b)-F(a)$ where $F\'=f$.', chk: 'kw :: (F\\(b\\)|F(b)) ; (F\\(a\\)|F(a)) ; (-|minus|subtract)', x: 'Evaluate the definite integral by finding any antiderivative and subtracting values at the endpoints.', w: ['$F(a)-F(b)$', '$F(b)+F(a)$', '$f(b)-f(a)$'], m: 'm1*' })
  for (const a of [2, 3, 4]) {
    expr(add, `Find $\\dfrac{d}{dx}\\displaystyle\\int_0^{x}t^{${a}}\\,dt$.`, `x^{${a}}`, `x^${a}`, `FTC Part 1: the derivative is the integrand evaluated at the upper limit: $x^{${a}}$.`, 'p2')
  }
  expr(add, 'Find $\\dfrac{d}{dx}\\displaystyle\\int_1^{x^2}\\sin t\\,dt$.', '2x\\sin(x^2)', '2*x*sin(x^2)', 'Chain rule with FTC: $\\sin(x^2)\\cdot2x$.', 'p3*')
  expr(add, 'Find $\\dfrac{d}{dx}\\displaystyle\\int_x^{5}e^{t^2}\\,dt$.', '-e^{x^2}', '-e^(x^2)', 'Swapping the limits flips the sign: $-\\int_5^xe^{t^2}dt$, derivative $-e^{x^2}$.', 'p3')
  numAns(add, r, 'Use the FTC to evaluate $\\displaystyle\\int_1^3(2x+1)\\,dx$.', 10, '$F(x)=x^2+x$; $F(3)-F(1)=12-2=10$.', 'p1')
}

T['Area under curves'] = (r, add) => {
  for (const [a, b] of [[0, 3], [1, 4], [0, 2], [2, 5]] as Array<[number, number]>) {
    numAns(add, r, `Find the area under $y=x^2$ between $x=${a}$ and $x=${b}$.`, (b ** 3 - a ** 3) / 3, `$\\int_{${a}}^{${b}}x^2dx=\\left[\\tfrac{x^3}{3}\\right]_{${a}}^{${b}}=\\dfrac{${b ** 3}-${a ** 3}}{3}=${fx((b ** 3 - a ** 3) / 3, 4)}$.`, 'p2', { tol: '0.1%' })
  }
  numAns(add, r, 'Find the area enclosed by $y=4-x^2$ and the $x$-axis.', 32 / 3, 'The curve meets the axis at $x=\\pm2$: $\\int_{-2}^{2}(4-x^2)dx=\\left[4x-\\tfrac{x^3}{3}\\right]_{-2}^2=\\tfrac{32}{3}\\approx10.67$.', 'p3', { tol: '0.2%' })
  numAns(add, r, 'Find the area between $y=x$ and $y=x^2$ for $0\\le x\\le1$.', 1 / 6, 'On $[0,1]$, $x\\ge x^2$. Area $=\\int_0^1(x-x^2)dx=\\tfrac12-\\tfrac13=\\tfrac16$.', 'p3', { tol: '0.2%' })
  numAns(add, r, 'Find the area under $y=\\sin x$ from $0$ to $\\pi$.', 2, '$[-\\cos x]_0^\\pi=2$.', 'p2*')
  numAns(add, r, 'Find the area under $y=\\dfrac1x$ from $x=1$ to $x=e^2$.', 2, '$[\\ln x]_1^{e^2}=2-0=2$.', 'p2')
  add({ q: 'How do you find the area between two curves $y=f(x)$ (upper) and $y=g(x)$ (lower)?', a: '$\\displaystyle\\int_a^b\\big(f(x)-g(x)\\big)\\,dx$ between their intersection points.', chk: 'kw :: (upper|top|f) ; (lower|bottom|g) ; (subtract|minus|-|difference)', x: 'Find the intersections first to get the limits; if the curves cross, split the integral.', w: ['$\\displaystyle\\int_a^bf(x)g(x)\\,dx$', '$\\displaystyle\\int_a^bf(x)\\,dx+\\int_a^bg(x)\\,dx$', '$f(b)-g(a)$'], m: 'm1*' })
}

T['Basic applications of integration'] = (r, add) => {
  for (const [a, b] of [[2, 3], [4, 0], [6, 1]] as Array<[number, number]>) {
    numAns(add, r, `A particle has velocity $v(t)=${a}t+${b}$ m/s. Find the displacement from $t=0$ to $t=4$ s (in m).`, 0.5 * a * 16 + b * 4, `$s=\\int_0^4(${a}t+${b})dt=\\left[${fx(a / 2)}t^2+${b}t\\right]_0^4=${0.5 * a * 16 + b * 4}$.`, 'p2')
  }
  numAns(add, r, 'Find the average value of $f(x)=x^2$ on $[0,3]$.', 3, '$\\dfrac{1}{3-0}\\int_0^3x^2dx=\\dfrac13\\cdot9=3$.', 'p3')
  numAns(add, r, 'A tank is filled at rate $r(t)=6t$ L/min. How many litres enter in the first $5$ minutes?', 75, '$\\int_0^56t\\,dt=3t^2\\big|_0^5=75$ L.', 'p2')
  numAns(add, r, 'The line $y=x$ from $x=0$ to $x=3$ is rotated about the $x$-axis. Find the volume of the cone (in terms of the numerical value).', 9 * Math.PI, '$V=\\pi\\int_0^3x^2dx=\\pi\\cdot9\\approx28.27$ (cone with $r=h=3$: $\\tfrac13\\pi r^2h=9\\pi$).', 'p3', { tol: '0.2%', display: fx(9 * Math.PI, 3) })
  add({ q: 'Write the formula for the volume of revolution about the $x$-axis of $y=f(x)$ from $a$ to $b$ (disc method).', a: '$V=\\pi\\displaystyle\\int_a^b[f(x)]^2\\,dx$', chk: 'kw :: (pi|π) ; (f\\(x\\)|f(x)|y) ; (2|squar)', x: 'Each thin slice is a disc of radius $f(x)$ and thickness $dx$.', w: ['$V=\\pi\\displaystyle\\int_a^bf(x)\\,dx$', '$V=2\\pi\\displaystyle\\int_a^bf(x)\\,dx$', '$V=\\displaystyle\\int_a^b[f(x)]^2\\,dx$'], m: 'm1*' })
  add({ q: 'What does the area under a velocity–time graph represent?', a: 'Displacement (the change in position).', chk: 'kw :: displacement|distance|position', x: '$\\int v\\,dt=\\Delta s$. Likewise, the area under an acceleration–time graph is the change in velocity.', w: ['Acceleration', 'Speed', 'Force'], m: 'm1*' })
}

export function genCalculus(): Array<[string, (rng: Rng) => G[]]> {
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
