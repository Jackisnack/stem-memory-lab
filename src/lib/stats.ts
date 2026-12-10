import type { Card, CardState, ReviewLog, Subject, Topic } from './types'
import { addDays, dayKey, daysBetween, endOfToday, parseDayKey, pct } from './util'

/** A card counts as "mastered" once FSRS stability reaches three weeks in the Review state. */
export const MASTERED_STABILITY_DAYS = 21

export const isMastered = (s?: CardState) => !!s && s.state === 2 && s.stability >= MASTERED_STABILITY_DAYS
export const isStudied = (s?: CardState) => !!s && s.reps > 0
export const isDue = (s: CardState | undefined, now = Date.now()) => !!s && s.reps > 0 && s.due <= now

export interface GroupStats {
  total: number
  studied: number
  mastered: number
  dueToday: number
  reviews: number
  correct: number
  accuracy: number | null
}

export function groupStats(cards: Card[], states: Map<string, CardState>, logs: ReviewLog[], now = Date.now()): GroupStats {
  const ids = new Set(cards.map((c) => c.id))
  let studied = 0
  let mastered = 0
  let dueToday = 0
  const eod = endOfToday(now)
  for (const c of cards) {
    const s = states.get(c.id)
    if (isStudied(s)) studied++
    if (isMastered(s)) mastered++
    if (s && s.reps > 0 && s.due <= eod) dueToday++
  }
  let reviews = 0
  let correct = 0
  for (const l of logs) {
    if (!ids.has(l.cardId)) continue
    reviews++
    if (l.correct) correct++
  }
  return { total: cards.length, studied, mastered, dueToday, reviews, correct, accuracy: reviews ? correct / reviews : null }
}

export function streak(logs: ReviewLog[], now = Date.now()): { current: number; longest: number; studiedToday: boolean } {
  const days = new Set(logs.map((l) => l.day))
  const today = dayKey(now)
  const studiedToday = days.has(today)
  let cur = 0
  let d = parseDayKey(studiedToday ? today : dayKey(addDays(parseDayKey(today), -1)))
  while (days.has(dayKey(d))) {
    cur++
    d = addDays(d, -1)
  }
  // longest run
  const sorted = [...days].sort()
  let longest = 0
  let run = 0
  let prev: Date | null = null
  for (const k of sorted) {
    const dt = parseDayKey(k)
    run = prev && daysBetween(prev, dt) === 1 ? run + 1 : 1
    longest = Math.max(longest, run)
    prev = dt
  }
  return { current: cur, longest, studiedToday }
}

export interface DayBucket {
  day: string
  reviews: number
  correct: number
}

export function history(logs: ReviewLog[], days: number, now = Date.now()): DayBucket[] {
  const map = new Map<string, DayBucket>()
  const start = addDays(parseDayKey(dayKey(now)), -(days - 1))
  for (let i = 0; i < days; i++) {
    const k = dayKey(addDays(start, i))
    map.set(k, { day: k, reviews: 0, correct: 0 })
  }
  for (const l of logs) {
    const b = map.get(l.day)
    if (b) {
      b.reviews++
      if (l.correct) b.correct++
    }
  }
  return [...map.values()]
}

export interface TopicPerf {
  topic: Topic
  subject?: Subject
  reviews: number
  accuracy: number
  lapses: number
  total: number
  studied: number
}

/** Weakest topics: lowest accuracy among topics with enough reviews. */
export function weakestTopics(topics: Topic[], subjects: Subject[], cards: Card[], states: Map<string, CardState>, logs: ReviewLog[], minReviews = 4, limit = 8): TopicPerf[] {
  const subj = new Map(subjects.map((s) => [s.id, s]))
  const byTopic = new Map<string, { reviews: number; correct: number }>()
  for (const l of logs) {
    const e = byTopic.get(l.topicId) ?? { reviews: 0, correct: 0 }
    e.reviews++
    if (l.correct) e.correct++
    byTopic.set(l.topicId, e)
  }
  const cardsByTopic = new Map<string, Card[]>()
  for (const c of cards) (cardsByTopic.get(c.topicId) ?? cardsByTopic.set(c.topicId, []).get(c.topicId)!).push(c)
  const out: TopicPerf[] = []
  for (const t of topics) {
    const e = byTopic.get(t.id)
    if (!e || e.reviews < minReviews) continue
    const tc = cardsByTopic.get(t.id) ?? []
    let lapses = 0
    let studied = 0
    for (const c of tc) {
      const s = states.get(c.id)
      lapses += s?.lapses ?? 0
      if (isStudied(s)) studied++
    }
    out.push({ topic: t, subject: subj.get(t.subjectId), reviews: e.reviews, accuracy: e.correct / e.reviews, lapses, total: tc.length, studied })
  }
  return out.sort((a, b) => a.accuracy - b.accuracy || b.lapses - a.lapses).slice(0, limit)
}

/** Cards that deserve extra practice: failed last time or poor recent accuracy. */
export function weakCardIds(logs: ReviewLog[]): Set<string> {
  const byCard = new Map<string, ReviewLog[]>()
  for (const l of logs) (byCard.get(l.cardId) ?? byCard.set(l.cardId, []).get(l.cardId)!).push(l)
  const weak = new Set<string>()
  for (const [id, ls] of byCard) {
    ls.sort((a, b) => a.ts - b.ts)
    const recent = ls.slice(-5)
    const acc = recent.filter((l) => l.correct).length / recent.length
    if (!ls[ls.length - 1].correct || (recent.length >= 2 && acc < 0.7)) weak.add(id)
  }
  return weak
}

export interface TargetProgress {
  daysLeft: number
  passed: boolean
  introducePerDay: number
  remainingNew: number
  studiedPct: number
  masteredPct: number
}

export function targetProgress(total: number, studied: number, mastered: number, targetDate: string, now = Date.now()): TargetProgress {
  const daysLeft = daysBetween(new Date(now), parseDayKey(targetDate))
  const remainingNew = Math.max(0, total - studied)
  return {
    daysLeft,
    passed: daysLeft < 0,
    introducePerDay: daysLeft > 0 ? Math.ceil(remainingNew / daysLeft) : remainingNew,
    remainingNew,
    studiedPct: pct(studied, total),
    masteredPct: pct(mastered, total),
  }
}
