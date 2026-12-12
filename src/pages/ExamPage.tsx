import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AnswerInput } from '../components/AnswerInput'
import { ClaudeMarking } from '../components/ClaudeMarking'
import { Rich } from '../components/Rich'
import { Btn, Chip, Icon, Modal, Panel, Textarea } from '../components/ui'
import { learning } from '../content/lessons'
import { useCatalog, useSettings } from '../hooks/useCatalog'
import { lessonUrl } from '../hooks/useSetProgress'
import { checkAnswer } from '../lib/checker'
import { db } from '../lib/db'
import { getChoices, type Choices } from '../lib/distractors'
import { EXAM_SIZE, PASS_MARK, buildExam, fmtScore, overrideAnswer, passed, percent, sectionExams, submitExam, type ExamAnswer, type ExamSpec, type ExamSubmission } from '../lib/learning'
import { buildMarkingPrompt, newToken, type Mark, type MarkingItem } from '../lib/marking'
import type { Card } from '../lib/types'

interface Question {
  card: Card
  choices: Choices | null
}
interface Given {
  text: string
  working: string
  picked: number | null
}

/** An exam in progress is kept in this browser, so leaving the page (to ask Claude, say) loses nothing. */
interface Draft {
  token: string
  ids: string[]
  choices: Array<Choices | null>
  given: Given[]
  idx: number
  marking: boolean
  startedAt: number
}
const draftKey = (id: string) => `stem-exam-draft:${id}`
function loadDraft(id: string): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(draftKey(id)) ?? 'null') as Draft | null
    return d && Array.isArray(d.ids) && d.ids.length === d.given?.length && d.ids.length === d.choices?.length ? d : null
  } catch {
    return null
  }
}
const saveDraft = (id: string, d: Draft) => {
  try {
    localStorage.setItem(draftKey(id), JSON.stringify(d))
  } catch {
    /* storage full or blocked: the exam still works, it just cannot be resumed */
  }
}
const clearDraft = (id: string) => {
  try {
    localStorage.removeItem(draftKey(id))
  } catch {
    /* ignore */
  }
}

