import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { LessonView } from '../components/LessonView'
import { Empty } from '../components/ui'
import { learning } from '../content/lessons'
import { useCatalog } from '../hooks/useCatalog'
import { lessonUrl } from '../hooks/useSetProgress'
import { useToast } from '../hooks/useToast'
import { db } from '../lib/db'
import { completeLesson } from '../lib/learning'

export default function LessonPage() {
  const [sp] = useSearchParams()
  const cat = useCatalog()
  const nav = useNavigate()
  const toast = useToast()
  const lesson = learning.lessonById.get(sp.get('id') ?? '')
  if (!lesson) return <Empty title="Lesson not found"><Link className="text-accent" to="/learned">Back to Learned</Link></Empty>
  if (!cat.ready) return <div className="skeleton h-64 rounded-xl" />

  const set = learning.setByTopic.get(lesson.topicId)
  const all = set ? set.topicIds.flatMap((t) => learning.lessonsByTopic.get(t) ?? []) : [lesson]
  const at = all.findIndex((l) => l.id === lesson.id)
  // the next unfinished lesson, looking forward first and then wrapping round
  const next = [...all.slice(at + 1), ...all.slice(0, at)].find((l) => !cat.lessonsDone.has(l.id))

  const done = async (tryCorrect: boolean) => {
    await completeLesson(db, lesson, tryCorrect)
    if (next) nav(lessonUrl(next.id))
    else {
      if (set) toast(`All lessons in ${set.name} done – it is now in Learned`, 'good')
      nav(set ? `/learned/${set.id}` : '/learned')
    }
  }

  return (
    <div className="anim-in mx-auto max-w-2xl">
      <div className="mb-4 flex items-center justify-between gap-3 text-sm text-muted">
        <Link to={set ? `/learned/${set.id}` : '/learned'} className="hover:text-ink">← {set?.name ?? 'Learned'}</Link>
        <span className="tabular-nums">Lesson {at + 1} of {all.length}</span>
      </div>
      <LessonView key={lesson.id} lesson={lesson} done={cat.lessonsDone.has(lesson.id)} doneLabel={next ? 'Got it – next lesson' : 'Got it – finish'} onDone={(ok) => void done(ok)} />
    </div>
  )
}
