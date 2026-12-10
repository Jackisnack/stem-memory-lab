import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { HistoryChart, RingGauge } from '../components/charts'
import { Btn, Chip, Empty, Field, Input, PageHeader, Panel, Progress, Stat } from '../components/ui'
import { useCatalog, useSettings } from '../hooks/useCatalog'
import { saveSettings } from '../lib/db'
import { sessionUrl } from '../lib/session'
import { groupStats, history, isMastered, isStudied, streak, targetProgress, weakestTopics } from '../lib/stats'
import { subjectDot } from '../lib/subjectStyle'
import { endOfToday, parseDayKey, pct } from '../lib/util'

export default function Dashboard() {
  const cat = useCatalog()
  const [settings] = useSettings()

  const data = useMemo(() => {
    const now = Date.now()
    const overall = groupStats(cat.cards, cat.states, cat.logs, now)
    const perSubject = cat.subjects.map((s) => ({ s, st: groupStats(cat.cardsBySubject.get(s.id) ?? [], cat.states, cat.logs, now) }))
    const weak = weakestTopics(cat.topics, cat.subjects, cat.cards, cat.states, cat.logs)
    const hist = history(cat.logs, 30, now)
    const sk = streak(cat.logs, now)
    const today = hist[hist.length - 1]
    const newToday = [...cat.states.values()].filter((s) => s.firstSeen >= parseDayKey(hist[hist.length - 1].day).getTime()).length
    const dueNow = cat.cards.reduce((n, c) => {
      const st = cat.states.get(c.id)
      return n + (isStudied(st) && st!.due <= now ? 1 : 0)
    }, 0)
    return { overall, perSubject, weak, hist, sk, today, newToday, dueNow }
  }, [cat])

  if (!cat.ready) return <div className="skeleton h-64 rounded-xl" />

  const { overall, perSubject, weak, hist, sk, today, newToday, dueNow } = data
  const target = targetProgress(overall.total, overall.studied, overall.mastered, settings.targetDate)
  const targetLabel = parseDayKey(settings.targetDate).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
  void isMastered
  void endOfToday

  return (
    <div className="anim-in">
      <PageHeader title="Dashboard" subtitle={new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel className="p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium uppercase tracking-wide text-muted">Today</div>
              <div className="mt-1 text-3xl font-semibold tabular-nums">{dueNow} <span className="text-base font-normal text-muted">due now</span></div>
              <p className="mt-1 text-sm text-muted">
                {today.reviews} reviews today · {newToday ? `${newToday} new cards started overall` : 'no new cards yet'}
                {sk.studiedToday ? ' · streak safe' : sk.current > 0 ? ' · study today to keep your streak' : ''}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to={sessionUrl({ kind: 'scheduled', mode: 'typed', size: settings.sessionSize, newLimit: settings.newPerSession })}><Btn variant="primary" size="lg">Start review</Btn></Link>
              <Link to={sessionUrl({ kind: 'practice', mode: 'choice', size: 20, newLimit: 0 })}><Btn size="lg">Quick quiz</Btn></Link>
              <Link to="/study"><Btn size="lg" variant="ghost">Custom…</Btn></Link>
            </div>
          </div>
        </Panel>

        <Panel className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-medium uppercase tracking-wide text-muted">Preparation target</div>
              <div className="mt-1 text-sm font-medium">{targetLabel}</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">
                {target.passed ? <span className="text-good">Keep going</span> : <>{target.daysLeft} <span className="text-base font-normal text-muted">days left</span></>}
              </div>
            </div>
            <RingGauge value={target.studiedPct} label="studied" />
          </div>
          <div className="mt-3 space-y-1.5 text-xs text-muted">
            <div className="flex justify-between"><span>Mastered</span><span className="tabular-nums">{overall.mastered} / {overall.total} ({target.masteredPct}%)</span></div>
            <Progress value={overall.mastered} max={overall.total} secondary={overall.studied} tone="good" />
            <p className="pt-1">
              {target.passed
                ? 'The target date has passed – nothing is locked; keep studying and adding content.'
                : target.remainingNew === 0
                  ? 'Every card has been started. Focus on keeping reviews on time.'
                  : `Start about ${target.introducePerDay} new cards a day to see all ${overall.total} before then.`}
            </p>
          </div>
        </Panel>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Total cards" value={overall.total} />
        <Stat label="Studied" value={overall.studied} sub={`${pct(overall.studied, overall.total)}% of all`} />
        <Stat label="Mastered" value={overall.mastered} tone="good" sub="stability ≥ 21 days" />
        <Stat label="Due today" value={overall.dueToday} tone="accent" />
        <Stat label="Accuracy" value={overall.accuracy === null ? '–' : `${Math.round(overall.accuracy * 100)}%`} sub={`${overall.reviews} reviews`} />
        <Stat label="Streak" value={`${sk.current}d`} sub={`best ${sk.longest}d`} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel className="p-5 lg:col-span-2">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-sm font-semibold">Study history · last 30 days</h2>
            <span className="text-xs text-muted tabular-nums">{hist.reduce((n, d) => n + d.reviews, 0)} reviews</span>
          </div>
          <HistoryChart data={hist} />
        </Panel>
        <Panel className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Weakest topics</h2>
          {weak.length === 0 ? (
            <p className="text-sm text-muted">Review at least 4 cards in a topic to see how it is going.</p>
          ) : (
            <ul className="space-y-2.5">
              {weak.map((w) => (
                <li key={w.topic.id} className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm">{w.topic.name}</div>
                    <div className="truncate text-xs text-muted">{w.subject?.name} · {w.reviews} reviews</div>
                  </div>
                  <Chip tone={w.accuracy < 0.6 ? 'bad' : w.accuracy < 0.8 ? 'warn' : 'good'}>{Math.round(w.accuracy * 100)}%</Chip>
                  <Link to={sessionUrl({ topics: [w.topic.id], kind: 'practice', mode: 'typed', size: 15, newLimit: 0 })} className="text-xs font-medium text-accent hover:underline">Drill</Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel className="mt-4 overflow-hidden">
        <div className="border-b border-line px-5 py-3.5"><h2 className="text-sm font-semibold">Performance by subject</h2></div>
        {perSubject.length === 0 ? (
          <div className="p-5"><Empty title="No subjects yet" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="px-5 py-2 font-medium">Subject</th>
                  <th className="px-3 py-2 font-medium">Progress</th>
                  <th className="px-3 py-2 text-right font-medium">Cards</th>
                  <th className="px-3 py-2 text-right font-medium">Due</th>
                  <th className="px-3 py-2 text-right font-medium">Accuracy</th>
                  <th className="px-5 py-2" />
                </tr>
              </thead>
              <tbody>
                {perSubject.map(({ s, st }) => (
                  <tr key={s.id} className="border-t border-line hover:bg-surface2/60">
                    <td className="px-5 py-2.5">
                      <Link to={`/subject/${s.id}`} className="flex items-center gap-2.5 font-medium hover:text-accent">
                        <span className="h-2 w-2 rounded-full" style={{ background: subjectDot(s.order) }} />
                        {s.name}
                      </Link>
                    </td>
                    <td className="w-56 px-3 py-2.5">
                      <Progress value={st.mastered} max={st.total} secondary={st.studied} tone="good" />
                      <div className="mt-1 text-[11px] text-muted tabular-nums">{st.studied} studied · {st.mastered} mastered</div>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{st.total}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{st.dueToday || <span className="text-muted">–</span>}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{st.accuracy === null ? <span className="text-muted">–</span> : `${Math.round(st.accuracy * 100)}%`}</td>
                    <td className="px-5 py-2.5 text-right">
                      <Link to={sessionUrl({ subjects: [s.id], kind: 'scheduled', mode: 'typed', size: settings.sessionSize, newLimit: settings.newPerSession })} className="text-xs font-medium text-accent hover:underline">Study</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel className="mt-4 p-5">
        <div className="flex flex-wrap items-end gap-4">
          <Field label="Target date" className="w-48">
            <Input type="date" value={settings.targetDate} onChange={(e) => e.target.value && void saveSettings({ targetDate: e.target.value })} />
          </Field>
          <p className="max-w-md pb-2 text-xs text-muted">The target only drives the progress display. You can study and add content before or after it.</p>
        </div>
      </Panel>
    </div>
  )
}
