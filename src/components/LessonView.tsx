import { useMemo, useRef, useState, type ReactNode } from 'react'
import { checkAnswer, type CheckResult } from '../lib/checker'
import type { LessonOutcome } from '../lib/learning'
import type { Lesson } from '../lib/types'
import { AnswerInput } from './AnswerInput'
import { Figure } from './Figure'
import { Rich } from './Rich'
import { Btn, Chip, Icon, Progress } from './ui'

const label = 'mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted'

type PageKind = 'idea' | 'rule' | 'example' | 'practice' | 'recap'
interface Page {
  kind: PageKind
  label: string
  ex?: number
}

/** The rule gets a part of its own only when it comes with diagrams; otherwise it closes the first part. */
const hasRulePage = (lesson: Lesson) => !!lesson.idea && !!lesson.rule && lesson.ruleFigs.length > 0

/** The parts of a lesson in order. */
export function lessonPages(lesson: Lesson): Page[] {
  const pages: Page[] = [{ kind: 'idea', label: 'The idea' }]
  if (hasRulePage(lesson)) pages.push({ kind: 'rule', label: 'The rule' })
  lesson.examples.forEach((_, i) => pages.push({ kind: 'example', label: lesson.examples.length > 1 ? `Example ${i + 1}` : 'Example', ex: i }))
  pages.push({ kind: 'practice', label: 'Practice' }, { kind: 'recap', label: 'Recap' })
  return pages
}

interface Attempt {
  text: string
  result: CheckResult | null
  revealed: boolean
}
const BLANK: Attempt = { text: '', result: null, revealed: false }

/**
 * A lesson played one part at a time: the idea, the rule, worked examples revealed step by step,
 * practice questions that have to be answered, and a recap. A progress strip shows where you are.
 *
 *  onComplete  called once when the practice is finished (the lesson is recorded there)
 *  renderFinish  what to offer on the recap (default: one button labelled `doneLabel` calling `onDone`)
 */
