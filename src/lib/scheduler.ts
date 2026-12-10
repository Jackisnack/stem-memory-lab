/** Thin wrapper around ts-fsrs so the rest of the app stores plain JSON-ish objects. */
import { DefaultScheduler, Rating } from 'ts-fsrs'
import type { CardState } from './types'

export type Grade = 1 | 2 | 3 | 4
export const GRADE_LABEL: Record<Grade, string> = { 1: 'Again', 2: 'Hard', 3: 'Good', 4: 'Easy' }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Sched = any
const cache = new Map<number, Promise<Sched>>()

export function getScheduler(desiredRetention = 0.9): Promise<Sched> {
  const key = Math.round(desiredRetention * 1000)
  let p = cache.get(key)
  if (!p) {
    p = DefaultScheduler({
      desiredRetention,
      enableFuzz: true,
      enableShortTerm: true,
      learningSteps: ['1m', '10m'],
      relearningSteps: ['10m'],
      maximumInterval: 36500,
      allowModelOverride: false,
    })
    cache.set(key, p)
  }
  return p
}

function revive(raw: Record<string, unknown>): Record<string, unknown> {
  const c = { ...raw }
  for (const k of ['dueAt', 'lastReviewAt']) {
    const v = c[k]
    if (typeof v === 'string' || typeof v === 'number') c[k] = new Date(v)
  }
  return c
}

export function freshCard(s: Sched, now: Date): Record<string, unknown> {
  return s.newCard({ now }) as Record<string, unknown>
}

export interface Reviewed {
  fsrs: Record<string, unknown>
  due: number
  state: number
  reps: number
  lapses: number
  stability: number
}

export function review(s: Sched, prev: CardState | null, grade: Grade, now: Date): Reviewed {
  const card = prev ? revive(prev.fsrs) : freshCard(s, now)
  const res = s.review({ card, grade: grade as unknown as typeof Rating.Good, now })
  const c = res.card as Record<string, any>
  return {
    fsrs: c,
    due: new Date(c.dueAt).getTime(),
    state: c.state as number,
    reps: c.reps as number,
    lapses: c.lapses as number,
    stability: c.stability as number,
  }
}

/** Time until next review for each rating, in ms. */
export function previewIntervals(s: Sched, prev: CardState | null, now: Date): Record<Grade, number> {
  const card = prev ? revive(prev.fsrs) : freshCard(s, now)
  const out = {} as Record<Grade, number>
  for (const item of s.preview({ card, now })) {
    out[item.grade as Grade] = new Date(item.card.dueAt).getTime() - now.getTime()
  }
  return out
}

export function retrievability(s: Sched, st: CardState, now: Date): number {
  try {
    const c = revive(st.fsrs) as Record<string, any>
    const elapsed = s.chrono.difference(c.lastReviewAt as Date, now)
    return s.model.forgettingCurve(c, elapsed) as number
  } catch {
    return 0
  }
}
