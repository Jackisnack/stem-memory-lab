import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AnswerBlock, CardMeta } from '../components/CardFace'
import { LessonView } from '../components/LessonView'
import { learning } from '../content/lessons'
import { completeLesson } from '../lib/learning'
import { Rich, Tex } from '../components/Rich'
import { Btn, Icon, Modal } from '../components/ui'
import { useCatalog, useSettings } from '../hooks/useCatalog'
import { checkAnswer, type CheckResult } from '../lib/checker'
import { db } from '../lib/db'
import { getChoices, type Choices } from '../lib/distractors'
import { previewLatex } from '../lib/mathexpr'
import { buildQueue, type QueueItem } from '../lib/queue'
import { recordReview } from '../lib/review'
import { GRADE_LABEL, getScheduler, previewIntervals, type Grade } from '../lib/scheduler'
import { fromQuery, toScope } from '../lib/session'
import { weakCardIds } from '../lib/stats'
import { fmtInterval } from '../lib/util'
import type { Lesson } from '../lib/types'

interface Item extends QueueItem {
  retry?: boolean
  /** an instructional card shown before the first new card of its topic */
  lesson?: Lesson
}

const SYMBOLS = ['π', 'θ', 'α', 'β', 'λ', 'μ', 'ω', 'Δ', '√', '²', '³', '⁻¹', '×', '·', '÷', '°']

function placeholderFor(mode: string, hasUnit: boolean): string {
  switch (mode) {
    case 'num': return hasUnit ? 'Value and unit – e.g. 9.8 m/s^2, 3/4, 1.5e3' : 'A number – fractions, decimals and 3×10^8 all work'
    case 'expr': return 'e.g. 2 sin(x) cos(x)   ·   1/2 m v^2   ·   sqrt(3)/2'
    case 'list': return 'Separate values with commas – e.g. 2, 3'
    case 'tuple': return 'Components – e.g. (1, 2, 3)'
    case 'mat': return 'Rows separated by ; – e.g. 1 2; 3 4'
    case 'kw': return 'Short answer in your own words'
    default: return 'Type your answer'
  }
}

