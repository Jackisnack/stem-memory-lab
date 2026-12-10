import { Link } from 'react-router-dom'
import { Btn, Chip, PageHeader, Panel, Progress, Stat } from '../components/ui'
import { learning } from '../content/lessons'
import { useCatalog } from '../hooks/useCatalog'
import { useSetProgress } from '../hooks/useSetProgress'
import { STATUS_LABEL, percent, type SetProgress, type SetStatus } from '../lib/learning'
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

export default function LearnedPage() {
  const cat = useCatalog()
  const progress = useSetProgress(cat)
  if (!cat.ready) return <div className="skeleton h-64 rounded-xl" />

  const sets = learning.sets
  const learned = sets.filter((s) => progress.get(s.id)!.learned)
  const active = sets.filter((s) => !progress.get(s.id)!.learned && progress.get(s.id)!.status === 'learning')
  const rest = sets.filter((s) => progress.get(s.id)!.status === 'new')
  const lessonsDone = learning.lessons.filter((l) => cat.lessonsDone.has(l.id)).length
  const verified = learned.filter((s) => progress.get(s.id)!.status === 'verified').length
  const areas = [...new Set(rest.map((s) => s.area))]

  const grid = (list: ConceptSet[]) => <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{list.map((s) => <SetCard key={s.id} set={s} p={progress.get(s.id)!} />)}</div>
  const heading = 'mb-2 text-xs font-semibold uppercase tracking-wider text-muted'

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
        <h2 className={heading}>Learned ({learned.length})</h2>
        {learned.length ? grid(learned) : (
          <Panel className="p-5 text-sm text-muted">Nothing here yet. A set moves here once you finish all of its lessons, or pass its exam if you already know it.</Panel>
        )}
      </section>

      {active.length > 0 && (
        <section className="mt-6">
          <h2 className={heading}>In progress ({active.length})</h2>
          {grid(active)}
        </section>
      )}

      {areas.map((area) => (
        <section className="mt-6" key={area}>
          <h2 className={heading}>Not started · {area}</h2>
          {grid(rest.filter((s) => s.area === area))}
        </section>
      ))}
    </div>
  )
}
