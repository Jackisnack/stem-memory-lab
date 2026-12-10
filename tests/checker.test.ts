import { describe, expect, it } from 'vitest'
import { checkAnswer } from '../src/lib/checker'
import { calcExpression, equivalent, parseExpr, previewLatex } from '../src/lib/mathexpr'
import { parseUnit } from '../src/lib/units'
import type { CheckSpec } from '../src/lib/types'

const mk = (answer: string, spec: CheckSpec, accept: string[] = []) => ({ answer, accept, check: spec })
const ok = (card: ReturnType<typeof mk>, input: string, strict = false) => checkAnswer(card, input, { strictUnits: strict })

describe('expression engine', () => {
  const eq = (a: string, b: string) => equivalent(parseExpr(a), parseExpr(b))
  it('handles implicit multiplication and functions', () => {
    expect(eq('2 sin x cos x', 'sin(2x)')).toBe(true)
    expect(eq('\\sin 2\\theta', '2\\sin\\theta\\cos\\theta')).toBe(true)
    expect(eq('sin^2 x', '1-cos(x)^2')).toBe(true)
    expect(eq('1/2 m v^2', '\\frac{1}{2}mv^{2}')).toBe(true)
    expect(eq('x^2-y^2', '(x-y)(x+y)')).toBe(true)
    expect(eq('(a+b)^3', 'a^3+3a^2b+3ab^2+b^3')).toBe(true)
    expect(eq('2x', 'x+x+1')).toBe(false)
    expect(eq('sqrt(2)/2', '1/sqrt(2)')).toBe(true)
    expect(eq('e^{-x}', '1/exp(x)')).toBe(true)
    expect(eq('\\ln(x^2)', '2 ln x')).toBe(true) // positive samples only
    expect(eq('sin^-1(0.5)', 'pi/6')).toBe(true)
    expect(eq('|x|', 'sqrt(x^2)')).toBe(true)
    expect(eq('mu_0 I', 'mu_0*I')).toBe(true)
    expect(eq('5!', '120')).toBe(true)
    expect(eq('x^-2', '1/x^2')).toBe(true)
    expect(eq('x²', 'x*x')).toBe(true)
  })
  it('evaluates calc expressions', () => {
    expect(calcExpression('0.5*2*9.81^2')).toBeCloseTo(96.2361)
    expect(calcExpression('sin(30*deg)')).toBeCloseTo(0.5)
    expect(calcExpression('2^10')).toBe(1024)
  })
  it('renders previews', () => {
    expect(previewLatex('x^2/2')).toContain('\\frac')
    expect(previewLatex('2 sin(theta) cos(theta)')).toContain('\\theta')
    expect(previewLatex('(((')).toBeNull()
  })
  it('parses units', () => {
    const ms2 = parseUnit('m/s^2')!
    const alt = parseUnit('m s^-2')!
    expect(ms2.dims).toEqual(alt.dims)
    expect(parseUnit('kg m/s^2')!.dims).toEqual(parseUnit('N')!.dims)
    expect(parseUnit('J/(mol K)')!.dims).toEqual([2, 1, -2, 0, -1, -1, 0])
    expect(parseUnit('km/h')!.factor).toBeCloseTo(1 / 3.6)
    expect(parseUnit('MeV')!.factor).toBeCloseTo(1.602176634e-13)
    expect(parseUnit('µF')).not.toBeNull()
    expect(parseUnit('banana')).toBeNull()
  })
})

