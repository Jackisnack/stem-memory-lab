import { Rng, gcd } from '../../lib/util'
import { solve2, solve3 } from './steps'
import { type G, type TopicGen, fx, nearMisses, tex } from './kit'

const T: Record<string, TopicGen> = {}
type Vec = number[]
type Mat = number[][]

const col = (v: Vec) => `\\begin{pmatrix}${v.map((x) => fx(x, 4)).join('\\\\')}\\end{pmatrix}`
const row = (v: Vec) => `(${v.map((x) => fx(x, 4)).join(',\\ ')})`
const mat = (M: Mat) => `\\begin{pmatrix}${M.map((r) => r.map((x) => fx(x, 4)).join('&')).join('\\\\')}\\end{pmatrix}`
const tup = (v: Vec) => `(${v.map((x) => fx(x, 8)).join(', ')})`
const matExp = (M: Mat) => M.map((r) => r.map((x) => fx(x, 8)).join(',')).join(';')
const dot = (a: Vec, b: Vec) => a.reduce((s, x, i) => s + x * b[i], 0)
const norm = (a: Vec) => Math.sqrt(dot(a, a))
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const det2 = (M: Mat) => M[0][0] * M[1][1] - M[0][1] * M[1][0]
const det3 = (M: Mat) => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0])
const mul = (A: Mat, B: Mat): Mat => A.map((r) => B[0].map((_, j) => r.reduce((s, x, k) => s + x * B[k][j], 0)))
const mulv = (A: Mat, v: Vec): Vec => A.map((r) => dot(r, v))
const transpose = (A: Mat): Mat => A[0].map((_, j) => A.map((r) => r[j]))
const sgn = (n: number) => (n < 0 ? `-${Math.abs(n)}` : `+${n}`)

