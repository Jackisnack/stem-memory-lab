/**
 * Step-by-step worked solutions for generated cards. Every number shown is computed here from the
 * card's own data, so the steps cannot drift from the answer.
 */
import { gcd } from '../../lib/util'

/** Numbered lines: "**1. Title.** body". */
export function steps(list: Array<[string, string]>): string {
  return list.map(([title, body], i) => `**${i + 1}. ${title}.** ${body}`).join('\n')
}

/** "2x - y + 3z" from coefficients (zero terms skipped). */
export function linear(coefs: number[], vars = ['x', 'y', 'z']): string {
  let out = ''
  coefs.forEach((c, i) => {
    if (!c) return
    const body = `${Math.abs(c) === 1 ? '' : Math.abs(c)}${vars[i]}`
    out += out ? `${c < 0 ? ' - ' : ' + '}${body}` : `${c < 0 ? '-' : ''}${body}`
  })
  return out || '0'
}

const equation = (row: number[]) => `$${linear(row.slice(0, -1))}=${row[row.length - 1]}$`
const par = (n: number) => (n < 0 ? `(${n})` : String(n))

/** Divide a row by the common factor of its entries, keeping the first non-zero coefficient positive. */
function tidy(row: number[]): number[] {
  let g = 0
  for (const v of row) g = gcd(g, Math.abs(v))
  if (!g) return row
  const lead = row.find((v) => v !== 0) ?? 1
  const s = lead < 0 ? -g : g
  return row.map((v) => (v === 0 ? 0 : v / s))
}

/** Remove column `col` from `row` using `pivot`: returns the new row and a description of the operation. */
function eliminate(row: number[], pivot: number[], col: number, rowName: string, pivotName: string): { row: number[]; text: string } {
  if (!row[col]) return { row, text: `${rowName} has no term to remove: ${equation(row)}` }
  const g = gcd(Math.abs(row[col]), Math.abs(pivot[col]))
  let k = pivot[col] / g
  let m = row[col] / g
  if (k < 0) {
    k = -k
    m = -m
  }
  const out = row.map((v, i) => k * v - m * pivot[i])
  const op = `$${k === 1 ? '' : k}${rowName} ${m < 0 ? '+' : '-'} ${Math.abs(m) === 1 ? '' : Math.abs(m)}${pivotName}$`
  const nice = tidy(out)
  const note = nice.some((v, i) => v !== out[i]) ? ` (simplified to ${equation(nice)})` : ''
  return { row: nice, text: `${op}: ${equation(out)}${note}` }
}

/** Elimination for a 2×2 system with a unique integer solution. */
export function solve2(A: number[][], b: number[], x: number[]): string {
  const r1 = [A[0][0], A[0][1], b[0]]
  const r2 = [A[1][0], A[1][1], b[1]]
  const out: Array<[string, string]> = [['Label the equations', `(1) ${equation(r1)}, (2) ${equation(r2)}`]]
  if (!r1[1] || !r2[1]) {
    const only = !r1[1] ? r1 : r2
    const other = !r1[1] ? r2 : r1
    out.push(['One equation has only x', `${equation(only)} gives $x=${x[0]}$`])
    out.push(['Substitute into the other', `$${other[0]}\\cdot${par(x[0])}+${par(other[1])}y=${other[2]}$, so $y=${x[1]}$`])
  } else {
    const e = eliminate(r2, r1, 1, '(2)', '(1)')
    out.push(['Eliminate y', e.text])
    out.push(['Solve for x', `$x=${x[0]}$`])
    out.push(['Substitute back into (1)', `$${r1[0]}\\cdot${par(x[0])}+${par(r1[1])}y=${r1[2]}$, so $${r1[1]}y=${r1[2] - r1[0] * x[0]}$ and $y=${x[1]}$`])
  }
  out.push(['Check in (2)', `$${r2[0]}\\cdot${par(x[0])}+${par(r2[1])}\\cdot${par(x[1])}=${r2[2]}$ ✓`])
  return steps(out)
}

/** Gaussian elimination with integer row operations for a 3×3 system with a unique solution. */
export function solve3(A: number[][], b: number[], x: number[]): string {
  const rows = A.map((r, i) => [...r, b[i]])
  const out: Array<[string, string]> = []
  const p = rows.findIndex((r) => r[0] !== 0)
  if (p > 0) {
    ;[rows[0], rows[p]] = [rows[p], rows[0]]
    out.push(['Swap rows', `put an equation containing $x$ first: ${equation(rows[0])}`])
  }
  const [R1, R2, R3] = rows
  const e2 = eliminate(R2, R1, 0, 'R_2', 'R_1')
  const e3 = eliminate(R3, R1, 0, 'R_3', 'R_1')
  out.push(['Remove x from the second equation', e2.text])
  out.push(['Remove x from the third equation', e3.text])
  let S2 = e2.row
  let S3 = e3.row
  if (!S2[1]) [S2, S3] = [S3, S2]
  const e = eliminate(S3, S2, 1, "R_3'", "R_2'")
  out.push(['Remove y from the last equation', e.text])
  const T3 = e.row
  out.push(['Solve the last equation', `${equation(T3)} gives $z=${x[2]}$`])
  out.push(['Back-substitute for y', `in ${equation(S2)} put $z=${x[2]}$: $y=${x[1]}$`])
  out.push(['Back-substitute for x', `in ${equation(R1)} put $y=${x[1]}$, $z=${x[2]}$: $x=${x[0]}$`])
  return steps(out)
}

/** Prime factorisation as [prime, power] pairs. */
export function primes(n: number): Array<[number, number]> {
  const out: Array<[number, number]> = []
  for (let p = 2; n > 1; p++) {
    let k = 0
    while (n % p === 0) {
      n /= p
      k++
    }
    if (k) out.push([p, k])
  }
  return out
}

/** Simplify √n: returns [outside, inside] and the worked steps. */
export function surd(n: number): { out: number; inside: number; text: string } {
  const f = primes(n)
  const out = f.reduce((a, [p, k]) => a * p ** Math.floor(k / 2), 1)
  const inside = n / (out * out)
  const factored = f.map(([p, k]) => (k > 1 ? `${p}^{${k}}` : String(p))).join('\\cdot')
  const pairs = f.filter(([, k]) => k >= 2).map(([p, k]) => `$${p}^{${k}}$ gives $${p ** Math.floor(k / 2)}$`).join(', ')
  const single = f.filter(([, k]) => k % 2).map(([p]) => p)
  const result = `${out === 1 ? '' : out}${inside === 1 ? '' : `\\sqrt{${inside}}`}`
  const text = steps([
    ['Write the number as primes', `$${n}=${factored}$`],
    ['Take one factor out of every pair', pairs || 'there are no pairs'],
    ['Leave the unpaired factors inside', single.length ? `$${single.join('\\cdot')}=${inside}$ stays under the root` : 'nothing is left under the root'],
    ['Assemble', `$\\sqrt{${n}}=${result}$`],
    ['Check by squaring', `$${out}^2\\cdot${inside}=${out * out}\\cdot${inside}=${n}$ ✓`],
  ])
  return { out, inside, text }
}
