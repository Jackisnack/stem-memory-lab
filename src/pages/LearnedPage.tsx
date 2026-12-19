import { Link } from 'react-router-dom'
import { CollapseHeading } from '../components/Collapse'
import { Btn, Chip, PageHeader, Panel, Progress, Stat } from '../components/ui'
import { learning } from '../content/lessons'
import { useCatalog } from '../hooks/useCatalog'
import { useCollapsed } from '../hooks/useCollapsed'
import { useSetProgress } from '../hooks/useSetProgress'
import { STATUS_LABEL, examStanding, percent, sectionExams, type SetProgress, type SetStatus } from '../lib/learning'
import type { ConceptSet } from '../lib/types'

export const STATUS_TONE: Record<SetStatus, 'neutral' | 'accent' | 'good' | 'warn'> = { new: 'neutral', learning: 'accent', learned: 'good', verified: 'good', review: 'warn' }

function SetCard({ set, p }: { set: ConceptSet; p: SetProgress }) {
  return (
    <Panel className="flex flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <Link to={`/learned/${set.id}`} className="min-w-0 text-base font-semibold hover:text-accent">{set.name}</Link>
        <Chip tone={STATUS_TONE[p.status]} className="shrink-0">{STATUS_LABEL[p.status]}</Chip>
      </div>
      <p className="mt-1 text-xs text-muted">{set.description}</p>
      <dl className="mt-3 space-y-2 text-[11px] text-muted">
        <div>
          <div className="mb-1 flex justify-between"><dt>Lessons</dt><dd className="tabular-nums">{p.lessonsDone}/{p.lessonsTotal}</dd></div>
          <Progress value={p.lessonsDone} max={p.lessonsTotal} />
        </div>
        <div>
          <div className="mb-1 flex justify-between"><dt>Cards practised · mastered</dt><dd className="tabular-nums">{p.studied}/{p.cards} · {p.mastered}</dd></div>
          <Progress value={p.mastered} max={p.cards} secondary={p.studied} tone="good" />
        </div>
      </dl>
      {p.last && <p className="mt-2 text-xs text-muted">Last exam {percent(p.last)}% on {p.last.day}{p.best !== null && p.best > percent(p.last) ? ` · best ${p.best}%` : ''}</p>}
      <div className="mt-auto flex flex-wrap gap-2 pt-3">
        <Link to={`/learned/${set.id}`}><Btn size="sm" variant={p.learned ? 'secondary' : 'soft'}>{p.status === 'new' ? 'Start' : p.learned ? 'Open' : 'Continue'}</Btn></Link>
        <Link to={`/exam/${set.id}`}><Btn size="sm" variant={p.status === 'review' || p.status === 'learned' ? 'primary' : 'ghost'}>{p.learned ? 'Reevaluate' : 'Test out'}</Btn></Link>
      </div>
    </Panel>
  )
}

/** Pass/fail chip for one exam's history. */
export function ExamChip({ standing }: { standing: ReturnType<typeof examStanding> }) {
  if (!standing.last) return <Chip>Not taken</Chip>
  return standing.status === 'passed' ? <Chip tone="good">Passed {percent(standing.last)}%</Chip> : <Chip tone="warn">Not passed · {percent(standing.last)}%</Chip>
}

export default function LearnedPage() {
  const cat = useCatalog()
  const progress = useSetProgress(cat)
  const fold = useCollapsed('learned')
  if (!cat.ready) return <div className="skeleton h-64 rounded-xl" />

  const sets = learning.sets
  const learned = sets.filter((s) => progress.get(s.id)!.learned)
  const active = sets.filter((s) => !progress.get(s.id)!.learned && progress.get(s.id)!.status === 'learning')
  const rest = sets.filter((s) => progress.get(s.id)!.status === 'new')
  const lessonsDone = learning.lessons.filter((l) => cat.lessonsDone.has(l.id)).length
  const verified = learned.filter((s) => progress.get(s.id)!.status === 'verified').length
  const areas = [...new Set(rest.map((s) => s.area))]
  const sections = sectionExams(cat.subjects, cat.topics)
  const sectionsPassed = sections.filter((e) => examStanding(e.id, cat.exams).status === 'passed').length

  const grid = (list: ConceptSet[]) => <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{list.map((s) => <SetCard key={s.id} set={s} p={progress.get(s.id)!} />)}</div>

  return (
    <div className="anim-in">
      <PageHeader title="Learned" subtitle="Mathematics, one concept set at a time: read the lessons, practise the cards, then reevaluate." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Sets learned" value={`${learned.length}/${sets.length}`} tone="good" />
        <Stat label="Exams passed" value={verified} />
        <Stat label="Lessons done" value={`${lessonsDone}/${learning.lessons.length}`} tone="accent" />
        <Stat label="Need review" value={learned.filter((s) => progress.get(s.id)!.status === 'review').length} />
      </div>

      <section className="mt-6" aria-label="Learned sets">
        <CollapseHeading title={`Learned (${learned.length})`} open={!fold.isClosed('learned')} onToggle={() => fold.toggle('learned')} />
        {fold.isClosed('learned') ? null : learned.length ? grid(learned) : (
          <Panel className="p-5 text-sm text-muted">Nothing here yet. A set moves here once you finish all of its lessons, or pass its exam if you already know it.</Panel>
        )}
      </section>

      {active.length > 0 && (
        <section className="mt-6">
          <CollapseHeading title={`In progress (${active.length})`} open={!fold.isClosed('active')} onToggle={() => fold.toggle('active')} />
          {!fold.isClosed('active') && grid(active)}
        </section>
      )}

      <section className="mt-6" aria-label="Section exams">
        <CollapseHeading title={`Section exams (${sectionsPassed}/${sections.length} passed)`} open={!fold.isClosed('sections')} onToggle={() => fold.toggle('sections')} />
        {!fold.isClosed('sections') && <p className="mb-2 text-xs text-muted">One exam for each section of a mathematics subject, with working and optional marking by Claude.</p>}
        {!fold.isClosed('sections') && <Panel className="divide-y divide-line overflow-hidden">
          {sections.map((e) => {
            const st = examStanding(e.id, cat.exams)
            return (
              <div key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2.5 text-sm">
                <div className="min-w-0 flex-1 basis-48">
                  <div className="font-medium">{e.name}</div>
                  <div className="text-xs text-muted">{e.area} · {e.topicIds.length} topics</div>
                </div>
                <ExamChip standing={st} />
                <Link to={`/exam/${e.id}`}><Btn size="sm" variant={st.status === 'passed' ? 'ghost' : 'soft'}>{st.status === 'none' ? 'Take exam' : 'Retake'}</Btn></Link>
              </div>
            )
          })}
        </Panel>}
      </section>

      {areas.map((area) => (
        <section className="mt-6" key={area}>
          <CollapseHeading title={`Not started · ${area}`} open={!fold.isClosed(`rest:${area}`)} onToggle={() => fold.toggle(`rest:${area}`)} />
          {!fold.isClosed(`rest:${area}`) && grid(rest.filter((s) => s.area === area))}
        </section>
      ))}
    </div>
  )
}
