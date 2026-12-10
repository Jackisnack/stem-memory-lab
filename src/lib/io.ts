/** JSON backup/restore and CSV import/export. */
import type { LabDB } from './db'
import type { Card, CheckMode, CheckSpec, Difficulty, QType, Subject, Topic } from './types'
import { parseNumeric } from './checker'
import { shortHash, slugify, uid } from './util'

export const BACKUP_FORMAT = 'stem-memory-lab'
export const BACKUP_VERSION = 1

export interface BackupFile {
  app: typeof BACKUP_FORMAT
  version: number
  kind: 'backup' | 'content'
  exportedAt: string
  subjects: Subject[]
  topics: Topic[]
  cards: Card[]
  states?: unknown[]
  logs?: unknown[]
  lessons?: unknown[]
  exams?: unknown[]
  settings?: unknown
}

export async function exportBackup(db: LabDB): Promise<BackupFile> {
  const [subjects, topics, cards, states, logs, settings, lessons, exams] = await Promise.all([
    db.subjects.toArray(), db.topics.toArray(), db.cards.toArray(), db.states.toArray(), db.logs.toArray(), db.meta.get('settings'), db.lessons.toArray(), db.exams.toArray(),
  ])
  return { app: BACKUP_FORMAT, version: BACKUP_VERSION, kind: 'backup', exportedAt: new Date().toISOString(), subjects, topics, cards, states, logs, lessons, exams, settings: settings?.value }
}

/** Only user-created content (custom subjects/topics/cards) plus edits to built-in cards. */
export async function exportContent(db: LabDB): Promise<BackupFile> {
  const [subjects, topics, cards] = await Promise.all([db.subjects.toArray(), db.topics.toArray(), db.cards.toArray()])
  const customCards = cards.filter((c) => !c.builtin || c.userEdited)
  const subjectIds = new Set(customCards.map((c) => c.subjectId))
  const topicIds = new Set(customCards.map((c) => c.topicId))
  return {
    app: BACKUP_FORMAT, version: BACKUP_VERSION, kind: 'content', exportedAt: new Date().toISOString(),
    subjects: subjects.filter((s) => !s.builtin || subjectIds.has(s.id)),
    topics: topics.filter((t) => !t.builtin || topicIds.has(t.id)),
    cards: customCards,
  }
}

export interface ImportSummary {
  subjects: number
  topics: number
  cards: number
  states: number
  logs: number
}

export function validateBackup(data: unknown): BackupFile {
  const d = data as Partial<BackupFile>
  if (!d || typeof d !== 'object' || d.app !== BACKUP_FORMAT) throw new Error('Not a STEM Memory Lab file.')
  if (!Array.isArray(d.cards) || !Array.isArray(d.subjects) || !Array.isArray(d.topics)) throw new Error('File is missing subjects, topics or cards.')
  for (const c of d.cards) {
    if (!c || typeof c.id !== 'string' || typeof c.question !== 'string' || typeof c.answer !== 'string' || !c.check) {
      throw new Error('A card in the file is malformed.')
    }
  }
  return d as BackupFile
}

