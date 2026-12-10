import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Btn, Chip, Field, Icon, Input, Modal, PageHeader, Panel, Select } from '../components/ui'
import { useCatalog } from '../hooks/useCatalog'
import { useToast } from '../hooks/useToast'
import { db } from '../lib/db'
import { downloadText, stamp } from '../lib/download'
import { applyCsvPlan, cardsToCsv, exportBackup, exportContent, importBackup, parseCsv, planCsvImport, validateBackup, type BackupFile, type CsvImportPlan } from '../lib/io'
import { shortHash, slugify } from '../lib/util'
import { subjectDot } from '../lib/subjectStyle'

export default function LibraryPage() {
  const cat = useCatalog()
  const toast = useToast()
  const jsonInput = useRef<HTMLInputElement>(null)
  const csvInput = useRef<HTMLInputElement>(null)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [newSubject, setNewSubject] = useState<{ name: string; group: string } | null>(null)
  const [newTopic, setNewTopic] = useState<{ subjectId: string; name: string } | null>(null)
  const [rename, setRename] = useState<{ kind: 'subject' | 'topic'; id: string; name: string } | null>(null)
  const [del, setDel] = useState<{ kind: 'subject' | 'topic'; id: string; name: string; cards: number } | null>(null)
  const [pendingJson, setPendingJson] = useState<{ data: BackupFile; fileName: string } | null>(null)
  const [jsonMode, setJsonMode] = useState<'merge' | 'replace'>('merge')
  const [csvPlan, setCsvPlan] = useState<{ plan: CsvImportPlan; fileName: string; rows: string[][] } | null>(null)
  const [csvDefaultSubject, setCsvDefaultSubject] = useState('')
  const [csvDefaultTopic, setCsvDefaultTopic] = useState('')

  const hidden = cat.allCards.filter((c) => c.deleted)
  const groups = [...new Set(cat.subjects.map((s) => s.group))]

  const exportJson = async (kind: 'backup' | 'content') => {
    const data = kind === 'backup' ? await exportBackup(db) : await exportContent(db)
    downloadText(`stem-memory-lab-${kind}-${stamp()}.json`, JSON.stringify(data))
    toast(kind === 'backup' ? 'Full backup downloaded' : `Exported ${data.cards.length} custom cards`, 'good')
  }

  const onJsonFile = async (f: File | undefined) => {
    if (!f) return
    try {
      const data = validateBackup(JSON.parse(await f.text()))
      setJsonMode('merge')
      setPendingJson({ data, fileName: f.name })
    } catch (e) {
      toast(`Import failed: ${(e as Error).message}`, 'bad')
    }
    if (jsonInput.current) jsonInput.current.value = ''
  }
  const confirmJson = async () => {
    if (!pendingJson) return
    try {
      const s = await importBackup(db, pendingJson.data, jsonMode)
      toast(`Imported ${s.cards} cards, ${s.topics} topics${s.states ? `, ${s.states} schedules` : ''}`, 'good')
    } catch (e) {
      toast(`Import failed: ${(e as Error).message}`, 'bad')
    }
    setPendingJson(null)
  }

  const onCsvFile = async (f: File | undefined) => {
    if (!f) return
    try {
      const rows = parseCsv(await f.text())
      setCsvDefaultSubject('')
      setCsvDefaultTopic('')
      setCsvPlan({ plan: planCsvImport(rows, cat.subjects, cat.topics), fileName: f.name, rows })
    } catch (e) {
      toast(`CSV import failed: ${(e as Error).message}`, 'bad')
    }
    if (csvInput.current) csvInput.current.value = ''
  }
  const replan = (subjectId: string, topicId: string) => {
    if (!csvPlan) return
    setCsvDefaultSubject(subjectId)
    setCsvDefaultTopic(topicId)
    setCsvPlan({ ...csvPlan, plan: planCsvImport(csvPlan.rows, cat.subjects, cat.topics, { subjectId: subjectId || undefined, topicId: topicId || undefined }) })
  }
  const confirmCsv = async () => {
    if (!csvPlan) return
    await applyCsvPlan(db, csvPlan.plan)
    toast(`Imported ${csvPlan.plan.cards.length} cards`, 'good')
    setCsvPlan(null)
  }

  const saveSubject = async () => {
    if (!newSubject?.name.trim()) return
    const name = newSubject.name.trim()
    await db.subjects.put({ id: `custom-${slugify(name)}-${shortHash(name + Date.now()).slice(0, 4)}`, name, group: newSubject.group.trim() || 'Custom', builtin: false, order: 1000 + cat.subjects.length })
    setNewSubject(null)
    toast('Subject created', 'good')
  }
  const saveTopic = async () => {
    if (!newTopic?.name.trim()) return
    const name = newTopic.name.trim()
    await db.topics.put({ id: `${newTopic.subjectId}.${slugify(name)}-${shortHash(name + Date.now()).slice(0, 4)}`, subjectId: newTopic.subjectId, name, builtin: false, order: 1000 + (cat.topicsBySubject.get(newTopic.subjectId)?.length ?? 0) })
    setExpanded((e) => new Set(e).add(newTopic.subjectId))
    setNewTopic(null)
    toast('Topic created', 'good')
  }
  const saveRename = async () => {
    if (!rename?.name.trim()) return
    if (rename.kind === 'subject') await db.subjects.update(rename.id, { name: rename.name.trim() })
    else await db.topics.update(rename.id, { name: rename.name.trim() })
    setRename(null)
  }
  const doDelete = async () => {
    if (!del) return
    if (del.kind === 'topic') {
      const ids = (await db.cards.where('topicId').equals(del.id).toArray()).map((c) => c.id)
      await db.transaction('rw', db.cards, db.states, db.logs, db.topics, async () => {
        await db.cards.bulkDelete(ids)
        await db.states.bulkDelete(ids)
        await db.logs.where('topicId').equals(del.id).delete()
        await db.topics.delete(del.id)
      })
    } else {
      await db.transaction('rw', db.cards, db.states, db.logs, db.topics, db.subjects, async () => {
        await db.cards.where('subjectId').equals(del.id).delete()
        await db.states.where('subjectId').equals(del.id).delete()
        await db.logs.where('subjectId').equals(del.id).delete()
        await db.topics.where('subjectId').equals(del.id).delete()
        await db.subjects.delete(del.id)
      })
    }
    setDel(null)
    toast('Deleted')
  }

  return (
    <div className="anim-in">
      <PageHeader
        title="Library"
        subtitle="Create your own subjects and topics, and move content in and out as JSON or CSV."
        actions={<Btn variant="primary" onClick={() => setNewSubject({ name: '', group: 'Custom' })}>+ New subject</Btn>}
      />

      <div className="mb-6 grid gap-4 md:grid-cols-2">
        <Panel className="p-5">
          <h2 className="text-sm font-semibold">Export</h2>
          <p className="mt-1 text-xs text-muted">Full backup includes cards, schedules, history and settings. Content export contains only your own cards, topics and edits – handy for sharing.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Btn variant="primary" onClick={() => void exportJson('backup')}>Full backup (JSON)</Btn>
            <Btn onClick={() => void exportJson('content')}>My content (JSON)</Btn>
            <Btn onClick={() => downloadText(`all-cards-${stamp()}.csv`, cardsToCsv(cat.cards, cat.subjects, cat.topics), 'text/csv')}>All cards (CSV)</Btn>
          </div>
        </Panel>
        <Panel className="p-5">
          <h2 className="text-sm font-semibold">Import</h2>
          <p className="mt-1 text-xs text-muted">JSON files exported from this app. CSV needs <code>question</code> and <code>answer</code> columns; optional: subject, topic, alternatives, explanation, hint, difficulty, type, formula, units, mode, value, tolerance, important, wrong.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <input ref={jsonInput} type="file" accept=".json,application/json" className="hidden" onChange={(e) => void onJsonFile(e.target.files?.[0])} />
            <input ref={csvInput} type="file" accept=".csv,text/csv,.tsv,.txt" className="hidden" onChange={(e) => void onCsvFile(e.target.files?.[0])} />
            <Btn onClick={() => jsonInput.current?.click()}>Import JSON…</Btn>
            <Btn onClick={() => csvInput.current?.click()}>Import CSV…</Btn>
            <Btn variant="ghost" onClick={() => downloadText('cards-template.csv', 'subject,topic,question,answer,alternatives,explanation,hint,difficulty,type,formula,units,mode,value,tolerance,important,wrong\r\nPhysics Extras,Optics,"Focal length of a lens with power $P$ (dioptres)?","$f = 1/P$",,"Power is the reciprocal of focal length in metres.",,2,memorization,"f=1/P",,expression,,,yes,"f = P || f = P^2 || f = 2P"\r\n', 'text/csv')}>CSV template</Btn>
          </div>
        </Panel>
      </div>

      {hidden.length > 0 && (
        <Panel className="mb-6 flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="text-sm"><b>{hidden.length}</b> built-in card{hidden.length > 1 ? 's are' : ' is'} hidden.</div>
          <Btn onClick={async () => { await db.cards.bulkUpdate(hidden.map((c) => ({ key: c.id, changes: { deleted: false } }))); toast('Hidden cards restored', 'good') }}>Restore hidden cards</Btn>
        </Panel>
      )}

      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Subjects and topics</h2>
      <div className="space-y-2">
        {cat.subjects.map((s) => {
          const open = expanded.has(s.id)
          const topics = cat.topicsBySubject.get(s.id) ?? []
          return (
            <Panel key={s.id} className="overflow-hidden">
              <div className="flex flex-wrap items-center gap-2 px-4 py-2.5">
                <button className="flex min-w-0 flex-1 items-center gap-2.5 text-left" onClick={() => setExpanded((e) => { const n = new Set(e); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); return n })} aria-expanded={open}>
                  <Icon.Chevron className={`text-muted transition ${open ? 'rotate-90' : ''}`} />
                  <span className="h-2 w-2 rounded-full" style={{ background: subjectDot(s.order) }} />
                  <Link to={`/subject/${s.id}`} onClick={(e) => e.stopPropagation()} className="truncate text-sm font-medium hover:text-accent">{s.name}</Link>
                  <Chip>{s.group}</Chip>
                  {!s.builtin && <Chip tone="accent">custom</Chip>}
                  <span className="text-xs text-muted">{topics.length} topics · {(cat.cardsBySubject.get(s.id) ?? []).length} cards</span>
                </button>
                <Btn size="sm" variant="ghost" onClick={() => setNewTopic({ subjectId: s.id, name: '' })}>+ Topic</Btn>
                {!s.builtin && (
                  <>
                    <Btn size="sm" variant="ghost" onClick={() => setRename({ kind: 'subject', id: s.id, name: s.name })}>Rename</Btn>
                    <Btn size="sm" variant="ghost" className="hover:!text-bad" onClick={() => setDel({ kind: 'subject', id: s.id, name: s.name, cards: (cat.cardsBySubject.get(s.id) ?? []).length })}>Delete</Btn>
                  </>
                )}
              </div>
              {open && (
                <div className="divide-y divide-line border-t border-line bg-surface2/30">
                  {topics.map((t) => (
                    <div key={t.id} className="flex items-center gap-2 px-4 py-1.5 pl-12 text-sm">
                      <span className="min-w-0 flex-1 truncate">{t.name}{t.section && <span className="ml-2 text-xs text-muted">{t.section}</span>}</span>
                      <span className="text-xs tabular-nums text-muted">{(cat.cardsByTopic.get(t.id) ?? []).length}</span>
                      {!t.builtin && (
                        <>
                          <Btn size="sm" variant="ghost" onClick={() => setRename({ kind: 'topic', id: t.id, name: t.name })}>Rename</Btn>
                          <Btn size="sm" variant="ghost" className="hover:!text-bad" onClick={() => setDel({ kind: 'topic', id: t.id, name: t.name, cards: (cat.cardsByTopic.get(t.id) ?? []).length })}>Delete</Btn>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          )
        })}
      </div>

      <Modal open={!!newSubject} onClose={() => setNewSubject(null)} title="New subject" footer={<><Btn onClick={() => setNewSubject(null)}>Cancel</Btn><Btn variant="primary" disabled={!newSubject?.name.trim()} onClick={() => void saveSubject()}>Create</Btn></>}>
        {newSubject && (
          <div className="space-y-3">
            <Field label="Name"><Input autoFocus value={newSubject.name} onChange={(e) => setNewSubject({ ...newSubject, name: e.target.value })} placeholder="e.g. Differential Equations" onKeyDown={(e) => e.key === 'Enter' && void saveSubject()} /></Field>
            <Field label="Group (shown in the sidebar)">
              <Input list="group-list" value={newSubject.group} onChange={(e) => setNewSubject({ ...newSubject, group: e.target.value })} />
              <datalist id="group-list">{groups.map((g) => <option key={g} value={g} />)}<option value="University" /></datalist>
            </Field>
          </div>
        )}
      </Modal>
      <Modal open={!!newTopic} onClose={() => setNewTopic(null)} title="New topic" footer={<><Btn onClick={() => setNewTopic(null)}>Cancel</Btn><Btn variant="primary" disabled={!newTopic?.name.trim()} onClick={() => void saveTopic()}>Create</Btn></>}>
        {newTopic && <Field label={`Topic in “${cat.subjectById.get(newTopic.subjectId)?.name}”`}><Input autoFocus value={newTopic.name} onChange={(e) => setNewTopic({ ...newTopic, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && void saveTopic()} /></Field>}
      </Modal>
      <Modal open={!!rename} onClose={() => setRename(null)} title={`Rename ${rename?.kind}`} footer={<><Btn onClick={() => setRename(null)}>Cancel</Btn><Btn variant="primary" onClick={() => void saveRename()}>Save</Btn></>}>
        {rename && <Input autoFocus value={rename.name} onChange={(e) => setRename({ ...rename, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && void saveRename()} />}
      </Modal>
      <Modal open={!!del} onClose={() => setDel(null)} title={`Delete ${del?.kind}?`} footer={<><Btn onClick={() => setDel(null)}>Cancel</Btn><Btn variant="danger" onClick={() => void doDelete()}>Delete</Btn></>}>
        {del && <p className="text-sm">“{del.name}” {del.kind === 'subject' ? 'and all its topics' : ''} will be deleted together with <b>{del.cards}</b> card{del.cards === 1 ? '' : 's'} and their study history. This cannot be undone.</p>}
      </Modal>

      <Modal
        open={!!pendingJson}
        onClose={() => setPendingJson(null)}
        title="Import JSON"
        footer={<><Btn onClick={() => setPendingJson(null)}>Cancel</Btn><Btn variant="primary" onClick={() => void confirmJson()}>Import</Btn></>}
      >
        {pendingJson && (
          <div className="space-y-3 text-sm">
            <p><b>{pendingJson.fileName}</b> contains {pendingJson.data.cards.length} cards, {pendingJson.data.topics.length} topics, {pendingJson.data.subjects.length} subjects{pendingJson.data.kind === 'backup' ? ` and ${pendingJson.data.states?.length ?? 0} schedules / ${pendingJson.data.logs?.length ?? 0} reviews` : ''}.</p>
            {pendingJson.data.kind === 'backup' && (
              <div className="space-y-2">
                {([['merge', 'Merge', 'Add and update items from the file; keep everything else.'], ['replace', 'Replace everything', 'Wipe current cards, progress and history, then restore the file.']] as const).map(([k, t, d]) => (
                  <label key={k} className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${jsonMode === k ? 'border-accent bg-accentsoft' : 'border-line'}`}>
                    <input type="radio" name="jm" checked={jsonMode === k} onChange={() => setJsonMode(k)} className="mt-1" />
                    <span><span className="font-medium">{t}</span><span className="block text-xs text-muted">{d}</span></span>
                  </label>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={!!csvPlan}
        onClose={() => setCsvPlan(null)}
        wide
        title="Import CSV"
        footer={<><Btn onClick={() => setCsvPlan(null)}>Cancel</Btn><Btn variant="primary" disabled={!csvPlan?.plan.cards.length} onClick={() => void confirmCsv()}>Import {csvPlan?.plan.cards.length ?? 0} cards</Btn></>}
      >
        {csvPlan && (
          <div className="space-y-4 text-sm">
            <p><b>{csvPlan.fileName}</b>: {csvPlan.plan.cards.length} valid cards{csvPlan.plan.newSubjects.length ? `, ${csvPlan.plan.newSubjects.length} new subject(s)` : ''}{csvPlan.plan.newTopics.length ? `, ${csvPlan.plan.newTopics.length} new topic(s)` : ''}.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Default subject (for rows without one)">
                <Select value={csvDefaultSubject} onChange={(e) => replan(e.target.value, '')}>
                  <option value="">None</option>
                  {cat.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
              </Field>
              <Field label="Default topic">
                <Select value={csvDefaultTopic} disabled={!csvDefaultSubject} onChange={(e) => replan(csvDefaultSubject, e.target.value)}>
                  <option value="">General (created if needed)</option>
                  {(cat.topicsBySubject.get(csvDefaultSubject) ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </Select>
              </Field>
            </div>
            {csvPlan.plan.errors.length > 0 && (
              <div className="max-h-36 overflow-y-auto rounded-lg bg-warnsoft p-3 text-xs text-warn">
                {csvPlan.plan.errors.slice(0, 30).map((e, i) => <div key={i}>{e}</div>)}
                {csvPlan.plan.errors.length > 30 && <div>…and {csvPlan.plan.errors.length - 30} more</div>}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
