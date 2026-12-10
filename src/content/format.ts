/**
 * Parser for the plain-text content format used for the built-in curriculum and cards.
 *
 *   curriculum.txt                       cards/<subject>.txt
 *   # id | Name | Group                  # subject-id
 *   ## Optional section                  ## Topic name
 *   - Topic name                         Q: question (supports $latex$)
 *                                        A: answer
 *                                        alt: alternative accepted answer   (repeatable)
 *                                        x: explanation
 *                                        h: hint
 *                                        f: formula / concept (latex)
 *                                        w: wrong || options || for multiple choice
 *                                        u: display units
 *                                        chk: num tol=1% u=m/s | expr | list | tuple | mat | kw | text
 *                                        calc: 0.5*2*g^2     (numeric value, computed & unit-tested)
 *                                        m: p2*              (type m/a/c/p, difficulty 1-3, * = important)
 *   Continuation lines start with two spaces. Cards are separated by blank lines.
 */
import type { CardSeed, CheckSpec, Difficulty, QType, Subject, Topic } from '../lib/types'
import { calcExpression } from '../lib/mathexpr'
import { shortHash, slugify } from '../lib/util'

export interface Curriculum {
  subjects: Subject[]
  topics: Topic[]
}

export const PHYS_CONSTANTS: Record<string, number> = {
  g: 9.81,
  c: 2.998e8,
  G: 6.674e-11,
  hP: 6.626e-34,
  kB: 1.381e-23,
  NA: 6.022e23,
  qe: 1.602e-19,
  me: 9.109e-31,
  mp: 1.673e-27,
  mn: 1.675e-27,
  Rg: 8.314,
  ke: 8.988e9,
  eps0: 8.854e-12,
  mu0: 1.2566e-6,
  sigSB: 5.67e-8,
  amu: 1.6605e-27,
  eVJ: 1.602e-19,
}

export function parseCurriculum(text: string): Curriculum {
  const subjects: Subject[] = []
  const topics: Topic[] = []
  let cur: Subject | null = null
  let section: string | undefined
  let order = 0
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line || line.startsWith('//')) continue
    if (line.startsWith('# ')) {
      const [id, name, group, desc] = line.slice(2).split('|').map((x) => x.trim())
      cur = { id, name, group: group || 'Other', builtin: true, order: subjects.length, description: desc }
      subjects.push(cur)
      section = undefined
      order = 0
    } else if (line.startsWith('## ') && cur) {
      section = line.slice(3).trim()
    } else if (line.startsWith('- ') && cur) {
      const name = line.slice(2).trim()
      topics.push({ id: `${cur.id}.${slugify(name)}`, subjectId: cur.id, name, section, builtin: true, order: order++ })
    }
  }
  return { subjects, topics }
}

const FIELD = /^(alt|Q|A|x|h|f|w|u|chk|calc|m|eq|id)\s*:\s?(.*)$/i

function parseTol(v: string): number {
  return v.endsWith('%') ? parseFloat(v) / 100 : parseFloat(v)
}

export interface ParseResult {
  cards: CardSeed[]
  errors: string[]
  /** machine-checkable identity strings (eq:) for tests, keyed by card id */
  identities: Record<string, string>
  /** numeric calc values keyed by card id, for tests */
  calcs: Record<string, number>
}

