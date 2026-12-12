import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { loadContentFromDisk } from '../src/content/load-node'
import { LabDB } from '../src/lib/db'
import { EXAM_SIZE, buildExam, examStanding, fmtScore, overrideAnswer, passed, percent, sectionExamId, sectionExams, submitExam, type ExamAnswer } from '../src/lib/learning'
import { buildMarkingPrompt, newToken, parseVerdict } from '../src/lib/marking'
import { syncBuiltin } from '../src/lib/seed'
import type { Card, Subject, Topic } from '../src/lib/types'
import { Rng } from '../src/lib/util'

const built = loadContentFromDisk()
const subjects = built.content.subjects as Subject[]
const topics = built.content.topics as Topic[]
const cards: Card[] = built.content.cards.map((c) => ({ ...c, important: false, builtin: true, createdAt: 0, updatedAt: 0 }))
const sections = sectionExams(subjects, topics)

describe('section exams', () => {
  it('gives every mathematics section one exam, and no physics', () => {
    expect(sections).toHaveLength(18)
    const perSubject = new Map<string, number>()
    for (const s of sections) {
      const id = s.id.split('.')[1]
      perSubject.set(id, (perSubject.get(id) ?? 0) + 1)
    }
    expect(Object.fromEntries(perSubject)).toEqual({ mental: 4, algebra: 4, trig: 3, calculus: 3, linalg: 4 })
    // algebra's four sub-subjects, as the user described
    expect(sections.filter((s) => s.id.startsWith('sec.algebra.')).map((s) => s.name)).toEqual(['Algebraic Identities', 'Algebra Fundamentals', 'Equations', 'Functions'])
    expect(sections.some((s) => s.id === sectionExamId('algebra', 'Equations'))).toBe(true)
  })

  it('covers every maths topic exactly once', () => {
    const maths = new Set(subjects.filter((s) => s.group === 'Mathematics').map((s) => s.id))
    const mathsTopics = topics.filter((t) => maths.has(t.subjectId))
    const seen = sections.flatMap((s) => s.topicIds)
    expect(seen).toHaveLength(mathsTopics.length)
    expect(new Set(seen)).toEqual(new Set(mathsTopics.map((t) => t.id)))
  })

  it('builds a full exam from each section, touching every topic it can', () => {
    for (const s of sections) {
      const exam = buildExam(s, cards, EXAM_SIZE, new Rng(3))
      expect(exam, s.id).toHaveLength(EXAM_SIZE)
      expect(new Set(exam.map((c) => c.id)).size).toBe(EXAM_SIZE)
      expect(exam.every((c) => s.topicIds.includes(c.topicId))).toBe(true)
      if (s.topicIds.length <= EXAM_SIZE) expect(new Set(exam.map((c) => c.topicId))).toEqual(new Set(s.topicIds))
    }
  })
})

