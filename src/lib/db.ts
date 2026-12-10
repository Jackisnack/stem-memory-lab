import Dexie, { type Table } from 'dexie'
import type { Card, CardState, ExamResult, LessonProgress, ReviewLog, Settings, Subject, Topic } from './types'
import { DEFAULT_SETTINGS } from './types'

export class LabDB extends Dexie {
  subjects!: Table<Subject, string>
  topics!: Table<Topic, string>
  cards!: Table<Card, string>
  states!: Table<CardState, string>
  logs!: Table<ReviewLog, number>
  meta!: Table<{ key: string; value: unknown }, string>
  lessons!: Table<LessonProgress, string>
  exams!: Table<ExamResult, number>

  constructor(name = 'stem-memory-lab') {
    super(name)
    this.version(1).stores({
      subjects: 'id, group, order',
      topics: 'id, subjectId, order',
      cards: 'id, subjectId, topicId, difficulty, type',
      states: 'cardId, subjectId, topicId, due, state',
      logs: '++id, cardId, subjectId, topicId, ts, day',
      meta: 'key',
    })
    // v2: lesson completion and concept-set exams (existing data is left as it is)
    this.version(2).stores({
      lessons: 'lessonId, topicId, subjectId',
      exams: '++id, setId, ts',
    })
  }
}

export let db = new LabDB()

/** Replace the singleton (used by tests with fake-indexeddb). */
export function useDatabase(instance: LabDB) {
  db = instance
}

export async function getSettings(d: LabDB = db): Promise<Settings> {
  const row = await d.meta.get('settings')
  return { ...DEFAULT_SETTINGS, ...((row?.value as Partial<Settings>) ?? {}) }
}

export async function saveSettings(patch: Partial<Settings>, d: LabDB = db): Promise<Settings> {
  const next = { ...(await getSettings(d)), ...patch }
  await d.meta.put({ key: 'settings', value: next })
  return next
}

/** Ask the browser not to evict our IndexedDB storage. Best effort. */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist()
  } catch {
    /* ignore */
  }
  return false
}