export async function importBackup(db: LabDB, data: BackupFile, mode: 'merge' | 'replace'): Promise<ImportSummary> {
  const summary: ImportSummary = { subjects: 0, topics: 0, cards: 0, states: 0, logs: 0 }
  await db.transaction('rw', [db.subjects, db.topics, db.cards, db.states, db.logs, db.meta, db.lessons, db.exams], async () => {
    if (mode === 'replace' && data.kind === 'backup') {
      await Promise.all([db.subjects.clear(), db.topics.clear(), db.cards.clear(), db.states.clear(), db.logs.clear(), db.lessons.clear(), db.exams.clear()])
      await db.meta.delete('contentVersion') // force re-sync of built-ins on next start
    }
    await db.subjects.bulkPut(data.subjects)
    await db.topics.bulkPut(data.topics)
    await db.cards.bulkPut(data.cards)
    summary.subjects = data.subjects.length
    summary.topics = data.topics.length
    summary.cards = data.cards.length
    if (data.kind === 'backup') {
      if (data.states?.length) {
        const rows = (data.states as Array<Record<string, unknown>>).map((s) => ({ ...s, fsrs: reviveDates(s.fsrs as Record<string, unknown>) })) as never[]
        await db.states.bulkPut(rows)
        summary.states = rows.length
      }
      if (data.logs?.length) {
        if (mode === 'merge') {
          const existing = new Set((await db.logs.toArray()).map((l) => `${l.cardId}|${l.ts}`))
          const rows = (data.logs as Array<{ cardId: string; ts: number; id?: number }>).filter((l) => !existing.has(`${l.cardId}|${l.ts}`)).map((l) => {
            const { id: _drop, ...rest } = l
            void _drop
            return rest
          }) as never[]
          await db.logs.bulkAdd(rows)
          summary.logs = rows.length
        } else {
          const rows = (data.logs as Array<{ id?: number }>).map((l) => {
            const { id: _drop, ...rest } = l
            void _drop
            return rest
          }) as never[]
          await db.logs.bulkAdd(rows)
          summary.logs = rows.length
        }
      }
      if (data.lessons?.length) await db.lessons.bulkPut(data.lessons as never[])
      if (data.exams?.length) {
        const have = new Set((await db.exams.toArray()).map((e) => `${e.setId}|${e.ts}`))
        const rows = (data.exams as Array<{ setId: string; ts: number; id?: number }>).filter((e) => !have.has(`${e.setId}|${e.ts}`)).map((e) => {
          const { id: _drop, ...rest } = e
          void _drop
          return rest
        }) as never[]
        await db.exams.bulkAdd(rows)
      }
      if (data.settings && mode === 'replace') await db.meta.put({ key: 'settings', value: data.settings })
    }
  })
  return summary
}

function reviveDates(f: Record<string, unknown>): Record<string, unknown> {
  const c = { ...f }
  for (const k of ['dueAt', 'lastReviewAt']) if (typeof c[k] === 'string') c[k] = new Date(c[k] as string)
  return c
}

// ---------------------------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------------------------

export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '')
  // detect delimiter from the first line
  const first = src.split(/\r?\n/)[0] ?? ''
  const counts = { ',': 0, ';': 0, '\t': 0 } as Record<string, number>
  let inQ = false
  for (const ch of first) {
    if (ch === '"') inQ = !inQ
    else if (!inQ && ch in counts) counts[ch]++
  }
  const delim = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]
  const rows: string[][] = []
  let row: string[] = []
  let cur = ''
  let q = false
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (q) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cur += '"'
          i++
        } else q = false
      } else cur += ch
    } else if (ch === '"') q = true
    else if (ch === delim) {
      row.push(cur)
      cur = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++
      row.push(cur)
      rows.push(row)
      row = []
      cur = ''
    } else cur += ch
  }
  if (cur.length || row.length) {
    row.push(cur)
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c.trim().length))
}

export function toCsv(rows: string[][]): string {
  const esc = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
  return rows.map((r) => r.map(esc).join(',')).join('\r\n')
}

const ALIAS: Record<string, string[]> = {
  question: ['question', 'q', 'front', 'prompt'],
  answer: ['answer', 'a', 'back'],
  accept: ['alternatives', 'alternative', 'alt', 'accept', 'acceptable', 'alternate answers', 'alternative answers'],
  explanation: ['explanation', 'explain', 'notes', 'solution'],
  hint: ['hint'],
  subject: ['subject'],
  topic: ['topic', 'subtopic'],
  difficulty: ['difficulty', 'level'],
  type: ['type', 'question type', 'kind'],
  formula: ['formula', 'concept'],
  units: ['units', 'unit'],
  mode: ['mode', 'check', 'check mode'],
  value: ['value'],
  tolerance: ['tolerance', 'tol'],
  important: ['important', 'star', 'starred'],
  choices: ['wrong', 'distractors', 'choices', 'wrong answers'],
}

