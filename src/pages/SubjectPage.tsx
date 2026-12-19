import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CardEditor } from '../components/CardEditor'
import { Btn, Chip, Empty, Icon, Modal, PageHeader, Panel, Progress, Stat } from '../components/ui'
import { useCatalog, useSettings } from '../hooks/useCatalog'
import { useCollapsed } from '../hooks/useCollapsed'
import { learning } from '../content/lessons'
import { lessonUrl } from '../hooks/useSetProgress'
import { useToast } from '../hooks/useToast'
import { db } from '../lib/db'
import { examStanding, sectionExamId } from '../lib/learning'
import { ExamChip } from './LearnedPage'
import { resetSubjectProgress, resetTopicProgress } from '../lib/review'
import { sessionUrl } from '../lib/session'
import { groupStats } from '../lib/stats'
import { cardsToCsv } from '../lib/io'
import { downloadText, stamp } from '../lib/download'
import { useWorksheetManifest, worksheetUrl } from '../lib/worksheets'

export default function SubjectPage() {
  const { id = '' } = useParams()
  const cat = useCatalog()
  const [settings] = useSettings()
  const toast = useToast()
  const { manifest } = useWorksheetManifest()
  const [editorOpen, setEditorOpen] = useState(false)
  const fold = useCollapsed(`subject:${id}`)
  const [confirm, setConfirm] = useState<null | { kind: 'subject' } | { kind: 'topic'; id: string; name: string }>(null)
  const subject = cat.subjectById.get(id)
  const topics = cat.topicsBySubject.get(id) ?? []
  const cards = cat.cardsBySubject.get(id) ?? []

  const stats = useMemo(() => groupStats(cards, cat.states, cat.logs), [cards, cat.states, cat.logs])
  const sections = useMemo(() => {
    const out: Array<{ name: string; topics: typeof topics }> = []
    for (const t of topics) {
      const name = t.section ?? ''
      let g = out.find((x) => x.name === name)
      if (!g) out.push((g = { name, topics: [] }))
      g.topics.push(t)
    }
    return out
  }, [topics])

  if (!cat.ready) return <div className="skeleton h-64 rounded-xl" />
  if (!subject) return <Empty title="Subject not found"><Link className="text-accent" to="/">Back to dashboard</Link></Empty>

  const ws = manifest?.subjects[id]
  const doReset = async () => {
    if (!confirm) return
    if (confirm.kind === 'subject') await resetSubjectProgress(db, id)
    else await resetTopicProgress(db, confirm.id)
    setConfirm(null)
    toast('Progress reset – cards were kept', 'good')
  }

  return (
    <div className="anim-in">
      <PageHeader
        title={subject.name}
        subtitle={subject.description ?? subject.group}
        actions={
          <>
            <Link to={sessionUrl({ subjects: [id], kind: 'scheduled', mode: 'typed', size: settings.sessionSize, newLimit: settings.newPerSession })}><Btn variant="primary">Study</Btn></Link>
            <Link to={sessionUrl({ subjects: [id], kind: 'practice', mode: 'choice', size: 20, newLimit: 0 })}><Btn>Quiz</Btn></Link>
            <Btn onClick={() => setEditorOpen(true)}>+ Card</Btn>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Cards" value={stats.total} />
        <Stat label="Studied" value={stats.studied} />
        <Stat label="Mastered" value={stats.mastered} tone="good" />
        <Stat label="Due today" value={stats.dueToday} tone="accent" />
        <Stat label="Accuracy" value={stats.accuracy === null ? '–' : `${Math.round(stats.accuracy * 100)}%`} />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <Link className="text-accent hover:underline" to={`/cards?subject=${id}`}>View all {stats.total} cards</Link>
        {ws?.pack && <a className="text-accent hover:underline" href={worksheetUrl(ws.pack.file)} target="_blank" rel="noreferrer">Mixed-review worksheet (PDF)</a>}
        {ws?.pack && <a className="text-muted hover:underline" href={worksheetUrl(ws.pack.key)} target="_blank" rel="noreferrer">answer key</a>}
        <button className="text-muted hover:text-ink hover:underline" onClick={() => downloadText(`${id}-cards-${stamp()}.csv`, cardsToCsv(cards, cat.subjects, cat.topics), 'text/csv')}>Export CSV</button>
        <button className="text-muted hover:text-bad hover:underline" onClick={() => setConfirm({ kind: 'subject' })}>Reset progress…</button>
      </div>

      {sections.length > 1 && sections[0].name && (
        <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">Sections</span>
          <button className="text-accent hover:underline" onClick={() => fold.setAll(sections.map((s) => s.name), false)}>Expand all</button>
          <button className="text-accent hover:underline" onClick={() => fold.setAll(sections.map((s) => s.name), true)}>Collapse all</button>
        </div>
      )}

      <div className="mt-3 space-y-4">
        {sections.map((sec) => {
          const closed = !!sec.name && fold.isClosed(sec.name)
          const secCards = sec.topics.flatMap((t) => cat.cardsByTopic.get(t.id) ?? [])
          const secStats = groupStats(secCards, cat.states, [])
          const secLessons = sec.topics.flatMap((t) => learning.lessonsByTopic.get(t.id) ?? [])
          const lessonsDone = secLessons.filter((l) => cat.lessonsDone.has(l.id)).length
          const panelId = `sec-${sec.name.replace(/\W+/g, '-')}`
          return (
            <section key={sec.name || 'all'}>
              {sec.name && (
                <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-surface px-3 py-2 ${closed ? 'border-line' : 'border-accent/30'}`}>
                  <button
                    type="button"
                    onClick={() => fold.toggle(sec.name)}
                    aria-expanded={!closed}
                    aria-controls={panelId}
                    className="group flex min-w-0 flex-1 basis-56 items-center gap-2.5 rounded-md py-1 text-left"
                  >
                    <Icon.Chevron className={`shrink-0 text-muted transition-transform ${closed ? '' : 'rotate-90'}`} />
                    <span className="min-w-0">
                      <h2 className="truncate text-sm font-semibold group-hover:text-accent">{sec.name}</h2>
                      <span className="block text-[11px] tabular-nums text-muted">{sec.topics.length} topics · {secStats.studied}/{secStats.total} cards studied{secLessons.length > 0 ? ` · ${lessonsDone}/${secLessons.length} lessons` : ''}</span>
                    </span>
                  </button>
                  <div className="hidden w-24 sm:block"><Progress value={secStats.mastered} max={secStats.total} secondary={secStats.studied} tone="good" /></div>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1 whitespace-nowrap">
                    {subject.group === 'Mathematics' && (
                      <>
                        <ExamChip standing={examStanding(sectionExamId(id, sec.name), cat.exams)} />
                        <Link to={`/exam/${sectionExamId(id, sec.name)}`} className="text-xs font-medium text-accent hover:underline">Section exam →</Link>
                      </>
                    )}
                    {sections.length > 1 && <button className="text-xs text-muted hover:text-ink hover:underline" onClick={() => fold.only(sec.name, sections.map((s) => s.name))}>Show only this</button>}
                  </span>
                </div>
              )}
              {!closed && (
                <Panel id={panelId} className={`divide-y divide-line overflow-hidden ${sec.name ? 'mt-2' : ''}`}>
                  {sec.topics.map((t) => {
                    const tc = cat.cardsByTopic.get(t.id) ?? []
                    const st = groupStats(tc, cat.states, [])
                    const entry = ws?.topics[t.id]
                    const tl = learning.lessonsByTopic.get(t.id) ?? []
                    const tlDone = tl.filter((l) => cat.lessonsDone.has(l.id)).length
                    const tlNext = tl.find((l) => !cat.lessonsDone.has(l.id)) ?? tl[0]
                    const needsAnother = tl.some((l) => cat.lessonsRevisit.has(l.id))
                    return (
                      <div key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 hover:bg-surface2/50">
                        <div className="min-w-0 flex-1 basis-56">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-medium">{t.name}</span>
                            {!t.builtin && <Chip tone="accent">custom</Chip>}
                            {st.dueToday > 0 && <Chip tone="accent">{st.dueToday} due</Chip>}
                          </div>
                          <div className="mt-1.5 flex items-center gap-3">
                            <Progress value={st.mastered} max={st.total} secondary={st.studied} tone="good" className="max-w-48" />
                            <span className="text-[11px] tabular-nums text-muted">{st.studied}/{st.total} studied</span>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          {tl.length > 0 && (
                            <Link to={lessonUrl(tlNext.id, `/subject/${id}`)}>
                              <Btn size="sm" variant="ghost">{tlDone === tl.length ? 'Lessons ✓' : needsAnother ? 'Lessons ↻' : `Lessons ${tlDone}/${tl.length}`}</Btn>
                            </Link>
                          )}
                          <Link to={sessionUrl({ subjects: [id], topics: [t.id], kind: 'scheduled', mode: 'typed', size: settings.sessionSize, newLimit: settings.newPerSession })}><Btn size="sm" variant="soft" disabled={st.total === 0}>Study</Btn></Link>
                          <Link to={`/cards?subject=${id}&topic=${t.id}`}><Btn size="sm" variant="ghost">Cards ({st.total})</Btn></Link>
                          {entry && <a href={worksheetUrl(entry.file)} target="_blank" rel="noreferrer"><Btn size="sm" variant="ghost">Worksheet</Btn></a>}
                          <Btn size="sm" variant="ghost" className="hover:!text-bad" onClick={() => setConfirm({ kind: 'topic', id: t.id, name: t.name })} title="Reset progress for this topic">Reset</Btn>
                        </div>
                      </div>
                    )
                  })}
                </Panel>
              )}
            </section>
          )
        })}
      </div>

      <CardEditor open={editorOpen} onClose={() => setEditorOpen(false)} defaults={{ subjectId: id }} />
      <Modal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title="Reset progress?"
        footer={<><Btn onClick={() => setConfirm(null)}>Cancel</Btn><Btn variant="danger" onClick={() => void doReset()}>Reset progress</Btn></>}
      >
        <p className="text-sm">
          This clears the review schedule and review history for <b>{confirm?.kind === 'topic' ? confirm.name : subject.name}</b>. All cards stay exactly as they are. This cannot be undone.
        </p>
      </Modal>
    </div>
  )
}