describe('numeric answers', () => {
  const v = mk('$19.6$', { mode: 'num', value: 19.6, tol: 0.01, unit: 'm/s' })
  it('accepts formats, decimal comma, tolerance', () => {
    expect(ok(v, '19.6').correct).toBe(true)
    expect(ok(v, '19,6').correct).toBe(true)
    expect(ok(v, '19.62 m/s').correct).toBe(true)
    expect(ok(v, '1.96e1').correct).toBe(true)
    expect(ok(v, '1.96 × 10^1 m/s').correct).toBe(true)
    expect(ok(v, '0.0196 km/s').correct).toBe(true)
    expect(ok(v, '70.56 km/h').correct).toBe(true)
    expect(ok(v, '21').correct).toBe(false)
  })
  it('checks units optionally', () => {
    expect(ok(v, '19.6 N').status).toBe('unit-wrong')
    expect(ok(v, '19.6', true).status).toBe('unit-missing')
    expect(ok(v, '19.6').message).toMatch(/Unit omitted/)
  })
  it('handles exact fractions and simplification', () => {
    const f = mk('$\\frac34$', { mode: 'num', value: 0.75, simplified: true })
    expect(ok(f, '3/4').correct).toBe(true)
    expect(ok(f, '0.75').correct).toBe(true)
    expect(ok(f, '0,75').correct).toBe(true)
    expect(ok(f, '6/8').status).toBe('not-simplified')
    expect(ok(f, '7/8').correct).toBe(false)
  })
  it('integers are exact', () => {
    const n = mk('56', { mode: 'num', value: 56 })
    expect(ok(n, '56').correct).toBe(true)
    expect(ok(n, '7*8').correct).toBe(true)
    expect(ok(n, '56.0').correct).toBe(true)
    expect(ok(n, '55').correct).toBe(false)
    expect(ok(n, '').status).toBe('empty')
  })
  it('scientific notation and constants', () => {
    const c = mk('$3.00\\times10^8$', { mode: 'num', value: 3e8, tol: 0.01, unit: 'm/s' })
    expect(ok(c, '3e8').correct).toBe(true)
    expect(ok(c, '3 x 10^8').correct).toBe(true)
    expect(ok(c, '3×10^{8} m/s').correct).toBe(true)
    expect(ok(c, '300000 km/s').correct).toBe(true)
    const t = mk('$\\pi$', { mode: 'num', value: Math.PI, tol: 0.001 })
    expect(ok(t, 'pi').correct).toBe(true)
    expect(ok(t, '3.1416').correct).toBe(true)
    expect(ok(t, '3.2').correct).toBe(false)
  })
})

describe('expression answers', () => {
  const dbl = mk('$2\\sin\\theta\\cos\\theta$', { mode: 'expr' })
  it('accepts any equivalent form', () => {
    expect(ok(dbl, '2 sin(theta) cos(theta)').correct).toBe(true)
    expect(ok(dbl, '2cosθ sinθ').correct).toBe(true)
    expect(ok(dbl, 'sin(2θ)').correct).toBe(true)
    expect(ok(dbl, 'sin(2*theta) = 2 sin theta cos theta').correct).toBe(true)
    expect(ok(dbl, '2 sin theta').correct).toBe(false)
    expect(ok(dbl, '((').status).toBe('unparsed')
  })
  it('strips an lhs', () => {
    const f = mk('$ma$', { mode: 'expr' })
    expect(ok(f, 'F = ma').correct).toBe(true)
    expect(ok(f, 'm*a').correct).toBe(true)
    expect(ok(f, 'ma^2').correct).toBe(false)
  })
  it('exact constants vs decimals', () => {
    const r = mk('$\\frac{\\sqrt3}{2}$', { mode: 'expr' })
    expect(ok(r, 'sqrt(3)/2').correct).toBe(true)
    expect(ok(r, '√3/2').correct).toBe(true)
    expect(ok(r, '0.866').correct).toBe(true)
    expect(ok(r, '0.87').correct).toBe(false)
  })
  it('equations', () => {
    const l = mk('$y = 2x + 1$', { mode: 'expr' })
    expect(ok(l, 'y=2x+1').correct).toBe(true)
    expect(ok(l, '2x+1=y').correct).toBe(true)
    expect(ok(l, 'y-1=2x').correct).toBe(true)
    expect(ok(l, 'y=2x+2').correct).toBe(false)
  })
  it('subscripts', () => {
    const e = mk('$\\frac{1}{2}mv^2$', { mode: 'expr' })
    expect(ok(e, '0.5 m v^2').correct).toBe(true)
    const ek = mk('$E_k$', { mode: 'expr' })
    expect(ok(ek, 'E_k').correct).toBe(true)
    expect(ok(ek, 'Ek').correct).toBe(true)
  })
})