export interface CsvImportPlan {
  cards: Card[]
  newSubjects: Subject[]
  newTopics: Topic[]
  errors: string[]
}

const DIFF: Record<string, Difficulty> = { '1': 1, '2': 2, '3': 3, easy: 1, basic: 1, medium: 2, intermediate: 2, hard: 3, challenging: 3, advanced: 3 }
const QT: Record<string, QType> = {
  memorization: 'memorization', memorisation: 'memorization', memo: 'memorization', formula: 'memorization', recall: 'memorization',
  arithmetic: 'arithmetic', 'mental arithmetic': 'arithmetic', mental: 'arithmetic',
  conceptual: 'conceptual', concept: 'conceptual',
  computational: 'computational', calculation: 'computational', problem: 'computational',
}
const MODE: Record<string, CheckMode> = {
  text: 'text', number: 'num', numeric: 'num', num: 'num', expression: 'expr', expr: 'expr', list: 'list', tuple: 'tuple', vector: 'tuple', matrix: 'mat', mat: 'mat', keywords: 'kw', kw: 'kw',
}

export function planCsvImport(rows: string[][], subjects: Subject[], topics: Topic[], defaults: { subjectId?: string; topicId?: string } = {}): CsvImportPlan {
  const plan: CsvImportPlan = { cards: [], newSubjects: [], newTopics: [], errors: [] }
  if (rows.length < 2) {
    plan.errors.push('The file needs a header row and at least one data row.')
    return plan
  }
  const header = rows[0].map((h) => h.trim().toLowerCase())
  const col: Record<string, number> = {}
  for (const [key, names] of Object.entries(ALIAS)) {
    const idx = header.findIndex((h) => names.includes(h))
    if (idx >= 0) col[key] = idx
  }
  if (col.question === undefined || col.answer === undefined) {
    plan.errors.push('Header must contain "question" and "answer" columns.')
    return plan
  }
  const subjByName = new Map(subjects.map((s) => [s.name.toLowerCase(), s]))
  const topicKey = (sid: string, name: string) => `${sid}|${name.toLowerCase()}`
  const topicByName = new Map(topics.map((t) => [topicKey(t.subjectId, t.name), t]))
  const get = (r: string[], k: string) => (col[k] !== undefined ? (r[col[k]] ?? '').trim() : '')

  rows.slice(1).forEach((r, i) => {
    const line = i + 2
    const question = get(r, 'question')
    const answer = get(r, 'answer')
    if (!question || !answer) {
      plan.errors.push(`Row ${line}: question and answer are required.`)
      return
    }
    // subject
    let subject: Subject | undefined
    const sName = get(r, 'subject')
    if (sName) {
      subject = subjByName.get(sName.toLowerCase())
      if (!subject) {
        subject = { id: `custom-${slugify(sName)}-${shortHash(sName).slice(0, 4)}`, name: sName, group: 'Custom', builtin: false, order: 1000 + subjByName.size }
        subjByName.set(sName.toLowerCase(), subject)
        plan.newSubjects.push(subject)
      }
    } else if (defaults.subjectId) subject = subjects.find((s) => s.id === defaults.subjectId)
    if (!subject) {
      plan.errors.push(`Row ${line}: no subject (add a "subject" column or choose a default).`)
      return
    }
    // topic
    let topic: Topic | undefined
    const tName = get(r, 'topic')
    if (tName) {
      topic = topicByName.get(topicKey(subject.id, tName))
      if (!topic) {
        topic = { id: `${subject.id}.${slugify(tName)}-${shortHash(tName).slice(0, 4)}`, subjectId: subject.id, name: tName, builtin: false, order: 1000 + topicByName.size }
        topicByName.set(topicKey(subject.id, tName), topic)
        plan.newTopics.push(topic)
      }
    } else if (defaults.topicId) topic = topics.find((t) => t.id === defaults.topicId && t.subjectId === subject!.id)
    if (!topic) {
      const generalName = 'General'
      topic = topicByName.get(topicKey(subject.id, generalName))
      if (!topic) {
        topic = { id: `${subject.id}.general`, subjectId: subject.id, name: generalName, builtin: false, order: 9999 }
        topicByName.set(topicKey(subject.id, generalName), topic)
        plan.newTopics.push(topic)
      }
    }
    const diffRaw = get(r, 'difficulty').toLowerCase()
    const difficulty = DIFF[diffRaw] ?? 1
    const type = QT[get(r, 'type').toLowerCase()] ?? 'memorization'
    let mode: CheckMode = MODE[get(r, 'mode').toLowerCase()] ?? 'text'
    const check: CheckSpec = { mode }
    const tolRaw = get(r, 'tolerance')
    if (tolRaw) check.tol = tolRaw.endsWith('%') ? parseFloat(tolRaw) / 100 : parseFloat(tolRaw)
    if (get(r, 'units')) check.unit = get(r, 'units')
    if (mode === 'num') {
      const v = get(r, 'value')
      const parsed = v ? parseNumeric(v) : parseNumeric(answer)
      if (parsed) {
        check.value = parsed.value
        if (!check.unit && parsed.unitText) check.unit = parsed.unitText
      } else {
        mode = 'text'
        check.mode = 'text'
        plan.errors.push(`Row ${line}: could not read a number from "${answer}"; imported as a text card.`)
      }
    }
    const accept = get(r, 'accept').split(/\s*(?:\|\||\||;;)\s*/).map((x) => x.trim()).filter(Boolean)
    const choices = get(r, 'choices').split(/\s*(?:\|\||\||;;)\s*/).map((x) => x.trim()).filter(Boolean)
    const imp = get(r, 'important').toLowerCase()
    const now = Date.now()
    plan.cards.push({
      id: uid('c'),
      subjectId: subject.id,
      topicId: topic.id,
      question,
      answer,
      accept,
      explanation: get(r, 'explanation'),
      hint: get(r, 'hint') || undefined,
      difficulty,
      type,
      formula: get(r, 'formula') || undefined,
      units: get(r, 'units') || undefined,
      check,
      choices: choices.length ? choices : undefined,
      important: ['1', 'true', 'yes', 'y', 'x', '*', 'star'].includes(imp),
      builtin: false,
      createdAt: now,
      updatedAt: now,
    })
  })
  return plan
}

