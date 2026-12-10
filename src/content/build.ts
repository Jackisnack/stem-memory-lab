import type { BuiltinContent } from '../lib/seed'
import { parseCardFile, parseCurriculum } from './format'
import { generatedSeeds } from './generators'
import type { CardSeed } from '../lib/types'

export interface BuiltContent {
  content: BuiltinContent
  errors: string[]
  identities: Record<string, string>
  calcs: Record<string, number>
}

/** Assemble the built-in content from raw text files (browser: via Vite ?raw; node: via fs). */
export function buildContent(curriculumText: string, files: Record<string, string>): BuiltContent {
  const cur = parseCurriculum(curriculumText)
  const errors: string[] = []
  const identities: Record<string, string> = {}
  const calcs: Record<string, number> = {}
  const cards: CardSeed[] = []
  for (const name of Object.keys(files).sort()) {
    const r = parseCardFile(files[name], cur, name.replace(/^.*\//, ''))
    errors.push(...r.errors)
    Object.assign(identities, r.identities)
    Object.assign(calcs, r.calcs)
    cards.push(...r.cards)
  }
  const gen = generatedSeeds(cur)
  errors.push(...gen.errors)
  cards.push(...gen.cards)
  // unique ids
  const seen = new Set<string>()
  const unique: CardSeed[] = []
  for (const c of cards) {
    if (seen.has(c.id)) {
      errors.push(`duplicate card id ${c.id} ("${c.question.slice(0, 40)}")`)
      continue
    }
    seen.add(c.id)
    unique.push(c)
  }
  return { content: { subjects: cur.subjects, topics: cur.topics, cards: unique }, errors, identities, calcs }
}
