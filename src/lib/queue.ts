import type { Card, CardState, Difficulty, QType } from './types'
import { Rng } from './util'

export interface StudyScope {
  subjectIds?: string[]
  topicIds?: string[]
  importantOnly?: boolean
  weakOnly?: boolean
  difficulties?: Difficulty[]
  types?: QType[]
  /** limit to cards that have a hand-written or generated multiple-choice set */
}

export type SessionKind = 'scheduled' | 'practice'

export interface QueueOptions {
  scope: StudyScope
  kind: SessionKind
  size: number
  newLimit: number
  now?: number
  weakIds?: Set<string>
  rng?: Rng
  /** take new cards topic by topic (started topics and finished lessons first) */
  focus?: { topicRank: (topicId: string) => number; ready: Set<string> }
}

/** New cards taken from one topic before moving to the next. */
export const NEW_PER_TOPIC = 5

export interface QueueItem {
  card: Card
  kind: 'due' | 'new' | 'practice'
}

export function inScope(card: Card, scope: StudyScope, weak?: Set<string>): boolean {
  if (card.deleted) return false
  if (scope.subjectIds?.length && !scope.subjectIds.includes(card.subjectId)) return false
  if (scope.topicIds?.length && !scope.topicIds.includes(card.topicId)) return false
  if (scope.importantOnly && !card.important) return false
  if (scope.difficulties?.length && !scope.difficulties.includes(card.difficulty)) return false
  if (scope.types?.length && !scope.types.includes(card.type)) return false
  if (scope.weakOnly && !(weak?.has(card.id))) return false
  return true
}

export interface QueueCounts {
  due: number
  new: number
  total: number
}

export function countScope(cards: Card[], states: Map<string, CardState>, scope: StudyScope, now = Date.now(), weak?: Set<string>): QueueCounts {
  let due = 0
  let nw = 0
  let total = 0
  for (const c of cards) {
    if (!inScope(c, scope, weak)) continue
    total++
    const s = states.get(c.id)
    if (!s || s.reps === 0) nw++
    else if (s.due <= now) due++
  }
  return { due, new: nw, total }
}

export function buildQueue(cards: Card[], states: Map<string, CardState>, opts: QueueOptions): QueueItem[] {
  const now = opts.now ?? Date.now()
  const rng = opts.rng ?? new Rng(Math.floor(Math.random() * 1e9))
  const pool = cards.filter((c) => inScope(c, opts.scope, opts.weakIds))
  if (opts.kind === 'practice') {
    return rng.shuffle(pool).slice(0, opts.size).map((card) => ({ card, kind: 'practice' as const }))
  }
  const due: Card[] = []
  const fresh: Card[] = []
  for (const c of pool) {
    const s = states.get(c.id)
    if (!s || s.reps === 0) fresh.push(c)
    else if (s.due <= now) due.push(c)
  }
  due.sort((a, b) => states.get(a.id)!.due - states.get(b.id)!.due)
  const dueItems = due.map((card) => ({ card, kind: 'due' as const }))
  // new cards: introduce in curriculum order inside a shuffled-topic stream is overkill; keep difficulty-ascending
  const newPicked = opts.focus
    ? pickByTopic(fresh, states, cards, opts.focus, opts.newLimit, rng)
    : fresh.sort((a, b) => a.difficulty - b.difficulty || (rng.next() < 0.5 ? -1 : 1)).slice(0, opts.newLimit)
  const newItems = newPicked.map((card) => ({ card, kind: 'new' as const }))
  // interleave: spread new cards evenly through the due cards
  const result: QueueItem[] = []
  const total = dueItems.length + newItems.length
  let di = 0
  let ni = 0
  for (let i = 0; i < total; i++) {
    const wantNew = newItems.length > 0 && ni < newItems.length && (di >= dueItems.length || (ni + 1) / (newItems.length + 1) <= (i + 1) / (total + 1))
    if (wantNew) result.push(newItems[ni++])
    else result.push(dueItems[di++])
  }
  return result.slice(0, opts.size)
}

/**
 * Topics whose lesson is done come first, then topics already begun, then curriculum order with the
 * subjects taking turns. Each topic gives its easiest few cards.
 */
function pickByTopic(fresh: Card[], states: Map<string, CardState>, all: Card[], focus: NonNullable<QueueOptions['focus']>, limit: number, rng: Rng): Card[] {
  const started = new Set(all.filter((c) => (states.get(c.id)?.reps ?? 0) > 0).map((c) => c.topicId))
  const byTopic = new Map<string, Card[]>()
  for (const c of fresh) (byTopic.get(c.topicId) ?? byTopic.set(c.topicId, []).get(c.topicId)!).push(c)
  const priority = (t: string) => (focus.ready.has(t) ? 0 : started.has(t) ? 1 : 2)
  const subjects = new Map<string, string[]>()
  for (const [t, list] of byTopic) (subjects.get(list[0].subjectId) ?? subjects.set(list[0].subjectId, []).get(list[0].subjectId)!).push(t)
  const lanes = rng.shuffle([...subjects.values()]).map((ts) => ts.sort((a, b) => priority(a) - priority(b) || focus.topicRank(a) - focus.topicRank(b)))
  const order: string[] = []
  for (let i = 0; lanes.some((l) => i < l.length); i++) for (const l of lanes) if (i < l.length) order.push(l[i])
  order.sort((a, b) => priority(a) - priority(b))
  const picked: Card[] = []
  // first a few per topic; if topics run out, keep filling from the same order
  for (let round = 0; picked.length < limit && picked.length < fresh.length; round++) {
    for (const t of order) {
      const list = byTopic.get(t)!.sort((a, b) => a.difficulty - b.difficulty || (a.id < b.id ? -1 : 1))
      for (const c of list.slice(round * NEW_PER_TOPIC, (round + 1) * NEW_PER_TOPIC)) if (picked.length < limit) picked.push(c)
      if (picked.length >= limit) break
    }
  }
  return picked
}