export function parseCardFile(text: string, cur: Curriculum, fileName = 'file'): ParseResult {
  const errors: string[] = []
  const cards: CardSeed[] = []
  const identities: Record<string, string> = {}
  const calcs: Record<string, number> = {}
  let subjectId = ''
  let topic: Topic | null = null
  let fields: Record<string, string[]> = {}
  let lastKey = ''
  let startLine = 0
  const topicByName = new Map(cur.topics.map((t) => [`${t.subjectId}|${t.name.toLowerCase()}`, t]))

  const flush = (lineNo: number) => {
    if (!Object.keys(fields).length) return
    const where = `${fileName}:${startLine}`
    try {
      if (!topic) throw new Error('card outside of a topic')
      const get = (k: string) => fields[k]?.join('\n').trim()
      const q = get('q')
      const a = get('a')
      if (!q) throw new Error('missing Q')
      if (!a) throw new Error('missing A')
      const meta = /^([mapc])([123])?(\*)?$/i.exec((get('m') ?? 'm1').replace(/\s+/g, ''))
      if (!meta) throw new Error(`bad m: "${get('m')}"`)
      const type = ({ m: 'memorization', a: 'arithmetic', p: 'computational', c: 'conceptual' } as Record<string, QType>)[meta[1].toLowerCase()]
      const difficulty = (meta[2] ? Number(meta[2]) : 1) as Difficulty

      // check spec
      const spec: CheckSpec = { mode: 'text' }
      const chk = get('chk')
      let expected: string | undefined
      if (chk) {
        const [head, payload] = chk.split('::').map((x) => x.trim())
        const toks = head.split(/\s+/)
        const mode = toks[0] as CheckSpec['mode']
        if (!['text', 'kw', 'num', 'expr', 'list', 'tuple', 'mat'].includes(mode)) throw new Error(`bad chk mode ${mode}`)
        spec.mode = mode
        for (const t of toks.slice(1)) {
          if (t.startsWith('tol=')) spec.tol = parseTol(t.slice(4))
          else if (t.startsWith('abs=')) spec.abs = parseFloat(t.slice(4))
          else if (t.startsWith('u=')) spec.unit = t.slice(2)
          else if (t.startsWith('val=')) spec.value = calcExpression(t.slice(4), PHYS_CONSTANTS)
          else if (t.startsWith('vars=')) spec.vars = t.slice(5).split(',')
          else if (t === 'ur') spec.unitRequired = true
          else if (t === 'simp') spec.simplified = true
          else if (t === 'ord') spec.ordered = true
          else if (t === 'fact') spec.factored = true
          else if (t === 'intc') spec.constant = true
          else throw new Error(`unknown chk option ${t}`)
        }
        if (payload) {
          if (mode === 'kw') spec.keywords = payload.split(';').map((g) => g.trim().replace(/^\((.*)\)$/, '$1').split('|').map((w) => w.trim().replace(/\\\//g, '/')).filter(Boolean))
          else expected = payload
        }
      }
      const calc = get('calc')
      if (calc) {
        const v = calcExpression(calc, PHYS_CONSTANTS)
        if (!Number.isFinite(v)) throw new Error(`calc "${calc}" is not finite`)
        if (spec.mode === 'num' && spec.value === undefined) spec.value = v
        calcs[''] = v
      }
      if (spec.mode === 'num' && spec.value === undefined) throw new Error('num card needs calc: or val=')
      if (spec.mode === 'kw' && !spec.keywords?.length) throw new Error('kw card needs keyword groups after ::')
      if (expected !== undefined) spec.expected = expected
      if (spec.mode === 'num' && spec.tol === undefined && type === 'arithmetic' && !Number.isInteger(spec.value!)) spec.tol = 5e-4
      if (spec.mode === 'num' && spec.tol === undefined && !Number.isInteger(spec.value!) && type !== 'arithmetic') spec.tol = 0.01

      const id = get('id') ?? `${topic.id}~${shortHash(q)}`
      const accept = fields['alt']?.map((x) => x.trim()).filter(Boolean) ?? []
      const choices = get('w')?.split(/\s\|\|\s/).map((x) => x.trim()).filter(Boolean)
      cards.push({
        id,
        subjectId: topic.subjectId,
        topicId: topic.id,
        question: q,
        answer: a,
        accept,
        explanation: get('x') ?? '',
        hint: get('h'),
        difficulty,
        type,
        formula: get('f'),
        units: get('u') ?? spec.unit,
        check: spec,
        choices: choices && choices.length ? choices : undefined,
        important: !!meta[3],
      })
      if (calc) {
        calcs[id] = calcs['']
      }
      delete calcs['']
      const eq = get('eq')
      if (eq) identities[id] = eq
    } catch (e) {
      errors.push(`${where}: ${(e as Error).message}`)
    }
    fields = {}
    lastKey = ''
    void lineNo
  }

  // files checked out on Windows may have CRLF line endings
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]
    if (raw.trim().startsWith('//')) continue
    if (/^#\s+\S/.test(raw) && !raw.startsWith('##')) {
      flush(i)
      subjectId = raw.slice(2).trim()
      topic = null
      continue
    }
    if (raw.startsWith('## ')) {
      flush(i)
      const name = raw.slice(3).trim()
      topic = topicByName.get(`${subjectId}|${name.toLowerCase()}`) ?? null
      if (!topic) errors.push(`${fileName}:${i + 1}: unknown topic "${name}" in subject "${subjectId}"`)
      continue
    }
    if (!raw.trim()) {
      flush(i)
      continue
    }
    const m = FIELD.exec(raw)
    if (m && !/^\s/.test(raw)) {
      const key = m[1].toLowerCase()
      if (key === 'q' && fields['q']) flush(i)
      if (!Object.keys(fields).length) startLine = i + 1
      ;(fields[key] ??= []).push(m[2])
      lastKey = key
    } else if (/^\s/.test(raw) && lastKey) {
      const arr = fields[lastKey]
      arr[arr.length - 1] += '\n' + raw.trim()
    } else {
      errors.push(`${fileName}:${i + 1}: unrecognised line "${raw.slice(0, 40)}"`)
    }
  }
  flush(lines.length)
  return { cards, errors, identities, calcs }
}