export function LessonView({ lesson, done, doneLabel = 'Got it', onComplete, onDone, onSkip, renderFinish }: {
  lesson: Lesson
  done?: boolean
  doneLabel?: string
  onComplete?: (outcome: LessonOutcome) => void
  onDone?: () => void
  onSkip?: () => void
  renderFinish?: (outcome: LessonOutcome) => ReactNode
}) {
  const pages = useMemo(() => lessonPages(lesson), [lesson])
  const [page, setPage] = useState(0)
  const [reached, setReached] = useState(done ? pages.length - 1 : 0)
  const [shown, setShown] = useState<number[]>(() => lesson.examples.map((e) => (done ? e.steps.length : 0)))
  const [attempts, setAttempts] = useState<Attempt[]>(() => lesson.practice.map(() => BLANK))
  const [q, setQ] = useState(0)
  const top = useRef<HTMLElement>(null)

  const cur = pages[page]
  const attempted = (a: Attempt) => a.revealed || !!a.result?.correct
  const practiceDone = attempts.every(attempted)
  const outcome: LessonOutcome = {
    correct: attempts.filter((a) => a.result?.correct).length,
    revealed: attempts.filter((a) => a.revealed && !a.result?.correct).length,
    total: attempts.length,
  }
  const lastExample = cur.kind === 'example' && cur.ex === lesson.examples.length - 1

  const go = (i: number) => {
    setPage(i)
    setReached((r) => Math.max(r, i))
    top.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }
  const setAttempt = (i: number, patch: Partial<Attempt>) => setAttempts((all) => all.map((a, k) => (k === i ? { ...a, ...patch } : a)))
  const check = (i: number) => {
    const a = attempts[i]
    if (!a.text.trim()) return
    setAttempt(i, { result: checkAnswer(lesson.practice[i], a.text) })
  }
  const finishPractice = () => {
    onComplete?.(outcome)
    go(pages.length - 1)
  }

  // can we move on from the current part?
  const exShown = cur.kind === 'example' ? shown[cur.ex!] : 0
  const exTotal = cur.kind === 'example' ? lesson.examples[cur.ex!].steps.length : 0
  const gated = !done && ((cur.kind === 'example' && exShown < exTotal) || (cur.kind === 'practice' && !practiceDone))

  const strip = (
    <div className="mb-5">
      <div className="mb-2 flex items-center justify-between gap-3 text-xs text-muted">
        <span className="font-semibold uppercase tracking-wider">Part {page + 1} of {pages.length} · {cur.label}</span>
        {done && <Chip tone="good">Completed</Chip>}
      </div>
      <Progress value={page + 1} max={pages.length} />
      <nav aria-label="Parts of this lesson" className="mt-2.5 flex flex-wrap gap-1.5">
        {pages.map((pg, i) => {
          const isCur = i === page
          const ok = i < page || (done && i !== page)
          return (
            <button
              key={i}
              type="button"
              disabled={i > reached}
              onClick={() => go(i)}
              aria-current={isCur ? 'step' : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition disabled:opacity-40 ${isCur ? 'border-accent bg-accentsoft text-accent' : ok ? 'border-line bg-surface text-ink hover:bg-surface2' : 'border-line bg-surface text-muted'}`}
            >
              <span className={`grid h-4 w-4 place-items-center rounded-full text-[10px] ${isCur ? 'bg-accent text-accentink' : ok ? 'bg-goodsoft text-good' : 'bg-surface2'}`}>{ok && !isCur ? <Icon.Check className="h-2.5 w-2.5" /> : i + 1}</span>
              <span className={isCur ? '' : 'hidden sm:inline'}>{pg.label}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )

  const figs = (list: Lesson['ideaFigs']) => list.map((f, i) => <Figure key={i} spec={f} />)

  return (
    <article ref={top} className="scroll-mt-4">
      {strip}

      {cur.kind === 'idea' && (
        <section className="anim-in space-y-4">
          <header>
            <Chip tone="accent">How it works</Chip>
            <h2 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl"><Rich as="span" text={lesson.title} /></h2>
            <Rich text={lesson.why} className="mt-2 text-base font-medium text-ink" />
          </header>
          {lesson.ideaBlocks.map((b, i) => ('text' in b ? <Rich key={i} text={b.text} className="text-sm text-ink/90 sm:text-base" /> : <Figure key={i} spec={b.fig} />))}
          {lesson.rule && !hasRulePage(lesson) && (
            <div className="rounded-xl border border-accent/30 bg-accentsoft px-4 py-3">
              <div className={label}>The rule</div>
              <Rich text={lesson.rule} className="text-base" />
            </div>
          )}
          {!hasRulePage(lesson) && figs(lesson.ruleFigs)}
        </section>
      )}

      {cur.kind === 'rule' && (
        <section className="anim-in space-y-4">
          <h2 className="text-lg font-semibold tracking-tight">The rule</h2>
          <div className="rounded-xl border border-accent/30 bg-accentsoft px-4 py-3">
            <Rich text={lesson.rule!} className="text-base" />
          </div>
          {figs(lesson.ruleFigs)}
        </section>
      )}

      {cur.kind === 'example' && (
        <section className="anim-in space-y-3">
          <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <div className={label}>{lesson.examples.length > 1 ? `Worked example ${cur.ex! + 1} of ${lesson.examples.length}` : 'Worked example'}</div>
            <Rich text={lesson.examples[cur.ex!].question} large className="text-lg" />
            {lesson.examples[cur.ex!].fig && <Figure spec={lesson.examples[cur.ex!].fig!} />}
            {exShown > 0 && (
              <ol className="mt-4 space-y-4">
                {lesson.examples[cur.ex!].steps.slice(0, exShown).map((s, i) => (
                  <li key={i} className="anim-in flex gap-3">
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-surface2 text-xs font-semibold text-muted">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      {s.title && <Rich text={s.title} className="text-sm font-semibold" />}
                      <Rich text={s.body} className="text-sm text-ink/90 sm:text-base" />
                      {s.fig && <Figure spec={s.fig} />}
                    </div>
                  </li>
                ))}
              </ol>
            )}
            {exShown < exTotal && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Btn variant="primary" onClick={() => setShown((a) => a.map((n, i) => (i === cur.ex ? n + 1 : n)))}>{exShown === 0 ? 'Show step 1' : `Show step ${exShown + 1}`}</Btn>
                <Btn variant="ghost" onClick={() => setShown((a) => a.map((n, i) => (i === cur.ex ? exTotal : n)))}>Show all steps</Btn>
                <span className="text-xs text-muted">Try to guess each step before you reveal it. ({exShown}/{exTotal})</span>
              </div>
            )}
          </div>
          {lastExample && exShown >= exTotal && lesson.warns.length > 0 && (
            <div className="anim-in rounded-xl border border-warn/40 bg-warnsoft px-4 py-3">
              <div className={label}>{lesson.warns.length > 1 ? 'Watch out for these' : 'Watch out'}</div>
              <ul className="space-y-1.5">
                {lesson.warns.map((w, i) => <li key={i}><Rich text={w} className="text-sm" /></li>)}
              </ul>
            </div>
          )}
        </section>
      )}

      {cur.kind === 'practice' && (
        <section className="anim-in space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold tracking-tight">Your turn</h2>
            <div className="flex items-center gap-1.5" aria-label="Practice questions">
              {attempts.map((a, i) => (
                <button key={i} type="button" onClick={() => setQ(i)} aria-label={`Question ${i + 1}`} aria-current={i === q ? 'step' : undefined}
                  className={`grid h-7 min-w-7 place-items-center rounded-full border px-1 text-xs font-semibold ${i === q ? 'border-accent bg-accentsoft text-accent' : a.result?.correct ? 'border-good bg-goodsoft text-good' : a.revealed ? 'border-warn bg-warnsoft text-warn' : 'border-line text-muted hover:bg-surface2'}`}>
                  {a.result?.correct ? <Icon.Check className="h-3 w-3" /> : i + 1}
                </button>
              ))}
            </div>
          </div>
          {(() => {
            const card = lesson.practice[q]
            const a = attempts[q]
            const isAttempted = attempted(a)
            return (
              <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
                <div className={label}>Question {q + 1} of {attempts.length}</div>
                <Rich text={card.question} large className="mb-3 text-lg" />
                <AnswerInput card={card} value={a.text} onChange={(v) => setAttempt(q, { text: v, result: a.result && !a.result.correct ? null : a.result })} onEnter={() => check(q)} disabled={isAttempted} />
                {!isAttempted && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Btn variant="primary" disabled={!a.text.trim()} onClick={() => check(q)}>Check</Btn>
                    <Btn variant="ghost" onClick={() => setAttempt(q, { revealed: true })}>Show solution</Btn>
                  </div>
                )}
                {a.result && (
                  <div role="status" className={`mt-3 flex items-center gap-2 text-sm font-semibold ${a.result.correct ? 'text-good' : 'text-bad'}`}>
                    {a.result.correct ? <Icon.Check /> : <Icon.X />}
                    {a.result.correct ? 'Correct' : a.result.message ?? 'Not quite – look back at the example and try again.'}
                  </div>
                )}
                {isAttempted && (
                  <div className="mt-3 border-t border-line pt-3">
                    {a.revealed && !a.result?.correct && <p className="mb-2 text-xs font-medium text-warn">You looked at the solution, so this lesson will ask for another go later.</p>}
                    <div className={label}>Solution</div>
                    <Rich text={card.answer} className="text-lg" />
                    <Rich text={card.explanation} className="mt-1 text-sm text-ink/90" />
                  </div>
                )}
              </div>
            )
          })()}
        </section>
      )}

      {cur.kind === 'recap' && (
        <section className="anim-in space-y-4">
          <h2 className="text-lg font-semibold tracking-tight">Recap: <Rich as="span" text={lesson.title} /></h2>
          {lesson.recap.length > 0 && (
            <ul className="space-y-2 rounded-2xl border border-line bg-surface p-5">
              {lesson.recap.map((r, i) => (
                <li key={i} className="flex gap-2.5"><span className="mt-1 text-accent"><Icon.Check className="h-4 w-4" /></span><Rich text={r} className="min-w-0 flex-1 text-sm sm:text-base" /></li>
              ))}
            </ul>
          )}
          {lesson.rule && lesson.recap.length === 0 && <div className="rounded-xl border border-accent/30 bg-accentsoft px-4 py-3"><Rich text={lesson.rule} /></div>}
          {practiceDone && (
            <p className={`text-sm font-semibold ${outcome.revealed ? 'text-warn' : 'text-good'}`}>
              {outcome.revealed
                ? `Practice: ${outcome.correct} of ${outcome.total} answered, ${outcome.revealed} solution${outcome.revealed === 1 ? '' : 's'} looked at. This lesson is saved as "needs another go".`
                : `Practice: ${outcome.correct} of ${outcome.total} correct.`}
            </p>
          )}
        </section>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {page > 0 && <Btn variant="secondary" onClick={() => go(page - 1)}>Back</Btn>}

        {cur.kind === 'example' && exShown < exTotal ? null : cur.kind === 'practice' ? (
          <>
            {attempted(attempts[q]) && q < attempts.length - 1 && <Btn variant="primary" onClick={() => setQ(q + 1)}>Next question</Btn>}
            {attempted(attempts[q]) && q === attempts.length - 1 && !practiceDone && <Btn variant="soft" onClick={() => setQ(attempts.findIndex((a) => !attempted(a)))}>Go to the unanswered question</Btn>}
            {practiceDone && <Btn variant="primary" onClick={finishPractice}>Finish practice</Btn>}
            {!practiceDone && done && <Btn variant="soft" onClick={() => go(page + 1)}>Skip to recap</Btn>}
          </>
        ) : cur.kind === 'recap' ? (
          renderFinish ? renderFinish(outcome) : onDone && <Btn variant="primary" size="lg" onClick={onDone}>{doneLabel}</Btn>
        ) : (
          <Btn variant="primary" disabled={gated} onClick={() => go(page + 1)}>Continue</Btn>
        )}

        {onSkip && cur.kind !== 'recap' && <Btn variant="ghost" onClick={onSkip}>Skip for now</Btn>}
      </div>
    </article>
  )
}