export default function ExamPage() {
  const { setId = '' } = useParams()
  const cat = useCatalog()
  const [settings] = useSettings()

  const spec: ExamSpec | undefined = useMemo(() => {
    const set = learning.setById.get(setId)
    if (set) return { id: set.id, kind: 'set', name: set.name, area: set.area, topicIds: set.topicIds, backTo: `/learned/${set.id}` }
    return sectionExams(cat.subjects, cat.topics).find((e) => e.id === setId)
  }, [setId, cat.subjects, cat.topics])
  const section = spec?.kind === 'section'

  const [questions, setQuestions] = useState<Question[] | null>(null)
  const [given, setGiven] = useState<Given[]>([])
  const [idx, setIdx] = useState(0)
  const [token, setToken] = useState('')
  const [marking, setMarking] = useState(false)
  const [submission, setSubmission] = useState<ExamSubmission | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const startedAt = useRef(0)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (questions && !submission && !marking) setTimeout(() => inputRef.current?.focus(), 30)
  }, [idx, questions, submission, marking])

  // keep the unfinished exam
  useEffect(() => {
    if (!spec || !questions || submission) return
    saveDraft(spec.id, { token, ids: questions.map((q) => q.card.id), choices: questions.map((q) => q.choices), given, idx, marking, startedAt: startedAt.current })
  }, [spec, questions, submission, token, given, idx, marking])

  const items: MarkingItem[] = useMemo(
    () =>
      (questions ?? [])
        .map((q, i) => ({ q, i }))
        .filter(({ q, i }) => !q.choices && (given[i].text.trim() || given[i].working.trim()))
        .map(({ q, i }) => ({ n: i + 1, topic: cat.topicById.get(q.card.topicId)?.name ?? '', card: q.card, answer: given[i].text, working: given[i].working })),
    [questions, given, cat.topicById],
  )
  const prompt = useMemo(() => (spec && marking ? buildMarkingPrompt(`${spec.area} – ${spec.name}`, token, items) : ''), [spec, marking, token, items])

  if (!cat.ready) return <div className="grid h-full place-items-center"><div className="skeleton h-40 w-[min(560px,90vw)] rounded-2xl" /></div>
  if (!spec) return <div className="grid h-full place-items-center text-sm"><Link className="text-accent" to="/learned">Exam not found – back to Learned</Link></div>

  const available = cat.cards.filter((c) => spec.topicIds.includes(c.topicId)).length
  const history = cat.exams.filter((e) => e.setId === spec.id).sort((a, b) => b.ts - a.ts)

  const begin = (qs: Question[], g: Given[], i: number, tok: string, mark: boolean, at: number) => {
    setQuestions(qs)
    setGiven(g)
    setIdx(i)
    setToken(tok)
    setMarking(mark)
    setSubmission(null)
    startedAt.current = at
  }

  const start = () => {
    const qs = buildExam(spec, cat.cards).map((card) => ({
      card,
      // word answers are judged more fairly as multiple choice
      choices: card.check.mode === 'kw' || card.check.mode === 'text' ? getChoices(card, cat.cards) : null,
    }))
    clearDraft(spec.id)
    begin(qs, qs.map(() => ({ text: '', working: '', picked: null })), 0, newToken(), false, Date.now())
  }

  const resume = (d: Draft) => {
    const byId = new Map(cat.cards.map((c) => [c.id, c]))
    const cards = d.ids.map((id) => byId.get(id))
    if (cards.some((c) => !c)) {
      clearDraft(spec.id)
      setNotice('Some cards changed since you started, so the saved exam was discarded.')
      return
    }
    begin(cards.map((card, i) => ({ card: card!, choices: d.choices[i] })), d.given, Math.min(d.idx, cards.length - 1), d.token, d.marking, d.startedAt)
  }

  const answered = (i: number) => (questions![i].choices ? given[i].picked !== null : !!given[i].text.trim())

  /** marks: Claude's verdicts for the typed questions; without them the app marks everything itself */
  const finish = async (marks?: Map<number, Mark>, summary?: string) => {
    if (!questions || busy) return
    setBusy(true)
    setConfirm(false)
    const ms = Math.max(1000, (Date.now() - startedAt.current) / questions.length)
    const answers: ExamAnswer[] = questions.map((q, i) => {
      if (q.choices) return { card: q.card, correct: given[i].picked === q.choices.answerIndex, mode: 'choice', ms }
      if (marks) {
        const m = marks.get(i + 1)
        return { card: q.card, correct: m?.v === 'correct', partial: m?.v === 'partial', note: m?.note, mode: 'typed', ms }
      }
      return { card: q.card, correct: answered(i) && checkAnswer(q.card, given[i].text, { strictUnits: settings.strictUnits }).correct, mode: 'typed', ms }
    })
    try {
      setSubmission(await submitExam(db, spec.id, answers, settings.desiredRetention, new Date(), { marker: marks ? 'claude' : 'app', summary }))
      clearDraft(spec.id)
      setMarking(false)
    } finally {
      setBusy(false)
    }
  }

  const trySubmit = () => (!section && questions!.every((_, i) => answered(i)) ? void finish() : setConfirm(true))

  const shell = (children: React.ReactNode) => (
    <div className="h-full overflow-y-auto bg-bg px-4 pb-12 sm:px-8">
      <div className="mx-auto w-full max-w-2xl pt-4">
        <div className="mb-4 flex items-center justify-between gap-3 text-sm text-muted">
          <Link to={spec.backTo} className="hover:text-ink">← {section ? spec.area : spec.name}</Link>
          {questions && !submission && !marking && <span className="tabular-nums">Question {idx + 1} of {questions.length}</span>}
        </div>
        {children}
      </div>
    </div>
  )

  // ----- intro -----
  if (!questions) {
    const draft = loadDraft(spec.id)
    return shell(
      <Panel className="anim-in p-6 sm:p-8">
        {section && <div className="text-xs font-semibold uppercase tracking-wider text-muted">Section exam · {spec.area}</div>}
        <h1 className="text-2xl font-semibold">{section ? spec.name : `Reevaluation: ${spec.name}`}</h1>
        <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-ink/90">
          <li>{Math.min(EXAM_SIZE, available)} questions spread across all {spec.topicIds.length} topics {section ? 'in this section' : 'in this set'}, different each time.</li>
          <li>No hints, and no feedback until you hand it in.</li>
          {section && <li>Each typed question has a box for your working. Fill it in if you want Claude to mark your method, not only your answer.</li>}
          {section && <li>When you hand in, you can have Claude mark it (copy and paste, no account setup) or let the app mark it.</li>}
          <li>Pass mark: {PASS_MARK * 100}%.</li>
          <li>Anything you get wrong is scheduled to come back soon in your reviews.</li>
        </ul>
        {notice && <p className="mt-4 text-sm text-warn" role="status">{notice}</p>}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {draft && <Btn variant="primary" size="lg" onClick={() => resume(draft)}>Resume your exam ({draft.given.filter((g) => g.text.trim() || g.picked !== null).length}/{draft.ids.length} answered)</Btn>}
          <Btn variant={draft ? 'secondary' : 'primary'} size="lg" disabled={!available} onClick={start}>{draft ? 'Start a new exam instead' : 'Start exam'}</Btn>
        </div>
        {history.length > 0 && (
          <div className="mt-6 border-t border-line pt-4">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Previous attempts</h2>
            <ul className="space-y-1 text-sm">
              {history.slice(0, 5).map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3">
                  <span className="text-muted">{e.day}{e.marker === 'claude' ? ' · marked by Claude' : ''}</span>
                  <span className={`font-semibold tabular-nums ${passed(e) ? 'text-good' : 'text-warn'}`}>{percent(e)}%</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Panel>,
    )
  }

  // ----- results -----
  if (submission) {
    const r = submission.result
    const ok = passed(r)
    const wrong = questions.map((q, i) => ({ q, a: given[i], n: i + 1 })).filter((x) => r.missed.includes(x.q.card.id))
    return shell(
      <div className="anim-in">
        <Panel className="p-6 text-center">
          <div className={`text-5xl font-semibold tabular-nums ${ok ? 'text-good' : 'text-bad'}`}>{percent(r)}%</div>
          <div className="mt-1 text-sm text-muted">{fmtScore(r.score)} of {r.total} {r.marker === 'claude' && <Chip tone="accent" className="ml-1">marked by Claude</Chip>}</div>
          <p className="mt-3 text-sm font-medium">
            {ok ? (section ? `Passed – ${spec.name} is done.` : `Passed – ${spec.name} is on your Learned list.`) : `Not yet – ${PASS_MARK * 100}% is needed. Look through the mistakes below and try again.`}
          </p>
        </Panel>

        {r.summary && (
          <Panel className="mt-4 p-4">
            <h2 className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">Claude's summary</h2>
            <p className="text-sm">{r.summary}</p>
          </Panel>
        )}

        <Panel className="mt-4 divide-y divide-line">
          {r.topics.map((t) => (
            <div key={t.topicId} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <span>{cat.topicById.get(t.topicId)?.name}</span>
              <span className={`font-semibold tabular-nums ${t.score === t.total ? 'text-good' : 'text-warn'}`}>{fmtScore(t.score)}/{t.total}</span>
            </div>
          ))}
        </Panel>

        {wrong.length > 0 && <h2 className="mt-6 mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Mistakes ({wrong.length})</h2>}
        <div className="space-y-3">
          {wrong.map(({ q, a, n }) => {
            const yours = q.choices ? (a.picked === null ? '' : q.choices.options[a.picked]) : a.text.trim()
            const lessons = learning.lessonsByTopic.get(q.card.topicId) ?? []
            const half = r.partial?.includes(q.card.id)
            const note = r.notes?.[q.card.id]
            return (
              <Panel key={q.card.id} className="p-4">
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 text-xs font-semibold text-muted">{n}.</span>
                  <Rich text={q.card.question} className="min-w-0 flex-1 font-medium" />
                  {half && <Chip tone="warn" className="shrink-0">half marks</Chip>}
                </div>
                <div className="mt-2 text-xs text-muted">
                  Your answer: {yours ? (q.choices ? <Rich as="span" text={yours} /> : <code className="rounded bg-surface2 px-1.5 py-0.5 text-ink">{yours}</code>) : <em>none</em>}
                </div>
                {a.working.trim() && <div className="mt-1 whitespace-pre-wrap text-xs text-muted">Your working: {a.working.trim()}</div>}
                {note && <div className="mt-2 rounded-lg bg-accentsoft px-3 py-2 text-sm"><span className="font-semibold text-accent">Claude: </span>{note}</div>}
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
          <Link to={spec.backTo}><Btn variant="primary">Back to {section ? spec.area : spec.name}</Btn></Link>
          <Btn onClick={start}>Take a new exam</Btn>
          <Link to="/learned"><Btn variant="ghost">Learned</Btn></Link>
        </div>
      </div>,
    )
  }

  // ----- marking with Claude -----
  if (marking) {
    return shell(
      <ClaudeMarking
        prompt={prompt}
        token={token}
        expected={items.map((i) => i.n)}
        busy={busy}
        onApply={(marks, summary) => void finish(marks, summary)}
        onMarkHere={() => void finish()}
        onBack={() => setMarking(false)}
      />,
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
            <>
              <AnswerInput ref={inputRef} card={q.card} value={a.text} onChange={(text) => update({ text })} onEnter={advance} />
              {section && (
                <label className="mt-3 block">
                  <span className="text-xs text-muted">Working (optional) – Claude reads this when marking</span>
                  <Textarea className="mt-1" rows={3} value={a.working} onChange={(e) => update({ working: e.target.value })} placeholder="Your steps, one per line" spellCheck={false} />
                </label>
              )}
            </>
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
      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Hand in the exam?"
        footer={
          section ? (
            <>
              <Btn onClick={() => setConfirm(false)}>Keep working</Btn>
              <Btn disabled={busy} onClick={() => void finish()}>Mark it here</Btn>
              {items.length > 0 && <Btn variant="primary" onClick={() => { setConfirm(false); setMarking(true) }}>Mark with Claude</Btn>}
            </>
          ) : (
            <><Btn onClick={() => setConfirm(false)}>Keep working</Btn><Btn variant="primary" onClick={() => void finish()}>Hand in</Btn></>
          )
        }
      >
        <p className="text-sm">
          {unanswered > 0 ? `${unanswered} ${unanswered === 1 ? 'question is' : 'questions are'} unanswered and will count as wrong.` : 'All questions are answered.'}
          {section && ' "Mark it here" uses the app’s own answer checker; "Mark with Claude" also reads your working and gives a comment on each mistake.'}
        </p>
      </Modal>
    </>,
  )
}
