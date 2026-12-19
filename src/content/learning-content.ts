import type { ConceptSet, Lesson } from '../lib/types'
import { parseCurriculum } from './format'
import { parseLessons, parseSets } from './lessons-format'

export interface Learning {
  sets: ConceptSet[]
  lessons: Lesson[]
  lessonById: Map<string, Lesson>
  lessonsByTopic: Map<string, Lesson[]>
  setByTopic: Map<string, ConceptSet>
  setById: Map<string, ConceptSet>
  errors: string[]
  identities: Array<{ id: string; eq: string }>
}

/** Assemble concept sets and lessons from the raw text files. */
export function buildLearning(curriculumText: string, setsText: string, files: Record<string, string>): Learning {
  const cur = parseCurriculum(curriculumText)
  const { sets, errors } = parseSets(setsText, cur)
  const lessons: Lesson[] = []
  const identities: Learning['identities'] = []
  for (const name of Object.keys(files).sort()) {
    const r = parseLessons(files[name], cur, name.replace(/^.*\//, ''))
    lessons.push(...r.lessons)
    errors.push(...r.errors)
    identities.push(...r.identities)
  }
  const seen = new Set<string>()
  for (const l of lessons) {
    if (seen.has(l.id)) errors.push(`duplicate lesson id ${l.id} (the same title in two files?)`)
    seen.add(l.id)
  }
  const lessonsByTopic = new Map<string, Lesson[]>()
  for (const l of lessons) (lessonsByTopic.get(l.topicId) ?? lessonsByTopic.set(l.topicId, []).get(l.topicId)!).push(l)
  const setByTopic = new Map(sets.flatMap((s) => s.topicIds.map((t) => [t, s] as const)))
  return { sets, lessons, lessonById: new Map(lessons.map((l) => [l.id, l])), lessonsByTopic, setByTopic, setById: new Map(sets.map((s) => [s.id, s])), errors, identities }
}
