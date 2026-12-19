import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db, getSettings } from '../lib/db'
import { DEFAULT_SETTINGS, type Card, type CardState, type ExamResult, type LessonProgress, type ReviewLog, type Settings, type Subject, type Topic } from '../lib/types'

export interface Catalog {
  ready: boolean
  subjects: Subject[]
  topics: Topic[]
  /** cards that have not been deleted */
  cards: Card[]
  /** all cards including deleted tombstones */
  allCards: Card[]
  states: Map<string, CardState>
  logs: ReviewLog[]
  /** lessons finished properly, by lesson id */
  lessonsDone: Map<string, LessonProgress>
  /** lessons finished by looking at a solution: they ask for another go */
  lessonsRevisit: Set<string>
  exams: ExamResult[]
  subjectById: Map<string, Subject>
  topicById: Map<string, Topic>
  cardById: Map<string, Card>
  topicsBySubject: Map<string, Topic[]>
  cardsBySubject: Map<string, Card[]>
  cardsByTopic: Map<string, Card[]>
}

const EMPTY: never[] = []

export function useCatalog(): Catalog {
  const subjects = useLiveQuery(() => db.subjects.orderBy('order').toArray(), [])
  const topics = useLiveQuery(() => db.topics.orderBy('order').toArray(), [])
  const allCards = useLiveQuery(() => db.cards.toArray(), [])
  const stateRows = useLiveQuery(() => db.states.toArray(), [])
  const logs = useLiveQuery(() => db.logs.toArray(), [])
  const lessonRows = useLiveQuery(() => db.lessons.toArray(), [])
  const exams = useLiveQuery(() => db.exams.toArray(), [])

  return useMemo(() => {
    const ready = !!(subjects && topics && allCards && stateRows && logs && lessonRows && exams)
    const subj = subjects ?? EMPTY
    const tops = topics ?? EMPTY
    const all = allCards ?? EMPTY
    const cards = all.filter((c) => !c.deleted)
    const subjectById = new Map(subj.map((s) => [s.id, s]))
    const topicById = new Map(tops.map((t) => [t.id, t]))
    const cardById = new Map(all.map((c) => [c.id, c]))
    const topicsBySubject = new Map<string, Topic[]>()
    for (const t of [...tops].sort((a, b) => a.order - b.order)) {
      const arr = topicsBySubject.get(t.subjectId) ?? []
      arr.push(t)
      topicsBySubject.set(t.subjectId, arr)
    }
    const cardsBySubject = new Map<string, Card[]>()
    const cardsByTopic = new Map<string, Card[]>()
    for (const c of cards) {
      ;(cardsBySubject.get(c.subjectId) ?? cardsBySubject.set(c.subjectId, []).get(c.subjectId)!).push(c)
      ;(cardsByTopic.get(c.topicId) ?? cardsByTopic.set(c.topicId, []).get(c.topicId)!).push(c)
    }
    return {
      ready, subjects: subj, topics: tops, cards, allCards: all,
      states: new Map((stateRows ?? EMPTY).map((s) => [s.cardId, s])),
      logs: logs ?? EMPTY,
      lessonsDone: new Map((lessonRows ?? EMPTY).filter((l) => !l.revisit).map((l) => [l.lessonId, l])),
      lessonsRevisit: new Set((lessonRows ?? EMPTY).filter((l) => l.revisit).map((l) => l.lessonId)),
      exams: exams ?? EMPTY,
      subjectById, topicById, cardById, topicsBySubject, cardsBySubject, cardsByTopic,
    }
  }, [subjects, topics, allCards, stateRows, logs, lessonRows, exams])
}

export function useSettings(): [Settings, boolean] {
  const s = useLiveQuery(() => getSettings(), [])
  return [s ?? DEFAULT_SETTINGS, !!s]
}
