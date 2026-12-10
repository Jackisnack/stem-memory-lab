import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react'
import { previewLatex } from '../lib/mathexpr'
import type { Card } from '../lib/types'
import { Tex } from './Rich'

const SYMBOLS = ['π', '√', '²', '³', 'θ', '×', '·', '÷', '°']

const PLACEHOLDER: Record<string, string> = {
  num: 'A number – e.g. 12, 3/4, 1.5e3',
  expr: 'e.g. 6 sqrt(2)   ·   x^2 + 3x   ·   1/2 sin(2x)',
  list: 'Separate values with commas – e.g. 2, 3',
  tuple: 'Components – e.g. (1, 2, 3)',
  mat: 'Rows separated by ; – e.g. 1 2; 3 4',
  kw: 'Short answer in your own words',
}

/** The typed-answer box used by lessons and exams: symbol buttons and a "read as" preview. */
export const AnswerInput = forwardRef<HTMLTextAreaElement, { card: Card; value: string; onChange: (v: string) => void; onEnter: () => void; disabled?: boolean }>(function AnswerInput(
  { card, value, onChange, onEnter, disabled },
  outer,
) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useImperativeHandle(outer, () => ref.current!)
  const mode = card.check.mode
  const preview = useMemo(() => {
    if (!value.trim()) return null
    return mode === 'expr' || (mode === 'num' && !card.check.unit) || mode === 'text' ? previewLatex(value, { varsOverride: card.check.vars }) : null
  }, [card, mode, value])

  const insert = (sym: string) => {
    const el = ref.current
    if (!el) return onChange(value + sym)
    const a = el.selectionStart ?? value.length
    const b = el.selectionEnd ?? value.length
    onChange(value.slice(0, a) + sym + value.slice(b))
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(a + sym.length, a + sym.length)
    })
  }

  return (
    <div>
      <textarea
        ref={ref}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            e.stopPropagation()
            onEnter()
          }
        }}
        rows={mode === 'mat' ? 3 : 2}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        placeholder={PLACEHOLDER[mode] ?? 'Type your answer'}
        aria-label="Your answer"
        className="w-full resize-none rounded-xl border border-line bg-surface px-4 py-3 font-mono text-base focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 disabled:opacity-70"
      />
      <div className="mt-2 flex min-h-8 flex-wrap items-center gap-1">
        {!disabled && ['expr', 'num', 'list', 'tuple', 'mat'].includes(mode) && SYMBOLS.map((s) => (
          <button key={s} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(s)} className="h-7 min-w-7 rounded-md border border-line bg-surface px-1.5 text-sm text-muted hover:bg-surface2 hover:text-ink">{s}</button>
        ))}
        {preview && <span className="ml-auto flex items-center gap-2 rounded-md bg-surface2 px-2.5 py-1 text-sm"><span className="text-[11px] text-muted">read as</span><Tex tex={preview} /></span>}
      </div>
    </div>
  )
})
