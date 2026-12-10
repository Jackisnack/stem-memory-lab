import { useEffect, useMemo, useState } from 'react'
import { useCatalog } from '../hooks/useCatalog'
import { useToast } from '../hooks/useToast'
import { checkAnswer } from '../lib/checker'
import { db } from '../lib/db'
import { parseNumeric } from '../lib/checker'
import { DIFFICULTY_LABEL, QTYPE_LABEL, type Card, type CheckMode, type CheckSpec, type Difficulty, type QType } from '../lib/types'
import { shortHash, slugify, uid } from '../lib/util'
import { Btn, Field, Input, Modal, Select, Textarea, Toggle } from './ui'
import { Rich } from './Rich'

const MODES: Array<[CheckMode, string, string]> = [
  ['text', 'Text', 'Exact phrase or word (formatting-insensitive, small typos allowed)'],
  ['kw', 'Keywords', 'Correct if the answer contains every keyword group'],
  ['num', 'Number', 'Numeric value with tolerance and optional unit'],
  ['expr', 'Expression', 'Algebraic expression / equation – any equivalent form'],
  ['list', 'List', 'Several values in any order (e.g. roots)'],
  ['tuple', 'Vector / tuple', 'Ordered components, e.g. (1, 2, 3)'],
  ['mat', 'Matrix', 'Rows separated by ;'],
]

interface Props {
  open: boolean
  onClose: () => void
  card?: Card | null
  defaults?: { subjectId?: string; topicId?: string }
}

