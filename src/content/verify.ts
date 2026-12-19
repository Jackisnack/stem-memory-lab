/** Content quality checks shared by the CLI script and the test-suite. */
import katex from 'katex'
import { answerToMachine, checkAnswer } from '../lib/checker'
import { getChoices } from '../lib/distractors'
import { validateFigure } from '../lib/figures'
import { equivalent, parseExpr, primeNames } from '../lib/mathexpr'
import type { BuiltContent } from './build'
import type { Learning } from './learning-content'
import { Rng } from '../lib/util'
import type { Card, CardSeed, FigureSpec } from '../lib/types'

export interface Issue {
  id: string
  topic: string
  kind: string
  detail: string
}

const MACROS = { '\\R': '\\mathbb{R}', '\\N': '\\mathbb{N}', '\\Z': '\\mathbb{Z}', '\\Q': '\\mathbb{Q}', '\\d': '\\mathrm{d}', '\\ee': '\\mathrm{e}', '\\sgn': '\\operatorname{sgn}', '\\rank': '\\operatorname{rank}', '\\span': '\\operatorname{span}', '\\proj': '\\operatorname{proj}', '\\tr': '\\operatorname{tr}' }

export function mathSegments(s: string): string[] {
  const text = s.replace(/\\\$/g, '')
  const out: string[] = []
  for (const m of text.matchAll(/\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g)) out.push((m[1] ?? m[2]).trim())
  return out
}

/** Text of an answer as a user would type it: math delimiters removed. */
export function typedForm(answer: string): string {
  return answer.replace(/\$/g, '').replace(/\\ /g, ' ')
}

export function verify(built: BuiltContent, opts: { minPerTopic?: number } = {}): { issues: Issue[]; perTopic: Map<string, number> } {
  const { content } = built
  const issues: Issue[] = []
  const topicName = new Map(content.topics.map((t) => [t.id, `${t.subjectId}/${t.name}`]))
  const add = (c: CardSeed, kind: string, detail: string) => issues.push({ id: c.id, topic: topicName.get(c.topicId) ?? c.topicId, kind, detail })
  for (const e of built.errors) issues.push({ id: '-', topic: '-', kind: 'parse', detail: e })

  const perTopic = new Map<string, number>(content.topics.map((t) => [t.id, 0]))
  const pool: Card[] = content.cards.map((c) => ({ ...c, important: !!c.important, builtin: true, createdAt: 0, updatedAt: 0 }))
  const seenQ = new Map<string, string>()

  for (const c of content.cards) {
    perTopic.set(c.topicId, (perTopic.get(c.topicId) ?? 0) + 1)
    if (!c.explanation.trim()) add(c, 'explanation', 'missing explanation')
    // duplicates
    const qk = c.question.replace(/\s+/g, ' ').trim()
    if (seenQ.has(qk)) add(c, 'duplicate', `same question as ${seenQ.get(qk)}`)
    seenQ.set(qk, c.id)
    // KaTeX
    for (const field of [c.question, c.answer, c.explanation, c.formula ?? '', c.hint ?? '', ...c.accept, ...(c.choices ?? [])]) {
      for (const tex of mathSegments(field)) {
        try {
          katex.renderToString(tex, { throwOnError: true, strict: 'ignore', macros: { ...MACROS } })
        } catch (e) {
          add(c, 'katex', `${(e as Error).message.slice(0, 120)} in: ${tex.slice(0, 60)}`)
        }
      }
      if ((field.match(/\$/g) ?? []).length % 2 !== 0) add(c, 'katex', `odd number of $ in: ${field.slice(0, 50)}`)
    }
    // the displayed answer must be accepted by the card's own checker
    const attempts = [typedForm(c.answer), ...c.accept.map(typedForm)]
    const card: Card = { ...c, important: false, builtin: true, createdAt: 0, updatedAt: 0 }
    const candidates = c.check.mode === 'list' || c.check.mode === 'tuple' || c.check.mode === 'mat' || c.check.mode === 'expr' ? [...attempts, c.check.expected ?? ''] : attempts
    if (!candidates.some((a) => a && checkAnswer(card, a).correct)) {
      add(c, 'self-check', `own answer rejected by checker (mode ${c.check.mode}): ${c.answer.slice(0, 70)}`)
    }
    // expression answers must parse
    if (c.check.mode === 'expr') {
      const src = c.check.expected ?? answerToMachine(c.answer)
      try {
        for (const part of src.split(/<=|>=|<|>|=/)) if (part.trim()) parseExpr(primeNames(part), { knownVars: [] })
      } catch (e) {
        add(c, 'parse-expr', `${(e as Error).message}: ${src}`)
      }
    }
    // multiple choice
    const ch = getChoices(card, pool, new Rng(c.id))
    if (!ch) add(c, 'choices', 'cannot build four options')
    else if (new Set(ch.options).size !== 4) add(c, 'choices', 'duplicate options')
    // authored wrong answers must not equal the answer
    for (const w of c.choices ?? []) {
      if (w.replace(/\s+/g, '') === c.answer.replace(/\s+/g, '')) add(c, 'choices', 'wrong option equals answer')
    }
    // numeric cross-check of authored distractors (a wrong option must be rejected by the checker)
    if (c.check.mode === 'num' || c.check.mode === 'expr') {
      for (const w of c.choices ?? []) {
        if (checkAnswer(card, typedForm(w)).correct) add(c, 'choices', `distractor accepted as correct: ${w.slice(0, 50)}`)
      }
    }
  }
  // identities
  for (const [id, eq] of Object.entries(built.identities)) {
    const c = content.cards.find((x) => x.id === id)
    try {
      const [l, r] = eq.split('==').map((x) => x.trim())
      if (!equivalent(parseExpr(l), parseExpr(r))) issues.push({ id, topic: topicName.get(c?.topicId ?? '') ?? '', kind: 'identity', detail: `not an identity: ${eq}` })
    } catch (e) {
      issues.push({ id, topic: '', kind: 'identity', detail: `${(e as Error).message}: ${eq}` })
    }
  }
  const min = opts.minPerTopic ?? 3
  for (const t of content.topics) {
    const n = perTopic.get(t.id) ?? 0
    if (n < min) issues.push({ id: '-', topic: `${t.subjectId}/${t.name}`, kind: 'coverage', detail: `only ${n} card(s)` })
  }
  return { issues, perTopic }
}

