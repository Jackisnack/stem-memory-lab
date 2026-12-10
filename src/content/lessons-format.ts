/**
 * Parser for concept sets (sets.txt) and instructional lessons (lessons/<subject>.txt).
 *
 *   ## subject | Topic name          which topic the following lessons teach
 *   L: title                         starts a lesson
 *   why: what the idea is and when you need it
 *   rule: the key rule or formula
 *   eg: the worked-example question
 *   step: Short title :: explanation (repeatable, revealed one at a time)
 *   warn: the typical mistake
 *   try: a question for the learner
 *   ans: its answer
 *   alt: another accepted answer     (repeatable)
 *   chk: same syntax as card checks
 *   sol: worked solution of the try question
 *   eq: lhs = rhs                    machine-verified identity (repeatable, never shown)
 *
 * Continuation lines start with two spaces. Lessons are separated by blank lines.
 */
import type { Card, ConceptSet, Lesson, Topic } from '../lib/types'
import { slugify } from '../lib/util'
import { type Curriculum, parseCardFile } from './format'

export function parseSets(text: string, cur: Curriculum): { sets: ConceptSet[]; errors: string[] } {
  const sets: ConceptSet[] = []
  const errors: string[] = []
  const byName = new Map(cur.topics.map((t) => [`${t.subjectId}|${t.name.toLowerCase()}`, t]))
  const used = new Map<string, string>()
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line || line.startsWith('//')) continue
    if (line.startsWith('# ')) {
      const [id, name, area, description] = line.slice(2).split('|').map((x) => x.trim())
      sets.push({ id, name, area: area || 'Other', description: description ?? '', order: sets.length, topicIds: [] })
      continue
    }
    const set = sets[sets.length - 1]
    const m = /^([\w-]+)\s*:\s*(.+)$/.exec(line)
    if (!set || !m) {
      errors.push(`sets: unrecognised line "${line.slice(0, 60)}"`)
      continue
    }
    for (const name of m[2].split(';').map((x) => x.trim()).filter(Boolean)) {
      const topic = byName.get(`${m[1]}|${name.toLowerCase()}`)
      if (!topic) errors.push(`sets: unknown topic "${name}" in "${m[1]}"`)
      else if (used.has(topic.id)) errors.push(`sets: topic ${topic.id} is in both ${used.get(topic.id)} and ${set.id}`)
      else {
        used.set(topic.id, set.id)
        set.topicIds.push(topic.id)
      }
    }
  }
  return { sets, errors }
}

const FIELD = /^(L|why|rule|eg|step|warn|try|ans|alt|chk|sol|eq)\s*:\s?(.*)$/

export interface LessonParseResult {
  lessons: Lesson[]
  errors: string[]
  /** eq: identities keyed by lesson id */
  identities: Array<{ id: string; eq: string }>
}

export function parseLessons(text: string, cur: Curriculum, fileName = 'lessons'): LessonParseResult {
  const lessons: Lesson[] = []
  const errors: string[] = []
  const identities: LessonParseResult['identities'] = []
  const byName = new Map(cur.topics.map((t) => [`${t.subjectId}|${t.name.toLowerCase()}`, t]))
  let topic: Topic | null = null
  let fields: Array<{ key: string; value: string }> = []
  let startLine = 0

  const flush = () => {
    if (!fields.length) return
    const where = `${fileName}:${startLine}`
    const all = (k: string) => fields.filter((f) => f.key === k).map((f) => f.value.trim()).filter(Boolean)
    const one = (k: string) => all(k)[0] ?? ''
    try {
      if (!topic) throw new Error('lesson outside of a topic')
      const title = one('L')
      for (const k of ['L', 'why', 'eg', 'try', 'ans', 'sol']) if (!one(k)) throw new Error(`lesson "${title}" is missing ${k}:`)
      const steps = all('step').map((s) => {
        const i = s.indexOf('::')
        return i < 0 ? { title: '', body: s } : { title: s.slice(0, i).trim(), body: s.slice(i + 2).trim() }
      })
      if (steps.length < 2) throw new Error(`lesson "${title}" needs at least two steps`)
      // reuse the card parser so a "try it" answer is checked exactly like a card answer
      const indent = (s: string) => s.replace(/\n/g, '\n  ')
      const card = [
        `# ${topic.subjectId}`, `## ${topic.name}`,
        `Q: ${indent(one('try'))}`, `A: ${indent(one('ans'))}`,
        ...all('alt').map((a) => `alt: ${a}`),
        ...(one('chk') ? [`chk: ${one('chk')}`] : []),
        `x: ${indent(one('sol'))}`, 'm: a1',
      ].join('\n')
      const parsed = parseCardFile(card, cur, where)
      if (parsed.errors.length || !parsed.cards[0]) throw new Error(parsed.errors[0] ?? 'bad try-it block')
      const id = `${topic.id}#${slugify(title)}`
      if (lessons.some((l) => l.id === id)) throw new Error(`duplicate lesson title "${title}"`)
      const check: Card = { ...parsed.cards[0], id: `lesson:${id}`, important: false, builtin: true, createdAt: 0, updatedAt: 0 }
      lessons.push({ id, topicId: topic.id, subjectId: topic.subjectId, title, why: one('why'), rule: one('rule') || undefined, example: one('eg'), steps, warn: one('warn') || undefined, check })
      for (const eq of all('eq')) identities.push({ id, eq })
    } catch (e) {
      errors.push(`${where}: ${(e as Error).message}`)
    }
    fields = []
  }

  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]
    if (raw.startsWith('//')) continue
    if (raw.startsWith('## ')) {
      flush()
      const [subject, name] = raw.slice(3).split('|').map((x) => x.trim())
      topic = byName.get(`${subject}|${name?.toLowerCase()}`) ?? null
      if (!topic) errors.push(`${fileName}:${i + 1}: unknown topic "${raw.slice(3)}"`)
      continue
    }
    if (!raw.trim()) {
      flush()
      continue
    }
    const m = FIELD.exec(raw)
    if (m) {
      if (m[1] === 'L') flush()
      if (!fields.length) startLine = i + 1
      fields.push({ key: m[1], value: m[2] })
    } else if (/^\s/.test(raw) && fields.length) {
      fields[fields.length - 1].value += '\n' + raw.trim()
    } else {
      errors.push(`${fileName}:${i + 1}: unrecognised line "${raw.slice(0, 40)}"`)
    }
  }
  flush()
  return { lessons, errors, identities }
}
