import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnswerBlock, CardMeta } from '../components/CardFace'
import { CardEditor } from '../components/CardEditor'
import { Rich } from '../components/Rich'
import { Btn, Chip, Empty, Icon, Input, Modal, PageHeader, Panel, Select } from '../components/ui'
import { useCatalog } from '../hooks/useCatalog'
import { useToast } from '../hooks/useToast'
import { db } from '../lib/db'
import { isDue, isMastered, isStudied } from '../lib/stats'
import { DIFFICULTY_LABEL, QTYPE_LABEL, type Card, type Difficulty, type QType } from '../lib/types'

const PAGE = 40

function plain(s: string) {
  return s.replace(/\$/g, '').replace(/\\[a-zA-Z]+/g, ' ').toLowerCase()
}

export default function CardsPage() {
  const cat = useCatalog()
  const toast = useToast()
  const [sp, setSp] = useSearchParams()
  const [q, setQ] = useState(sp.get('q') ?? '')
  const subject = sp.get('subject') ?? ''
  const topic = sp.get('topic') ?? ''
  const diff = sp.get('diff') ?? ''
  const type = sp.get('type') ?? ''
  const status = sp.get('status') ?? ''
  const starred = sp.get('star') === '1'
  const [limit, setLimit] = useState(PAGE)
  const [open, setOpen] = useState<string | null>(null)
  const [editing, setEditing] = useState<Card | null | undefined>(undefined)
  const [confirmDel, setConfirmDel] = useState<Card | null>(null)

  const setParam = (k: string, v: string) => {
    const n = new URLSearchParams(sp)
    if (v) n.set(k, v)
    else n.delete(k)
    if (k === 'subject') n.delete('topic')
    setSp(n, { replace: true })
    setLimit(PAGE)
  }
  // debounce search into the URL
  useEffect(() => {
    const t = setTimeout(() => {
      const n = new URLSearchParams(sp)
      if (q) n.set('q', q)
      else n.delete('q')
      if (n.toString() !== sp.toString()) setSp(n, { replace: true })
      setLimit(PAGE)
    }, 200)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])

  const filtered = useMemo(() => {
    const needle = plain(q.trim())
    const now = Date.now()
    return cat.cards.filter((c) => {
      if (subject && c.subjectId !== subject) return false
      if (topic && c.topicId !== topic) return false
      if (diff && String(c.difficulty) !== diff) return false
      if (type && c.type !== type) return false
      if (starred && !c.important) return false
      const st = cat.states.get(c.id)
      if (status === 'new' && isStudied(st)) return false
      if (status === 'learned' && !isStudied(st)) return false
      if (status === 'due' && !isDue(st, now)) return false
      if (status === 'mastered' && !isMastered(st)) return false
      if (status === 'custom' && c.builtin) return false
      if (status === 'edited' && !c.userEdited) return false
      if (needle) {
        const hay = plain(`${c.question} ${c.answer} ${c.explanation} ${c.accept.join(' ')} ${c.formula ?? ''} ${cat.topicById.get(c.topicId)?.name ?? ''}`)
        if (!needle.split(/\s+/).every((w) => hay.includes(w))) return false
      }
      return true
    })
  }, [cat.cards, cat.states, cat.topicById, q, subject, topic, diff, type, status, starred])

  const topicOptions = subject ? (cat.topicsBySubject.get(subject) ?? []) : []
  const shown = filtered.slice(0, limit)

  const remove = async (c: Card) => {
    if (c.builtin) await db.cards.update(c.id, { deleted: true })
    else {
      await db.cards.delete(c.id)
      await db.states.delete(c.id)
    }
    setConfirmDel(null)
    toast(c.builtin ? 'Built-in card hidden (restore it from Library)' : 'Card deleted')
  }

  return (
    <div className="anim-in">
      <PageHeader
        title="Cards"
        subtitle={`${filtered.length} of ${cat.cards.length} cards`}
        actions={<Btn variant="primary" onClick={() => setEditing(null)}>+ New card</Btn>}
      />
      <Panel className="mb-4 p-4">
        <div className="grid gap-3 md:grid-cols-6">
          <div className="md:col-span-2">
            <Input placeholder="Search questions, answers, topics…  ( / )" value={q} onChange={(e) => setQ(e.target.value)} id="card-search" />
          </div>
          <Select value={subject} onChange={(e) => setParam('subject', e.target.value)} aria-label="Subject">
            <option value="">All subjects</option>
            {cat.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
          <Select value={topic} onChange={(e) => setParam('topic', e.target.value)} disabled={!subject} aria-label="Topic">
            <option value="">All topics</option>
            {topicOptions.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
          <Select value={diff} onChange={(e) => setParam('diff', e.target.value)} aria-label="Difficulty">
            <option value="">Any difficulty</option>
            {([1, 2, 3] as Difficulty[]).map((d) => <option key={d} value={d}>{DIFFICULTY_LABEL[d]}</option>)}
          </Select>
          <Select value={type} onChange={(e) => setParam('type', e.target.value)} aria-label="Type">
            <option value="">Any type</option>
            {(Object.keys(QTYPE_LABEL) as QType[]).map((t) => <option key={t} value={t}>{QTYPE_LABEL[t]}</option>)}
          </Select>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Select value={status} onChange={(e) => setParam('status', e.target.value)} className="!w-44" aria-label="Status">
            <option value="">Any status</option>
            <option value="new">New (never studied)</option>
            <option value="learned">Studied</option>
            <option value="due">Due now</option>
            <option value="mastered">Mastered</option>
            <option value="custom">My cards</option>
            <option value="edited">Edited built-ins</option>
          </Select>
          <button onClick={() => setParam('star', starred ? '' : '1')} aria-pressed={starred} className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm ${starred ? 'border-warn/50 bg-warnsoft text-warn' : 'border-line hover:bg-surface2'}`}><Icon.Star filled={starred} /> Important</button>
          {(subject || topic || diff || type || status || starred || q) && (
            <button className="text-xs text-accent hover:underline" onClick={() => { setQ(''); setSp({}, { replace: true }) }}>Clear filters</button>
          )}
        </div>
      </Panel>

      {filtered.length === 0 ? (
        <Empty title="No cards match">Try different filters, or create a card with the button above.</Empty>
      ) : (
        <ul className="space-y-2">
          {shown.map((c) => {
            const isOpen = open === c.id
            const st = cat.states.get(c.id)
            return (
              <li key={c.id}>
                <Panel className={`transition ${isOpen ? 'border-accent/40' : 'hover:border-accent/30'}`}>
                  <div className="flex items-start gap-3 p-4">
                    <button className="min-w-0 flex-1 text-left" onClick={() => setOpen(isOpen ? null : c.id)} aria-expanded={isOpen}>
                      <Rich text={c.question} className="text-[15px]" />
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Chip tone="accent">{cat.subjectById.get(c.subjectId)?.name}</Chip>
                        <Chip>{cat.topicById.get(c.topicId)?.name}</Chip>
                        <Chip tone={c.difficulty === 1 ? 'good' : c.difficulty === 2 ? 'warn' : 'bad'}>{DIFFICULTY_LABEL[c.difficulty]}</Chip>
                        <Chip>{QTYPE_LABEL[c.type]}</Chip>
                        {!c.builtin && <Chip tone="accent">custom</Chip>}
                        {c.userEdited && <Chip tone="warn">edited</Chip>}
                        {isMastered(st) ? <Chip tone="good">mastered</Chip> : isStudied(st) ? <Chip>{isDue(st) ? 'due' : 'learning'}</Chip> : <Chip>new</Chip>}
                      </div>
                    </button>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button onClick={() => void db.cards.update(c.id, { important: !c.important })} className={`rounded-md p-1.5 hover:bg-surface2 ${c.important ? 'text-warn' : 'text-muted'}`} aria-label={c.important ? 'Remove important mark' : 'Mark important'}><Icon.Star filled={c.important} /></button>
                      <Btn size="sm" variant="ghost" onClick={() => setEditing(c)}>Edit</Btn>
                      <Btn size="sm" variant="ghost" className="hover:!text-bad" onClick={() => setConfirmDel(c)}>Delete</Btn>
                    </div>
                  </div>
                  {isOpen && (
                    <div className="anim-in border-t border-line bg-surface2/40 p-4">
                      <CardMeta card={c} />
                      <div className="mt-3"><AnswerBlock card={c} compact /></div>
                      {c.hint && <div className="mt-3 text-sm text-muted">Hint: <Rich as="span" text={c.hint} /></div>}
                    </div>
                  )}
                </Panel>
              </li>
            )
          })}
        </ul>
      )}
      {filtered.length > limit && (
        <div className="mt-4 text-center"><Btn onClick={() => setLimit((l) => l + PAGE * 2)}>Show more ({filtered.length - limit} left)</Btn></div>
      )}

      <CardEditor open={editing !== undefined} card={editing ?? null} onClose={() => setEditing(undefined)} defaults={{ subjectId: subject || undefined, topicId: topic || undefined }} />
      <Modal
        open={!!confirmDel}
        onClose={() => setConfirmDel(null)}
        title="Delete card?"
        footer={<><Btn onClick={() => setConfirmDel(null)}>Cancel</Btn><Btn variant="danger" onClick={() => confirmDel && void remove(confirmDel)}>Delete</Btn></>}
      >
        {confirmDel && (
          <div className="space-y-3 text-sm">
            <Rich text={confirmDel.question} />
            <p className="text-muted">{confirmDel.builtin ? 'This is a built-in card. It will be hidden (your progress is kept) and can be restored from the Library page.' : 'This permanently deletes the card and its study history.'}</p>
          </div>
        )}
      </Modal>
    </div>
  )
}
