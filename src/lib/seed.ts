import type { LabDB } from './db'
import type { Card, CardSeed, Subject, Topic } from './types'
import { hash53 } from './util'

export interface BuiltinContent {
  subjects: Subject[]
  topics: Topic[]
  cards: CardSeed[]
}

export function contentVersion(c: BuiltinContent): string {
  return hash53(JSON.stringify([c.subjects, c.topics, c.cards])).toString(36)
}

/**
 * Upsert the bundled curriculum into IndexedDB.
 * - User edits to built-in cards are preserved (userEdited).
 * - Built-in cards the user deleted stay deleted (tombstone).
 * - The "important" flag the user set is preserved.
 * - Built-in cards removed from the app are dropped along with their schedule state.
 */
export async function syncBuiltin(db: LabDB, content: BuiltinContent, force = false): Promise<{ changed: boolean; added: number; updated: number; removed: number }> {
  const version = contentVersion(content)
  const stored = await db.meta.get('contentVersion')
  if (!force && stored?.value === version) return { changed: false, added: 0, updated: 0, removed: 0 }
  const now = Date.now()
  let added = 0
  let updated = 0
  let removed = 0
  await db.transaction('rw', [db.subjects, db.topics, db.cards, db.states, db.meta], async () => {
    await db.subjects.bulkPut(content.subjects)
    await db.topics.bulkPut(content.topics)
    const existing = new Map((await db.cards.where('id').anyOf(content.cards.map((c) => c.id)).toArray()).map((c) => [c.id, c]))
    const batch: Card[] = []
    for (const seed of content.cards) {
      const cur = existing.get(seed.id)
      if (cur?.userEdited) continue
      const next: Card = {
        ...seed,
        important: cur ? cur.important : !!seed.important,
        builtin: true,
        deleted: cur?.deleted,
        createdAt: cur?.createdAt ?? now,
        updatedAt: now,
      }
      if (cur) updated++
      else added++
      batch.push(next)
    }
    await db.cards.bulkPut(batch)
    // remove built-in cards no longer shipped
    const ids = new Set(content.cards.map((c) => c.id))
    const stale = (await db.cards.toArray()).filter((c) => c.builtin && !ids.has(c.id)).map((c) => c.id)
    if (stale.length) {
      removed = stale.length
      await db.cards.bulkDelete(stale)
      await db.states.bulkDelete(stale)
    }
    // drop built-in topics/subjects that no longer exist
    const topicIds = new Set(content.topics.map((t) => t.id))
    const subjectIds = new Set(content.subjects.map((s) => s.id))
    const staleTopics = (await db.topics.toArray()).filter((t) => t.builtin && !topicIds.has(t.id)).map((t) => t.id)
    if (staleTopics.length) await db.topics.bulkDelete(staleTopics)
    const staleSubjects = (await db.subjects.toArray()).filter((s) => s.builtin && !subjectIds.has(s.id)).map((s) => s.id)
    if (staleSubjects.length) await db.subjects.bulkDelete(staleSubjects)
    await db.meta.put({ key: 'contentVersion', value: version })
  })
  return { changed: true, added, updated, removed }
}
