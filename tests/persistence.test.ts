import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { LabDB, getSettings, saveSettings } from '../src/lib/db'
import { syncBuiltin, type BuiltinContent } from '../src/lib/seed'
import { recordReview, resetAllProgress, resetSubjectProgress, resetTopicProgress } from '../src/lib/review'
import { applyCsvPlan, cardsToCsv, exportBackup, exportContent, importBackup, parseCsv, planCsvImport, toCsv, validateBackup } from '../src/lib/io'
import { buildQueue } from '../src/lib/queue'
import { groupStats, history, isMastered, streak, targetProgress, weakCardIds } from '../src/lib/stats'
import { getScheduler, previewIntervals, review } from '../src/lib/scheduler'
import { Rng } from '../src/lib/util'
import type { Card, CardSeed, CardState } from '../src/lib/types'

const seed = (id: string, topicId: string, subjectId: string, extra: Partial<CardSeed> = {}): CardSeed => ({
  id, subjectId, topicId, question: `Q ${id}`, answer: '42', accept: [], explanation: 'because', difficulty: 1, type: 'arithmetic', check: { mode: 'num', value: 42 }, ...extra,
})
const content = (): BuiltinContent => ({
  subjects: [
    { id: 's1', name: 'Subject One', group: 'Mathematics', builtin: true, order: 1 },
    { id: 's2', name: 'Subject Two', group: 'Physics', builtin: true, order: 2 },
  ],
  topics: [
    { id: 's1.a', subjectId: 's1', name: 'Alpha', builtin: true, order: 1 },
    { id: 's1.b', subjectId: 's1', name: 'Beta', builtin: true, order: 2 },
    { id: 's2.c', subjectId: 's2', name: 'Gamma', builtin: true, order: 3 },
  ],
  cards: [seed('c1', 's1.a', 's1'), seed('c2', 's1.a', 's1'), seed('c3', 's1.b', 's1'), seed('c4', 's2.c', 's2', { difficulty: 3 })],
})

let db: LabDB
let n = 0
beforeEach(async () => {
  db = new LabDB(`test-${n++}-${Math.random()}`)
  await db.open()
})
const card = async (id: string) => (await db.cards.get(id)) as Card
const opts = (now: Date, scheduled = true) => ({ mode: 'typed' as const, ms: 1500, scheduled, now })

describe('persistence (IndexedDB via Dexie)', () => {
  it('seeds built-in content once and skips when unchanged', async () => {
    const r1 = await syncBuiltin(db, content())
    expect(r1).toMatchObject({ changed: true, added: 4 })
    expect(await db.cards.count()).toBe(4)
    expect((await syncBuiltin(db, content())).changed).toBe(false)
  })

  it('preserves user edits, deletions and the important flag across content updates', async () => {
    await syncBuiltin(db, content())
    await db.cards.update('c1', { question: 'my edit', userEdited: true })
    await db.cards.update('c2', { deleted: true, important: true })
    const next = content()
    next.cards[0].question = 'shipped change'
    next.cards[1].question = 'shipped change 2'
    await syncBuiltin(db, next)
    expect((await card('c1')).question).toBe('my edit')
    const c2 = await card('c2')
    expect(c2.deleted).toBe(true)
    expect(c2.important).toBe(true)
    expect(c2.question).toBe('shipped change 2')
  })

  it('removes built-in cards that are no longer shipped, with their schedule state, but keeps custom cards', async () => {
    await syncBuiltin(db, content())
    await db.cards.put({ ...(await card('c1')), id: 'mine', builtin: false })
    await recordReview(db, await card('c3'), 3, opts(new Date()))
    const next = content()
    next.cards = next.cards.filter((c) => c.id !== 'c3')
    const r = await syncBuiltin(db, next)
    expect(r.removed).toBe(1)
    expect(await db.cards.get('c3')).toBeUndefined()
    expect(await db.states.get('c3')).toBeUndefined()
    expect(await db.cards.get('mine')).toBeDefined()
  })

  it('persists settings with defaults', async () => {
    expect((await getSettings(db)).targetDate).toBe('2026-12-31')
    await saveSettings({ theme: 'dark' } as never, db)
    expect((await getSettings(db)).theme).toBe('dark')
  })

  it('survives closing and reopening the database (data is on disk, not in memory)', async () => {
    await syncBuiltin(db, content())
    await recordReview(db, await card('c1'), 3, opts(new Date()))
    const name = db.name
    db.close()
    const again = new LabDB(name)
    await again.open()
    expect(await again.cards.count()).toBe(4)
    expect(await again.states.count()).toBe(1)
    expect(await again.logs.count()).toBe(1)
    again.close()
    db = new LabDB(`x-${n++}`)
    await db.open()
  })
})