export function CardEditor({ open, onClose, card, defaults }: Props) {
  const cat = useCatalog()
  const toast = useToast()
  const [subjectId, setSubjectId] = useState('')
  const [topicId, setTopicId] = useState('')
  const [newTopic, setNewTopic] = useState('')
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [accept, setAccept] = useState('')
  const [explanation, setExplanation] = useState('')
  const [hint, setHint] = useState('')
  const [formula, setFormula] = useState('')
  const [units, setUnits] = useState('')
  const [wrong, setWrong] = useState('')
  const [difficulty, setDifficulty] = useState<Difficulty>(1)
  const [type, setType] = useState<QType>('memorization')
  const [important, setImportant] = useState(false)
  const [mode, setMode] = useState<CheckMode>('text')
  const [value, setValue] = useState('')
  const [tol, setTol] = useState('')
  const [unitReq, setUnitReq] = useState(false)
  const [simplified, setSimplified] = useState(false)
  const [expected, setExpected] = useState('')
  const [keywords, setKeywords] = useState('')
  const [testInput, setTestInput] = useState('')

  useEffect(() => {
    if (!open) return
    const c = card
    setSubjectId(c?.subjectId ?? defaults?.subjectId ?? cat.subjects[0]?.id ?? '')
    setTopicId(c?.topicId ?? defaults?.topicId ?? '')
    setNewTopic('')
    setQuestion(c?.question ?? '')
    setAnswer(c?.answer ?? '')
    setAccept((c?.accept ?? []).join('\n'))
    setExplanation(c?.explanation ?? '')
    setHint(c?.hint ?? '')
    setFormula(c?.formula ?? '')
    setUnits(c?.check.unit ?? c?.units ?? '')
    setWrong((c?.choices ?? []).join('\n'))
    setDifficulty(c?.difficulty ?? 1)
    setType(c?.type ?? 'memorization')
    setImportant(c?.important ?? false)
    setMode(c?.check.mode ?? 'text')
    setValue(c?.check.value !== undefined ? String(c.check.value) : '')
    setTol(c?.check.tol !== undefined ? String(+(c.check.tol * 100).toPrecision(4)) : '')
    setUnitReq(!!c?.check.unitRequired)
    setSimplified(!!c?.check.simplified)
    setExpected(c?.check.expected ?? '')
    setKeywords((c?.check.keywords ?? []).map((g) => g.join(' | ')).join('\n'))
    setTestInput('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, card])

  const topics = cat.topicsBySubject.get(subjectId) ?? []
  useEffect(() => {
    if (!open || newTopic) return
    if (topics.length && !topics.some((t) => t.id === topicId)) setTopicId(topics[0].id)
  }, [open, subjectId, topics, topicId, newTopic])

  const draft = useMemo<CheckSpec>(() => {
    const spec: CheckSpec = { mode }
    if (mode === 'num') {
      const v = value.trim() ? parseNumeric(value) : parseNumeric(answer.replace(/\$/g, ''))
      if (v) spec.value = v.value
      if (tol.trim()) spec.tol = parseFloat(tol.replace(',', '.')) / 100
      if (units.trim()) spec.unit = units.trim()
      else if (v?.unitText) spec.unit = v.unitText
      if (unitReq) spec.unitRequired = true
      if (simplified) spec.simplified = true
    }
    if (['expr', 'list', 'tuple', 'mat'].includes(mode) && expected.trim()) spec.expected = expected.trim()
    if (mode === 'kw') spec.keywords = keywords.split('\n').map((l) => l.split('|').map((w) => w.trim()).filter(Boolean)).filter((g) => g.length)
    return spec
  }, [mode, value, tol, units, unitReq, simplified, expected, keywords, answer])

  const testResult = useMemo(() => {
    if (!testInput.trim() || !answer.trim()) return null
    return checkAnswer({ answer, accept: accept.split('\n').map((x) => x.trim()).filter(Boolean), check: draft }, testInput)
  }, [testInput, answer, accept, draft])

  const problems: string[] = []
  if (!question.trim()) problems.push('Enter a question.')
  if (!answer.trim()) problems.push('Enter the correct answer.')
  if (mode === 'num' && draft.value === undefined) problems.push('Number mode needs a numeric value (enter it, or put a number in the answer).')
  if (mode === 'kw' && !draft.keywords?.length) problems.push('Keyword mode needs at least one keyword group.')
  if (!subjectId) problems.push('Choose a subject.')
  if (!topicId && !newTopic.trim()) problems.push('Choose or create a topic.')

  const save = async () => {
    if (problems.length) return
    let tid = topicId
    if (newTopic.trim()) {
      const name = newTopic.trim()
      const existing = (cat.topicsBySubject.get(subjectId) ?? []).find((t) => t.name.toLowerCase() === name.toLowerCase())
      if (existing) tid = existing.id
      else {
        tid = `${subjectId}.${slugify(name)}-${shortHash(name).slice(0, 4)}`
        await db.topics.put({ id: tid, subjectId, name, builtin: false, order: 1000 + (cat.topicsBySubject.get(subjectId)?.length ?? 0) })
      }
    }
    const now = Date.now()
    const record: Card = {
      id: card?.id ?? uid('c'),
      subjectId,
      topicId: tid,
      question: question.trim(),
      answer: answer.trim(),
      accept: accept.split('\n').map((x) => x.trim()).filter(Boolean),
      explanation: explanation.trim(),
      hint: hint.trim() || undefined,
      difficulty,
      type,
      formula: formula.trim() || undefined,
      units: units.trim() || undefined,
      check: draft,
      choices: wrong.split('\n').map((x) => x.trim()).filter(Boolean),
      important,
      builtin: card?.builtin ?? false,
      userEdited: card?.builtin ? true : card?.userEdited,
      createdAt: card?.createdAt ?? now,
      updatedAt: now,
    }
    if (!record.choices?.length) delete record.choices
    await db.cards.put(record)
    if (card && (card.subjectId !== subjectId || card.topicId !== tid)) {
      await db.states.where('cardId').equals(card.id).modify({ subjectId, topicId: tid })
    }
    toast(card ? 'Card updated' : 'Card created', 'good')
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={card ? 'Edit card' : 'New card'}
      footer={
        <>
          <span className="mr-auto self-center text-xs text-bad">{problems[0]}</span>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" disabled={problems.length > 0} onClick={() => void save()}>Save card</Btn>
        </>
      }
    >
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Subject">
          <Select value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setTopicId(''); setNewTopic('') }}>
            {cat.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
        <Field label="Topic" hint="…or type a new topic name below">
          <Select value={newTopic ? '' : topicId} onChange={(e) => { setTopicId(e.target.value); setNewTopic('') }}>
            {topics.map((t) => <option key={t.id} value={t.id}>{t.section ? `${t.section} – ` : ''}{t.name}</option>)}
          </Select>
          <Input className="mt-2" placeholder="New topic name (optional)" value={newTopic} onChange={(e) => setNewTopic(e.target.value)} />
        </Field>

        <Field label="Question (LaTeX in $…$ or $$…$$)" className="md:col-span-2">
          <Textarea rows={3} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="State the quadratic formula for $ax^2+bx+c=0$." />
          {question && <div className="mt-2 rounded-lg bg-surface2 px-3 py-2"><Rich text={question} /></div>}
        </Field>
        <Field label="Correct answer (displayed)" className="md:col-span-2">
          <Textarea rows={2} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="$x=\frac{-b\pm\sqrt{b^2-4ac}}{2a}$" />
          {answer && <div className="mt-2 rounded-lg bg-surface2 px-3 py-2"><Rich text={answer} /></div>}
        </Field>

        <Field label="Answer checking" className="md:col-span-2">
          <div className="grid gap-2 sm:grid-cols-4">
            {MODES.map(([m, label]) => (
              <button key={m} type="button" onClick={() => setMode(m)} aria-pressed={mode === m} className={`rounded-lg border px-3 py-1.5 text-sm ${mode === m ? 'border-accent bg-accentsoft text-accent' : 'border-line hover:bg-surface2'}`}>{label}</button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-muted">{MODES.find((m) => m[0] === mode)?.[2]}</p>
        </Field>

        {mode === 'num' && (
          <div className="grid gap-3 sm:grid-cols-3 md:col-span-2">
            <Field label="Numeric value" hint="Leave empty to read it from the answer"><Input value={value} onChange={(e) => setValue(e.target.value)} placeholder="19.6" /></Field>
            <Field label="Tolerance (%)" hint="Empty = exact for integers, 1% otherwise"><Input value={tol} onChange={(e) => setTol(e.target.value)} placeholder="1" /></Field>
            <Field label="Unit (optional)" hint="e.g. m/s^2, kg m/s, eV"><Input value={units} onChange={(e) => setUnits(e.target.value)} placeholder="m/s" /></Field>
            <div className="sm:col-span-3 flex flex-wrap gap-6">
              <Toggle checked={unitReq} onChange={setUnitReq} label="Unit required" />
              <Toggle checked={simplified} onChange={setSimplified} label="Fractions must be simplified" />
            </div>
          </div>
        )}
        {['expr', 'list', 'tuple', 'mat'].includes(mode) && (
          <Field label="Machine-readable expected value (optional)" hint="If empty, the displayed answer is converted automatically. Example: 2*sin(x)*cos(x)  ·  2, 3  ·  1,2;3,4" className="md:col-span-2">
            <Input value={expected} onChange={(e) => setExpected(e.target.value)} className="font-mono" />
          </Field>
        )}
        {mode === 'kw' && (
          <Field label="Keyword groups – one group per line, synonyms separated by |" className="md:col-span-2">
            <Textarea rows={3} value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder={'net force | resultant force\nzero | no | 0'} className="font-mono" />
          </Field>
        )}
        <Field label="Other acceptable answers (one per line)" className="md:col-span-2">
          <Textarea rows={2} value={accept} onChange={(e) => setAccept(e.target.value)} />
        </Field>

        <div className="rounded-lg border border-dashed border-line p-3 md:col-span-2">
          <div className="mb-1 text-xs font-medium text-muted">Try your checker</div>
          <div className="flex items-center gap-3">
            <Input value={testInput} onChange={(e) => setTestInput(e.target.value)} placeholder="Type a sample answer…" className="font-mono" />
            {testResult && <span className={`shrink-0 text-sm font-semibold ${testResult.correct ? 'text-good' : 'text-bad'}`}>{testResult.correct ? '✓ accepted' : '✗ rejected'}</span>}
          </div>
        </div>

        <Field label="Explanation" className="md:col-span-2"><Textarea rows={2} value={explanation} onChange={(e) => setExplanation(e.target.value)} /></Field>
        <Field label="Hint"><Input value={hint} onChange={(e) => setHint(e.target.value)} /></Field>
        <Field label="Formula / concept (LaTeX)"><Input value={formula} onChange={(e) => setFormula(e.target.value)} placeholder="F=ma" className="font-mono" /></Field>
        <Field label="Wrong options for multiple choice (one per line, optional)" hint="Without these, options are generated from similar cards or perturbed numbers." className="md:col-span-2">
          <Textarea rows={3} value={wrong} onChange={(e) => setWrong(e.target.value)} className="font-mono" />
        </Field>
        <Field label="Difficulty">
          <Select value={difficulty} onChange={(e) => setDifficulty(Number(e.target.value) as Difficulty)}>
            {([1, 2, 3] as Difficulty[]).map((d) => <option key={d} value={d}>{DIFFICULTY_LABEL[d]}</option>)}
          </Select>
        </Field>
        <Field label="Question type">
          <Select value={type} onChange={(e) => setType(e.target.value as QType)}>
            {(Object.keys(QTYPE_LABEL) as QType[]).map((t) => <option key={t} value={t}>{QTYPE_LABEL[t]}</option>)}
          </Select>
        </Field>
        <div className="md:col-span-2"><Toggle checked={important} onChange={setImportant} label="Mark as an important formula ★" /></div>
      </div>
    </Modal>
  )
}
