import { useMemo } from 'react'
import { learning } from '../content/lessons'
import { setProgress, type SetProgress } from '../lib/learning'
import type { Catalog } from './useCatalog'

/** Progress for every concept set, keyed by set id. */
export function useSetProgress(cat: Catalog): Map<string, SetProgress> {
  return useMemo(
    () => new Map(learning.sets.map((s) => [s.id, setProgress(s, learning.lessons, cat.lessonsDone, cat.cards, cat.states, cat.exams)])),
    [cat.cards, cat.states, cat.lessonsDone, cat.exams],
  )
}

/** Link to a lesson; `from` is the page to come back to ("Return to the section I came from"). */
export const lessonUrl = (id: string, from?: string) => `/lesson?id=${encodeURIComponent(id)}${from ? `&from=${encodeURIComponent(from)}` : ''}`
