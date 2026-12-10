import { describe, expect, it } from 'vitest'
import { loadContentFromDisk } from '../src/content/load-node'
import { verify } from '../src/content/verify'
import { renderMath, richToHtml } from '../src/lib/richtext'

// Building and verifying the whole curriculum takes a few seconds.
const built = loadContentFromDisk()
const result = verify(built, { minPerTopic: 3 })

describe('built-in curriculum', () => {
  it('has the specified 12 subjects and 238 topics', () => {
    expect(built.content.subjects).toHaveLength(12)
    expect(built.content.topics).toHaveLength(238)
    const groups = new Set(built.content.subjects.map((s) => s.group))
    expect(groups).toEqual(new Set(['Physics', 'Mathematics']))
  })
  it('parses without errors', () => {
    expect(built.errors).toEqual([])
  })
  it('is substantial: at least 3000 cards, at least 6 in every topic', () => {
    expect(built.content.cards.length).toBeGreaterThan(3000)
    const n = new Map<string, number>()
    for (const c of built.content.cards) n.set(c.topicId, (n.get(c.topicId) ?? 0) + 1)
    for (const t of built.content.topics) expect(n.get(t.id) ?? 0, t.name).toBeGreaterThanOrEqual(6)
  })
  it('passes the content verifier (every answer passes its own checker, maths renders, no duplicates)', () => {
    expect(result.issues.map((i) => `[${i.kind}] ${i.topic}: ${i.detail}`)).toEqual([])
  })
  it('has unique card ids and every card has an explanation and a valid type/difficulty', () => {
    const ids = new Set<string>()
    for (const c of built.content.cards) {
      expect(ids.has(c.id)).toBe(false)
      ids.add(c.id)
      expect(c.explanation.length, c.id).toBeGreaterThan(5)
      expect([1, 2, 3]).toContain(c.difficulty)
      expect(['memorization', 'arithmetic', 'conceptual', 'computational']).toContain(c.type)
    }
  })
  it('includes "when and how to use" questions', () => {
    const re = /\bwhen\b|^how\b|\b(use|apply|applies|valid)\b/i
    const n = built.content.cards.filter((c) => re.test(c.question)).length
    expect(n).toBeGreaterThan(100)
  })
})

describe('maths rendering', () => {
  it('renders inline and display LaTeX with KaTeX', () => {
    const html = richToHtml('Solve $x^2=4$ and $$\\int_0^1 x\\,dx$$')
    expect(html).toContain('katex')
    expect(html).toContain('katex-display')
  })
  it('escapes HTML and does not trust raw markup', () => {
    expect(richToHtml('<img src=x onerror=alert(1)>')).not.toContain('<img')
  })
  it('falls back gracefully on invalid LaTeX instead of throwing', () => {
    expect(() => renderMath('\\frac{', false)).not.toThrow()
  })
  it('supports the app macros', () => {
    expect(renderMath('\\R', false)).toContain('katex')
  })
})

describe('generated cards', () => {
  it('are deterministic, so card ids (and review history) stay stable between builds', async () => {
    const { generatedText } = await import('../src/content/generators')
    const a = generatedText()
    const b = generatedText()
    expect(Object.keys(a).length).toBeGreaterThanOrEqual(11)
    expect(a).toEqual(b)
  })
})
