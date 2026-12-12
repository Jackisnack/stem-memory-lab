/**
 * Marking an exam with Claude by copy and paste: the app writes a marking message, the student pastes it into
 * a Claude chat, then pastes Claude's JSON verdict back. No API, key or account is involved.
 */
import type { Card } from './types'

export type Verdict = 'correct' | 'partial' | 'wrong'
export interface Mark {
  v: Verdict
  note: string
}

export interface MarkingItem {
  /** question number as shown in the exam, starting at 1 */
  n: number
  topic: string
  card: Card
  answer: string
  working: string
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/** short code tying a verdict to the exam it was made for */
export function newToken(rand: () => number = Math.random): string {
  let out = ''
  for (let i = 0; i < 5; i++) out += ALPHABET[Math.floor(rand() * ALPHABET.length)]
  return out
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) + ' …' : s)

export function buildMarkingPrompt(examName: string, token: string, items: MarkingItem[]): string {
  const blocks = items.map((it) => {
    const c = it.card
    const lines = [
      `Q${it.n}  [${it.topic}]`,
      `Question: ${c.question}`,
      `Reference answer: ${c.answer}`,
    ]
    if (c.accept.length) lines.push(`Also accepted: ${c.accept.join('  |  ')}`)
    if (c.explanation) lines.push(`Reference method: ${clip(c.explanation.replace(/\s*\n\s*/g, ' '), 700)}`)
    lines.push(`Student's answer: ${it.answer.trim() || '(blank)'}`)
    lines.push(`Student's working: ${it.working.trim() ? it.working.trim().replace(/\n/g, '\n    ') : '(none given)'}`)
    return lines.join('\n')
  })
  const nums = items.map((i) => i.n).join(', ')
  return `Please mark this maths exam for me. I am the student; be strict but fair, and keep your comments short.

HOW TO MARK
- Compare my answer with the reference answer by mathematical meaning, not by wording. Equivalent forms are correct (6/4 = 3/2 = 1.5, 2(x+1) = 2x+2) unless the question asks for a particular form (simplify, exact value, factorise, lowest terms, ...).
- "correct": the final answer is right, and any working shown is sound.
- "partial": the method is right but there is a slip, the answer is incomplete (one of two solutions), or the answer is right but my working shows a real misunderstanding.
- "wrong": wrong, blank or unreadable.
- Rounded decimals are fine when accurate to at least 3 significant figures, unless the question asks for an exact value.
- Do not give credit just because the working looks plausible: check it yourself. The reference answers were verified, but if one looks wrong for its question, say so in the note.
- If I gave no working, mark on the answer alone.
- note: one short sentence to me (25 words at most): what went wrong and how to fix it, or "Correct." No praise.

HOW TO REPLY
Reply with ONLY one code block containing a single JSON object, and nothing else before or after it:
{"exam":"${token}","marks":[{"q":1,"v":"correct","note":"Correct."}],"summary":"2-3 sentences: what I am good at and which topics to revise."}
Include every one of these question numbers exactly once in "marks": ${nums}.

EXAM: ${examName}   (code ${token})

${blocks.join('\n\n')}
`
}

export type ParsedVerdict = { ok: true; marks: Map<number, Mark>; summary: string } | { ok: false; error: string }

/** Pull the JSON object out of whatever was pasted (code fences, a sentence before or after) and check it. */
export function parseVerdict(text: string, token: string, expected: number[]): ParsedVerdict {
  const from = text.indexOf('{')
  const to = text.lastIndexOf('}')
  if (from < 0 || to <= from) return { ok: false, error: "I can't find Claude's JSON in what you pasted. Copy the whole code block from Claude's reply." }
  let data: unknown
  try {
    data = JSON.parse(text.slice(from, to + 1))
  } catch {
    return { ok: false, error: 'That reply is not complete JSON – part of it was probably cut off when copying. Copy the whole code block again.' }
  }
  const obj = data as { exam?: unknown; marks?: unknown; summary?: unknown }
  if (typeof obj.exam !== 'string' || obj.exam.trim().toUpperCase() !== token) {
    return { ok: false, error: `This verdict is for a different exam (code ${typeof obj.exam === 'string' ? obj.exam : 'missing'}). This exam's code is ${token}.` }
  }
  if (!Array.isArray(obj.marks)) return { ok: false, error: 'The reply has no "marks" list.' }
  const marks = new Map<number, Mark>()
  for (const raw of obj.marks as Array<Record<string, unknown>>) {
    const q = Number(raw?.q)
    const v = String(raw?.v ?? '').toLowerCase().trim()
    const verdict: Verdict | null = v === 'correct' || v === 'right' ? 'correct' : v === 'partial' ? 'partial' : v === 'wrong' || v === 'incorrect' ? 'wrong' : null
    if (!Number.isInteger(q) || !verdict) return { ok: false, error: `One mark is not understood: ${JSON.stringify(raw)}` }
    if (!expected.includes(q)) return { ok: false, error: `The reply marks question ${q}, which was not part of this exam message.` }
    if (marks.has(q)) return { ok: false, error: `Question ${q} appears twice in the reply.` }
    marks.set(q, { v: verdict, note: typeof raw.note === 'string' ? raw.note.trim() : '' })
  }
  const missing = expected.filter((n) => !marks.has(n))
  if (missing.length) return { ok: false, error: `The reply is missing question${missing.length > 1 ? 's' : ''} ${missing.join(', ')}. Ask Claude to include every question.` }
  return { ok: true, marks, summary: typeof obj.summary === 'string' ? obj.summary.trim() : '' }
}
