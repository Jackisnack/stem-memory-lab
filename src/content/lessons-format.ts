/**
 * Parser for concept sets (sets.txt) and instructional lessons (lessons/<subject>.txt).
 *
 *   ## subject | Topic name          which topic the following lessons teach
 *   L: title                         starts a lesson
 *   why: the one-line hook
 *   idea: the explanation            optional; several paragraphs (a continuation line of just "." is a paragraph break).
 *                                    More than one idea: is fine, so text and diagrams can alternate
 *   rule: the key rule or formula
 *   fig: kind k=v ... :: caption     a diagram for the idea:/rule:/eg:/step: just above it (see lib/figures.ts)
 *   eg: a worked-example question    repeatable: each eg: starts a new example
 *   step: Short title :: explanation (repeatable, belongs to the eg: above, revealed one at a time)
 *   warn: a typical mistake          repeatable
 *   try: a practice question         repeatable: each try: starts a new question with its own
 *   ans: / alt: / chk: / sol:        answer, other accepted answers, check (as on cards) and worked solution
 *   sum: one line of the recap       repeatable
 *   eq: lhs == rhs                   machine-verified identity (repeatable, never shown)
 *
 * Continuation lines start with two spaces. Lessons are separated by blank lines. A lesson with
 * a single eg:/try: and no idea:/sum: (the original, short form) is still valid.
 */
import { parseFigure } from '../lib/figures'
import type { Card, ConceptSet, FigureSpec, IdeaBlock, Lesson, LessonExample, Topic } from '../lib/types'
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

const FIELD = /^(L|why|idea|rule|fig|eg|step|warn|try|ans|alt|chk|sol|sum|eq)\s*:\s?(.*)$/

export interface LessonParseResult {
  lessons: Lesson[]
  errors: string[]
  /** eq: identities keyed by lesson id */
  identities: Array<{ id: string; eq: string }>
}

interface PracticeGroup {
  q: string
  ans: string
  alts: string[]
  chk: string
  sol: string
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
      for (const k of ['L', 'why', 'eg', 'try']) if (!one(k)) throw new Error(`lesson "${title}" is missing ${k}:`)

      // walk the fields in order so that eg:/step:/fig: and try:/ans:/... attach to what is above them
      const examples: LessonExample[] = []
      const groups: PracticeGroup[] = []
      const ideaFigs: FigureSpec[] = []
      const ideaBlocks: IdeaBlock[] = []
      const ruleFigs: FigureSpec[] = []
      let figTarget: 'idea' | 'rule' | 'eg' | 'step' = 'idea'
      for (const f of fields) {
        const v = f.value.trim()
        const ex = examples[examples.length - 1]
        const g = groups[groups.length - 1]
        switch (f.key) {
          case 'idea': figTarget = 'idea'; if (v) ideaBlocks.push({ text: v }); break
          case 'why': figTarget = 'idea'; break
          case 'rule': figTarget = 'rule'; break
          case 'eg': examples.push({ question: v, steps: [] }); figTarget = 'eg'; break
          case 'step': {
            if (!ex) throw new Error(`lesson "${title}": step: comes before any eg:`)
            const i = v.indexOf('::')
            ex.steps.push(i < 0 ? { title: '', body: v } : { title: v.slice(0, i).trim(), body: v.slice(i + 2).trim() })
            figTarget = 'step'
            break
          }
          case 'fig': {
            const r = parseFigure(v)
            if ('error' in r) throw new Error(`lesson "${title}": ${r.error}`)
            if (figTarget === 'idea') {
              ideaFigs.push(r.spec)
              ideaBlocks.push({ fig: r.spec })
            }
            else if (figTarget === 'rule') ruleFigs.push(r.spec)
            else if (figTarget === 'eg') {
              if (ex.fig) throw new Error(`lesson "${title}": an example can have only one fig:`)
              ex.fig = r.spec
            } else {
              const st = ex.steps[ex.steps.length - 1]
              if (st.fig) throw new Error(`lesson "${title}": a step can have only one fig:`)
              st.fig = r.spec
            }
            break
          }
          case 'try': groups.push({ q: v, ans: '', alts: [], chk: '', sol: '' }); break
          case 'ans': case 'alt': case 'chk': case 'sol': {
            if (!g) throw new Error(`lesson "${title}": ${f.key}: comes before any try:`)
            if (f.key === 'alt') g.alts.push(v)
            else g[f.key] = v
            break
          }
        }
      }
      for (const [i, ex] of examples.entries()) if (ex.steps.length < 2) throw new Error(`lesson "${title}": example ${i + 1} needs at least two steps`)
      groups.forEach((g, i) => {
        if (!g.q || !g.ans || !g.sol) throw new Error(`lesson "${title}": practice question ${i + 1} needs try:, ans: and sol:`)
      })

      const id = `${topic.id}#${slugify(title)}`
      if (lessons.some((l) => l.id === id)) throw new Error(`duplicate lesson title "${title}"`)
      // reuse the card parser so a practice answer is checked exactly like a card answer
      const indent = (s: string) => s.replace(/\n/g, '\n  ')
      const practice: Card[] = groups.map((g, i) => {
        const card = [
          `# ${topic!.subjectId}`, `## ${topic!.name}`,
          `Q: ${indent(g.q)}`, `A: ${indent(g.ans)}`,
          ...g.alts.map((a) => `alt: ${a}`),
          ...(g.chk ? [`chk: ${g.chk}`] : []),
          `x: ${indent(g.sol)}`, 'm: a1',
        ].join('\n')
        const parsed = parseCardFile(card, cur, where)
        if (parsed.errors.length || !parsed.cards[0]) throw new Error(parsed.errors[0] ?? `bad practice question ${i + 1}`)
        return { ...parsed.cards[0], id: `lesson:${id}${i ? `#${i + 1}` : ''}`, important: false, builtin: true, createdAt: 0, updatedAt: 0 }
      })
      const warns = all('warn')
      lessons.push({
        id, topicId: topic.id, subjectId: topic.subjectId, title, why: one('why'),
        idea: ideaBlocks.flatMap((b) => ('text' in b ? [b.text] : [])).join('\n\n') || undefined, ideaFigs, ideaBlocks, rule: one('rule') || undefined, ruleFigs,
        examples, warns, practice, recap: all('sum'),
        example: examples[0].question, steps: examples[0].steps, warn: warns[0], check: practice[0],
      })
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
      const t = raw.trim()
      fields[fields.length - 1].value += t === '.' ? '\n' : '\n' + t
    } else {
      errors.push(`${fileName}:${i + 1}: unrecognised line "${raw.slice(0, 40)}"`)
    }
  }
  flush()
  return { lessons, errors, identities }
}