function rankOf(M: Mat): number {
  const A = M.map((r) => r.slice())
  let rank = 0
  const rows = A.length
  const cols = A[0].length
  for (let c = 0; c < cols && rank < rows; c++) {
    let p = rank
    for (let i = rank + 1; i < rows; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i
    if (Math.abs(A[p][c]) < 1e-9) continue
    ;[A[rank], A[p]] = [A[p], A[rank]]
    for (let i = rank + 1; i < rows; i++) {
      const f = A[i][c] / A[rank][c]
      for (let j = c; j < cols; j++) A[i][j] -= f * A[rank][j]
    }
    rank++
  }
  return rank
}

const rv = (r: Rng, n: number, lo = -6, hi = 6): Vec => Array.from({ length: n }, () => r.int(lo, hi))
const rm = (r: Rng, n: number, m: number, lo = -4, hi = 5): Mat => Array.from({ length: n }, () => rv(r, m, lo, hi))

function tupleCard(add: (g: G) => void, q: string, v: Vec, x: string, m: string, tol?: string) {
  add({ q, a: tex(col(v)), chk: `tuple${tol ? ` tol=${tol}` : ''} :: ${tup(v)}`, x, m })
}
function matCard(add: (g: G) => void, q: string, M: Mat, x: string, m: string, tol?: string) {
  add({ q, a: tex(mat(M)), chk: `mat${tol ? ` tol=${tol}` : ''} :: ${matExp(M)}`, x, m })
}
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
const kwCard = (add: (g: G) => void, q: string, a: string, kw: string, x: string, w: string[], m: string) => add({ q, a, chk: `kw :: ${kw}`, x, w, m })

// ----------------------------------------------------------------------------------------------
// Vectors
// ----------------------------------------------------------------------------------------------
T['Vector notation'] = (r, add) => {
  for (let i = 0; i < 4; i++) {
    const v = rv(r, 3, -5, 6)
    tupleCard(add, `Write $${v[0]}\\mathbf i${sgn(v[1])}\\mathbf j${sgn(v[2])}\\mathbf k$ as a column vector.`, v, `The coefficients of $\\mathbf i,\\mathbf j,\\mathbf k$ are the components: $${row(v)}$.`, 'm1')
  }
  kwCard(add, 'What do $\\mathbf i$, $\\mathbf j$ and $\\mathbf k$ denote?', 'Unit vectors along the $x$, $y$ and $z$ axes.', '(unit) ; (x|axis|axes|direction)', 'Any 3D vector is $v_x\\mathbf i+v_y\\mathbf j+v_z\\mathbf k$, with $\\mathbf i=(1,0,0)$, $\\mathbf j=(0,1,0)$, $\\mathbf k=(0,0,1)$.', ['The imaginary unit', 'Matrices of size $1\\times1$', 'The three Euler angles'], 'm1*')
  kwCard(add, 'What is the difference between a scalar and a vector?', 'A scalar has magnitude only; a vector has magnitude and direction.', '(magnitude) ; (direction)', 'Examples: mass, speed and energy are scalars; displacement, velocity and force are vectors.', ['A scalar is always positive; a vector may be negative', 'A vector has no magnitude', 'Scalars have direction; vectors have only magnitude'], 'm1')
  kwCard(add, 'How are vectors commonly written by hand and in print?', 'With an arrow above ($\\vec v$), underlined, or in bold ($\\mathbf v$).', '(arrow|bold|underline|vec|overline)', 'Components may be written as a column $\\begin{pmatrix}v_1\\\\v_2\\end{pmatrix}$ or a row $(v_1,v_2)$.', ['With a hat only', 'With a tilde', 'Vectors have no special notation'], 'm1')
  kwCard(add, 'What does $\\hat{\\mathbf v}$ (with a hat) usually denote?', 'The unit vector in the direction of $\\mathbf v$: $\\hat{\\mathbf v}=\\mathbf v/|\\mathbf v|$.', '(unit) ; (direction|length 1|magnitude 1|norm 1)', 'A unit vector has length $1$ and only carries direction.', ['The zero vector', 'The conjugate of $\\mathbf v$', 'The negative of $\\mathbf v$'], 'm1*')
}

T['Vector components'] = (r, add) => {
  for (let i = 0; i < 5; i++) {
    const A = rv(r, 3, -4, 5)
    const B = rv(r, 3, -4, 5)
    tupleCard(add, `Find the vector $\\overrightarrow{AB}$ from $A=${row(A)}$ to $B=${row(B)}$.`, B.map((b, k) => b - A[k]), 'Subtract the start from the end: $\\overrightarrow{AB}=B-A$ (end minus start).', 'p1')
  }
  for (const [mag, deg] of [[10, 30], [5, 53.13], [8, 60], [12, 45]] as Array<[number, number]>) {
    const v = [mag * Math.cos((deg * Math.PI) / 180), mag * Math.sin((deg * Math.PI) / 180)]
    add({ q: `A vector of magnitude $${mag}$ makes an angle of $${deg}^\\circ$ with the $x$-axis. Find its components $(v_x,\\,v_y)$ to 3 significant figures.`, a: tex(`(${fx(Number(v[0].toPrecision(3)))},\\ ${fx(Number(v[1].toPrecision(3)))})`), chk: `tuple tol=0.5% :: ${tup(v)}`, x: `$v_x=${mag}\\cos${deg}^\\circ=${fx(v[0], 3)}$ and $v_y=${mag}\\sin${deg}^\\circ=${fx(v[1], 3)}$.`, m: 'p2' })
  }
  kwCard(add, 'Given components $(v_x, v_y)$, how do you find the direction angle $\\theta$ of the vector?', '$\\theta=\\arctan(v_y/v_x)$, adjusting for the quadrant.', '(tan|atan|arctan)', 'Use $\\operatorname{atan2}(v_y,v_x)$ or check the quadrant: $\\arctan$ only returns angles in $(-90^\\circ,90^\\circ)$.', ['$\\theta=\\arcsin(v_x/v_y)$', '$\\theta=v_y/v_x$', '$\\theta=\\cos(v_x)$'], 'm1*')
  numAns(add, r, 'A vector has components $(6,\\,8)$. What angle does it make with the $x$-axis, in degrees?', (Math.atan2(8, 6) * 180) / Math.PI, '$\\theta=\\arctan\\dfrac86=53.13^\\circ$.', 'p2', { tol: '0.2%' })
}

T['Vector addition and subtraction'] = (r, add) => {
  for (let i = 0; i < 5; i++) {
    const n = i % 2 === 0 ? 2 : 3
    const a = rv(r, n, -6, 8)
    const b = rv(r, n, -6, 8)
    tupleCard(add, `Compute $${col(a)}+${col(b)}$.`, a.map((x, k) => x + b[k]), 'Add corresponding components.', 'p1')
    tupleCard(add, `Compute $${col(a)}-${col(b)}$.`, a.map((x, k) => x - b[k]), 'Subtract corresponding components.', 'p1')
  }
  kwCard(add, 'State the triangle (head-to-tail) rule for adding vectors.', 'Place the tail of the second vector at the head of the first; the sum runs from the first tail to the second head.', '(tail|head) ; (head|tail)', 'Equivalently the parallelogram rule. Vector addition is commutative and associative.', ['Add the magnitudes of the vectors', 'Place both vectors at the origin and join their heads', 'Multiply the magnitudes and add the angles'], 'm1')
  numAns(add, r, 'Two forces of $3$ N (east) and $4$ N (north) act on a body. What is the magnitude of the resultant force in newtons?', 5, '$\\sqrt{3^2+4^2}=5$ N. Perpendicular vectors add like the sides of a right triangle.', 'p1')
}

T['Scalar multiplication'] = (r, add) => {
  for (let i = 0; i < 6; i++) {
    const k = r.pick([2, 3, -1, -2, 4, 0.5, -3])
    const v = rv(r, i % 2 ? 3 : 2, -6, 8).map((x) => (k === 0.5 ? x * 2 : x))
    tupleCard(add, `Compute $${fx(k)}${col(v)}$.`, v.map((x) => k * x), `Multiply every component by $${fx(k)}$.`, 'p1')
  }
  kwCard(add, 'What is the geometric effect of multiplying a vector by a negative scalar?', 'It reverses the direction and scales the length by $|k|$.', '(revers|opposite|flip) ; (length|magnitude|scale|stretch)', 'For $|k|>1$ the vector stretches; for $|k|<1$ it shrinks.', ['It rotates the vector by $90^\\circ$', 'It leaves the direction unchanged', 'It reflects the vector in the $x$-axis'], 'm1')
  kwCard(add, 'When are two non-zero vectors $\\mathbf a$ and $\\mathbf b$ parallel?', 'When one is a scalar multiple of the other: $\\mathbf a=k\\mathbf b$.', '(scalar|multiple|k) ', 'The scalar $k$ can be negative (antiparallel).', ['When $\\mathbf a\\cdot\\mathbf b=0$', 'When $|\\mathbf a|=|\\mathbf b|$', 'When $\\mathbf a\\times\\mathbf b\\ne0$'], 'm1*')
}

T['Magnitude'] = (r, add) => {
  for (const v of [[3, 4], [5, 12], [8, 15], [6, 8], [7, 24], [1, 2, 2], [2, 3, 6], [4, 4, 7]] as Vec[]) {
    numAns(add, r, `Find $|${row(v)}|$.`, norm(v), `$|\\mathbf v|=\\sqrt{${v.map((x) => `${x}^2`).join('+')}}=\\sqrt{${dot(v, v)}}=${fx(norm(v))}$.`, 'p1')
  }
  for (const v of [[1, 1], [2, 3], [1, 2, 3], [2, -1, 2]] as Vec[]) {
    numAns(add, r, `Find $|${row(v)}|$ to 3 significant figures.`, Number(norm(v).toPrecision(3)), `$\\sqrt{${dot(v, v)}}\\approx${fx(Number(norm(v).toPrecision(3)))}$.`, 'p1', { tol: '0.3%' })
  }
  add({ q: 'State the formula for the magnitude of $\\mathbf v=(v_1,v_2,v_3)$.', a: '$|\\mathbf v|=\\sqrt{v_1^2+v_2^2+v_3^2}$', chk: 'expr :: sqrt(v_1^2+v_2^2+v_3^2)', x: 'It is Pythagoras\' theorem extended to three dimensions, and equals $\\sqrt{\\mathbf v\\cdot\\mathbf v}$.', w: ['$v_1+v_2+v_3$', '$\\sqrt{v_1+v_2+v_3}$', '$v_1^2+v_2^2+v_3^2$'], m: 'm1*' })
}

T['Unit vectors'] = (r, add) => {
  for (const v of [[3, 4], [5, 12], [1, 2, 2], [2, 3, 6], [0, -4], [6, 8], [2, -2, 1]] as Vec[]) {
    const n = norm(v)
    add({ q: `Find the unit vector in the direction of $${row(v)}$.`, a: tex(col(v.map((x) => x / n)).replace(/(-?\d+(\.\d+)?)/g, (m) => m)), chk: `tuple tol=0.1% :: ${tup(v.map((x) => x / n))}`, x: `$|\\mathbf v|=${fx(n)}$, so $\\hat{\\mathbf v}=\\dfrac{1}{${fx(n)}}${row(v)}$.`, m: 'p2' })
  }
  kwCard(add, 'What is the magnitude of any unit vector?', '$1$', '(1|one|unity)', 'A unit vector is defined as having length $1$; divide any non-zero vector by its length to get one.', ['$0$', 'It depends on the direction', '$\\sqrt2$'], 'm1')
  numAns(add, r, 'For what value of $k>0$ is $(k,\\ k)$ a unit vector? Give $k$ to 3 d.p.', 1 / Math.sqrt(2), '$\\sqrt{2k^2}=1\\Rightarrow k=\\dfrac1{\\sqrt2}\\approx0.707$.', 'p2', { tol: '0.3%' })
}

T['Dot product'] = (r, add) => {
  for (let i = 0; i < 6; i++) {
    const n = i % 2 ? 3 : 2
    const a = rv(r, n, -5, 6)
    const b = rv(r, n, -5, 6)
    numAns(add, r, `Compute $${col(a)}\\cdot${col(b)}$.`, dot(a, b), `Multiply corresponding components and add: $${a.map((x, k) => `(${x})(${b[k]})`).join('+')}=${dot(a, b)}$.`, 'p1')
  }
  add({ q: 'Give the geometric definition of the dot product in terms of the angle $\\theta$ between $\\mathbf a$ and $\\mathbf b$.', a: '$\\mathbf a\\cdot\\mathbf b=|\\mathbf a||\\mathbf b|\\cos\\theta$', chk: 'expr :: abs(a)*abs(b)*cos(theta)', alt: ['|a||b|cos theta'], x: 'The dot product is a scalar; it is zero for perpendicular vectors and maximal for parallel ones.', w: ['$\\mathbf a\\cdot\\mathbf b=|\\mathbf a||\\mathbf b|\\sin\\theta$', '$\\mathbf a\\cdot\\mathbf b=|\\mathbf a|+|\\mathbf b|\\cos\\theta$', '$\\mathbf a\\cdot\\mathbf b=|\\mathbf a||\\mathbf b|\\tan\\theta$'], m: 'm1*' })
  for (const [a, b] of [[[2, 3], [3, -2]], [[1, 2, 3], [2, -1, 0]], [[4, 1], [-1, 4]]] as Array<[Vec, Vec]>) {
    kwCard(add, `Are $${row(a)}$ and $${row(b)}$ perpendicular?`, `Yes: the dot product is $${dot(a, b)}=0$.`, '(yes|perpendicular|orthogonal)', 'Two non-zero vectors are perpendicular exactly when $\\mathbf a\\cdot\\mathbf b=0$.', ['No: the dot product is non-zero', 'No: they are parallel', 'Only if their magnitudes are equal'], 'p1')
  }
  numAns(add, r, 'A force $\\mathbf F=(3,4)$ N moves an object through displacement $\\mathbf d=(2,1)$ m. Find the work done in joules.', 10, '$W=\\mathbf F\\cdot\\mathbf d=3(2)+4(1)=10$ J.', 'p1*')
  kwCard(add, 'List three properties of the dot product.', 'Commutative ($\\mathbf a\\cdot\\mathbf b=\\mathbf b\\cdot\\mathbf a$), distributive over addition, and $\\mathbf a\\cdot\\mathbf a=|\\mathbf a|^2$.', '(commut) ; (distribut) ; (magnitude|squared|\\|a\\|)', 'The dot product returns a scalar, so $(\\mathbf a\\cdot\\mathbf b)\\cdot\\mathbf c$ is meaningless.', ['It is anticommutative', 'It returns a vector perpendicular to both', 'It is only defined in 3D'], 'm1')
}

T['Cross product'] = (r, add) => {
  for (let i = 0; i < 6; i++) {
    const a = rv(r, 3, -4, 5)
    const b = rv(r, 3, -4, 5)
    tupleCard(add, `Compute $${col(a)}\\times${col(b)}$.`, cross(a, b), `Use $\\begin{vmatrix}\\mathbf i&\\mathbf j&\\mathbf k\\\\a_1&a_2&a_3\\\\b_1&b_2&b_3\\end{vmatrix}$: $(a_2b_3-a_3b_2,\\ a_3b_1-a_1b_3,\\ a_1b_2-a_2b_1)=${row(cross(a, b))}$.`, 'p2')
  }
  tupleCard(add, 'Compute $\\mathbf i\\times\\mathbf j$.', [0, 0, 1], '$\\mathbf i\\times\\mathbf j=\\mathbf k$ (right-hand rule); also $\\mathbf j\\times\\mathbf k=\\mathbf i$ and $\\mathbf k\\times\\mathbf i=\\mathbf j$.', 'm1*')
  kwCard(add, 'State the direction and magnitude of $\\mathbf a\\times\\mathbf b$.', 'It is perpendicular to both $\\mathbf a$ and $\\mathbf b$ (right-hand rule) with magnitude $|\\mathbf a||\\mathbf b|\\sin\\theta$.', '(perpendicular|orthogonal|normal) ; (sin|area|parallelogram)', 'The magnitude equals the area of the parallelogram spanned by $\\mathbf a$ and $\\mathbf b$.', ['Parallel to $\\mathbf a$ with magnitude $|\\mathbf a||\\mathbf b|\\cos\\theta$', 'In the plane of $\\mathbf a$ and $\\mathbf b$ with magnitude $|\\mathbf a||\\mathbf b|$', 'It is a scalar equal to $|\\mathbf a||\\mathbf b|\\sin\\theta$'], 'm1*')
  kwCard(add, 'Is the cross product commutative? What is $\\mathbf b\\times\\mathbf a$ in terms of $\\mathbf a\\times\\mathbf b$?', 'No: $\\mathbf b\\times\\mathbf a=-\\,\\mathbf a\\times\\mathbf b$ (anticommutative).', '(no|not|anti) ; (-|negative|minus|opposite)', 'Swapping the order flips the direction by the right-hand rule.', ['Yes: they are equal', '$\\mathbf b\\times\\mathbf a=\\tfrac12\\mathbf a\\times\\mathbf b$', 'They are perpendicular'], 'm1*')
  numAns(add, r, 'Find the area of the parallelogram spanned by $(3,0,0)$ and $(1,2,0)$.', 6, '$|\\mathbf a\\times\\mathbf b|=|(0,0,6)|=6$.', 'p2')
  numAns(add, r, 'What is $|\\mathbf a\\times\\mathbf b|$ if $\\mathbf a\\parallel\\mathbf b$?', 0, 'Parallel vectors have $\\sin\\theta=0$, so the cross product is the zero vector.', 'c1')
}

T['Angles between vectors'] = (r, add) => {
  add({ q: 'Write the formula for the angle $\\theta$ between vectors $\\mathbf a$ and $\\mathbf b$.', a: '$\\cos\\theta=\\dfrac{\\mathbf a\\cdot\\mathbf b}{|\\mathbf a||\\mathbf b|}$', chk: 'kw :: (dot|a\\.b|a·b) ; (magnitude|\\|a\\|) ; (cos)', x: 'Rearranged from $\\mathbf a\\cdot\\mathbf b=|\\mathbf a||\\mathbf b|\\cos\\theta$.', w: ['$\\sin\\theta=\\dfrac{\\mathbf a\\cdot\\mathbf b}{|\\mathbf a||\\mathbf b|}$', '$\\cos\\theta=\\dfrac{|\\mathbf a\\times\\mathbf b|}{|\\mathbf a||\\mathbf b|}$', '$\\theta=\\mathbf a\\cdot\\mathbf b$'], m: 'm1*' })
  for (const [a, b] of [[[1, 0], [1, 1]], [[1, 0], [0, 1]], [[1, 1], [-1, 1]], [[3, 4], [4, 3]], [[1, 2, 2], [2, 1, 2]], [[1, 0, 0], [1, 1, 1]]] as Array<[Vec, Vec]>) {
    const th = (Math.acos(dot(a, b) / (norm(a) * norm(b))) * 180) / Math.PI
    numAns(add, r, `Find the angle between $${row(a)}$ and $${row(b)}$ in degrees (1 d.p.).`, Number(th.toFixed(1)), `$\\cos\\theta=\\dfrac{${dot(a, b)}}{${fx(norm(a), 3)}\\times${fx(norm(b), 3)}}$, so $\\theta=${fx(th, 1)}^\\circ$.`, 'p2', { tol: '0.2%' })
  }
}

T['Projections'] = (r, add) => {
  add({ q: 'State the formula for the vector projection of $\\mathbf a$ onto $\\mathbf b$.', a: '$\\operatorname{proj}_{\\mathbf b}\\mathbf a=\\dfrac{\\mathbf a\\cdot\\mathbf b}{\\mathbf b\\cdot\\mathbf b}\\,\\mathbf b$', chk: 'kw :: (dot|a\\.b) ; (b\\.b|\\|b\\|\\^2|square) ; b', x: 'The scalar projection is $\\dfrac{\\mathbf a\\cdot\\mathbf b}{|\\mathbf b|}$, the signed length of the shadow of $\\mathbf a$ on $\\mathbf b$.', w: ['$\\dfrac{\\mathbf a\\cdot\\mathbf b}{|\\mathbf a|}\\mathbf a$', '$\\dfrac{\\mathbf a\\times\\mathbf b}{|\\mathbf b|}$', '$(\\mathbf a\\cdot\\mathbf b)\\mathbf b$'], m: 'm1*' })
  for (let i = 0; i < 5; i++) {
    const n = i % 2 ? 3 : 2
    const a = rv(r, n, -4, 6)
    const b = rv(r, n, -3, 4)
    if (dot(b, b) === 0) continue
    const k = dot(a, b) / dot(b, b)
    tupleCard(add, `Find the projection of $${row(a)}$ onto $${row(b)}$.`, b.map((x) => k * x), `$k=\\dfrac{\\mathbf a\\cdot\\mathbf b}{\\mathbf b\\cdot\\mathbf b}=\\dfrac{${dot(a, b)}}{${dot(b, b)}}$, so the projection is $k\\mathbf b$.`, 'p2', '0.1%')
  }
  for (const [a, b] of [[[3, 4], [1, 0]], [[2, 2], [3, 4]], [[5, 0], [1, 1]]] as Array<[Vec, Vec]>) {
    numAns(add, r, `Find the scalar projection of $${row(a)}$ onto $${row(b)}$.`, dot(a, b) / norm(b), `$\\dfrac{\\mathbf a\\cdot\\mathbf b}{|\\mathbf b|}=\\dfrac{${dot(a, b)}}{${fx(norm(b), 3)}}=${fx(dot(a, b) / norm(b), 3)}$.`, 'p2', { tol: '0.2%' })
  }
}

// ----------------------------------------------------------------------------------------------
// Matrices
// ----------------------------------------------------------------------------------------------
T['Matrix notation'] = (r, add) => {
  for (const [m, n] of [[2, 3], [3, 2], [4, 1], [1, 5], [3, 3]] as Array<[number, number]>) {
    add({ q: `How many rows and columns does an $${m}\\times${n}$ matrix have? (Give rows, columns.)`, a: tex(`${m}\\text{ rows},\\ ${n}\\text{ columns}`), chk: `tuple :: (${m}, ${n})`, x: 'An $m\\times n$ matrix has $m$ rows and $n$ columns (rows first).', m: 'm1' })
  }
  for (let i = 0; i < 3; i++) {
    const M = rm(r, 3, 3, -5, 9)
    const [p, q] = [r.int(1, 3), r.int(1, 3)]
    numAns(add, r, `For $A=${mat(M)}$, what is $a_{${p}${q}}$?`, M[p - 1][q - 1], `$a_{ij}$ is in row $i$, column $j$: $a_{${p}${q}}=${M[p - 1][q - 1]}$.`, 'p1')
  }
  kwCard(add, 'What is a square matrix, and what is a diagonal matrix?', 'Square: same number of rows and columns. Diagonal: all entries off the main diagonal are zero.', '(square) ; (diagonal) ; (zero|0)', 'Identity matrices are diagonal; diagonal matrices are easy to multiply and invert.', ['Square: all entries equal. Diagonal: all entries are on the first row', 'Square: determinant $1$. Diagonal: the entries are $1$', 'They are the same thing'], 'm1')
  kwCard(add, 'What does it mean for two matrices to have the same dimensions (order)?', 'They have the same number of rows and the same number of columns.', '(same|equal) ; (row) ; (column)', 'Matrices can be added or subtracted only if their dimensions match.', ['Their determinants are equal', 'They have the same entries', 'They have the same trace'], 'm1')
}

T['Matrix addition and multiplication'] = (r, add) => {
  for (let i = 0; i < 4; i++) {
    const A = rm(r, 2, 2)
    const B = rm(r, 2, 2)
    matCard(add, `Compute $${mat(A)}+${mat(B)}$.`, A.map((rw, a) => rw.map((x, b) => x + B[a][b])), 'Add corresponding entries.', 'p1')
  }
  for (let i = 0; i < 6; i++) {
    const A = rm(r, 2, 2, -3, 4)
    const B = rm(r, 2, 2, -3, 4)
    matCard(add, `Compute $${mat(A)}${mat(B)}$.`, mul(A, B), 'Row-by-column: entry $(i,j)$ is the dot product of row $i$ of the first with column $j$ of the second.', 'p2')
  }
  for (let i = 0; i < 2; i++) {
    const A = rm(r, 2, 3, -2, 3)
    const B = rm(r, 3, 2, -2, 3)
    matCard(add, `Compute $${mat(A)}${mat(B)}$.`, mul(A, B), 'A $2\\times3$ times a $3\\times2$ matrix gives a $2\\times2$ matrix.', 'p3')
  }
  kwCard(add, 'When can two matrices $A$ and $B$ be multiplied, and what is the size of $AB$?', 'When the number of columns of $A$ equals the number of rows of $B$; $AB$ is (rows of $A$) $\\times$ (columns of $B$).', '(column) ; (row) ; (equal|same|match)', 'An $m\\times n$ matrix times an $n\\times p$ matrix is $m\\times p$.', ['When both are square', 'When they have the same dimensions', 'Whenever their determinants are non-zero'], 'm1*')
  kwCard(add, 'Is matrix multiplication commutative? Give the general statement.', 'No: in general $AB\\neq BA$.', '(no|not) ', 'Counter-example: $\\begin{pmatrix}1&1\\\\0&1\\end{pmatrix}\\begin{pmatrix}1&0\\\\1&1\\end{pmatrix}\\ne\\begin{pmatrix}1&0\\\\1&1\\end{pmatrix}\\begin{pmatrix}1&1\\\\0&1\\end{pmatrix}$. It is associative: $(AB)C=A(BC)$.', ['Yes, always', 'Yes, for square matrices', 'Only for diagonal matrices of different sizes'], 'm1*')
}

T['Matrix transpose'] = (r, add) => {
  for (let i = 0; i < 5; i++) {
    const n = r.pick([2, 3])
    const m = r.pick([2, 3])
    const A = rm(r, n, m, -5, 9)
    matCard(add, `Find the transpose $A^{\\mathsf T}$ of $A=${mat(A)}$.`, transpose(A), 'Swap rows and columns: $(A^{\\mathsf T})_{ij}=A_{ji}$.', 'p1')
  }
  kwCard(add, 'State the rule for the transpose of a product $(AB)^{\\mathsf T}$.', '$(AB)^{\\mathsf T}=B^{\\mathsf T}A^{\\mathsf T}$ (the order reverses).', '(b|B) ; (reverse|order|b\\^T a\\^T)', 'The same reversal applies to inverses: $(AB)^{-1}=B^{-1}A^{-1}$.', ['$(AB)^{\\mathsf T}=A^{\\mathsf T}B^{\\mathsf T}$', '$(AB)^{\\mathsf T}=AB$', '$(AB)^{\\mathsf T}=A^{-1}B^{-1}$'], 'm1*')
  kwCard(add, 'What is a symmetric matrix?', 'A matrix equal to its own transpose: $A^{\\mathsf T}=A$.', '(transpose|a\\^T) ; (equal|same|itself)', 'Symmetric real matrices have real eigenvalues and orthogonal eigenvectors.', ['A matrix with $\\det A=1$', 'A matrix with all entries equal', 'A matrix whose inverse equals its transpose'], 'm1')
  kwCard(add, 'What is $(A^{\\mathsf T})^{\\mathsf T}$?', '$A$', '(a|itself|original)', 'Transposing twice returns the original matrix.', ['$-A$', '$A^{-1}$', '$A^2$'], 'm1')
}

T['Identity matrix'] = (r, add) => {
  kwCard(add, 'What is the $2\\times2$ identity matrix?', '$I=\\begin{pmatrix}1&0\\\\0&1\\end{pmatrix}$', '(1) ; (0) ; (diagonal)', 'Ones on the main diagonal, zeros elsewhere. It plays the role of the number $1$: $AI=IA=A$.', ['$\\begin{pmatrix}0&1\\\\1&0\\end{pmatrix}$', '$\\begin{pmatrix}1&1\\\\1&1\\end{pmatrix}$', '$\\begin{pmatrix}0&0\\\\0&0\\end{pmatrix}$'], 'm1*')
  matCard(add, 'Write down the $3\\times3$ identity matrix.', [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 'The identity has $1$s on the diagonal and $0$s elsewhere.', 'm1')
  for (let i = 0; i < 3; i++) {
    const A = rm(r, 2, 2, -4, 6)
    matCard(add, `Compute $${mat(A)}\\begin{pmatrix}1&0\\\\0&1\\end{pmatrix}$.`, A, 'Multiplying by the identity leaves a matrix unchanged.', 'p1')
  }
  kwCard(add, 'If $A$ is invertible, what does $AA^{-1}$ equal?', 'The identity matrix $I$.', '(identity|i)', 'The inverse is defined by $AA^{-1}=A^{-1}A=I$.', ['The zero matrix', '$A^2$', 'The matrix $A^{\\mathsf T}$'], 'm1')
  numAns(add, r, 'What is the determinant of the $n\\times n$ identity matrix?', 1, 'The product of the diagonal entries of a triangular matrix is its determinant: $1\\cdot1\\cdots1=1$.', 'm1')
}

T['Determinants'] = (r, add) => {
  for (let i = 0; i < 5; i++) {
    const A = rm(r, 2, 2, -5, 7)
    numAns(add, r, `Find $\\det\\!${mat(A)}$.`, det2(A), `$\\det\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}=ad-bc=(${A[0][0]})(${A[1][1]})-(${A[0][1]})(${A[1][0]})=${det2(A)}$.`, 'p1')
  }
  for (let i = 0; i < 4; i++) {
    const A = rm(r, 3, 3, -3, 4)
    numAns(add, r, `Find $\\det\\!${mat(A)}$.`, det3(A), `Expand along the first row: $${A[0][0]}(${A[1][1] * A[2][2] - A[1][2] * A[2][1]})-(${A[0][1]})(${A[1][0] * A[2][2] - A[1][2] * A[2][0]})+(${A[0][2]})(${A[1][0] * A[2][1] - A[1][1] * A[2][0]})=${det3(A)}$.`, 'p3')
  }
  kwCard(add, 'What does $\\det A=0$ tell you about a square matrix $A$?', '$A$ is singular (not invertible); its rows/columns are linearly dependent.', '(singular|not invertible|no inverse|dependent)', 'Geometrically the transformation collapses space onto a lower dimension (zero area/volume).', ['$A$ is the zero matrix', '$A$ is the identity', '$A$ has a unique inverse'], 'm1*')
  kwCard(add, 'What is the geometric meaning of $|\\det A|$ for a $2\\times2$ matrix?', 'The factor by which $A$ scales areas.', '(area|scale|scaling|factor)', 'A negative determinant means the orientation is flipped (a reflection component).', ['The length of the first column', 'The angle of rotation', 'The sum of the eigenvalues'], 'm1')
  numAns(add, r, 'If $\\det A=3$ for a $2\\times2$ matrix $A$, find $\\det(2A)$.', 12, 'Scaling an $n\\times n$ matrix by $k$ multiplies its determinant by $k^n$: $2^2\\cdot3=12$.', 'c2*')
  numAns(add, r, 'If $\\det A=4$ and $\\det B=5$, find $\\det(AB)$.', 20, '$\\det(AB)=\\det A\\det B=20$.', 'm1')
}

T['Inverse matrices'] = (r, add) => {
  add({ q: 'State the inverse of $\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}$.', a: '$\\dfrac1{ad-bc}\\begin{pmatrix}d&-b\\\\-c&a\\end{pmatrix}$', chk: 'kw :: (ad-bc|determinant|det) ; (swap|d) ; (negat|-b|-c)', x: 'Swap the diagonal entries, negate the off-diagonals, and divide by the determinant. It exists only if $ad-bc\\ne0$.', w: ['$\\dfrac1{ad-bc}\\begin{pmatrix}a&-b\\\\-c&d\\end{pmatrix}$', '$\\dfrac1{ad+bc}\\begin{pmatrix}d&-b\\\\-c&a\\end{pmatrix}$', '$\\dfrac1{ad-bc}\\begin{pmatrix}d&b\\\\c&a\\end{pmatrix}$'], m: 'm1*' })
  let n = 0
  let guard = 0
  while (n < 7 && guard++ < 100) {
    const A = rm(r, 2, 2, -4, 6)
    const d = det2(A)
    if (d === 0 || Math.abs(d) > 7) continue
    const inv: Mat = [[A[1][1] / d, -A[0][1] / d], [-A[1][0] / d, A[0][0] / d]]
    matCard(add, `Find the inverse of $${mat(A)}$.`, inv, `$\\det=${d}$, so $A^{-1}=\\dfrac1{${d}}\\begin{pmatrix}${A[1][1]}&${-A[0][1]}\\\\${-A[1][0]}&${A[0][0]}\\end{pmatrix}$.`, 'p2', '0.1%')
    n++
  }
  kwCard(add, 'State the rule for the inverse of a product $(AB)^{-1}$.', '$(AB)^{-1}=B^{-1}A^{-1}$', '(b|B) ; (a|A) ; (reverse|order|b\\^-1)', 'Think of putting on socks then shoes: to undo, remove the shoes first.', ['$(AB)^{-1}=A^{-1}B^{-1}$', '$(AB)^{-1}=\\dfrac1{AB}$ entrywise', '$(AB)^{-1}=A^{\\mathsf T}B^{\\mathsf T}$'], 'm1*')
  kwCard(add, 'When does a square matrix have an inverse?', 'Exactly when its determinant is non-zero (equivalently, full rank).', '(determinant|det) ; (non-zero|nonzero|not zero|≠|neq)', 'Invertible $\\iff$ $\\det\\ne0$ $\\iff$ rank $n$ $\\iff$ columns independent.', ['When all entries are non-zero', 'When it is symmetric', 'When its trace is non-zero'], 'm1*')
}

T['Matrix-vector multiplication'] = (r, add) => {
  for (let i = 0; i < 6; i++) {
    const n = i % 3 === 2 ? 3 : 2
    const A = rm(r, n, n, -3, 4)
    const v = rv(r, n, -3, 5)
    tupleCard(add, `Compute $${mat(A)}${col(v)}$.`, mulv(A, v), 'Each entry of the result is a row of $A$ dotted with $\\mathbf v$.', 'p2')
  }
  for (const th of [90, 180]) {
    const c = Math.round(Math.cos((th * Math.PI) / 180))
    const s = Math.round(Math.sin((th * Math.PI) / 180))
    const R: Mat = [[c, -s], [s, c]]
    tupleCard(add, `Rotate $(2,\\ 1)$ by $${th}^\\circ$ anticlockwise using $R=${mat(R)}$.`, mulv(R, [2, 1]), `$R\\mathbf v=${row(mulv(R, [2, 1]))}$.`, 'p2')
  }
  kwCard(add, 'Interpret $A\\mathbf x$ in terms of the columns of $A$.', 'A linear combination of the columns of $A$ with the entries of $\\mathbf x$ as weights.', '(linear combination|combination|weighted|columns)', '$A\\mathbf x=x_1\\mathbf a_1+x_2\\mathbf a_2+\\cdots$. This is why the column space is the span of the columns.', ['A dot product of $A$ with $\\mathbf x$', 'The transpose of $\\mathbf x$ scaled by $A$', 'A cross product'], 'm1*')
}

// ----------------------------------------------------------------------------------------------
// Systems of equations
// ----------------------------------------------------------------------------------------------
function system2(r: Rng) {
  for (;;) {
    const A = rm(r, 2, 2, -4, 5)
    if (det2(A) === 0) continue
    const x = rv(r, 2, -4, 6)
    return { A, x, b: mulv(A, x) }
  }
}
function system3(r: Rng) {
  for (;;) {
    const A = rm(r, 3, 3, -3, 4)
    if (det3(A) === 0) continue
    const x = rv(r, 3, -3, 5)
    return { A, x, b: mulv(A, x) }
  }
}
const eq = (row: number[], b: number, vars = ['x', 'y', 'z']) => {
  let s = ''
  row.forEach((c, i) => {
    if (!c) return
    const body = `${Math.abs(c) === 1 ? '' : Math.abs(c)}${vars[i]}`
    s += s ? (c < 0 ? '-' : '+') + body : (c < 0 ? '-' : '') + body
  })
  return `${s || '0'}=${b}`
}

T['Linear systems'] = (r, add) => {
  for (let i = 0; i < 5; i++) {
    const { A, x, b } = system2(r)
    tupleCard(add, `Solve $${eq(A[0], b[0])}$ and $${eq(A[1], b[1])}$. Give $(x,\\,y)$.`, x, solve2(A, b, x), 'p2')
  }
  for (let i = 0; i < 3; i++) {
    const { A, x, b } = system3(r)
    tupleCard(add, `Solve $${eq(A[0], b[0])}$, $${eq(A[1], b[1])}$, $${eq(A[2], b[2])}$. Give $(x,\\,y,\\,z)$.`, x, solve3(A, b, x), 'p3')
  }
  kwCard(add, 'Geometrically, what is the solution set of a $2\\times2$ linear system?', 'The intersection of two lines: a point, no point (parallel) or a whole line (coincident).', '(intersect|point|line) ', 'In 3D, each equation is a plane and the solution is where the three planes meet.', ['The area between two lines', 'The midpoint of the two lines', 'The sum of the two lines'], 'm1')
}

T['Substitution'] = (r, add) => {
  for (let i = 0; i < 5; i++) {
    const x = r.int(-4, 6)
    const m = r.pick([2, 3, -1, -2])
    const c = r.int(-4, 5)
    const y = m * x + c
    const p = r.pick([1, 2, 3])
    const q = r.pick([1, -1, 2])
    add({ q: `Solve by substitution: $y=${m === 1 ? '' : m === -1 ? '-' : m}x${sgn(c)}$ and $${p}x${q < 0 ? '-' : '+'}${Math.abs(q) === 1 ? '' : Math.abs(q)}y=${p * x + q * y}$. Give $(x,\\,y)$.`, a: tex(row([x, y])), chk: `tuple :: ${tup([x, y])}`, x: `Substitute $y=${m}x${sgn(c)}$ into the second equation: $${p}x${sgn(q)}(${m}x${sgn(c)})=${p * x + q * y}$, so $x=${x}$ and $y=${y}$.`, m: 'p2' })
  }
  kwCard(add, 'When is substitution the most convenient method for a linear system?', 'When one equation already expresses (or easily gives) one variable in terms of the other, e.g. a coefficient of $1$.', '(isolate|express|already|coefficient|solved for|one variable)', 'If both equations have awkward coefficients, elimination is usually quicker.', ['When the determinant is zero', 'When there are more equations than unknowns', 'It is never convenient'], 'c1')
  kwCard(add, 'Outline the substitution method.', 'Solve one equation for one variable, substitute into the other, solve, then back-substitute.', '(solve|isolate|rearrange) ; (substitut) ; (back|other|find)', 'Always check the solution in *both* original equations.', ['Add the equations to eliminate a variable', 'Multiply the equations together', 'Plot both equations and read off the intersection exactly'], 'm1')
}

T['Elimination'] = (r, add) => {
  for (let i = 0; i < 6; i++) {
    const { A, x, b } = system2(r)
    tupleCard(add, `Use elimination: $${eq(A[0], b[0])}$ and $${eq(A[1], b[1])}$. Give $(x,\\,y)$.`, x, solve2(A, b, x), 'p2')
  }
  kwCard(add, 'What is the key idea of elimination?', 'Add or subtract multiples of the equations to cancel one unknown.', '(add|subtract|combine|multiple) ; (cancel|eliminate|remove)', 'It is the basis of Gaussian elimination on larger systems.', ['Replace a variable with a number', 'Multiply the unknowns together', 'Differentiate each equation'], 'm1*')
  numAns(add, r, 'In $2x+3y=7$ and $4x-3y=5$, adding the equations gives $6x=12$. What is $x$?', 2, '$x=12/6=2$; then $3y=7-4=3$, $y=1$.', 'p1')
}

T['Gaussian elimination'] = (r, add) => {
  for (let i = 0; i < 4; i++) {
    const { A, x, b } = system3(r)
    tupleCard(add, `Solve by Gaussian elimination: $${eq(A[0], b[0])}$, $${eq(A[1], b[1])}$, $${eq(A[2], b[2])}$. Give $(x,y,z)$.`, x, solve3(A, b, x), 'p3')
  }
  kwCard(add, 'List the three elementary row operations.', 'Swap two rows; multiply a row by a non-zero constant; add a multiple of one row to another.', '(swap|interchange|exchange) ; (multipl|scale) ; (add)', 'These operations preserve the solution set of the system.', ['Square a row, take the transpose, invert', 'Delete a row, duplicate a row, negate a column', 'Swap two columns, scale a column, add columns'], 'm1*')
  kwCard(add, 'What is the goal of the forward phase of Gaussian elimination?', 'Reduce the augmented matrix to row echelon form (zeros below each pivot).', '(echelon|upper|triangular|zeros below|pivot)', 'Back-substitution then yields the unknowns from the bottom up.', ['Reduce it to the identity matrix', 'Make all entries positive', 'Transpose the augmented matrix'], 'm1')
}

T['Row reduction'] = (r, add) => {
  for (let i = 0; i < 5; i++) {
    const a = r.int(1, 3)
    const k = r.int(2, 4)
    const R1 = rv(r, 3, 1, 5)
    R1[0] = a
    const R2 = [a * k, r.int(-4, 5), r.int(-4, 5)]
    const out = R2.map((v, j) => v - k * R1[j])
    tupleCard(add, `Given $R_1=${row(R1)}$ and $R_2=${row(R2)}$, apply $R_2\\to R_2-${k}R_1$. What is the new $R_2$?`, out, `Subtract $${k}$ times row 1: $${row(R2)}-${k}${row(R1)}=${row(out)}$.`, 'p1')
  }
  kwCard(add, 'What is a pivot?', 'The first non-zero entry in a row of a matrix in echelon form (used to eliminate entries beneath it).', '(first|leading) ; (non-zero|nonzero|not zero)', 'The number of pivots equals the rank.', ['The largest entry in the matrix', 'The diagonal entry that equals 1 only', 'The last entry of each row'], 'm1')
  kwCard(add, 'Do elementary row operations change the solution set of a linear system?', 'No — row-equivalent augmented matrices have the same solutions.', '(no|not|same|unchang)', 'This is why we may row-reduce freely.', ['Yes, they change it', 'Only swapping rows changes it', 'Only scaling a row changes it'], 'm1*')
}

T['Reduced row echelon form'] = (r, add) => {
  for (let i = 0; i < 4; i++) {
    const { A, x, b } = system2(r)
    const aug = A.map((rw, k) => [...rw, b[k]])
    matCard(add, `Reduce the augmented matrix $${mat(aug)}$ to reduced row echelon form.`, [[1, 0, x[0]], [0, 1, x[1]]], `${solve2(A, b, x)}\nThe solution is unique, so the RREF is $[I\\mid\\mathbf x]$: the identity on the left and $(${x[0]},${x[1]})$ in the last column.`, 'p3')
  }
  kwCard(add, 'State the conditions for a matrix to be in reduced row echelon form.', 'Each pivot is $1$, each pivot is the only non-zero entry in its column, pivots move right going down, and zero rows are at the bottom.', '(pivot|leading) ; (1|one) ; (only|zero|0)', 'The RREF of a matrix is unique.', ['Every entry is $0$ or $1$', 'The diagonal contains only $1$s and the rest is arbitrary', 'The matrix is upper triangular with positive entries'], 'm1*')
  kwCard(add, 'Is the reduced row echelon form of a matrix unique?', 'Yes — every matrix has exactly one RREF (echelon form without the "reduced" is not unique).', '(yes|unique|one)', 'Different sequences of row operations lead to the same RREF.', ['No, it depends on the order of operations', 'Only for square matrices', 'Only for invertible matrices'], 'm1')
}

T['Matrix representation of systems'] = (r, add) => {
  for (let i = 0; i < 4; i++) {
    const { A, b } = system2(r)
    matCard(add, `Write $${eq(A[0], b[0])}$, $${eq(A[1], b[1])}$ in the form $A\\mathbf x=\\mathbf b$. What is $A$ (the coefficient matrix)?`, A, 'The entries of $A$ are the coefficients of $x$ and $y$ in each equation.', 'p1')
  }
  for (let i = 0; i < 2; i++) {
    const { A, b } = system2(r)
    const aug = A.map((rw, k) => [...rw, b[k]])
    matCard(add, `Write the augmented matrix for $${eq(A[0], b[0])}$, $${eq(A[1], b[1])}$.`, aug, 'The augmented matrix appends the right-hand-side column to the coefficients.', 'p1')
  }
  kwCard(add, 'Write a system of $m$ linear equations in $n$ unknowns in matrix form.', '$A\\mathbf x=\\mathbf b$ with $A$ an $m\\times n$ coefficient matrix, $\\mathbf x\\in\\mathbb R^n$ and $\\mathbf b\\in\\mathbb R^m$.', '(a|A) ; (x) ; (b)', 'Solving the system means finding all $\\mathbf x$ with $A\\mathbf x=\\mathbf b$.', ['$AB=\\mathbf x$', '$\\mathbf x\\mathbf b=A$', '$A+\\mathbf x=\\mathbf b$'], 'm1*')
}

T['Solving systems using inverse matrices'] = (r, add) => {
  for (let i = 0; i < 5; i++) {
    const { A, x, b } = system2(r)
    tupleCard(add, `Solve $${mat(A)}\\mathbf x=${col(b)}$ using $\\mathbf x=A^{-1}\\mathbf b$.`, x, `$\\det A=${det2(A)}$; $A^{-1}=\\dfrac1{${det2(A)}}\\begin{pmatrix}${A[1][1]}&${-A[0][1]}\\\\${-A[1][0]}&${A[0][0]}\\end{pmatrix}$, so $\\mathbf x=${row(x)}$.`, 'p3')
  }
  kwCard(add, 'If $A\\mathbf x=\\mathbf b$ and $A$ is invertible, what is $\\mathbf x$?', '$\\mathbf x=A^{-1}\\mathbf b$', '(a\\^-1|inverse) ; (b)', 'Multiply both sides on the *left* by $A^{-1}$. For large systems, row reduction is cheaper than computing $A^{-1}$.', ['$\\mathbf x=\\mathbf bA^{-1}$', '$\\mathbf x=A\\mathbf b$', '$\\mathbf x=\\mathbf b/A^{\\mathsf T}$'], 'm1*')
  kwCard(add, 'Why can the inverse method not be used when $\\det A=0$?', 'Because $A^{-1}$ does not exist when $A$ is singular.', '(inverse|invert) ; (not|no|doesn)', 'In that case the system has either no solution or infinitely many.', ['Because $A$ would be orthogonal', 'Because the system always has one solution', 'Because $\\mathbf b$ must be zero'], 'm1')
}

T['Determining whether systems have zero, one or infinitely many solutions'] = (r, add) => {
  for (let i = 0; i < 4; i++) {
    const { A } = system2(r)
    kwCard(add, `How many solutions does the system with coefficient matrix $${mat(A)}$ and any right-hand side have?`, `Exactly one, since $\\det A=${det2(A)}\\neq0$.`, '(one|unique|exactly 1|single)', 'A non-zero determinant means the lines intersect in exactly one point.', ['None', 'Infinitely many', 'Two'], 'p2')
  }
  for (const [a, b, c] of [[2, 4, 6], [3, 6, 9], [1, -2, 4]] as Array<[number, number, number]>) {
    kwCard(add, `How many solutions does the system $${a}x+${b}y=${c}$, $${2 * a}x+${2 * b}y=${2 * c}$ have?`, 'Infinitely many (the equations are multiples of each other).', '(infinit|many|line)', 'The second equation is $2\\times$ the first: both describe the same line.', ['None', 'Exactly one', 'Exactly two'], 'p2')
  }
  for (const [a, b, c] of [[1, 2, 3], [2, -1, 4], [3, 1, 5]] as Array<[number, number, number]>) {
    kwCard(add, `How many solutions does $${a}x+${b < 0 ? `(${b})` : b}y=${c}$, $${2 * a}x+${2 * b}y=${2 * c + 1}$ have?`, 'None (parallel lines: inconsistent).', '(no|zero|none|inconsistent|parallel)', 'The left sides are proportional but the right sides are not, so the equations contradict.', ['Exactly one', 'Infinitely many', 'Exactly two'], 'p2')
  }
  kwCard(add, 'State the rank criterion for the number of solutions of $A\\mathbf x=\\mathbf b$ in $n$ unknowns.', 'No solution if $\\operatorname{rank}A<\\operatorname{rank}[A|\\mathbf b]$; unique if both equal $n$; infinitely many if both are equal and $<n$.', '(rank) ; (n|unknown|variable) ; (infinit|unique|no solution)', 'This is the Rouché–Capelli theorem.', ['Solutions exist iff $\\det A=0$', 'One solution iff rank $=0$', 'Infinite solutions iff rank $=n$'], 'm2*')
}

// ----------------------------------------------------------------------------------------------
// Further essentials
// ----------------------------------------------------------------------------------------------
T['Linear independence'] = (r, add) => {
  for (const [a, b] of [[[1, 2], [2, 4]], [[1, 0], [0, 1]], [[2, 3], [4, 6]], [[1, 1], [1, -1]], [[3, 1], [-6, -2]], [[2, -1], [1, 3]]] as Array<[Vec, Vec]>) {
    const dep = det2([a, b]) === 0
    kwCard(add, `Are $${row(a)}$ and $${row(b)}$ linearly independent?`, dep ? 'No — one is a scalar multiple of the other.' : 'Yes — neither is a multiple of the other.', dep ? '(no|dependent|multiple)' : '(yes|independent)', `Two vectors in $\\mathbb R^2$ are independent iff $\\det[\\mathbf a\\ \\mathbf b]\\ne0$; here it is $${det2([a, b])}$.`, dep ? ['Yes, they are independent', 'Only if both are non-zero', 'Yes, if they have the same length'] : ['No, they are dependent', 'No, since they are non-zero', 'Only if they are orthogonal'], 'p2')
  }
  kwCard(add, 'Define linear independence of $\\mathbf v_1,\\dots,\\mathbf v_k$.', '$c_1\\mathbf v_1+\\cdots+c_k\\mathbf v_k=\\mathbf 0$ only when all $c_i=0$.', '(only|trivial|all) ; (zero|0)', 'If a non-trivial combination gives $\\mathbf 0$, the vectors are dependent (one is a combination of the others).', ['Every $c_i$ can be non-zero', 'The vectors are orthogonal', 'The vectors have unit length'], 'm1*')
  kwCard(add, 'Can three vectors in $\\mathbb R^2$ be linearly independent?', 'No — any set of more than $n$ vectors in $\\mathbb R^n$ is dependent.', '(no|not|dependent|cannot)', '$\\mathbb R^2$ has dimension $2$, so at most $2$ independent vectors exist.', ['Yes, always', 'Yes, if they are unit vectors', 'Yes, if they are not parallel to the axes'], 'c2*')
  kwCard(add, 'Does a set containing the zero vector have to be linearly dependent?', 'Yes — $1\\cdot\\mathbf 0=\\mathbf 0$ is a non-trivial combination giving $\\mathbf 0$.', '(yes|dependent)', 'So the zero vector can never belong to an independent set.', ['No, it can be independent', 'Only if the set has one element', 'Only in $\\mathbb R^3$'], 'c2')
}

T['Span'] = (r, add) => {
  kwCard(add, 'Define $\\operatorname{span}\\{\\mathbf v_1,\\dots,\\mathbf v_k\\}$.', 'The set of all linear combinations $c_1\\mathbf v_1+\\cdots+c_k\\mathbf v_k$.', '(linear combination|combination|all) ', 'The span is always a subspace (it contains $\\mathbf 0$ and is closed under addition and scaling).', ['The set of vectors orthogonal to all $\\mathbf v_i$', 'The sum of the lengths of the $\\mathbf v_i$', 'The largest vector among the $\\mathbf v_i$'], 'm1*')
  for (const [a, b, t] of [[[1, 0], [0, 1], [3, -2]], [[1, 1], [1, -1], [4, 2]], [[2, 0], [0, 3], [4, 6]]] as Array<[Vec, Vec, Vec]>) {
    kwCard(add, `Is $${row(t)}$ in $\\operatorname{span}\\{${row(a)},\\ ${row(b)}\\}$?`, 'Yes — the two vectors are independent and span all of $\\mathbb R^2$.', '(yes)', 'Two independent vectors in $\\mathbb R^2$ span the whole plane.', ['No', 'Only if the target is a multiple of one of them', 'Only if the target has unit length'], 'p2')
  }
  for (const [a, b] of [[[1, 2], [3, 6]], [[1, 0], [-2, 0]]] as Array<[Vec, Vec]>) {
    kwCard(add, `What is the geometric shape of $\\operatorname{span}\\{${row(a)},\\ ${row(b)}\\}$?`, 'A line through the origin (the vectors are parallel).', '(line)', 'Dependent vectors do not add a new direction.', ['The whole plane', 'A single point', 'A circle'], 'p2')
  }
  kwCard(add, 'What is the span of a single non-zero vector in $\\mathbb R^3$?', 'A line through the origin.', '(line)', 'All scalar multiples of $\\mathbf v$.', ['A plane through the origin', 'All of $\\mathbb R^3$', 'A single point'], 'm1')
  kwCard(add, 'How many vectors are needed at minimum to span $\\mathbb R^3$?', 'Three (and they must be linearly independent).', '(3|three)', 'Fewer than $3$ vectors can only span a line or plane.', ['Two', 'Four', 'One'], 'm1*')
}

T['Basis'] = (r, add) => {
  kwCard(add, 'Define a basis of a vector space.', 'A linearly independent set of vectors that spans the space.', '(independent) ; (span)', 'Every vector then has a unique representation as a combination of the basis vectors.', ['Any spanning set', 'Any set of orthogonal vectors', 'The set of unit vectors'], 'm1*')
  for (const [a, b] of [[[1, 1], [1, -1]], [[2, 4], [1, 2]], [[1, 2], [3, 4]], [[0, 1], [0, 2]], [[3, 0], [0, -1]]] as Array<[Vec, Vec]>) {
    const ok = det2([a, b]) !== 0
    kwCard(add, `Do $${row(a)}$ and $${row(b)}$ form a basis of $\\mathbb R^2$?`, ok ? `Yes — the determinant $${det2([a, b])}$ is non-zero, so they are independent and span $\\mathbb R^2$.` : 'No — they are linearly dependent.', ok ? '(yes)' : '(no|dependent)', 'Two vectors form a basis of $\\mathbb R^2$ iff $\\det[\\mathbf a\\ \\mathbf b]\\ne0$.', ok ? ['No', 'Only if they are orthogonal', 'Only if both have length 1'] : ['Yes', 'Yes, since they are non-zero', 'Only after normalising'], 'p2')
  }
  kwCard(add, 'What is the standard basis of $\\mathbb R^3$?', '$\\mathbf e_1=(1,0,0)$, $\\mathbf e_2=(0,1,0)$, $\\mathbf e_3=(0,0,1)$ (i.e. $\\mathbf i,\\mathbf j,\\mathbf k$).', '(1,0,0|i) ; (0,1,0|j) ; (0,0,1|k)', 'The coordinates of a vector in the standard basis are its components.', ['$(1,1,1)$ alone', '$(1,0,0)$ and $(0,1,0)$ only', '$(1,2,3),(4,5,6),(7,8,9)$'], 'm1')
  kwCard(add, 'Is a basis of a vector space unique?', 'No — a space has infinitely many bases, but all have the same number of vectors.', '(no|not|many|infinit)', 'That common number is the dimension.', ['Yes, exactly one', 'Yes, up to scaling', 'Only $\\mathbb R^n$ has more than one'], 'c1')
}

T['Dimension'] = (r, add) => {
  kwCard(add, 'Define the dimension of a vector space.', 'The number of vectors in any basis.', '(number) ; (basis|basis vectors)', 'It is well-defined because all bases have the same size.', ['The number of entries in the largest vector', 'The number of rows of a matrix', 'The length of the longest basis vector'], 'm1*')
  for (const [name, d] of [['$\\mathbb R^2$', 2], ['$\\mathbb R^5$', 5], ['the set of all $3\\times3$ matrices', 9], ['the set of polynomials of degree $\\le3$', 4], ['the trivial space $\\{\\mathbf 0\\}$', 0]] as Array<[string, number]>) {
    numAns(add, r, `What is the dimension of ${name}?`, d, d === 9 ? 'A $3\\times3$ matrix has $9$ independent entries, so the dimension is $9$.' : d === 4 ? 'A basis is $1,x,x^2,x^3$.' : d === 0 ? 'The empty set is a basis of $\\{\\mathbf 0\\}$.' : `The standard basis has ${d} vectors.`, 'm1')
  }
  numAns(add, r, 'What is the dimension of the plane $x+y+z=0$ in $\\mathbb R^3$?', 2, 'One linear constraint removes one degree of freedom: $3-1=2$.', 'p2*')
  numAns(add, r, 'What is the dimension of $\\operatorname{span}\\{(1,2,3),(2,4,6)\\}$?', 1, 'The vectors are parallel, so the span is a line: dimension $1$.', 'p2')
}

T['Rank'] = (r, add) => {
  for (let i = 0; i < 6; i++) {
    const n = r.pick([2, 3])
    const m = r.pick([2, 3, 3])
    let A = rm(r, n, m, -3, 4)
    if (i % 2 === 0 && n >= 2) A = [A[0], A[0].map((x) => 2 * x), ...(n === 3 ? [rv(r, m, -3, 4)] : [])]
    numAns(add, r, `Find the rank of $${mat(A)}$.`, rankOf(A), `Row-reduce and count the non-zero rows (pivots): rank $=${rankOf(A)}$.`, 'p3')
  }
  kwCard(add, 'Define the rank of a matrix.', 'The number of linearly independent columns (equivalently rows), i.e. the number of pivots in its row echelon form.', '(independent|pivot|dimension) ; (column|row)', 'Row rank equals column rank.', ['The number of non-zero entries', 'The sum of the diagonal entries', 'The larger of the numbers of rows and columns'], 'm1*')
  kwCard(add, 'State the rank–nullity theorem for an $m\\times n$ matrix $A$.', '$\\operatorname{rank}A+\\operatorname{nullity}A=n$ (the number of columns).', '(rank) ; (nullity|null space|kernel) ; (n|columns|number of columns)', 'The nullity is the dimension of the solution space of $A\\mathbf x=\\mathbf 0$.', ['rank + nullity $=m$ (rows)', 'rank $\\times$ nullity $=n$', 'rank $-$ nullity $=n$'], 'm2*')
  kwCard(add, 'What is the largest possible rank of a $3\\times5$ matrix?', '$3$ (the smaller of the numbers of rows and columns).', '(3|three)', '$\\operatorname{rank}A\\le\\min(m,n)$.', ['$5$', '$8$', '$15$'], 'm1')
}

T['Eigenvalues and eigenvectors'] = (r, add) => {
  kwCard(add, 'Define an eigenvector and eigenvalue of a square matrix $A$.', '$A\\mathbf v=\\lambda\\mathbf v$ with $\\mathbf v\\ne\\mathbf 0$: $A$ only scales $\\mathbf v$ by the eigenvalue $\\lambda$.', '(scal|multiple|direction|stretch) ; (lambda|λ|eigenvalue)', 'Eigenvectors mark directions that are unchanged by the transformation.', ['$A\\mathbf v=\\mathbf v^{\\mathsf T}$', '$A\\mathbf v=\\mathbf 0$ for non-zero $\\mathbf v$', '$A\\mathbf v$ is perpendicular to $\\mathbf v$'], 'm1*')
  kwCard(add, 'State the characteristic equation used to find eigenvalues.', '$\\det(A-\\lambda I)=0$', '(det) ; (a-lambda i|a - lambda|a−λ)', 'Expanding gives a degree-$n$ polynomial in $\\lambda$ whose roots are the eigenvalues.', ['$\\det(A+\\lambda I)=1$', '$A-\\lambda=0$', '$\\det A=\\lambda$'], 'm1*')
  const seen = new Set<string>()
  let n = 0
  while (n < 6) {
    const a = r.int(-3, 5)
    const b = r.int(1, 4)
    const key = `${a},${b}`
    if (seen.has(key)) continue
    seen.add(key)
    const A: Mat = [[a, b], [b, a]]
    add({ q: `Find the eigenvalues of $${mat(A)}$.`, a: tex(`${a + b},\\ ${a - b}`), chk: `list :: ${a + b}, ${a - b}`, x: `$\\det(A-\\lambda I)=(${a}-\\lambda)^2-${b * b}=0\\Rightarrow\\lambda=${a}\\pm${b}$. Check: trace $=${2 * a}=\\lambda_1+\\lambda_2$ and $\\det=${a * a - b * b}=\\lambda_1\\lambda_2$.`, m: 'p3' })
    n++
  }
  for (const [a, d, b] of [[2, 3, 1], [4, -1, 2], [1, 5, 3]] as Array<[number, number, number]>) {
    add({ q: `Find the eigenvalues of the triangular matrix $${mat([[a, b], [0, d]])}$.`, a: tex(`${a},\\ ${d}`), chk: `list :: ${a}, ${d}`, x: 'For a triangular matrix the eigenvalues are the diagonal entries.', m: 'p2' })
  }
  for (const [lam, v] of [[3, [1, 1]], [1, [1, -1]]] as Array<[number, Vec]>) {
    const A: Mat = [[2, 1], [1, 2]]
    numAns(add, r, `Show that $${col(v)}$ is an eigenvector of $A=${mat(A)}$ and find its eigenvalue.`, lam, `$A${col(v)}=${col(mulv(A, v))}=${lam}${col(v)}$, so $\\lambda=${lam}$.`, 'p2*')
  }
  numAns(add, r, 'The eigenvalues of a $2\\times2$ matrix are $3$ and $5$. What is its trace?', 8, 'The trace equals the sum of the eigenvalues: $3+5=8$.', 'p1*')
  numAns(add, r, 'The eigenvalues of a $2\\times2$ matrix are $3$ and $5$. What is its determinant?', 15, 'The determinant equals the product of the eigenvalues: $3\\times5=15$.', 'p1*')
  kwCard(add, 'What does an eigenvalue of $0$ tell you about the matrix?', 'The matrix is singular ($\\det A=0$, not invertible).', '(singular|not invertible|det|no inverse)', '$\\det A=\\prod\\lambda_i$, so a zero eigenvalue makes the determinant zero.', ['The matrix is the identity', 'The matrix is symmetric', 'The matrix is orthogonal'], 'c2*')
}

void gcd
export function genLinalg(): Array<[string, (rng: Rng) => G[]]> {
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
