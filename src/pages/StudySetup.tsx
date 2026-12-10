import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Btn, Chip, Field, PageHeader, Panel, Select, Toggle } from '../components/ui'
import { useCatalog, useSettings } from '../hooks/useCatalog'
import { countScope } from '../lib/queue'
import { weakCardIds } from '../lib/stats'
import { fromQuery, sessionUrl, toScope, type SessionConfig } from '../lib/session'
import { subjectDot } from '../lib/subjectStyle'
import { DIFFICULTY_LABEL, QTYPE_LABEL, type Difficulty, type QType } from '../lib/types'

const SIZES = [10, 20, 30, 50, 100, 500]

export default function StudySetup() {
  const cat = useCatalog()
  const [settings, settingsReady] = useSettings()
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const [cfg, setCfg] = useState<SessionConfig | null>(null)

  useEffect(() => {
    if (settingsReady && !cfg) setCfg(fromQuery(sp, settings))
  }, [settingsReady, settings, sp, cfg])

  const weak = useMemo(() => weakCardIds(cat.logs), [cat.logs])
  const counts = useMemo(() => (cfg ? countScope(cat.cards, cat.states, toScope(cfg), Date.now(), weak) : null), [cat.cards, cat.states, cfg, weak])
  if (!cfg || !counts) return <div className="skeleton h-64 rounded-xl" />

  const set = (patch: Partial<SessionConfig>) => setCfg({ ...cfg, ...patch })
  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v])
  const groups = new Map<string, typeof cat.subjects>()
  for (const s of cat.subjects) (groups.get(s.group) ?? groups.set(s.group, []).get(s.group)!).push(s)
  const singleSubject = cfg.subjects.length === 1 ? cfg.subjects[0] : null
  const topicOptions = singleSubject ? (cat.topicsBySubject.get(singleSubject) ?? []) : []
  const available = cfg.kind === 'scheduled' ? counts.due + Math.min(counts.new, cfg.newLimit) : counts.total

  return (
    <div className="anim-in">
      <PageHeader title="Study" subtitle="Choose what to study and how. Scheduled sessions follow FSRS; practice sessions never change your schedule." />
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Panel className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">What to study</h2>
              <div className="flex gap-2 text-xs">
                <button className="text-accent hover:underline" onClick={() => set({ subjects: [], topics: [] })}>All subjects (mixed)</button>
                <span className="text-muted">·</span>
                <button className="text-accent hover:underline" onClick={() => set({ subjects: cat.subjects.map((s) => s.id), topics: [] })}>Select all</button>
              </div>
            </div>
            {[...groups.entries()].map(([group, subs]) => (
              <div key={group} className="mb-3 last:mb-0">
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted/80">{group}</div>
                <div className="flex flex-wrap gap-2">
                  {subs.map((s) => {
                    const on = cfg.subjects.includes(s.id)
                    return (
                      <button
                        key={s.id}
                        onClick={() => set({ subjects: toggle(cfg.subjects, s.id), topics: [] })}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition ${on ? 'border-accent bg-accentsoft text-accent' : 'border-line bg-surface text-ink hover:bg-surface2'}`}
                        aria-pressed={on}
                      >
                        <span className="h-2 w-2 rounded-full" style={{ background: subjectDot(s.order) }} />
                        {s.name}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
            <p className="mt-3 text-xs text-muted">{cfg.subjects.length === 0 ? 'No subject selected – cards from every subject are mixed together.' : `${cfg.subjects.length} subject${cfg.subjects.length > 1 ? 's' : ''} selected.`}</p>
            {singleSubject && topicOptions.length > 0 && (
              <Field label="Limit to a topic (optional)" className="mt-3 max-w-md">
                <Select value={cfg.topics[0] ?? ''} onChange={(e) => set({ topics: e.target.value ? [e.target.value] : [] })}>
                  <option value="">All topics in this subject</option>
                  {topicOptions.map((t) => (
                    <option key={t.id} value={t.id}>{t.section ? `${t.section} – ` : ''}{t.name}</option>
                  ))}
                </Select>
              </Field>
            )}
            {cfg.topics.length > 1 && <p className="mt-2 text-xs text-muted">{cfg.topics.length} topics selected via link.</p>}
          </Panel>

          <Panel className="p-5">
            <h2 className="mb-3 text-sm font-semibold">Filters</h2>
            <div className="flex flex-wrap gap-x-8 gap-y-3">
              <Toggle checked={cfg.important} onChange={(v) => set({ important: v })} label="Important formulas only ★" />
              <Toggle checked={cfg.weak} onChange={(v) => set({ weak: v })} label="Weak cards only" />
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 text-xs font-medium text-muted">Difficulty</div>
                <div className="flex flex-wrap gap-2">
                  {([1, 2, 3] as Difficulty[]).map((d) => (
                    <button key={d} aria-pressed={cfg.diffs.includes(d)} onClick={() => set({ diffs: toggle(cfg.diffs, d) })} className={`rounded-lg border px-3 py-1 text-sm ${cfg.diffs.includes(d) ? 'border-accent bg-accentsoft text-accent' : 'border-line hover:bg-surface2'}`}>{DIFFICULTY_LABEL[d]}</button>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1.5 text-xs font-medium text-muted">Question type</div>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(QTYPE_LABEL) as QType[]).map((t) => (
                    <button key={t} aria-pressed={cfg.types.includes(t)} onClick={() => set({ types: toggle(cfg.types, t) })} className={`rounded-lg border px-3 py-1 text-sm ${cfg.types.includes(t) ? 'border-accent bg-accentsoft text-accent' : 'border-line hover:bg-surface2'}`}>{QTYPE_LABEL[t]}</button>
                  ))}
                </div>
              </div>
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel className="p-5">
            <h2 className="mb-3 text-sm font-semibold">Session</h2>
            <div className="mb-4 grid grid-cols-2 gap-2">
              {([['scheduled', 'Scheduled', 'FSRS reviews + new cards'], ['practice', 'Free practice', 'Random cards, schedule untouched']] as const).map(([k, t, d]) => (
                <button key={k} aria-pressed={cfg.kind === k} onClick={() => set({ kind: k })} className={`rounded-lg border p-3 text-left transition ${cfg.kind === k ? 'border-accent bg-accentsoft' : 'border-line hover:bg-surface2'}`}>
                  <div className={`text-sm font-medium ${cfg.kind === k ? 'text-accent' : ''}`}>{t}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-muted">{d}</div>
                </button>
              ))}
            </div>
            <div className="mb-4">
              <div className="mb-1.5 text-xs font-medium text-muted">Answer mode</div>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-surface2 p-1">
                {([['typed', 'Type'], ['choice', 'Choice'], ['mixed', 'Mixed']] as const).map(([k, t]) => (
                  <button key={k} aria-pressed={cfg.mode === k} onClick={() => set({ mode: k })} className={`rounded-md py-1.5 text-sm font-medium transition ${cfg.mode === k ? 'bg-surface text-accent shadow-sm' : 'text-muted hover:text-ink'}`}>{t}</button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Cards per session">
                <Select value={cfg.size} onChange={(e) => set({ size: Number(e.target.value) })}>
                  {SIZES.map((n) => <option key={n} value={n}>{n === 500 ? 'Up to 500' : n}</option>)}
                </Select>
              </Field>
              {cfg.kind === 'scheduled' && (
                <Field label="New cards (max)">
                  <Select value={cfg.newLimit} onChange={(e) => set({ newLimit: Number(e.target.value) })}>
                    {[0, 5, 10, 15, 20, 30, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
                  </Select>
                </Field>
              )}
            </div>
          </Panel>

          <Panel className="p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone="accent">{counts.due} due</Chip>
              <Chip>{counts.new} new</Chip>
              <Chip>{counts.total} in scope</Chip>
            </div>
            <p className="mt-2 text-xs text-muted">
              {available === 0
                ? cfg.kind === 'scheduled' ? 'Nothing due or new in this scope – try free practice.' : 'No cards match these filters.'
                : `This session will contain up to ${Math.min(cfg.size, available)} cards.`}
            </p>
            <Btn variant="primary" size="lg" className="mt-3 w-full" disabled={available === 0} onClick={() => nav(sessionUrl(cfg))}>Start session</Btn>
            {cfg.kind === 'scheduled' && counts.due === 0 && counts.new > 0 && cfg.newLimit === 0 && <p className="mt-2 text-xs text-warn">New cards are set to 0 – raise it to start learning.</p>}
          </Panel>
        </div>
      </div>
    </div>
  )
}