describe('FSRS scheduling', () => {
  it('schedules a first Good review into the future and stores the state', async () => {
    await syncBuiltin(db, content())
    const now = new Date('2026-06-01T10:00:00Z')
    const st = (await recordReview(db, await card('c1'), 3, opts(now))) as CardState
    expect(st.reps).toBe(1)
    expect(st.due).toBeGreaterThan(now.getTime())
    expect(st.stability).toBeGreaterThan(0)
    expect((await db.logs.toArray())[0]).toMatchObject({ rating: 3, correct: true, day: '2026-06-01' })
  })

  it('"Again" records a lapse and a wrong answer; "Easy" schedules later than "Good"', async () => {
    const s = await getScheduler(0.9)
    const now = new Date('2026-06-01T10:00:00Z')
    const iv = previewIntervals(s, null, now)
    expect(iv[4]).toBeGreaterThan(iv[3])
    expect(iv[3]).toBeGreaterThan(iv[1])
    let prev = review(s, null, 3, now)
    let t = new Date(prev.due)
    for (let i = 0; i < 4; i++) {
      const state = { fsrs: prev.fsrs } as CardState
      prev = review(s, state, 3, t)
      t = new Date(prev.due)
    }
    const lapsed = review(s, { fsrs: prev.fsrs } as CardState, 1, t)
    expect(lapsed.lapses).toBe(1)
    expect(lapsed.stability).toBeLessThan(prev.stability)
  })

  it('intervals grow with repeated successful reviews', async () => {
    const s = await getScheduler(0.9)
    let now = new Date('2026-01-01T09:00:00Z')
    let r = review(s, null, 3, now)
    const gaps: number[] = []
    for (let i = 0; i < 6; i++) {
      const next = review(s, { fsrs: r.fsrs } as CardState, 3, new Date(r.due))
      gaps.push(next.due - r.due)
      r = next
      now = new Date(r.due)
    }
    expect(gaps[5]).toBeGreaterThan(gaps[1])
  })

  it('unscheduled (practice) reviews are logged but do not touch the schedule', async () => {
    await syncBuiltin(db, content())
    const st = await recordReview(db, await card('c1'), 3, opts(new Date(), false))
    expect(st).toBeNull()
    expect(await db.states.count()).toBe(0)
    expect(await db.logs.count()).toBe(1)
  })
})

