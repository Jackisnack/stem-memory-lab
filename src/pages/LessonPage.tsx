import { Link, useSearchParams } from 'react-router-dom'
import { LessonView } from '../components/LessonView'
import { Rich } from '../components/Rich'
import { Btn, Chip, Empty, Icon, Panel } from '../components/ui'
import { learning } from '../content/lessons'
import { useCatalog, useSettings, type Catalog } from '../hooks/useCatalog'
import { lessonUrl } from '../hooks/useSetProgress'
import { useToast } from '../hooks/useToast'
import { db } from '../lib/db'
import { completeLesson, type LessonOutcome } from '../lib/learning'
import { sessionUrl } from '../lib/session'

/** Where a lesson was opened from: only in-app paths are accepted. */
export function safeFrom(raw: string | null, fallback: string): string {
  return raw && /^\/(?!\/)/.test(raw) ? raw : fallback
}

/** A human name for a page the learner came from, for the "Back to …" button. */
export function originLabel(path: string, cat: Catalog): string {
  const subject = /^\/subject\/([^/?#]+)/.exec(path)
  if (subject) return cat.subjectById.get(decodeURIComponent(subject[1]))?.name ?? 'the subject'
  const set = /^\/learned\/([^/?#]+)/.exec(path)
  if (set) return learning.setById.get(decodeURIComponent(set[1]))?.name ?? 'the concept set'
  if (path.startsWith('/learned')) return 'Learned'
  if (path.startsWith('/exam')) return 'the exam'
  return 'where you were'
}

export default function LessonPage() {
  const [sp] = useSearchParams()
  const cat = useCatalog()
  const [settings] = useSettings()
  const toast = useToast()
  const lesson = learning.lessonById.get(sp.get('id') ?? '')
  if (!lesson) return <Empty title="Lesson not found"><Link className="text-accent" to="/learned">Back to Learned</Link></Empty>
  if (!cat.ready) return <div className="skeleton h-64 rounded-xl" />

  const topic = cat.topicById.get(lesson.topicId)
  const subject = cat.subjectById.get(lesson.subjectId)
  const siblings = learning.lessonsByTopic.get(lesson.topicId) ?? [lesson]
  const at = siblings.findIndex((l) => l.id === lesson.id)
  const from = safeFrom(sp.get('from'), `/subject/${lesson.subjectId}`)
  const back = originLabel(from, cat)
  const next = siblings.slice(at + 1).find((l) => !cat.lessonsDone.has(l.id)) ?? siblings.find((l, i) => i !== at && !cat.lessonsDone.has(l.id))
  const set = learning.setByTopic.get(lesson.topicId)
  const study = sessionUrl({ subjects: [lesson.subjectId], topics: [lesson.topicId], kind: 'scheduled', mode: 'typed', size: settings.sessionSize, newLimit: settings.newPerSession })

  const complete = async (o: LessonOutcome) => {
    await completeLesson(db, lesson, o)
    if (set && o.revealed === 0) {
      const mine = set.topicIds.flatMap((t) => learning.lessonsByTopic.get(t) ?? [])
      if (mine.every((l) => l.id === lesson.id || cat.lessonsDone.has(l.id))) toast(`All lessons in ${set.name} done – it is now in Learned`, 'good')
    }
  }

  const finish = (o: LessonOutcome) => (
    <div className={`w-full rounded-2xl border p-5 ${o.total > 0 && o.revealed > 0 ? 'border-warn/40 bg-warnsoft/60' : 'border-good/40 bg-goodsoft/60'}`}>
      <div className={`flex items-center gap-2 text-base font-semibold ${o.total > 0 && o.revealed > 0 ? 'text-warn' : 'text-good'}`}><Icon.Check /> {o.total > 0 && o.revealed > 0 ? 'Lesson finished – worth another go' : 'Lesson complete'}</div>
      <p className="mt-1 text-sm text-ink/80">
        {o.total > 0 && o.revealed > 0
          ? <>You looked at {o.revealed} solution{o.revealed === 1 ? '' : 's'}. It stays in your list as "needs another go" until you get through the practice without peeking.</>
          : <>Next, practise the flashcards for <b>{topic?.name}</b> so it sticks.</>}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Link to={study}><Btn variant="primary" size="lg">Study {topic?.name} cards</Btn></Link>
        <Link to={from}><Btn size="lg">Back to {back}</Btn></Link>
      </div>
      {next && <Link to={lessonUrl(next.id, from)} className="mt-3 inline-block text-sm text-accent hover:underline">Next lesson in this topic: <Rich as="span" text={next.title} /> →</Link>}
    </div>
  )

  return (
    <div className="anim-in mx-auto max-w-2xl">
      <Link to={from} className="text-sm text-muted hover:text-ink">← {back}</Link>

      <Panel className="mb-5 mt-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <div className="min-w-0 text-xs text-muted">
            {subject?.name}{topic?.section ? ` › ${topic.section}` : ''}
          </div>
          <Chip tone="accent">Lesson {at + 1} of {siblings.length}</Chip>
        </div>
        <div className="mt-0.5 text-base font-semibold">{topic?.name}</div>
        {siblings.length > 1 && (
          <ol className="mt-3 space-y-1">
            {siblings.map((l, i) => {
              const state = l.id === lesson.id ? 'current' : cat.lessonsDone.has(l.id) ? 'done' : cat.lessonsRevisit.has(l.id) ? 'revisit' : 'todo'
              return (
                <li key={l.id}>
                  <Link to={lessonUrl(l.id, from)} aria-current={state === 'current' ? 'page' : undefined} className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm ${state === 'current' ? 'bg-accentsoft font-semibold text-accent' : 'hover:bg-surface2'}`}>
                    <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[11px] ${state === 'done' ? 'border-good bg-goodsoft text-good' : state === 'revisit' ? 'border-warn bg-warnsoft text-warn' : state === 'current' ? 'border-accent text-accent' : 'border-line text-muted'}`}>
                      {state === 'done' ? <Icon.Check className="h-3 w-3" /> : state === 'revisit' ? '↻' : i + 1}
                    </span>
                    <Rich as="span" text={l.title} className="min-w-0 flex-1" />
                    {state === 'revisit' && <span className="text-[11px] text-warn">needs another go</span>}
                  </Link>
                </li>
              )
            })}
          </ol>
        )}
      </Panel>

      <LessonView key={lesson.id} lesson={lesson} done={cat.lessonsDone.has(lesson.id)} onComplete={(o) => void complete(o)} renderFinish={finish} />
    </div>
  )
}
