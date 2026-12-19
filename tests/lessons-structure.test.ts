import 'fake-indexeddb/auto'
import fs from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { parseCurriculum } from '../src/content/format'
import { parseLessons } from '../src/content/lessons-format'
import { loadContentFromDisk, loadLearningFromDisk } from '../src/content/load-node'
import { verifyLearning } from '../src/content/verify'
import { LabDB } from '../src/lib/db'
import { checkFn, extremum, findRoots, fmt, intersections, parseFigure, parseIntervals, parsePoints, parseRange, polyText, pretty, quadInfo, validateFigure } from '../src/lib/figures'
import { completeLesson, setProgress } from '../src/lib/learning'
import { syncBuiltin } from '../src/lib/seed'
import { safeFrom } from '../src/pages/LessonPage'

const cur = parseCurriculum(fs.readFileSync('src/content/curriculum.txt', 'utf8'))
const built = loadContentFromDisk()
const learning = loadLearningFromDisk()

const SAMPLE = `## algebra | Linear equations
L: A sample lesson
why: The hook.
idea: First paragraph with $x+1$.
  .
  Second paragraph.
fig: line m=2 c=1 live=1 :: A line
rule: $ax+b=c$
fig: numline r=-3..3 set=(-inf,1]
eg: Solve $x+1=3$.
fig: balance left=x+1 right=3
step: Subtract 1 :: $x=2$.
fig: graph fn=x+1 xr=-3..3
step: Check :: $2+1=3$.
eg: Solve $2x=8$.
step: Divide :: $x=4$.
step: Check :: $2(4)=8$.
warn: First mistake.
warn: Second mistake.
try: Solve $x+5=9$.
ans: $4$
chk: num val=4
sol: $9-5=4$.
try: Solve $3x=12$.
ans: $4$
chk: num val=4
sol: $12\\div3=4$.
sum: Do the same to both sides.
sum: Check by substituting.
eq: x+x == 2x
`

describe('structured lessons', () => {
  const r = parseLessons(SAMPLE, cur, 'sample.txt')
  const l = r.lessons[0]

  it('parses idea paragraphs, examples, figures, warnings, practice and recap', () => {
    expect(r.errors).toEqual([])
    expect(l.idea).toBe('First paragraph with $x+1$.\n\nSecond paragraph.')
    expect(l.examples).toHaveLength(2)
    expect(l.examples[0].steps).toHaveLength(2)
    expect(l.warns).toEqual(['First mistake.', 'Second mistake.'])
    expect(l.practice).toHaveLength(2)
    expect(l.practice[1].id).toBe(`lesson:${l.id}#2`)
    expect(l.recap).toHaveLength(2)
    expect(r.identities).toHaveLength(1)
  })

  it('attaches each figure to the part above it', () => {
    expect(l.ideaFigs.map((f) => f.kind)).toEqual(['line'])
    expect(l.ideaFigs[0].args).toMatchObject({ m: '2', c: '1', live: '1' })
    expect(l.ideaFigs[0].caption).toBe('A line')
    expect(l.ruleFigs.map((f) => f.kind)).toEqual(['numline'])
    expect(l.examples[0].fig?.kind).toBe('balance')
    expect(l.examples[0].steps[0].fig?.kind).toBe('graph')
    expect(l.examples[0].steps[1].fig).toBeUndefined()
  })

  it('keeps the first example, step, warning and practice question as the short-form fields', () => {
    expect(l.example).toContain('x+1=3')
    expect(l.steps).toBe(l.examples[0].steps)
    expect(l.warn).toBe('First mistake.')
    expect(l.check).toBe(l.practice[0])
  })

  it('still reads the original short form', () => {
    const short = parseLessons('## algebra | Linear equations\nL: Short\nwhy: w\neg: Solve $x=1$.\nstep: a :: b\nstep: c :: d\ntry: q $x$\nans: $1$\nchk: num val=1\nsol: s\n', cur)
    expect(short.errors).toEqual([])
    expect(short.lessons[0].idea).toBeUndefined()
    expect(short.lessons[0].examples).toHaveLength(1)
  })

  it('reports structure mistakes', () => {
    const bad = (body: string) => parseLessons(`## algebra | Linear equations\nL: T\nwhy: w\n${body}`, cur).errors.join('|')
    expect(bad('step: a :: b\neg: x\ntry: q\nans: 1\nsol: s')).toContain('before any eg')
    expect(bad('eg: x\nstep: a :: b\ntry: q\nans: 1\nsol: s')).toContain('at least two steps')
    expect(bad('eg: x\nstep: a :: b\nstep: c :: d\nans: 1\nsol: s')).toContain('missing try')
    expect(bad('fig: nothing-here\neg: x\nstep: a :: b\nstep: c :: d\ntry: q\nans: 1\nsol: s')).toBe('')
  })

  it('every lesson in the course still checks out, figures included', () => {
    expect(verifyLearning(built, learning)).toEqual([])
  })
})