describe('queue, statistics and progress', () => {
  it('builds due + new queues in scope and respects the new-card limit', async () => {
    await syncBuiltin(db, content())
    const now = new Date('2026-06-01T10:00:00Z')
    await recordReview(db, await card('c1'), 3, opts(now))
    const cards = await db.cards.toArray()
    const states = new Map((await db.states.toArray()).map((s) => [s.cardId, s]))
    const later = now.getTime() + 3 * 86400_000
    const q = buildQueue(cards, states, { scope: { subjectIds: ['s1'] }, kind: 'scheduled', size: 50, newLimit: 1, now: later, rng: new Rng(1) })
    expect(q.filter((x) => x.kind === 'due').map((x) => x.card.id)).toEqual(['c1'])
    expect(q.filter((x) => x.kind === 'new')).toHaveLength(1)
    expect(q.every((x) => x.card.subjectId === 's1')).toBe(true)
    const mixed = buildQueue(cards, states, { scope: {}, kind: 'practice', size: 3, newLimit: 0, rng: new Rng(2) })
    expect(mixed).toHaveLength(3)
    expect(new Set(mixed.map((m) => m.card.subjectId)).size).toBeGreaterThanOrEqual(1)
    const hard = buildQueue(cards, states, { scope: { difficulties: [3] }, kind: 'practice', size: 10, newLimit: 0, rng: new Rng(3) })
    expect(hard.map((h) => h.card.id)).toEqual(['c4'])
  })

  it('computes dashboard statistics', async () => {
    await syncBuiltin(db, content())
    const now = new Date('2026-06-10T10:00:00Z')
    await recordReview(db, await card('c1'), 3, { ...opts(new Date('2026-06-09T10:00:00Z')) })
    await recordReview(db, await card('c2'), 1, { ...opts(new Date('2026-06-10T09:00:00Z')) })
    await recordReview(db, await card('c2'), 3, { ...opts(new Date('2026-06-10T09:30:00Z')) })
    const cards = await db.cards.toArray()
    const states = new Map((await db.states.toArray()).map((s) => [s.cardId, s]))
    const logs = await db.logs.toArray()
    const g = groupStats(cards, states, logs, now.getTime())
    expect(g.total).toBe(4)
    expect(g.studied).toBe(2)
    expect(g.reviews).toBe(3)
    expect(g.correct).toBe(2)
    expect(g.accuracy).toBeCloseTo(2 / 3, 2)
    const sk = streak(logs, now.getTime())
    expect(sk.current).toBe(2)
    expect(sk.studiedToday).toBe(true)
    expect(history(logs, 7, now.getTime())).toHaveLength(7)
    expect(weakCardIds(logs).has('c2')).toBe(true)
    expect(isMastered(states.get('c1'))).toBe(false)
  })

  it('target-date progress is informational and never blocks (also after the date)', () => {
    const before = targetProgress(1000, 100, 10, '2026-12-31', new Date('2026-06-01T00:00:00Z').getTime())
    expect(before.passed).toBe(false)
    expect(before.introducePerDay).toBe(Math.ceil(900 / before.daysLeft))
    const after = targetProgress(1000, 100, 10, '2026-12-31', new Date('2027-02-01T00:00:00Z').getTime())
    expect(after.passed).toBe(true)
    expect(after.remainingNew).toBe(900)
  })

  it('resets progress per subject / topic / all while keeping cards', async () => {
    await syncBuiltin(db, content())
    for (const id of ['c1', 'c3', 'c4']) await recordReview(db, await card(id), 3, opts(new Date()))
    await resetTopicProgress(db, 's1.a')
    expect(await db.states.count()).toBe(2)
    await resetSubjectProgress(db, 's1')
    expect((await db.states.toArray()).map((s) => s.cardId)).toEqual(['c4'])
    expect((await db.logs.toArray()).map((l) => l.cardId)).toEqual(['c4'])
    expect(await db.cards.count()).toBe(4)
    await resetAllProgress(db)
    expect(await db.states.count()).toBe(0)
    expect(await db.cards.count()).toBe(4)
  })
})

