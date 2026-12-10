import type { LabDB } from './db'
import type { Card, CardState, ReviewLog } from './types'
import { dayKey } from './util'
import { getScheduler, review, type Grade } from './scheduler'

export interface RecordOptions {
  mode: 'typed' | 'choice'
  ms: number
  /** when false the review is logged for statistics but does not change the FSRS schedule */
  scheduled: boolean
  retention?: number
  now?: Date
}

/** Persist one review: always writes a log, optionally advances the FSRS state. */
export async function recordReview(db: LabDB, card: Card, grade: Grade, o: RecordOptions): Promise<CardState | null> {
  const now = o.now ?? new Date()
  const log: ReviewLog = {
    cardId: card.id,
    subjectId: card.subjectId,
    topicId: card.topicId,
    ts: now.getTime(),
    day: dayKey(now),
    rating: grade,
    correct: grade > 1,
    mode: o.mode,
    scheduled: o.scheduled,
    ms: Math.round(o.ms),
  }
  if (!o.scheduled) {
    await db.logs.add(log)
    return null
  }
  const sched = await getScheduler(o.retention ?? 0.9)
  return db.transaction('rw', db.states, db.logs, async () => {
    const prev = (await db.states.get(card.id)) ?? null
    const r = review(sched, prev, grade, now)
    const next: CardState = {
      cardId: card.id,
      subjectId: card.subjectId,
      topicId: card.topicId,
      fsrs: r.fsrs,
      due: r.due,
      state: r.state,
      reps: r.reps,
      lapses: r.lapses,
      stability: r.stability,
      firstSeen: prev?.firstSeen ?? now.getTime(),
      lastReview: now.getTime(),
    }
    await db.states.put(next)
    await db.logs.add(log)
    return next
  })
}

/** Remove scheduling state, review history, lesson completion and exams for a subject (cards are kept). */
export async function resetSubjectProgress(db: LabDB, subjectId: string): Promise<void> {
  const topicIds = new Set((await db.topics.where('subjectId').equals(subjectId).toArray()).map((t) => t.id))
  await db.transaction('rw', db.states, db.logs, db.lessons, db.exams, async () => {
    await db.states.where('subjectId').equals(subjectId).delete()
    await db.logs.where('subjectId').equals(subjectId).delete()
    await db.lessons.where('subjectId').equals(subjectId).delete()
    // an exam belongs to the subject if it asked about any of its topics
    await db.exams.filter((e) => e.topics.some((t) => topicIds.has(t.topicId))).delete()
  })
}

export async function resetTopicProgress(db: LabDB, topicId: string): Promise<void> {
  await db.transaction('rw', db.states, db.logs, db.lessons, async () => {
    await db.states.where('topicId').equals(topicId).delete()
    await db.logs.where('topicId').equals(topicId).delete()
    await db.lessons.where('topicId').equals(topicId).delete()
  })
}

export async function resetAllProgress(db: LabDB): Promise<void> {
  await db.transaction('rw', db.states, db.logs, db.lessons, db.exams, async () => {
    await db.states.clear()
    await db.logs.clear()
    await db.lessons.clear()
    await db.exams.clear()
  })
}
