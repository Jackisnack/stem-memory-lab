import { Link, useParams } from 'react-router-dom'
import { Rich } from '../components/Rich'
import { Btn, Chip, Empty, Icon, PageHeader, Panel, Stat } from '../components/ui'
import { learning } from '../content/lessons'
import { useCatalog, useSettings } from '../hooks/useCatalog'
import { lessonUrl, useSetProgress } from '../hooks/useSetProgress'
import { PASS_MARK, STATUS_LABEL, passed, percent } from '../lib/learning'
import { sessionUrl } from '../lib/session'
import { STATUS_TONE } from './LearnedPage'

export default function SetPage() {
  const { id = '' } = useParams()
  const cat = useCatalog()
  const [settings] = useSettings()
  const progress = useSetProgress(cat)
  const set = learning.setById.get(id)
  if (!cat.ready) return <div className="skeleton h-64 rounded-xl" />
  if (!set) return <Empty title="Concept set not found"><Link className="text-accent" to="/learned">Back to Learned</Link></Empty>

  const p = progress.get(set.id)!
  const lessons = set.topicIds.flatMap((t) => learning.lessonsByTopic.get(t) ?? [])
  const next = lessons.find((l) => !cat.lessonsDone.has(l.id))
  const exams = cat.exams.filter((e) => e.setId === set.id).sort((a, b) => b.ts - a.ts)
  const subjects = [...new Set(set.topicIds.map((t) => cat.topicById.get(t)?.subjectId).filter((x): x is string => !!x))]
  const study = (topics: string[]) => sessionUrl({ subjects, topics, kind: 'scheduled', mode: 'typed', size: settings.sessionSize, newLimit: settings.newPerSession })

  return (
    <div className="anim-in">
      <Link to="/learned" className="text-sm text-muted hover:text-ink">← Learned</Link>
      <PageHeader
        title={set.name}
        subtitle={set.description}
        actions={
          <>
            {next && <Link to={lessonUrl(next.id, `/learned/${set.id}`)}><Btn variant="primary">{p.lessonsDone ? 'Next lesson' : 'Start lessons'}</Btn></Link>}
            <Link to={study(set.topicIds)}><Btn variant={next ? 'secondary' : 'primary'}>Practise cards</Btn></Link>
            <Link to={`/exam/${set.id}`}><Btn variant="soft">{p.learned ? 'Reevaluate' : 'Test out'}</Btn></Link>
          </>
        }
      />
      <div className="mb-3"><Chip tone={STATUS_TONE[p.status]}>{STATUS_LABEL[p.status]}</Chip></div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Lessons" value={`${p.lessonsDone}/${p.lessonsTotal}`} tone="accent" />
        <Stat label="Cards practised" value={`${p.studied}/${p.cards}`} />
        <Stat label="Mastered" value={p.mastered} tone="good" />
        <Stat label="Best exam" value={p.best === null ? '–' : `${p.best}%`} sub={`pass mark ${PASS_MARK * 100}%`} />
      </div>

      <div className="mt-6 space-y-4">
        {set.topicIds.map((tid) => {
          const topic = cat.topicById.get(tid)
          const mine = learning.lessonsByTopic.get(tid) ?? []
          const cards = cat.cardsByTopic.get(tid) ?? []
          const studied = cards.filter((c) => (cat.states.get(c.id)?.reps ?? 0) > 0).length
          return (
            <Panel key={tid} className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
                <div className="text-sm font-semibold">{topic?.name}</div>
                <div className="flex items-center gap-2 text-[11px] text-muted">
                  <span className="tabular-nums">{studied}/{cards.length} cards practised</span>
                  <Link to={study([tid])}><Btn size="sm" variant="ghost">Practise</Btn></Link>
                </div>
              </div>
              <ul className="divide-y divide-line">
                {mine.map((l) => {
                  const done = cat.lessonsDone.has(l.id)
                  const again = cat.lessonsRevisit.has(l.id)
                  return (
                    <li key={l.id}>
                      <Link to={lessonUrl(l.id, `/learned/${set.id}`)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-surface2">
                        <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[11px] ${done ? 'border-good bg-goodsoft text-good' : again ? 'border-warn bg-warnsoft text-warn' : 'border-line'}`} aria-label={done ? 'Completed' : again ? 'Needs another go' : 'Not completed'}>{done ? <Icon.Check /> : again ? '↻' : ''}</span>
                        <Rich as="span" text={l.title} className="min-w-0 flex-1 text-sm" />
                        {again && <span className="text-[11px] text-warn">needs another go</span>}
                        <Icon.Chevron className="text-muted" />
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </Panel>
          )
        })}
      </div>

      {exams.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Exam history</h2>
          <Panel className="divide-y divide-line">
            {exams.slice(0, 10).map((e) => (
              <div key={e.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
                <span className="tabular-nums text-muted">{e.day}</span>
                <span className={`font-semibold tabular-nums ${passed(e) ? 'text-good' : 'text-bad'}`}>{percent(e)}%</span>
                <span className="text-muted">{e.score}/{e.total} correct</span>
                <span className="text-xs text-muted">
                  {e.topics.filter((t) => t.score < t.total).map((t) => cat.topicById.get(t.topicId)?.name).join(', ') || 'no mistakes'}
                </span>
              </div>
            ))}
          </Panel>
        </section>
      )}
    </div>
  )
}