export async function applyCsvPlan(db: LabDB, plan: CsvImportPlan): Promise<void> {
  await db.transaction('rw', db.subjects, db.topics, db.cards, async () => {
    if (plan.newSubjects.length) await db.subjects.bulkPut(plan.newSubjects)
    if (plan.newTopics.length) await db.topics.bulkPut(plan.newTopics)
    await db.cards.bulkPut(plan.cards)
  })
}

export function cardsToCsv(cards: Card[], subjects: Subject[], topics: Topic[]): string {
  const sName = new Map(subjects.map((s) => [s.id, s.name]))
  const tName = new Map(topics.map((t) => [t.id, t.name]))
  const modeName: Record<CheckMode, string> = { text: 'text', kw: 'keywords', num: 'number', expr: 'expression', list: 'list', tuple: 'tuple', mat: 'matrix' }
  const rows: string[][] = [[
    'subject', 'topic', 'question', 'answer', 'alternatives', 'explanation', 'hint', 'difficulty', 'type', 'formula', 'units', 'mode', 'value', 'tolerance', 'important', 'wrong',
  ]]
  for (const c of cards) {
    rows.push([
      sName.get(c.subjectId) ?? c.subjectId, tName.get(c.topicId) ?? c.topicId, c.question, c.answer, c.accept.join(' || '),
      c.explanation, c.hint ?? '', String(c.difficulty), c.type, c.formula ?? '', c.units ?? '', modeName[c.check.mode],
      c.check.value !== undefined ? String(c.check.value) : '', c.check.tol !== undefined ? String(c.check.tol) : '', c.important ? 'yes' : '', (c.choices ?? []).join(' || '),
    ])
  }
  return toCsv(rows)
}
