import { useState } from 'react'
import { checkAnswer, type CheckResult } from '../lib/checker'
import type { Lesson } from '../lib/types'
import { AnswerInput } from './AnswerInput'
import { Rich } from './Rich'
import { Btn, Chip, Icon } from './ui'

const label = 'mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted'

/**
 * An instructional card: the idea, the rule, a worked example revealed one step at a time, the
 * common mistake and a question to try. `onDone` is offered once the question has been attempted.
 */
export function LessonView({ lesson, done, doneLabel = 'Got it', onDone, onSkip }: { lesson: Lesson; done?: boolean; doneLabel?: string; onDone: (tryCorrect: boolean) => void; onSkip?: () => void }) {
  const [shown, setShown] = useState(done ? lesson.steps.length : 0)
  const [text, setText] = useState('')
  const [result, setResult] = useState<CheckResult | null>(null)
  const [revealed, setRevealed] = useState(false)
  const allShown = shown >= lesson.steps.length
  const attempted = revealed || !!result?.correct
  const card = lesson.check

  const check = () => {
    if (!text.trim()) return
    setResult(checkAnswer(card, text))
  }

  return (
    <article className="space-y-4">
      <header>
        <Chip tone="accent">How it works</Chip>
        <h2 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl"><Rich as="span" text={lesson.title} /></h2>
        <Rich text={lesson.why} className="mt-2 text-sm text-ink/90 sm:text-base" />
      </header>

      {lesson.rule && (
        <div className="rounded-xl border border-accent/30 bg-accentsoft px-4 py-3">
          <div className={label}>The rule</div>
          <Rich text={lesson.rule} className="text-base" />
        </div>
      )}

      <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <div className={label}>Worked example</div>
        <Rich text={lesson.example} large className="text-lg" />
        {shown > 0 && (
          <ol className="mt-4 space-y-3">
            {lesson.steps.slice(0, shown).map((s, i) => (
              <li key={i} className="anim-in flex gap-3">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-surface2 text-xs font-semibold text-muted">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  {s.title && <Rich text={s.title} className="text-sm font-semibold" />}
                  <Rich text={s.body} className="text-sm text-ink/90 sm:text-base" />
                </div>
              </li>
            ))}
          </ol>
        )}
        {!allShown && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Btn variant="primary" onClick={() => setShown((n) => n + 1)}>{shown === 0 ? 'Show step 1' : 'Next step'}</Btn>
            <Btn variant="ghost" onClick={() => setShown(lesson.steps.length)}>Show all steps</Btn>
            <span className="text-xs text-muted">Try to guess each step before you reveal it.</span>
          </div>
        )}
      </section>

      {allShown && lesson.warn && (
        <div className="anim-in rounded-xl border border-warn/40 bg-warnsoft px-4 py-3">
          <div className={label}>Watch out</div>
          <Rich text={lesson.warn} className="text-sm" />
        </div>
      )}

      {allShown && (
        <section className="anim-in rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <div className={label}>Your turn</div>
          <Rich text={card.question} large className="mb-3 text-lg" />
          <AnswerInput card={card} value={text} onChange={(v) => { setText(v); if (result && !result.correct) setResult(null) }} onEnter={check} disabled={attempted} />
          {!attempted && (
            <div className="mt-2 flex flex-wrap gap-2">
              <Btn variant="primary" disabled={!text.trim()} onClick={check}>Check</Btn>
              <Btn variant="ghost" onClick={() => setRevealed(true)}>Show solution</Btn>
            </div>
          )}
          {result && (
            <div role="status" className={`mt-3 flex items-center gap-2 text-sm font-semibold ${result.correct ? 'text-good' : 'text-bad'}`}>
              {result.correct ? <Icon.Check /> : <Icon.X />}
              {result.correct ? 'Correct' : result.message ?? 'Not quite – look back at the steps and try again.'}
            </div>
          )}
          {attempted && (
            <div className="mt-3 border-t border-line pt-3">
              <div className={label}>Solution</div>
              <Rich text={card.answer} className="text-lg" />
              <Rich text={card.explanation} className="mt-1 text-sm text-ink/90" />
            </div>
          )}
        </section>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {attempted && <Btn variant="primary" size="lg" onClick={() => onDone(!!result?.correct)}>{doneLabel}</Btn>}
        {onSkip && <Btn variant="ghost" onClick={onSkip}>Skip for now</Btn>}
      </div>
    </article>
  )
}
