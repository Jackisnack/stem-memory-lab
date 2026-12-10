import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AnswerInput } from '../components/AnswerInput'
import { Rich } from '../components/Rich'
import { Btn, Icon, Modal, Panel } from '../components/ui'
import { learning } from '../content/lessons'
import { useCatalog, useSettings } from '../hooks/useCatalog'
import { lessonUrl } from '../hooks/useSetProgress'
import { checkAnswer } from '../lib/checker'
import { db } from '../lib/db'
import { getChoices, type Choices } from '../lib/distractors'
import { EXAM_SIZE, PASS_MARK, buildExam, overrideAnswer, passed, percent, submitExam, type ExamSubmission } from '../lib/learning'
import type { Card } from '../lib/types'

interface Question {
  card: Card
  choices: Choices | null
}
interface Given {
  text: string
  picked: number | null
}

export default function ExamPage() {
  const { setId = '' } = useParams()
  const cat = useCatalog()
  const [settings] = useSettings()
  const set = learning.setById.get(setId)

  const [questions, setQuestions] = useState<Question[] | null>(null)
  const [given, setGiven] = useState<Given[]>([])
  const [idx, setIdx] = useState(0)
  const [submission, setSubmission] = useState<ExamSubmission | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const started = useRef(0)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (questions && !submission) setTimeout(() => inputRef.current?.focus(), 30)
  }, [idx, questions, submission])

  if (!cat.ready) return <div className="grid h-full place-items-center"><div className="skeleton h-40 w-[min(560px,90vw)] rounded-2xl" /></div>
  if (!set) return <div className="grid h-full place-items-center text-sm"><Link className="text-accent" to="/learned">Concept set not found – back to Learned</Link></div>

  const available = cat.cards.filter((c) => set.topicIds.includes(c.topicId)).length

  const start = () => {
    const qs = buildExam(set, cat.cards).map((card) => ({
      card,
      // word answers are judged more fairly as multiple choice
      choices: card.check.mode === 'kw' || card.check.mode === 'text' ? getChoices(card, cat.cards) : null,
    }))
    setQuestions(qs)
    setGiven(qs.map(() => ({ text: '', picked: null })))
    setIdx(0)
    setSubmission(null)
    started.current = performance.now()
  }

  const answered = (i: number) => (questions![i].choices ? given[i].picked !== null : !!given[i].text.trim())

  const submit = async () => {
    if (!questions || busy) return
    setBusy(true)
    setConfirm(false)
    const ms = (performance.now() - started.current) / questions.length
    const answers = questions.map((q, i) => ({
      card: q.card,
      correct: q.choices ? given[i].picked === q.choices.answerIndex : answered(i) && checkAnswer(q.card, given[i].text, { strictUnits: settings.strictUnits }).correct,
      mode: q.choices ? ('choice' as const) : ('typed' as const),
      ms,
    }))
    try {
      setSubmission(await submitExam(db, set.id, answers, settings.desiredRetention))
    } finally {
      setBusy(false)
    }
  }

  const trySubmit = () => (questions!.every((_, i) => answered(i)) ? void submit() : setConfirm(true))

  const shell = (children: React.ReactNode) => (
    <div className="h-full overflow-y-auto bg-bg px-4 pb-12 sm:px-8">
      <div className="mx-auto w-full max-w-2xl pt-4">
        <div className="mb-4 flex items-center justify-between gap-3 text-sm text-muted">
          <Link to={`/learned/${set.id}`} className="hover:text-ink">← {set.name}</Link>
          {questions && !submission && <span className="tabular-nums">Question {idx + 1} of {questions.length}</span>}
        </div>
        {children}
      </div>
    </div>
  )

  // ----- intro -----
  if (!questions) {
    return shell(
      <Panel className="anim-in p-6 sm:p-8">
        <h1 className="text-2xl font-semibold">Reevaluation: {set.name}</h1>
        <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-ink/90">
          <li>{Math.min(EXAM_SIZE, available)} questions spread across all {set.topicIds.length} topics in this set, different each time.</li>
          <li>No hints, and no feedback until you hand it in.</li>
          <li>Pass mark: {PASS_MARK * 100}%.</li>
          <li>Anything you get wrong is scheduled to come back soon in your reviews.</li>
        </ul>
        <Btn variant="primary" size="lg" className="mt-6" disabled={!available} onClick={start}>Start exam</Btn>
      </Panel>,
    )
  }

  // ----- results -----
  if (submission) {
    const r = submission.result
    const ok = passed(r)
    const wrong = questions.map((q, i) => ({ q, a: given[i] })).filter((x) => r.missed.includes(x.q.card.id))
    return shell(
      <div className="anim-in">
        <Panel className="p-6 text-center">
          <div className={`text-5xl font-semibold tabular-nums ${ok ? 'text-good' : 'text-bad'}`}>{percent(r)}%</div>
          <div className="mt-1 text-sm text-muted">{r.score} of {r.total} correct</div>
          <p className="mt-3 text-sm font-medium">{ok ? `Passed – ${set.name} is on your Learned list.` : `Not yet – ${PASS_MARK * 100}% is needed. Look through the mistakes below and try again.`}</p>
        </Panel>

        <Panel className="mt-4 divide-y divide-line">
          {r.topics.map((t) => (
            <div key={t.topicId} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <span>{cat.topicById.get(t.topicId)?.name}</span>
              <span className={`font-semibold tabular-nums ${t.score === t.total ? 'text-good' : 'text-warn'}`}>{t.score}/{t.total}</span>
            </div>
          ))}
        </Panel>

        {wrong.length > 0 && <h2 className="mt-6 mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Mistakes ({wrong.length})</h2>}
        <div className="space-y-3">
          {wrong.map(({ q, a }) => {
            const yours = q.choices ? (a.picked === null ? '' : q.choices.options[a.picked]) : a.text.trim()
            const lessons = learning.lessonsByTopic.get(q.card.topicId) ?? []
            return (
              <Panel key={q.card.id} className="p-4">
                <Rich text={q.card.question} className="font-medium" />
                <div className="mt-2 text-xs text-muted">
                  Your answer: {yours ? (q.choices ? <Rich as="span" text={yours} /> : <code className="rounded bg-surface2 px-1.5 py-0.5 text-ink">{yours}</code>) : <em>none</em>}
                </div>
                <div className="mt-2 text-sm">Correct: <Rich as="span" text={q.card.answer} /></div>
                <Rich text={q.card.explanation} className="mt-2 text-sm text-ink/90" />
                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                  {lessons.map((l) => <Link key={l.id} to={lessonUrl(l.id)} className="text-accent hover:underline">Lesson: <Rich as="span" text={l.title} /></Link>)}
                  {!q.choices && yours && (
                    <button className="ml-auto text-muted hover:text-ink hover:underline" onClick={() => void overrideAnswer(db, submission, q.card.id).then(setSubmission)}>My answer was right</button>
                  )}
                </div>
              </Panel>
            )
          })}
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          <Link to={`/learned/${set.id}`}><Btn variant="primary">Back to {set.name}</Btn></Link>
          <Btn onClick={start}>Take a new exam</Btn>
          <Link to="/learned"><Btn variant="ghost">All sets</Btn></Link>
        </div>
      </div>,
    )
  }

  // ----- questions -----
  const q = questions[idx]
  const a = given[idx]
  const update = (patch: Partial<Given>) => setGiven((g) => g.map((x, i) => (i === idx ? { ...x, ...patch } : x)))
  const last = idx === questions.length - 1
  const advance = () => (last ? trySubmit() : setIdx(idx + 1))
  const unanswered = questions.filter((_, i) => !answered(i)).length

  return shell(
    <>
      <div className="mb-4 flex gap-1" aria-label="Jump to question">
        {questions.map((_, i) => (
          <button key={i} onClick={() => setIdx(i)} aria-label={`Question ${i + 1}${answered(i) ? ', answered' : ''}`} className={`h-2 flex-1 rounded-full ${i === idx ? 'bg-accent' : answered(i) ? 'bg-accent/40' : 'bg-surface2'}`} />
        ))}
      </div>
      <div key={q.card.id} className="anim-in">
        <Panel className="p-6 sm:p-8"><Rich text={q.card.question} large className="text-lg sm:text-xl" /></Panel>
        <div className="mt-4">
          {q.choices ? (
            <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Answer options">
              {q.choices.options.map((opt, i) => (
                <button key={i} role="radio" aria-checked={a.picked === i} onClick={() => update({ picked: i })} className={`flex items-center gap-3 rounded-xl border p-4 text-left ${a.picked === i ? 'border-accent bg-accentsoft' : 'border-line bg-surface hover:border-accent'}`}>
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-surface2 text-xs font-semibold text-muted">{a.picked === i ? <Icon.Check /> : 'ABCD'[i]}</span>
                  <Rich text={opt} className="min-w-0 flex-1" />
                </button>
              ))}
            </div>
          ) : (
            <AnswerInput ref={inputRef} card={q.card} value={a.text} onChange={(text) => update({ text })} onEnter={advance} />
          )}
        </div>
        <div className="mt-4 flex items-center justify-between gap-2">
          <Btn variant="ghost" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>Previous</Btn>
          <div className="flex gap-2">
            {!last && <Btn variant="ghost" onClick={trySubmit}>Hand in</Btn>}
            <Btn variant="primary" disabled={busy} onClick={advance}>{last ? 'Hand in exam' : 'Next'}</Btn>
          </div>
        </div>
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Hand in the exam?" footer={<><Btn onClick={() => setConfirm(false)}>Keep working</Btn><Btn variant="primary" onClick={() => void submit()}>Hand in</Btn></>}>
        <p className="text-sm">{unanswered} {unanswered === 1 ? 'question is' : 'questions are'} unanswered and will count as wrong.</p>
      </Modal>
    </>,
  )
}