describe('marking with Claude', () => {
  const exam = buildExam(sections.find((s) => s.name === 'Equations')!, cards, 6, new Rng(1))
  const items = exam.map((card, i) => ({ n: i + 1, topic: 'T', card, answer: i === 2 ? '' : 'my answer', working: i === 0 ? 'x = 5\nso 2x = 10' : '' }))
  const token = 'K7M2Q'
  const reply = (marks: unknown[], exam = token) => '```json\n' + JSON.stringify({ exam, marks, summary: 'Fine.' }) + '\n```'
  const all = [1, 2, 3, 4, 5, 6]

  it('writes a message with the code, every question and the reference answers', () => {
    const p = buildMarkingPrompt('Algebra – Equations', token, items)
    expect(p).toContain(`code ${token}`)
    expect(p).toContain('"exam":"K7M2Q"')
    for (const it of items) {
      expect(p).toContain(`Q${it.n}  [T]`)
      expect(p).toContain(`Reference answer: ${it.card.answer}`)
    }
    expect(p).toContain("Student's working: x = 5\n    so 2x = 10")
    expect(p).toContain('1, 2, 3, 4, 5, 6')
    expect(newToken(new Rng(1).next.bind(new Rng(1)))).toMatch(/^[A-Z2-9]{5}$/)
  })

  it('accepts a verdict, whether or not it is wrapped in a code block and chatter', () => {
    const marks = all.map((q) => ({ q, v: q % 3 === 0 ? 'partial' : q === 5 ? 'Wrong' : 'correct', note: `n${q}` }))
    const r = parseVerdict(`Here you go!\n${reply(marks)}\nGood luck.`, token, all)
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.marks.get(3)).toEqual({ v: 'partial', note: 'n3' })
      expect(r.marks.get(5)?.v).toBe('wrong')
      expect(r.summary).toBe('Fine.')
    }
    expect(parseVerdict(JSON.stringify({ exam: 'k7m2q', marks: marks }), token, all).ok).toBe(true)
  })

  it('rejects verdicts that are incomplete, for another exam or not JSON', () => {
    const ok = all.map((q) => ({ q, v: 'correct', note: '' }))
    const bad = (text: string) => {
      const r = parseVerdict(text, token, all)
      return r.ok ? '' : r.error
    }
    expect(bad('no json here')).toMatch(/can't find/)
    expect(bad('{"exam": "K7M2Q", "marks": [')).toMatch(/can't find|not complete/)
    expect(bad('{"exam": "K7M2Q", "marks": [{"q":1,')).toMatch(/can't find|not complete/)
    expect(bad(reply(ok, 'ZZZZZ'))).toMatch(/different exam/)
    expect(bad(reply(ok.slice(0, 4)))).toMatch(/missing questions 5, 6/)
    expect(bad(reply([...ok, { q: 2, v: 'wrong', note: '' }]))).toMatch(/twice/)
    expect(bad(reply([...ok, { q: 9, v: 'wrong', note: '' }]))).toMatch(/question 9/)
    expect(bad(reply([{ q: 1, v: 'maybe', note: '' }, ...ok.slice(1)]))).toMatch(/not understood/)
  })
})

describe('half marks', () => {
  let db: LabDB
  let n = 0
  beforeEach(async () => {
    db = new LabDB(`sec-${n++}-${Math.random()}`)
    await db.open()
    await syncBuiltin(db, built.content)
  })
  const spec = sections.find((s) => s.name === 'Equations')!
  const exam = buildExam(spec, cards, 10, new Rng(2))
  const mk = (verdicts: Array<'correct' | 'partial' | 'wrong'>): ExamAnswer[] =>
    exam.map((card, i) => ({ card, correct: verdicts[i] === 'correct', partial: verdicts[i] === 'partial', note: verdicts[i] === 'correct' ? undefined : `note ${i}`, mode: 'typed', ms: 1000 }))

  it('scores half a mark, reschedules the card and keeps the comment', async () => {
    const v = ['correct', 'correct', 'correct', 'correct', 'correct', 'correct', 'correct', 'partial', 'partial', 'wrong'] as const
    const { result } = await submitExam(db, spec.id, mk([...v]), 0.9, new Date(), { marker: 'claude', summary: 'Good.' })
    expect(result.score).toBe(8)
    expect(percent(result)).toBe(80)
    expect(passed(result)).toBe(true)
    expect(result).toMatchObject({ marker: 'claude', summary: 'Good.', partial: [exam[7].id, exam[8].id] })
    expect(result.missed).toHaveLength(3)
    expect(result.notes?.[exam[9].id]).toBe('note 9')
    expect(result.notes?.[exam[0].id]).toBeUndefined()
    expect(await db.states.count()).toBe(3)
    const stored = await db.exams.get(result.id)
    expect(stored?.partial).toHaveLength(2)
    expect(fmtScore(result.score)).toBe('8')
    expect(fmtScore(7.5)).toBe('7.5')
  })

  it('gives back the missing half mark when an answer is overruled', async () => {
    const sub = await submitExam(db, spec.id, mk(['correct', 'correct', 'correct', 'correct', 'correct', 'correct', 'correct', 'partial', 'wrong', 'wrong']), 0.9, new Date(), { marker: 'claude' })
    expect(sub.result.score).toBe(7.5)
    const fixed = await overrideAnswer(db, sub, exam[7].id)
    expect(fixed.result.score).toBe(8)
    expect(fixed.result.partial).toEqual([])
    expect(fixed.result.topics.reduce((a, t) => a + t.score, 0)).toBe(8)
    const wrong = await overrideAnswer(db, fixed, exam[8].id)
    expect(wrong.result.score).toBe(9)
    expect(await db.states.get(exam[7].id)).toBeUndefined()
  })

  it('tracks a section exam through its history', async () => {
    expect(examStanding(spec.id, []).status).toBe('none')
    await submitExam(db, spec.id, mk(Array(10).fill('wrong')))
    expect(examStanding(spec.id, await db.exams.toArray())).toMatchObject({ status: 'failed', best: 0, attempts: 1 })
    await submitExam(db, spec.id, mk(Array(10).fill('correct')), 0.9, new Date(Date.now() + 5000))
    expect(examStanding(spec.id, await db.exams.toArray())).toMatchObject({ status: 'passed', best: 100, attempts: 2 })
    // another exam's history does not leak in
    expect(examStanding('sec.algebra.functions', await db.exams.toArray()).status).toBe('none')
  })
})