describe('JSON import / export', () => {
  it('round-trips a full backup (cards, schedule, history, settings) through replace', async () => {
    await syncBuiltin(db, content())
    await saveSettings({ theme: 'dark' } as never, db)
    await recordReview(db, await card('c1'), 3, opts(new Date('2026-06-01T10:00:00Z')))
    const json = JSON.parse(JSON.stringify(await exportBackup(db)))
    const other = new LabDB(`restore-${n++}`)
    await other.open()
    const sum = await importBackup(other, validateBackup(json), 'replace')
    expect(sum).toMatchObject({ cards: 4, states: 1, logs: 1 })
    expect((await other.states.get('c1'))!.reps).toBe(1)
    // the restored FSRS state must still be reviewable (dates revived)
    const again = await recordReview(other, (await other.cards.get('c1')) as Card, 3, opts(new Date('2026-06-08T10:00:00Z')))
    expect(again!.reps).toBe(2)
    expect((await getSettings(other)).theme).toBe('dark')
    other.close()
  })

  it('merge import does not duplicate review logs', async () => {
    await syncBuiltin(db, content())
    await recordReview(db, await card('c1'), 3, opts(new Date('2026-06-01T10:00:00Z')))
    const file = await exportBackup(db)
    await importBackup(db, file, 'merge')
    expect(await db.logs.count()).toBe(1)
  })

  it('exports only custom content and rejects foreign or malformed files', async () => {
    await syncBuiltin(db, content())
    await db.cards.put({ ...(await card('c1')), id: 'mine', builtin: false, question: 'custom' })
    const ex = await exportContent(db)
    expect(ex.cards.map((c) => c.id)).toEqual(['mine'])
    expect(() => validateBackup({ hello: 1 })).toThrow()
    expect(() => validateBackup({ app: 'stem-memory-lab', subjects: [], topics: [], cards: [{ id: 1 }] })).toThrow()
  })
})

describe('CSV import / export', () => {
  it('parses quoted fields, embedded commas/newlines, semicolons and BOM', () => {
    expect(parseCsv('a,b\n"x, y","line1\nline2"\n')).toEqual([['a', 'b'], ['x, y', 'line1\nline2']])
    expect(parseCsv('﻿a;b\n1;2')).toEqual([['a', 'b'], ['1', '2']])
    expect(parseCsv(toCsv([['q', 'a "quoted"'], ['1,5', 'x']]))).toEqual([['q', 'a "quoted"'], ['1,5', 'x']])
  })

  it('imports cards, creating custom subjects/topics and defaulting columns', async () => {
    await syncBuiltin(db, content())
    const subjects = await db.subjects.toArray()
    const topics = await db.topics.toArray()
    const csv = 'subject,topic,question,answer,alternatives,difficulty,type,mode,value\nMy Subject,My Topic,What is $2+2$?,4,four || 4.0,2,arithmetic,number,4\nSubject One,Alpha,Capital of nothing?,none,,,,,\n'
    const plan = planCsvImport(parseCsv(csv), subjects, topics)
    expect(plan.errors).toEqual([])
    expect(plan.newSubjects.map((s) => s.name)).toEqual(['My Subject'])
    expect(plan.newTopics.map((t) => t.name)).toEqual(['My Topic'])
    expect(plan.cards).toHaveLength(2)
    expect(plan.cards[0]).toMatchObject({ difficulty: 2, type: 'arithmetic', accept: ['four', '4.0'] })
    expect(plan.cards[0].check).toMatchObject({ mode: 'num', value: 4 })
    await applyCsvPlan(db, plan)
    expect(await db.cards.count()).toBe(6)
    expect((await db.subjects.toArray()).some((s) => s.name === 'My Subject' && !s.builtin)).toBe(true)
  })

  it('reports bad rows instead of failing the whole import', async () => {
    const plan = planCsvImport(parseCsv('subject,question,answer\nSubject One,,x\n'), content().subjects, content().topics)
    expect(plan.errors.length).toBeGreaterThan(0)
    expect(planCsvImport(parseCsv('foo,bar\n1,2'), [], []).errors[0]).toMatch(/question/)
  })

  it('exports cards to CSV that can be re-imported', async () => {
    await syncBuiltin(db, content())
    const c = content()
    const csv = cardsToCsv((await db.cards.toArray()) as Card[], c.subjects, c.topics)
    const plan = planCsvImport(parseCsv(csv), c.subjects, c.topics)
    expect(plan.errors).toEqual([])
    expect(plan.cards).toHaveLength(4)
  })
})
