/** Concept-set progress, lesson completion and reevaluation exams. */
import type { LabDB } from './db'
import { recordReview } from './review'
import { isMastered, isStudied } from './stats'
import type { Card, CardState, ConceptSet, ExamResult, Lesson, LessonProgress } from './types'
import { Rng, dayKey } from './util'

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
  const lessonsDone = mine.filter((l) => done.has(l.id)).length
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

export async function completeLesson(db: LabDB, lesson: Lesson, tryCorrect: boolean, now = Date.now()): Promise<void> {
  const prev = await db.lessons.get(lesson.id)
  await db.lessons.put({
    lessonId: lesson.id,
    topicId: lesson.topicId,
    subjectId: lesson.subjectId,
    completedAt: prev?.completedAt ?? now,
    tryCorrect: tryCorrect || !!prev?.tryCorrect,
  })
}

/**
 * Pick exam questions: spread evenly over the set's topics, harder and different question styles
 * first within a topic, so one exam covers the whole concept rather than one corner of it.
 */
export function buildExam(set: ConceptSet, cards: Card[], size = EXAM_SIZE, rng = new Rng(Math.floor(Math.random() * 1e9))): Card[] {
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
  mode: 'typed' | 'choice'
  ms: number
}

export interface ExamSubmission {
  result: ExamResult & { id: number }
  /** schedule state before the exam for each wrong card, so a correction can be undone */
  before: Map<string, { state: CardState | undefined; logId: number }>
}

function tally(setId: string, answers: ExamAnswer[], now: Date): ExamResult {
  const topics = new Map<string, { topicId: string; score: number; total: number }>()
  for (const a of answers) {
    const t = topics.get(a.card.topicId) ?? { topicId: a.card.topicId, score: 0, total: 0 }
    t.total++
    if (a.correct) t.score++
    topics.set(a.card.topicId, t)
  }
  return {
    setId,
    ts: now.getTime(),
    day: dayKey(now),
    score: answers.filter((a) => a.correct).length,
    total: answers.length,
    topics: [...topics.values()],
    missed: answers.filter((a) => !a.correct).map((a) => a.card.id),
  }
}

/**
 * Store an exam. Wrong answers are rated "Again" so those cards come back soon; right answers are
 * logged for statistics without moving the schedule.
 */
export async function submitExam(db: LabDB, setId: string, answers: ExamAnswer[], retention = 0.9, now = new Date()): Promise<ExamSubmission> {
  const before: ExamSubmission['before'] = new Map()
  for (const a of answers) {
    const state = await db.states.get(a.card.id)
    await recordReview(db, a.card, a.correct ? 3 : 1, { mode: a.mode, ms: a.ms, scheduled: !a.correct, retention, now })
    if (!a.correct) {
      const log = await db.logs.where('cardId').equals(a.card.id).last()
      before.set(a.card.id, { state, logId: log!.id! })
    }
  }
  const result = tally(setId, answers, now)
  const id = await db.exams.add({ ...result })
  return { result: { ...result, id }, before }
}

/** "I was right": restore the card's schedule, fix its log entry and re-score the exam. */
export async function overrideAnswer(db: LabDB, sub: ExamSubmission, cardId: string): Promise<ExamSubmission> {
  const prev = sub.before.get(cardId)
  if (!prev) return sub
  const missed = sub.result.missed.filter((id) => id !== cardId)
  const card = await db.cards.get(cardId)
  const topics = sub.result.topics.map((t) => (t.topicId === card?.topicId ? { ...t, score: t.score + 1 } : t))
  const result = { ...sub.result, score: sub.result.score + 1, topics, missed }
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