describe('figures', () => {
  it('parses a spec with quoted values and a caption', () => {
    const r = parseFigure('graph fn=x^2 lbl="A,B" xr=-3..3 :: A parabola: $y=x^2$')
    expect('spec' in r && r.spec).toEqual({ kind: 'graph', args: { fn: 'x^2', lbl: 'A,B', xr: '-3..3' }, caption: 'A parabola: $y=x^2$' })
    expect(parseFigure('')).toHaveProperty('error')
  })

  it('validates kinds and arguments', () => {
    const v = (s: string) => { const r = parseFigure(s); return 'spec' in r ? validateFigure(r.spec) : [r.error] }
    expect(v('line m=2 c=1')).toEqual([])
    expect(v('graph fn=x^2-4 xr=-3..3 mark=roots,vertex')).toEqual([])
    expect(v('nope')).toEqual(['unknown figure kind "nope"'])
    expect(v('graph fn=@@')).not.toEqual([])
    expect(v('graph xr=3..-3 fn=x')).not.toEqual([])
    expect(v('numline set=(1,)')).not.toEqual([])
    expect(v('chips base=x m=3 n=2 op=pow')).toEqual([])
    expect(v('chips base=x m=3 n=2 op=zzz')).not.toEqual([])
    expect(v('area a=x+3 b=x+2')).toEqual([])
    expect(v('machine f1=2x+1 in=3')).toEqual([])
    expect(v('table fn=x^2 x=-2..2')).toEqual([])
  })

  it('does the maths for the diagrams', () => {
    expect(parseRange('-3..5')).toEqual([-3, 5])
    expect(parseRange('5..-3')).toBeNull()
    expect(parsePoints('(1,2),(-3,4.5)')).toEqual([[1, 2], [-3, 4.5]])
    expect(parseIntervals('(-inf,-2);[3,inf)')).toEqual([{ lo: -Infinity, hi: -2, loClosed: false, hiClosed: false }, { lo: 3, hi: Infinity, loClosed: true, hiClosed: false }])
    const q = quadInfo(1, -2, -3)
    expect(q.roots).toEqual([-1, 3])
    expect(q.vx).toBe(1)
    expect(q.vy).toBe(-4)
    expect(findRoots((x) => x * x - 4, -5, 5).map((r) => Math.round(r * 1e6) / 1e6)).toEqual([-2, 2])
    expect(extremum((x) => (x - 1) ** 2 + 2, -5, 5)![1]).toBeCloseTo(2, 6)
    const [ix, iy] = intersections((x) => 2 * x + 1, (x) => -x + 7, -5, 5)[0]
    expect([Math.round(ix * 1e6) / 1e6, Math.round(iy * 1e6) / 1e6]).toEqual([2, 5])
    expect(checkFn('x^2+1')).toBeNull()
    expect(checkFn('x^2+')).not.toBeNull()
  })

  it('formats text for labels', () => {
    expect(polyText([2, 1])).toBe('2x + 1')
    expect(polyText([1, -4, 0])).toBe('x² − 4x')
    expect(polyText([-1, 0, 3])).toBe('−x² + 3')
    expect(pretty('x^2-4')).toBe('x²−4')
    expect(fmt(-0.5)).toBe('−0.5')
  })
})

describe('finishing a lesson', () => {
  let db: LabDB
  let n = 0
  beforeEach(async () => {
    db = new LabDB(`lesson-${n++}-${Math.random()}`)
    await db.open()
    await syncBuiltin(db, built.content)
  })
  const lesson = learning.lessons[0]
  const set = learning.setByTopic.get(lesson.topicId)!
  const doneCount = async () => setProgress(set, learning.lessons, new Map((await db.lessons.toArray()).map((r) => [r.lessonId, r])), [], new Map(), []).lessonsDone

  it('counts a lesson as done when every question was answered', async () => {
    await completeLesson(db, lesson, { correct: 3, revealed: 0, total: 3 })
    const row = (await db.lessons.get(lesson.id))!
    expect(row).toMatchObject({ score: 3, total: 3, tryCorrect: true })
    expect(row.revisit).toBe(false)
    expect(await doneCount()).toBe(1)
  })

  it('asks for another go when a solution was shown, and clears it after a clean run', async () => {
    await completeLesson(db, lesson, { correct: 2, revealed: 1, total: 3 })
    expect((await db.lessons.get(lesson.id))!.revisit).toBe(true)
    expect(await doneCount()).toBe(0)
    await completeLesson(db, lesson, { correct: 3, revealed: 0, total: 3 })
    expect((await db.lessons.get(lesson.id))!.revisit).toBe(false)
    expect(await doneCount()).toBe(1)
  })

  it('never takes a finished lesson back', async () => {
    await completeLesson(db, lesson, { correct: 3, revealed: 0, total: 3 })
    await completeLesson(db, lesson, { correct: 1, revealed: 2, total: 3 })
    expect((await db.lessons.get(lesson.id))!.revisit).toBe(false)
    expect((await db.lessons.get(lesson.id))!.score).toBe(3)
  })

  it('keeps lessons finished before there were several questions as done', async () => {
    await db.lessons.put({ lessonId: lesson.id, topicId: lesson.topicId, subjectId: lesson.subjectId, completedAt: 1, tryCorrect: false })
    expect(await doneCount()).toBe(1)
  })

  it('only accepts in-app places to return to', () => {
    expect(safeFrom('/subject/algebra', '/x')).toBe('/subject/algebra')
    expect(safeFrom('//evil.example', '/x')).toBe('/x')
    expect(safeFrom('https://evil.example', '/x')).toBe('/x')
    expect(safeFrom(null, '/x')).toBe('/x')
  })
})
