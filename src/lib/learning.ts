/** Concept-set progress, lesson completion and reevaluation exams. */
import type { LabDB } from './db'
import { recordReview } from './review'
import { isMastered, isStudied } from './stats'
import type { Card, CardState, ConceptSet, ExamResult, Lesson, LessonProgress, Subject, Topic } from './types'
import { Rng, dayKey, slugify } from './util'

export const PASS_MARK = 0.8
export const EXAM_SIZE = 20

export type SetStatus = 'new' | 'learning' | 'learned' | 'verified' | 'review'

export const STATUS_LABEL: Record<SetStatus, string> = {
  new: 'Not started',
  learning: 'Learning',
  learned: 'Learned · not yet tested',
  verified: 'Learned · exam passed',
  review: 'Needs review',
}

export interface SetProgress {
  lessonsDone: number
  lessonsTotal: number
  cards: number
  studied: number
  mastered: number
  /** most recent exam, if any */
  last?: ExamResult
  best: number | null
  /** all lessons completed, or an exam passed */
  learned: boolean
  status: SetStatus
}

export const passed = (e: Pick<ExamResult, 'score' | 'total'>) => e.total > 0 && e.score / e.total >= PASS_MARK
export const percent = (e: Pick<ExamResult, 'score' | 'total'>) => (e.total ? Math.round((e.score / e.total) * 100) : 0)

export function setProgress(set: ConceptSet, lessons: Lesson[], done: Map<string, LessonProgress>, cards: Card[], states: Map<string, CardState>, exams: ExamResult[]): SetProgress {
  const topics = new Set(set.topicIds)
  const mine = lessons.filter((l) => topics.has(l.topicId))
  // a lesson finished by looking at a solution is not done yet
  const lessonsDone = mine.filter((l) => done.has(l.id) && !done.get(l.id)!.revisit).length
  let total = 0
  let studied = 0
  let mastered = 0
  for (const c of cards) {
    if (c.deleted || !topics.has(c.topicId)) continue
    total++
    const s = states.get(c.id)
    if (isStudied(s)) studied++
    if (isMastered(s)) mastered++
  }
  const history = exams.filter((e) => e.setId === set.id).sort((a, b) => a.ts - b.ts)
  const last = history[history.length - 1]
  const best = history.length ? Math.max(...history.map(percent)) : null
  // once learned, a set stays on the Learned list; a failed exam flags it for review
  const learned = (mine.length > 0 && lessonsDone === mine.length) || history.some(passed)
  let status: SetStatus
  if (learned) status = !last ? 'learned' : passed(last) ? 'verified' : 'review'
  else status = lessonsDone || studied || last ? 'learning' : 'new'
  return { lessonsDone, lessonsTotal: mine.length, cards: total, studied, mastered, last, best, learned, status }
}

/** How a lesson's practice went: questions answered correctly, shown a solution instead, and asked. */
export interface LessonOutcome {
  correct: number
  revealed: number
  total: number
}

/**
 * Record a lesson as finished. If any solution was revealed instead of answered, the lesson is kept
 * as "needs revisiting" (not counted as done) until a later attempt gets through without one.
 * A lesson that is already done is never downgraded by looking at it again.
 */
export async function completeLesson(db: LabDB, lesson: Lesson, outcome: boolean | LessonOutcome, now = Date.now()): Promise<void> {
  const o: LessonOutcome = typeof outcome === 'boolean' ? { correct: outcome ? 1 : 0, revealed: outcome ? 0 : 1, total: 1 } : outcome
  const prev = await db.lessons.get(lesson.id)
  const prevDone = !!prev && !prev.revisit
  const clean = o.revealed === 0
  await db.lessons.put({
    lessonId: lesson.id,
    topicId: lesson.topicId,
    subjectId: lesson.subjectId,
    completedAt: prev?.completedAt ?? now,
    tryCorrect: (clean && o.correct === o.total) || !!prev?.tryCorrect,
    score: Math.max(o.correct, prev?.score ?? 0),
    total: o.total,
    revisit: prevDone ? false : !clean,
  })
}

/**
 * Pick exam questions: spread evenly over the set's topics, harder and different question styles
 * first within a topic, so one exam covers the whole concept rather than one corner of it.
 */
export function buildExam(set: { topicIds: string[] }, cards: Card[], size = EXAM_SIZE, rng = new Rng(Math.floor(Math.random() * 1e9))): Card[] {
  const pools = set.topicIds
    .map((t) => {
      const mine = rng.shuffle(cards.filter((c) => !c.deleted && c.topicId === t))
      // computations test a skill better than recalled definitions; difficulty 2 and 3 before 1
      const rank = (c: Card) => (c.type === 'conceptual' || c.type === 'memorization' ? 2 : 0) + (c.difficulty === 1 ? 1 : 0)
      return mine.sort((a, b) => rank(a) - rank(b))
    })
    .filter((p) => p.length)
  const order = rng.shuffle(pools)
  const picked: Card[] = []
  for (let i = 0; picked.length < size && order.some((p) => i < p.length); i++) {
    for (const p of order) if (i < p.length && picked.length < size) picked.push(p[i])
  }
  return rng.shuffle(picked)
}

export interface ExamAnswer {
  card: Card
  correct: boolean
  /** half marks: still rescheduled like a wrong answer */
  partial?: boolean
  note?: string
  mode: 'typed' | 'choice'
  ms: number
}