describe('degrees and subscripts', () => {
  it('treats ° as a unit in numeric mode', () => {
    const a = mk('$45^\\circ$', { mode: 'num', value: 45, unit: 'deg' })
    expect(ok(a, '45').correct).toBe(true)
    expect(ok(a, '45°').correct).toBe(true)
    expect(ok(a, '45 deg').correct).toBe(true)
    expect(ok(a, '0.7854 rad').correct).toBe(true)
    expect(ok(a, 'pi/4 rad').correct).toBe(true)
    expect(ok(a, '30°').correct).toBe(false)
  })
  it('subscript variables accept "v0" and "v_0"', () => {
    const c = mk('$v_0\\cos\\theta$', { mode: 'expr', expected: 'v_0*cos(theta)' })
    expect(ok(c, 'v_0 cos(theta)').correct).toBe(true)
    expect(ok(c, 'v0 cosθ').correct).toBe(true)
    expect(ok(c, 'v0*cos(theta)').correct).toBe(true)
    expect(ok(c, 'v0 sin(theta)').correct).toBe(false)
    const t = mk('$\\Delta x/\\Delta t$', { mode: 'expr', expected: 'Delta_x/Delta_t' })
    expect(ok(t, 'Δx/Δt').correct).toBe(true)
    expect(ok(t, 'dx/dt').correct).toBe(false)
  })
})

describe('inequalities, factored form, constants', () => {
  it('inequalities', () => {
    const c = mk('$x>6$', { mode: 'expr' })
    expect(ok(c, 'x > 6').correct).toBe(true)
    expect(ok(c, '6 < x').correct).toBe(true)
    expect(ok(c, 'x≥6').correct).toBe(false)
    expect(ok(c, 'x < 6').correct).toBe(false)
    expect(ok(c, '2x > 12').correct).toBe(true)
    expect(ok(mk('$x\\le -2$', { mode: 'expr' }), 'x<=-2').correct).toBe(true)
    expect(ok(mk('$x\\le -2$', { mode: 'expr' }), 'x<-2').correct).toBe(false)
  })
  it('factored form must be a product', () => {
    const f = mk('$(x+2)(x+3)$', { mode: 'expr', factored: true })
    expect(ok(f, '(x+3)(x+2)').correct).toBe(true)
    expect(ok(f, 'x^2+5x+6').correct).toBe(false)
  })
  it('antiderivative constant', () => {
    const f = mk('$x^3/3$', { mode: 'expr', constant: true })
    expect(ok(f, 'x^3/3 + C').correct).toBe(true)
    expect(ok(f, '(1/3)x^3').correct).toBe(true)
    expect(ok(f, 'x^3/3 + 1').correct).toBe(false)
  })
  it('ratios with colons', () => {
    const r = mk('$2:3$', { mode: 'tuple', expected: '2, 3' })
    expect(ok(r, '2:3').correct).toBe(true)
    expect(ok(r, '2 : 3').correct).toBe(true)
    expect(ok(r, '3:2').correct).toBe(false)
  })
})

