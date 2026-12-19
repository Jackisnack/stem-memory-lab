import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import fs from 'node:fs'
import { buildContent } from '../src/content/build'
import { buildLearning } from '../src/content/learning-content'
import { loadContentFromDisk, loadLearningFromDisk } from '../src/content/load-node'
import { verifyLearning } from '../src/content/verify'
import { checkAnswer } from '../src/lib/checker'
import { LabDB } from '../src/lib/db'
import { exportBackup, importBackup, validateBackup } from '../src/lib/io'
import { EXAM_SIZE, buildExam, completeLesson, overrideAnswer, passed, setProgress, submitExam, type ExamAnswer } from '../src/lib/learning'
import { buildQueue, NEW_PER_TOPIC } from '../src/lib/queue'
import { resetSubjectProgress } from '../src/lib/review'
import { syncBuiltin } from '../src/lib/seed'
import type { Card } from '../src/lib/types'
import { Rng } from '../src/lib/util'

const built = loadContentFromDisk()
const learning = loadLearningFromDisk()
const cards: Card[] = built.content.cards.map((c) => ({ ...c, important: false, builtin: true, createdAt: 0, updatedAt: 0 }))
const roots = learning.setById.get('roots-powers')!
const rootLessons = learning.lessons.filter((l) => roots.topicIds.includes(l.topicId))

let db: LabDB
let n = 0
beforeEach(async () => {
  db = new LabDB(`learn-${n++}-${Math.random()}`)
  await db.open()
  await syncBuiltin(db, built.content)
})

const progress = async () =>
  setProgress(roots, learning.lessons, new Map((await db.lessons.toArray()).map((l) => [l.lessonId, l])), cards, new Map((await db.states.toArray()).map((s) => [s.cardId, s])), await db.exams.toArray())

const answers = (wrong: number): ExamAnswer[] => buildExam(roots, cards, EXAM_SIZE, new Rng(1)).map((card, i) => ({ card, correct: i >= wrong, mode: 'typed', ms: 1000 }))

describe('lesson content', () => {
  it('covers every maths topic, and every lesson checks out', () => {
    expect(verifyLearning(built, learning)).toEqual([])
    expect(learning.lessons.length).toBeGreaterThan(150)
  })

  it('walks through simplifying a large surd', () => {
    const l = rootLessons.find((x) => x.title.startsWith('Simplify a big square root'))!
    expect(l.example).toContain('6480')
    expect(l.steps.map((s) => s.body).join(' ')).toContain('36\\sqrt5')
    expect(checkAnswer(l.check, '30 sqrt(3)').correct).toBe(true)
    expect(checkAnswer(l.check, '30 sqrt(5)').correct).toBe(false)
    const card = cards.find((c) => c.topicId === 'algebra.roots-and-radicals' && c.question.includes('6480'))!
    expect(checkAnswer(card, '36√5').correct).toBe(true)
    expect(card.explanation).toContain('**1.')
  })

  it('reports a broken lesson answer', () => {
    const broken = { ...rootLessons[0].practice[0], answer: '$1$', accept: [], check: { mode: 'num' as const, value: 2 } }
    const bad = { ...learning, lessons: [{ ...rootLessons[0], practice: [broken] }] }
    expect(verifyLearning(built, bad).some((i) => i.kind === 'self-check')).toBe(true)
  })
})

describe('Windows line endings', () => {
  it('reads CRLF content files exactly like LF ones', () => {
    const crlf = (p: string) => fs.readFileSync(`src/content/${p}`, 'utf8').replace(/\r?\n/g, '\r\n')
    const dir = (d: string) => Object.fromEntries(fs.readdirSync(`src/content/${d}`).filter((f) => f.endsWith('.txt')).map((f) => [f, crlf(`${d}/${f}`)]))
    const c = buildContent(crlf('curriculum.txt'), dir('data'))
    const l = buildLearning(crlf('curriculum.txt'), crlf('sets.txt'), dir('lessons'))
    expect(c.errors).toEqual([])
    expect(l.errors).toEqual([])
    expect(c.content).toEqual(built.content)
    expect(l.lessons).toEqual(learning.lessons)
  })
})

describe('concept sets and exams', () => {
  it('builds an exam that spans the whole set without repeats', () => {
    const exam = buildExam(roots, cards, EXAM_SIZE, new Rng(5))
    expect(exam).toHaveLength(EXAM_SIZE)
    expect(new Set(exam.map((c) => c.id)).size).toBe(EXAM_SIZE)
    expect(new Set(exam.map((c) => c.topicId))).toEqual(new Set(roots.topicIds))
  })

  it('moves a set to Learned once every lesson is done', async () => {
    expect((await progress()).status).toBe('new')
    await completeLesson(db, rootLessons[0], true)
    expect(await progress()).toMatchObject({ status: 'learning', learned: false, lessonsDone: 1 })
    for (const l of rootLessons) await completeLesson(db, l, true)
    expect(await progress()).toMatchObject({ status: 'learned', learned: true, lessonsDone: rootLessons.length })
  })

  it('marks a pass, flags a later failure for review and schedules the mistakes', async () => {
    await submitExam(db, roots.id, answers(1))
    expect(await progress()).toMatchObject({ status: 'verified', learned: true, best: 95 })
    const { result } = await submitExam(db, roots.id, answers(10), 0.9, new Date(Date.now() + 60_000))
    expect(passed(result)).toBe(false)
    expect(await progress()).toMatchObject({ status: 'review', learned: true, best: 95 })
    // only wrong answers touch the schedule
    expect(await db.states.count()).toBe(10)
  })

  it('lets a wrongly marked answer be corrected', async () => {
    const sub = await submitExam(db, roots.id, answers(5))
    expect(passed(sub.result)).toBe(false)
    const id = sub.result.missed[0]
    const fixed = await overrideAnswer(db, sub, id)
    expect(fixed.result.score).toBe(16)
    expect(passed(fixed.result)).toBe(true)
    expect(await db.states.get(id)).toBeUndefined()
    expect((await db.exams.get(fixed.result.id))!.missed).not.toContain(id)
    expect(fixed.result.topics.reduce((a, t) => a + t.score, 0)).toBe(16)
  })

  it('keeps lessons and exams through backup, and clears them on reset', async () => {
    await completeLesson(db, rootLessons[0], true)
    await submitExam(db, roots.id, answers(0))
    const backup = validateBackup(JSON.parse(JSON.stringify(await exportBackup(db))))
    const other = new LabDB(`restore-${Math.random()}`)
    await other.open()
    await importBackup(other, backup, 'replace')
    await importBackup(other, backup, 'merge')
    expect(await other.lessons.count()).toBe(1)
    expect(await other.exams.count()).toBe(1)
    await resetSubjectProgress(db, 'algebra')
    expect(await db.exams.count()).toBe(0)
  })
})

describe('new cards follow concepts', () => {
  it('introduces a few topics at a time, finished lessons first', () => {
    const rank = new Map(built.content.topics.map((t, i) => [t.id, i]))
    const q = buildQueue(cards, new Map(), { scope: { subjectIds: ['algebra'] }, kind: 'scheduled', size: 30, newLimit: 15, rng: new Rng(2), focus: { topicRank: (t) => rank.get(t)!, ready: new Set(['algebra.roots-and-radicals']) } })
    const topics = q.map((i) => i.card.topicId)
    expect(q).toHaveLength(15)
    expect(new Set(topics).size).toBeLessThanOrEqual(3)
    expect(topics.filter((t) => t === 'algebra.roots-and-radicals')).toHaveLength(NEW_PER_TOPIC)
  })
})
