/**
 * Deterministic card generators.
 *
 * Mental maths, algebra, calculus and linear algebra have a large "do the computation" component.
 * Rather than hand-typing hundreds of worked numbers (and risking an arithmetic slip), these
 * generators compute every answer in code from a seeded random-number stream. The same seed always
 * gives the same cards, so card ids stay stable between releases and review history is preserved.
 *
 * The output is plain card text in the hand-written format, parsed by `parseCardFile`.
 */
import type { CardSeed } from '../lib/types'
import { Rng } from '../lib/util'
import { type Curriculum, parseCardFile } from './format'
import { type G, toFile } from './gen/kit'
import { genAlgebra } from './gen/algebra'
import { genCalculus } from './gen/calculus'
import { genLinalg } from './gen/linalg'
import { genMental } from './gen/mental'
import { genPhysics } from './gen/physics'
import { genTrig } from './gen/trig'

type Source = { subject: string; topics: Array<[string, (rng: Rng) => G[]]> }

const SOURCES: Source[] = [
  { subject: 'mental', topics: genMental() },
  { subject: 'algebra', topics: genAlgebra() },
  { subject: 'calculus', topics: genCalculus() },
  { subject: 'linalg', topics: genLinalg() },
  { subject: 'trig', topics: genTrig() },
  ...['mech', 'em', 'waves', 'thermo', 'rel', 'qm', 'nuclear'].map((subject) => ({ subject, topics: genPhysics(subject) })),
]

export function generatedText(): Record<string, string> {
  const out: Record<string, string> = {}
  for (const s of SOURCES) {
    out[`gen-${s.subject}.txt`] = toFile(
      s.subject,
      s.topics.map(([name, fn]) => [name, fn(new Rng(`${s.subject}/${name}`))] as [string, G[]]),
    )
  }
  return out
}

export function generatedSeeds(cur: Curriculum): { cards: CardSeed[]; errors: string[] } {
  const cards: CardSeed[] = []
  const errors: string[] = []
  for (const [file, text] of Object.entries(generatedText())) {
    const r = parseCardFile(text, cur, file)
    cards.push(...r.cards)
    errors.push(...r.errors)
  }
  return { cards, errors }
}