export default function StudySession() {
  const cat = useCatalog()
  const [settings, settingsReady] = useSettings()
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const cfg = useMemo(() => fromQuery(sp, settings), [sp, settings])

  const [items, setItems] = useState<Item[] | null>(null)
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<'ask' | 'feedback'>('ask')
  const [text, setText] = useState('')
  const [result, setResult] = useState<CheckResult | null>(null)
  const [modeNow, setModeNow] = useState<'typed' | 'choice'>('typed')
  const [choices, setChoices] = useState<Choices | null>(null)
  const [picked, setPicked] = useState<number | null>(null)
  const [showHint, setShowHint] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [lessonOpen, setLessonOpen] = useState<Lesson | null>(null)
  const [previews, setPreviews] = useState<Record<Grade, number> | null>(null)
  const [tally, setTally] = useState({ reviewed: 0, correct: 0, grades: [0, 0, 0, 0], ms: 0, missed: [] as string[], retries: 0 })
  const [saving, setSaving] = useState(false)
  const startRef = useRef(performance.now())
  const answerMs = useRef(0)
  const requeued = useRef(new Set<string>())
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const sessionStart = useRef(Date.now())
  const wasCorrect = useRef<boolean | null>(null)
  const mainRef = useRef<HTMLElement>(null)

  // build the queue exactly once, when data is ready
  useEffect(() => {
    if (items || !cat.ready || !settingsReady) return
    // maths follows the concept-set path; everything else follows the curriculum
    const path = learning.sets.flatMap((s) => s.topicIds)
    const topicRank = new Map(cat.topics.map((t) => [t.id, path.includes(t.id) ? path.indexOf(t.id) : t.order]))
    const q = buildQueue(cat.cards, cat.states, {
      scope: toScope(cfg),
      kind: cfg.kind,
      size: cfg.size,
      newLimit: cfg.newLimit,
      weakIds: cfg.weak ? weakCardIds(cat.logs) : undefined,
      focus: {
        topicRank: (t) => topicRank.get(t) ?? 0,
        ready: new Set([...cat.lessonsDone.values()].map((l) => l.topicId)),
      },
    })
    // multiple-choice-only sessions skip cards that cannot form four options
    const filtered = cfg.mode === 'choice' ? q.filter((i) => getChoices(i.card, cat.cards)) : q
    // teach a concept before asking about it for the first time
    const taught = new Set<string>()
    const withLessons: Item[] = []
    for (const item of filtered) {
      const topicId = item.card.topicId
      if (item.kind === 'new' && !taught.has(topicId)) {
        taught.add(topicId)
        for (const lesson of learning.lessonsByTopic.get(topicId) ?? []) {
          if (!cat.lessonsDone.has(lesson.id)) withLessons.push({ card: lesson.check, kind: 'practice', lesson })
        }
      }
      withLessons.push(item)
    }
    setItems(withLessons)
    sessionStart.current = Date.now()
  }, [items, cat, settingsReady, cfg])

  const current = items?.[idx]
  const card = current ? (cat.cardById.get(current.card.id) ?? current.card) : undefined

  // prepare each new item
  useEffect(() => {
    if (!current || current.lesson) return
    const c = current.card
    let m: 'typed' | 'choice' = cfg.mode === 'choice' ? 'choice' : cfg.mode === 'typed' ? 'typed' : Math.random() < 0.5 ? 'choice' : 'typed'
    let ch: Choices | null = null
    if (m === 'choice') {
      ch = getChoices(c, cat.cards)
      if (!ch) m = 'typed'
    }
    setModeNow(m)
    setChoices(ch)
    setPicked(null)
    setText('')
    setResult(null)
    setPhase('ask')
    setShowHint(false)
    setPreviews(null)
    wasCorrect.current = null
    startRef.current = performance.now()
    if (m === 'typed') setTimeout(() => inputRef.current?.focus(), 30)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.card.id, idx])

  useEffect(() => {
    mainRef.current?.scrollTo(0, 0)
  }, [idx])

  // interval previews for the rating buttons
  useEffect(() => {
    if (phase !== 'feedback' || !current || current.kind === 'practice' || current.retry) {
      setPreviews(null)
      return
    }
    let live = true
    void getScheduler(settings.desiredRetention).then((s) => {
      if (live) setPreviews(previewIntervals(s, cat.states.get(current.card.id) ?? null, new Date()))
    })
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, current?.card.id, idx])

  const submitTyped = useCallback(() => {
    if (!card || phase !== 'ask') return
    answerMs.current = performance.now() - startRef.current
    const r = checkAnswer(card, text, { strictUnits: settings.strictUnits })
    setResult(r)
    wasCorrect.current = r.correct
    setPhase('feedback')
  }, [card, phase, text, settings.strictUnits])

  const giveUp = useCallback(() => {
    if (!card || phase !== 'ask') return
    answerMs.current = performance.now() - startRef.current
    setResult({ correct: false, status: 'empty', message: 'Answer revealed.' })
    wasCorrect.current = false
    setPhase('feedback')
  }, [card, phase])

  const pick = useCallback((i: number) => {
    if (!card || !choices || phase !== 'ask') return
    answerMs.current = performance.now() - startRef.current
    setPicked(i)
    const ok = i === choices.answerIndex
    setResult({ correct: ok, status: ok ? 'correct' : 'incorrect' })
    wasCorrect.current = ok
    setPhase('feedback')
  }, [card, choices, phase])

  const rate = useCallback(async (grade: Grade) => {
    if (!current || !card || saving) return
    setSaving(true)
    try {
      const scheduled = current.kind !== 'practice' && !current.retry
      if (!current.retry) {
        await recordReview(db, card, grade, { mode: modeNow, ms: answerMs.current, scheduled, retention: settings.desiredRetention })
      }
      setTally((t) => {
        const grades = [...t.grades]
        if (!current.retry) grades[grade - 1]++
        return {
          reviewed: t.reviewed + (current.retry ? 0 : 1),
          correct: t.correct + (!current.retry && grade > 1 ? 1 : 0),
          grades,
          ms: t.ms + (current.retry ? 0 : answerMs.current),
          missed: !current.retry && grade === 1 ? [...t.missed, card.id] : t.missed,
          retries: t.retries + (current.retry ? 1 : 0),
        }
      })
      // failed cards come back once more in this session (not logged, no schedule change)
      if (grade === 1 && !requeued.current.has(card.id)) {
        requeued.current.add(card.id)
        setItems((arr) => {
          if (!arr) return arr
          const next = [...arr]
          const at = Math.min(next.length, idx + 1 + 3)
          next.splice(at, 0, { card: current.card, kind: 'practice', retry: true })
          return next
        })
      }
      setIdx((i) => i + 1)
    } finally {
      setSaving(false)
    }
  }, [current, card, saving, modeNow, settings.desiredRetention, idx])

  const suggested: Grade = wasCorrect.current ? 3 : 1

  const toggleStar = useCallback(() => {
    if (card) void db.cards.update(card.id, { important: !card.important })
  }, [card])

  // keyboard shortcuts
  const stateRef = useRef({ phase, modeNow, choices, suggested, rate, pick, giveUp, toggleStar, card, items, idx, lessonOpen })
  stateRef.current = { phase, modeNow, choices, suggested, rate, pick, giveUp, toggleStar, card, items, idx, lessonOpen }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      const s = stateRef.current
      if (!s.items || s.idx >= s.items.length) return
      if (s.items[s.idx].lesson) {
        if (e.key === 'Escape') nav(-1)
        return
      }
      if (s.lessonOpen) return
      const tag = (e.target as HTMLElement)?.tagName
      const typing = tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT'
      if (e.key === 'Escape') {
        if (showHelp) return
        e.preventDefault()
        nav(-1)
        return
      }
      if (e.altKey && e.code === 'KeyH') { e.preventDefault(); setShowHint((v) => !v); return }
      if (e.altKey && e.code === 'KeyS') { e.preventDefault(); s.toggleStar(); return }
      if (e.altKey && e.code === 'KeyA') { e.preventDefault(); s.giveUp(); return }
      if (s.phase === 'feedback') {
        if (e.key >= '1' && e.key <= '4' && !typing) { e.preventDefault(); void s.rate(Number(e.key) as Grade); return }
        if ((e.key === 'Enter' || e.key === ' ') && !typing) { e.preventDefault(); void s.rate(s.suggested); return }
        if (e.key === 'Enter' && typing && !e.shiftKey) { e.preventDefault(); void s.rate(s.suggested); return }
        return
      }
      if (s.modeNow === 'choice' && s.choices && !typing) {
        const n = '1234'.indexOf(e.key) >= 0 && e.key ? Number(e.key) - 1 : 'abcd'.indexOf(e.key.toLowerCase())
        if (n >= 0 && n < 4 && e.key.length === 1) { e.preventDefault(); s.pick(n); return }
      }
      if (!typing && e.key === '?') { setShowHelp(true); return }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [nav, showHelp])

  const insertSymbol = (sym: string) => {
    const el = inputRef.current
    if (!el) return setText((t) => t + sym)
    const a = el.selectionStart ?? text.length
    const b = el.selectionEnd ?? text.length
    const next = text.slice(0, a) + sym + text.slice(b)
    setText(next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(a + sym.length, a + sym.length)
    })
  }

  const preview = useMemo(() => {
    if (!card || modeNow !== 'typed' || !text.trim()) return null
    if (card.check.mode === 'expr' || (card.check.mode === 'num' && !card.check.unit) || card.check.mode === 'text') {
      return previewLatex(text, { varsOverride: card.check.vars })
    }
    return null
  }, [card, modeNow, text])

  // ----- render -----
  if (!cat.ready || !settingsReady || !items) {
    return <div className="grid h-full place-items-center"><div className="skeleton h-40 w-[min(560px,90vw)] rounded-2xl" /></div>
  }

  if (items.length === 0) {
    return (
      <div className="grid h-full place-items-center px-6">
        <div className="max-w-md text-center">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-goodsoft text-good"><Icon.Check /></div>
          <h1 className="text-xl font-semibold">Nothing to study here</h1>
          <p className="mt-2 text-sm text-muted">No cards are due or new for this selection. Try free practice, widen the filters, or come back later.</p>
          <div className="mt-5 flex justify-center gap-2">
            <Btn variant="primary" onClick={() => nav('/study')}>Change selection</Btn>
            <Link to="/"><Btn>Dashboard</Btn></Link>
          </div>
        </div>
      </div>
    )
  }

  if (idx >= items.length || !card) {
    const acc = tally.reviewed ? Math.round((tally.correct / tally.reviewed) * 100) : 0
    const mins = Math.max(1, Math.round((Date.now() - sessionStart.current) / 60000))
    const missed = tally.missed.map((id) => cat.cardById.get(id)).filter(Boolean)
    return (
      <div className="mx-auto flex h-full max-w-2xl flex-col justify-center px-6 py-10 anim-in">
        <h1 className="text-2xl font-semibold">Session complete</h1>
        <p className="mt-1 text-sm text-muted">{tally.reviewed} cards in about {mins} min.</p>
        <div className="mt-6 grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-line bg-surface p-4"><div className="text-xs text-muted">Accuracy</div><div className="text-2xl font-semibold tabular-nums">{acc}%</div></div>
          <div className="rounded-xl border border-line bg-surface p-4"><div className="text-xs text-muted">Correct</div><div className="text-2xl font-semibold tabular-nums text-good">{tally.correct}</div></div>
          <div className="rounded-xl border border-line bg-surface p-4"><div className="text-xs text-muted">Missed</div><div className="text-2xl font-semibold tabular-nums text-bad">{tally.reviewed - tally.correct}</div></div>
        </div>
        <div className="mt-3 flex gap-2 text-xs text-muted">
          {(['Again', 'Hard', 'Good', 'Easy'] as const).map((g, i) => <span key={g} className="rounded-md bg-surface2 px-2 py-1">{g}: <b className="text-ink">{tally.grades[i]}</b></span>)}
        </div>
        {missed.length > 0 && (
          <div className="mt-6 rounded-xl border border-line bg-surface p-4">
            <div className="mb-2 text-sm font-semibold">Cards to revisit</div>
            <ul className="max-h-56 space-y-2 overflow-y-auto text-sm">
              {missed.map((c) => (
                <li key={c!.id} className="border-b border-line pb-2 last:border-0">
                  <Rich text={c!.question} className="text-ink/90" />
                  <div className="mt-0.5 text-xs text-muted">→ <Rich as="span" text={c!.answer} /></div>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-6 flex flex-wrap gap-2">
          <Btn variant="primary" onClick={() => nav('/')}>Back to dashboard</Btn>
          {missed.length > 0 && (
            <Btn onClick={() => {
              setItems(missed.map((c) => ({ card: c!, kind: 'practice' as const })))
              setIdx(0)
              setTally({ reviewed: 0, correct: 0, grades: [0, 0, 0, 0], ms: 0, missed: [], retries: 0 })
              requeued.current = new Set()
              sessionStart.current = Date.now()
            }}>Practise missed cards</Btn>
          )}
          <Btn variant="ghost" onClick={() => nav('/study')}>New session</Btn>
        </div>
      </div>
    )
  }

  const cur = current as Item

  if (cur.lesson) {
    const lesson = cur.lesson
    const next = () => setIdx((i) => i + 1)
    return (
      <div className="flex h-full flex-col bg-bg">
        <header className="flex items-center gap-4 px-4 py-3 sm:px-8">
          <button onClick={() => nav(-1)} className="rounded-md p-1.5 text-muted hover:bg-surface2 hover:text-ink" aria-label="Exit session (Esc)" title="Exit (Esc)"><Icon.X /></button>
          <div className="flex-1"><div className="h-1.5 overflow-hidden rounded-full bg-surface2"><div className="h-full rounded-full bg-accent transition-all duration-300" style={{ width: `${(idx / items.length) * 100}%` }} /></div></div>
          <div className="text-xs tabular-nums text-muted">{idx + 1} / {items.length}</div>
        </header>
        <main ref={mainRef} className="min-h-0 flex-1 overflow-y-auto px-4 pb-10 sm:px-8">
          <div className="anim-in mx-auto w-full max-w-2xl pt-4">
            <p className="mb-4 text-sm text-muted">New concept: <b className="text-ink">{cat.topicById.get(lesson.topicId)?.name}</b>. Read how it works before the first question.</p>
            <LessonView key={lesson.id} lesson={lesson} doneLabel="Got it – start practising" onComplete={(o) => void completeLesson(db, lesson, o)} onDone={next} onSkip={next} />
          </div>
        </main>
      </div>
    )
  }
  const subject = cat.subjectById.get(card.subjectId)
  const topic = cat.topicById.get(card.topicId)
  const remaining = items.slice(idx).filter((i) => !i.lesson).length
  const topicLessons = learning.lessonsByTopic.get(card.topicId) ?? []
  const progressPct = (idx / items.length) * 100
  const tone = result?.correct ? 'good' : 'bad'
  const verdict = result
    ? result.status === 'empty' && !text ? 'Answer revealed'
      : result.correct ? (result.status === 'typo' ? 'Correct (small typo)' : 'Correct')
        : result.status === 'unit-wrong' ? 'Wrong unit'
          : result.status === 'unit-missing' ? 'Unit missing'
            : result.status === 'not-simplified' ? 'Not simplified'
              : result.status === 'unparsed' ? 'Could not read that answer' : 'Not quite'
    : ''

  return (
    <div className="flex h-full flex-col bg-bg">
      <header className="flex items-center gap-4 px-4 py-3 sm:px-8">
        <button onClick={() => nav(-1)} className="rounded-md p-1.5 text-muted hover:bg-surface2 hover:text-ink" aria-label="Exit session (Esc)" title="Exit (Esc)"><Icon.X /></button>
        <div className="flex-1">
          <div className="h-1.5 overflow-hidden rounded-full bg-surface2"><div className="h-full rounded-full bg-accent transition-all duration-300" style={{ width: `${progressPct}%` }} /></div>
        </div>
        <div className="text-xs tabular-nums text-muted">{idx + 1} / {items.length}</div>
        <button onClick={toggleStar} className={`rounded-md p-1.5 hover:bg-surface2 ${card.important ? 'text-warn' : 'text-muted'}`} aria-label="Mark important (Alt+S)" title="Mark important (Alt+S)"><Icon.Star filled={card.important} /></button>
        <button onClick={() => setShowHelp(true)} className="rounded-md px-2 py-1 text-xs text-muted hover:bg-surface2" title="Keyboard shortcuts">?</button>
      </header>

      <main ref={mainRef} className="min-h-0 flex-1 overflow-y-auto px-4 pb-10 sm:px-8">
        <div key={`${card.id}-${idx}`} className="anim-in mx-auto w-full max-w-2xl pt-4 sm:pt-10">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <CardMeta card={card} subject={subject} topic={topic} />
            <div className="flex items-center gap-2 text-xs text-muted">
              {cur.kind === 'new' && <span className="rounded bg-accentsoft px-1.5 py-0.5 font-medium text-accent">New</span>}
              {cur.retry && <span className="rounded bg-warnsoft px-1.5 py-0.5 font-medium text-warn">Retry</span>}
              {cur.kind === 'practice' && !cur.retry && <span className="rounded bg-surface2 px-1.5 py-0.5">Practice</span>}
              <span>{remaining} left</span>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
            <Rich text={card.question} large className="text-lg sm:text-xl" />
            {card.hint && phase === 'ask' && (
              <div className="mt-4">
                {showHint ? <div className="rounded-lg bg-warnsoft px-3 py-2 text-sm text-warn"><Rich text={card.hint} /></div> : (
                  <button onClick={() => setShowHint(true)} className="text-xs font-medium text-accent hover:underline">Show hint <kbd>Alt+H</kbd></button>
                )}
              </div>
            )}
          </div>

          {modeNow === 'typed' && phase === 'ask' && (
            <div className="mt-4">
              <textarea
                ref={inputRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    if (text.trim()) submitTyped()
                  }
                }}
                rows={card.check.mode === 'mat' ? 3 : 2}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                placeholder={placeholderFor(card.check.mode, !!card.check.unit)}
                aria-label="Your answer"
                className="w-full resize-none rounded-xl border border-line bg-surface px-4 py-3 font-mono text-base focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
              />
              <div className="mt-2 flex min-h-8 flex-wrap items-center gap-1">
                {['expr', 'num', 'list', 'tuple', 'mat'].includes(card.check.mode) && SYMBOLS.map((s) => (
                  <button key={s} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insertSymbol(s)} className="h-7 min-w-7 rounded-md border border-line bg-surface px-1.5 text-sm text-muted hover:bg-surface2 hover:text-ink">{s}</button>
                ))}
                {preview && <span className="ml-auto flex items-center gap-2 rounded-md bg-surface2 px-2.5 py-1 text-sm"><span className="text-[11px] text-muted">read as</span><Tex tex={preview} /></span>}
              </div>
              <div className="mt-3 flex items-center gap-2">
                <Btn variant="primary" size="lg" disabled={!text.trim()} onClick={submitTyped}>Check <kbd className="!border-white/30 !bg-white/15 !text-inherit">Enter</kbd></Btn>
                <Btn size="lg" variant="ghost" onClick={giveUp}>Show answer <kbd>Alt+A</kbd></Btn>
              </div>
            </div>
          )}

          {modeNow === 'choice' && choices && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2" role="group" aria-label="Answer options">
              {choices.options.map((opt, i) => {
                const isAnswer = i === choices.answerIndex
                const state = phase === 'feedback' ? (isAnswer ? 'right' : picked === i ? 'wrong' : 'idle') : 'idle'
                return (
                  <button
                    key={i}
                    disabled={phase === 'feedback'}
                    onClick={() => pick(i)}
                    className={`anim-pop flex items-center gap-3 rounded-xl border p-4 text-left transition ${state === 'right' ? 'border-good bg-goodsoft' : state === 'wrong' ? 'border-bad bg-badsoft' : phase === 'feedback' ? 'border-line bg-surface opacity-60' : 'border-line bg-surface hover:border-accent hover:bg-accentsoft/40'}`}
                  >
                    <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md text-xs font-semibold ${state === 'right' ? 'bg-good text-accentink' : state === 'wrong' ? 'bg-bad text-accentink' : 'bg-surface2 text-muted'}`}>
                      {state === 'right' ? <Icon.Check /> : state === 'wrong' ? <Icon.X /> : 'ABCD'[i]}
                    </span>
                    <Rich text={opt} className="min-w-0 flex-1" />
                    {phase === 'ask' && <kbd className="hidden sm:inline">{i + 1}</kbd>}
                  </button>
                )
              })}
              {phase === 'ask' && <div className="sm:col-span-2"><Btn variant="ghost" size="sm" onClick={giveUp}>I don't know <kbd>Alt+A</kbd></Btn></div>}
            </div>
          )}

          {phase === 'feedback' && result && (
            <div className="anim-in mt-4 space-y-4">
              <div className={`rounded-xl border px-4 py-3 ${tone === 'good' ? 'border-good/40 bg-goodsoft' : 'border-bad/40 bg-badsoft'}`}>
                <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: `var(--${tone})` }}>
                  {result.correct ? <Icon.Check /> : <Icon.X />} {verdict}
                </div>
                {result.message && <div className="mt-1 text-sm text-ink/80">{result.message}</div>}
                {modeNow === 'typed' && text.trim() && (
                  <div className="mt-2 text-xs text-muted">Your answer: <code className="rounded bg-surface/70 px-1.5 py-0.5 text-ink">{text.trim()}</code></div>
                )}
              </div>
              <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6"><AnswerBlock card={card} /></div>

              {topicLessons.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-muted">Not sure about the method?</span>
                  {topicLessons.map((l) => <Btn key={l.id} size="sm" variant="soft" onClick={() => setLessonOpen(l)}><Rich as="span" text={l.title} /></Btn>)}
                </div>
              )}

              <div>
                <div className="mb-2 flex items-baseline justify-between">
                  <div className="text-xs font-medium text-muted">How well did you know it?</div>
                  {!result.correct && modeNow === 'typed' && text.trim() && <div className="text-[11px] text-muted">Judged wrong but you were right? Choose Good.</div>}
                </div>
                <div className="grid grid-cols-4 gap-2" role="group" aria-label="Rate recall">
                  {([1, 2, 3, 4] as Grade[]).map((g) => (
                    <button
                      key={g}
                      disabled={saving}
                      onClick={() => void rate(g)}
                      className={`rounded-xl border px-2 py-3 text-center transition hover:-translate-y-px ${g === suggested ? 'border-accent bg-accentsoft ring-2 ring-accent/30' : 'border-line bg-surface hover:bg-surface2'}`}
                    >
                      <div className={`text-sm font-semibold ${g === 1 ? 'text-bad' : g === 4 ? 'text-good' : ''}`}>{GRADE_LABEL[g]}</div>
                      <div className="mt-0.5 text-[11px] text-muted tabular-nums">{previews ? fmtInterval(previews[g]) : cur.kind === 'practice' || cur.retry ? '—' : '…'}</div>
                      <kbd className="mt-1 inline-block">{g}</kbd>
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-center text-[11px] text-muted"><kbd>Enter</kbd> accepts the highlighted rating {cur.kind === 'practice' || cur.retry ? '· practice does not change the schedule' : ''}</p>
              </div>
            </div>
          )}
        </div>
      </main>

      <Modal open={!!lessonOpen} onClose={() => setLessonOpen(null)} title="How it works" wide>
        {lessonOpen && <LessonView key={lessonOpen.id} lesson={lessonOpen} done doneLabel="Back to the card" onComplete={(o) => void completeLesson(db, lessonOpen, o)} onDone={() => setLessonOpen(null)} />}
      </Modal>

      <Modal open={showHelp} onClose={() => setShowHelp(false)} title="Keyboard shortcuts">
        <table className="w-full text-sm">
          <tbody>
            {[
              ['Enter', 'Check answer (typed) / accept highlighted rating'],
              ['Shift+Enter', 'New line in the answer box'],
              ['1 – 4', 'Choose option (multiple choice) or rate Again / Hard / Good / Easy'],
              ['Alt+A', 'Show the answer (counts as Again)'],
              ['Alt+H', 'Toggle hint'],
              ['Alt+S', 'Star / un-star the card'],
              ['Esc', 'Leave the session (progress is saved after every card)'],
            ].map(([k, d]) => (
              <tr key={k} className="border-b border-line last:border-0"><td className="py-2 pr-4"><kbd>{k}</kbd></td><td className="py-2 text-muted">{d}</td></tr>
            ))}
          </tbody>
        </table>
      </Modal>
    </div>
  )
}