/** Every maths topic is in a concept set and has a lesson, and each lesson's own answer checks out. */
export function verifyLearning(built: BuiltContent, learning: Learning): Issue[] {
  const issues: Issue[] = []
  const figTexts: Array<[string, string]> = []
  const add = (id: string, kind: string, detail: string) => issues.push({ id, topic: id, kind, detail })
  for (const e of learning.errors) add('-', 'lesson-parse', e)
  const math = new Set(built.content.subjects.filter((s) => s.group === 'Mathematics').map((s) => s.id))
  for (const t of built.content.topics.filter((t) => math.has(t.subjectId))) {
    if (!learning.setByTopic.has(t.id)) add(t.id, 'sets', 'topic is in no concept set')
    if (!learning.lessonsByTopic.has(t.id)) add(t.id, 'lesson-coverage', 'topic has no lesson')
  }
  for (const l of learning.lessons) {
    const figs = [...l.ideaFigs, ...l.ruleFigs, ...l.examples.flatMap((e) => [e.fig, ...e.steps.map((s) => s.fig)]).filter((f): f is FigureSpec => !!f)]
    for (const f of figs) {
      for (const e of validateFigure(f)) add(l.id, 'figure', e)
      if (f.caption) figTexts.push([l.id, f.caption])
    }
    const texts = [
      l.title, l.why, l.idea ?? '', l.rule ?? '', ...l.warns, ...l.recap,
      ...l.examples.flatMap((e) => [e.question, ...e.steps.flatMap((s) => [s.title, s.body])]),
      ...l.practice.flatMap((c) => [c.question, c.answer, c.explanation]),
      ...figTexts.filter(([id]) => id === l.id).map(([, t]) => t),
    ]
    for (const field of texts) {
      for (const tex of mathSegments(field)) {
        try {
          katex.renderToString(tex, { throwOnError: true, strict: 'ignore', macros: { ...MACROS } })
        } catch (e) {
          add(l.id, 'katex', `${(e as Error).message.slice(0, 120)} in: ${tex.slice(0, 60)}`)
        }
      }
      if ((field.replace(/\\\$/g, '').match(/\$/g) ?? []).length % 2 !== 0) add(l.id, 'katex', `odd number of $ in: ${field.slice(0, 50)}`)
    }
    for (const c of l.practice) {
      const seq = ['list', 'tuple', 'mat', 'expr'].includes(c.check.mode)
      const attempts = [typedForm(c.answer), ...c.accept.map(typedForm), ...(seq ? [c.check.expected ?? ''] : [])]
      if (!attempts.some((a) => a && checkAnswer(c, a).correct)) add(l.id, 'self-check', `answer rejected (mode ${c.check.mode}): ${c.answer}`)
      // what a learner would actually type
      if (c.check.mode === 'num' && c.check.value !== undefined && !checkAnswer(c, String(c.check.value)).correct) add(l.id, 'self-check', `plain number ${c.check.value} rejected`)
      if (c.check.expected && seq && !checkAnswer(c, c.check.expected).correct) add(l.id, 'self-check', `machine form rejected: ${c.check.expected}`)
    }
  }
  for (const { id, eq } of learning.identities) {
    try {
      const [l, r] = eq.split('==').map((x) => x.trim())
      if (!equivalent(parseExpr(l), parseExpr(r))) add(id, 'identity', `not an identity: ${eq}`)
    } catch (e) {
      add(id, 'identity', `${(e as Error).message}: ${eq}`)
    }
  }
  return issues
}