describe('lists, tuples, matrices, text', () => {
  it('solution sets', () => {
    const c = mk('$x=2,\\ x=3$', { mode: 'list', expected: '2, 3' })
    expect(ok(c, '2, 3').correct).toBe(true)
    expect(ok(c, '3 and 2').correct).toBe(true)
    expect(ok(c, 'x=3 or x=2').correct).toBe(true)
    expect(ok(c, '2').correct).toBe(false)
    const d = mk('$x=1.5$ or $x=-2$', { mode: 'list', expected: '1.5, -2' })
    expect(ok(d, '1,5; -2').correct).toBe(true)
    expect(ok(d, '3/2, -2').correct).toBe(true)
  })
  it('vectors', () => {
    const v = mk('$(1,2,3)$', { mode: 'tuple', expected: '(1, 2, 3)' })
    expect(ok(v, '(1, 2, 3)').correct).toBe(true)
    expect(ok(v, '<1,2,3>').correct).toBe(true)
    expect(ok(v, '[1 2 3]').correct).toBe(true)
    expect(ok(v, '1, 2, 3').correct).toBe(true)
    expect(ok(v, '(3,2,1)').correct).toBe(false)
  })
  it('matrices', () => {
    const m = mk('$\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}$', { mode: 'mat', expected: '1,2;3,4' })
    expect(ok(m, '[[1,2],[3,4]]').correct).toBe(true)
    expect(ok(m, '1 2; 3 4').correct).toBe(true)
    expect(ok(m, '\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}').correct).toBe(true)
    expect(ok(m, '[[1,2],[4,3]]').correct).toBe(false)
  })
  it('text and keywords', () => {
    const t = mk('Conservation of momentum', { mode: 'text' }, ['momentum conservation'])
    expect(ok(t, 'conservation of momentum').correct).toBe(true)
    expect(ok(t, 'The conservation of Momentum.').correct).toBe(true)
    expect(ok(t, 'momentum conservation').correct).toBe(true)
    expect(ok(t, 'conservaton of momentum').status).toBe('typo')
    expect(ok(t, 'conservation of energy').correct).toBe(false)
    const k = mk('Zero net force', { mode: 'kw', keywords: [['zero', 'no', '0'], ['net force', 'resultant']] })
    expect(ok(k, 'the net force is zero').correct).toBe(true)
    expect(ok(k, 'resultant force = 0').correct).toBe(true)
    expect(ok(k, 'force is large').correct).toBe(false)
  })
})

describe('checker: units, primes, equations, keywords (regressions)', () => {
  const num = (answer: string, spec: Partial<CheckSpec> = {}) => mk(answer, { mode: 'num', ...spec })
  it('parses LaTeX units, Omega and micro prefixes', () => {
    const c = num('$4.7\\,\\mathrm{k\\Omega}$', { value: 4700, unit: 'ohm', tol: 0.01 })
    expect(ok(c, '4.7 kΩ').correct).toBe(true)
    expect(ok(c, '4700 ohm').correct).toBe(true)
    expect(ok(c, '4700').correct).toBe(true)
    expect(ok(c, '5.7 kohm').correct).toBe(false)
  })
  it('reads "500 eV" as electron-volts, not electron·volt', () => {
    const c = num('$500\\ \\mathrm{eV}$', { value: 500, unit: 'eV', tol: 0.01 })
    expect(ok(c, '500 eV').correct).toBe(true)
  })
  it('accepts decimal comma and fractions for numeric answers', () => {
    const c = num('$0.75$', { value: 0.75 })
    expect(ok(c, '0,75').correct).toBe(true)
    expect(ok(c, '3/4').correct).toBe(true)
    expect(ok(c, '0.8').correct).toBe(false)
  })
  it('a tiny expected value does not accept zero', () => {
    const c = num('$1.6\\times10^{-19}\\ \\mathrm{C}$', { value: 1.6e-19, tol: 0.01, unit: 'C' })
    expect(ok(c, '0').correct).toBe(false)
    expect(ok(c, '1.6e-19 C').correct).toBe(true)
  })
  it('handles primes and equations in expression mode', () => {
    const d = mk("$f'(x)=3x^2$", { mode: 'expr', expected: '3x^2' })
    expect(ok(d, "f'(x)=3x^2").correct).toBe(true)
    expect(ok(d, '3x^2').correct).toBe(true)
    expect(ok(d, '3x^3').correct).toBe(false)
  })
  it('two-sided input must be a true equivalent, not just any equation', () => {
    const d = mk('$ab+ac$', { mode: 'expr', expected: 'a*b+a*c' })
    expect(ok(d, 'a(b+c)').correct).toBe(true)
    expect(ok(d, 'a(b+c)=ab+c').correct).toBe(false)
  })
  it('keyword groups accept parenthesised alternatives and ignore punctuation', () => {
    const c = mk('Energy (or work)', { mode: 'kw', keywords: [['energy', 'work', 'joule']] })
    expect(ok(c, 'It is Energy!').correct).toBe(true)
    expect(ok(c, 'momentum').correct).toBe(false)
  })
})