/** Everything an exam page needs to know about what it is examining: a concept set or a section of a subject. */
export interface ExamSpec {
  id: string
  kind: 'set' | 'section'
  name: string
  /** subject name, for sections */
  area: string
  topicIds: string[]
  backTo: string
}

export const sectionExamId = (subjectId: string, section: string) => `sec.${subjectId}.${slugify(section)}`

/** One exam per named section of every mathematics subject. */
export function sectionExams(subjects: Subject[], topics: Topic[]): ExamSpec[] {
  const out = new Map<string, ExamSpec>()
  for (const s of subjects) {
    if (s.group !== 'Mathematics') continue
    for (const t of topics) {
      if (t.subjectId !== s.id || !t.section) continue
      const id = sectionExamId(s.id, t.section)
      const spec = out.get(id) ?? { id, kind: 'section' as const, name: t.section, area: s.name, topicIds: [], backTo: `/subject/${s.id}` }
      spec.topicIds.push(t.id)
      out.set(id, spec)
    }
  }
  return [...out.values()]
}

export interface ExamStanding {
  attempts: number
  last?: ExamResult
  best: number | null
  status: 'none' | 'passed' | 'failed'
}

/** Pass/fail standing of one exam from its history (the latest attempt decides). */
export function examStanding(examId: string, exams: ExamResult[]): ExamStanding {
  const history = exams.filter((e) => e.setId === examId).sort((a, b) => a.ts - b.ts)
  const last = history[history.length - 1]
  return { attempts: history.length, last, best: history.length ? Math.max(...history.map(percent)) : null, status: !last ? 'none' : passed(last) ? 'passed' : 'failed' }
}

/** 14.5 → "14.5", 14 → "14" */
export const fmtScore = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

export interface ExamSubmission {
  result: ExamResult & { id: number }
  /** schedule state before the exam for each wrong card, so a correction can be undone */
  before: Map<string, { state: CardState | undefined; logId: number }>
}

const credit = (a: ExamAnswer) => (a.correct ? 1 : a.partial ? 0.5 : 0)

export interface ExamMeta {
  marker?: 'app' | 'claude'
  summary?: string
}

function tally(setId: string, answers: ExamAnswer[], now: Date, meta: ExamMeta): ExamResult {
  const topics = new Map<string, { topicId: string; score: number; total: number }>()
  for (const a of answers) {
    const t = topics.get(a.card.topicId) ?? { topicId: a.card.topicId, score: 0, total: 0 }
    t.total++
    t.score += credit(a)
    topics.set(a.card.topicId, t)
  }
  const notes: Record<string, string> = {}
  for (const a of answers) if (a.note && !a.correct) notes[a.card.id] = a.note
  const partial = answers.filter((a) => a.partial && !a.correct).map((a) => a.card.id)
  const result: ExamResult = {
    setId,
    ts: now.getTime(),
    day: dayKey(now),
    score: answers.reduce((s, a) => s + credit(a), 0),
    total: answers.length,
    topics: [...topics.values()],
    missed: answers.filter((a) => !a.correct).map((a) => a.card.id),
  }
  if (meta.marker) result.marker = meta.marker
  if (partial.length) result.partial = partial
  if (Object.keys(notes).length) result.notes = notes
  if (meta.summary) result.summary = meta.summary
  return result
}

/**
 * Store an exam. Wrong answers are rated "Again" so those cards come back soon; right answers are
 * logged for statistics without moving the schedule.
 */
export async function submitExam(db: LabDB, setId: string, answers: ExamAnswer[], retention = 0.9, now = new Date(), meta: ExamMeta = {}): Promise<ExamSubmission> {
  const before: ExamSubmission['before'] = new Map()
  for (const a of answers) {
    const state = await db.states.get(a.card.id)
    await recordReview(db, a.card, a.correct ? 3 : 1, { mode: a.mode, ms: a.ms, scheduled: !a.correct, retention, now })
    if (!a.correct) {
      const log = await db.logs.where('cardId').equals(a.card.id).last()
      before.set(a.card.id, { state, logId: log!.id! })
    }
  }
  const result = tally(setId, answers, now, meta)
  const id = await db.exams.add({ ...result })
  return { result: { ...result, id }, before }
}

/** "I was right": restore the card's schedule, fix its log entry and re-score the exam. */
export async function overrideAnswer(db: LabDB, sub: ExamSubmission, cardId: string): Promise<ExamSubmission> {
  const prev = sub.before.get(cardId)
  if (!prev) return sub
  const missed = sub.result.missed.filter((id) => id !== cardId)
  const card = await db.cards.get(cardId)
  const gain = sub.result.partial?.includes(cardId) ? 0.5 : 1
  const topics = sub.result.topics.map((t) => (t.topicId === card?.topicId ? { ...t, score: t.score + gain } : t))
  const result: ExamResult & { id: number } = { ...sub.result, score: sub.result.score + gain, topics, missed }
  if (result.partial) result.partial = result.partial.filter((id) => id !== cardId)
  if (result.notes) {
    result.notes = { ...result.notes }
    delete result.notes[cardId]
  }
  await db.transaction('rw', db.states, db.logs, db.exams, async () => {
    if (prev.state) await db.states.put(prev.state)
    else await db.states.delete(cardId)
    await db.logs.update(prev.logId, { correct: true, rating: 3, scheduled: false })
    await db.exams.put(result)
  })
  const before = new Map(sub.before)
  before.delete(cardId)
  return { result, before }
}
