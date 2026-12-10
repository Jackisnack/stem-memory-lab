import { useMemo, useState } from 'react'
import { Btn, Empty, Icon, Input, PageHeader, Panel } from '../components/ui'
import { useCatalog } from '../hooks/useCatalog'
import { subjectDot } from '../lib/subjectStyle'
import { useWorksheetManifest, worksheetUrl, type WorksheetEntry } from '../lib/worksheets'

function Links({ e, label }: { e: WorksheetEntry; label?: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <a href={worksheetUrl(e.file)} target="_blank" rel="noreferrer" title={`${e.exercises} exercises · ${e.pages} page${e.pages > 1 ? 's' : ''}`}>
        <Btn size="sm" variant="soft"><Icon.Print /> {label ?? 'Worksheet'}</Btn>
      </a>
      <a href={worksheetUrl(e.key)} target="_blank" rel="noreferrer" title={`Answers & explanations · ${e.keyPages} page${e.keyPages > 1 ? 's' : ''}`}>
        <Btn size="sm" variant="ghost">Answer key</Btn>
      </a>
    </div>
  )
}

export default function WorksheetsPage() {
  const cat = useCatalog()
  const { manifest, loading } = useWorksheetManifest()
  const [q, setQ] = useState('')
  const [openSubjects, setOpen] = useState<Set<string>>(new Set())

  const needle = q.trim().toLowerCase()
  const rows = useMemo(() => {
    if (!manifest) return []
    return cat.subjects
      .filter((s) => manifest.subjects[s.id])
      .map((s) => {
        const ws = manifest.subjects[s.id]
        const topics = (cat.topicsBySubject.get(s.id) ?? []).filter((t) => ws.topics[t.id] && (!needle || t.name.toLowerCase().includes(needle) || s.name.toLowerCase().includes(needle)))
        return { s, ws, topics }
      })
      .filter((r) => r.topics.length || (!needle && r.ws.pack))
  }, [manifest, cat.subjects, cat.topicsBySubject, needle])

  const total = manifest ? Object.values(manifest.subjects).reduce((n, s) => n + Object.keys(s.topics).length + (s.pack ? 1 : 0), 0) : 0

  return (
    <div className="anim-in">
      <PageHeader title="Worksheets" subtitle={manifest ? `${total} printable A4 worksheets with answer keys – stored in the app, so they work offline.` : 'Printable practice sheets for pen and paper.'} />

      <Panel className="mb-5 p-4 text-sm">
        <div className="grid gap-4 md:grid-cols-3">
          <div><div className="font-medium">Made for paper</div><p className="mt-1 text-xs text-muted">Numbered exercises, proper typeset maths, ruled working space and a name/date/score header. Difficulty rises from basic to challenging.</p></div>
          <div><div className="font-medium">Answer keys</div><p className="mt-1 text-xs text-muted">Every worksheet has a separate answer-key PDF with worked explanations, so you can print the questions on their own.</p></div>
          <div><div className="font-medium">Hints &amp; extras</div><p className="mt-1 text-xs text-muted">Hints are printed on the last page of each worksheet (cover them while you work). Mental-maths and algebra sheets include extra computed drills.</p></div>
        </div>
      </Panel>

      {loading ? (
        <div className="skeleton h-40 rounded-xl" />
      ) : !manifest ? (
        <Empty title="Worksheets not available">Run <code>npm run worksheets</code> to generate the PDFs, then rebuild the app.</Empty>
      ) : (
        <>
          <div className="mb-4 max-w-sm"><Input placeholder="Filter by topic or subject…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="space-y-3">
            {rows.map(({ s, ws, topics }) => {
              const open = openSubjects.has(s.id) || !!needle
              return (
                <Panel key={s.id} className="overflow-hidden">
                  <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <button className="flex min-w-0 flex-1 items-center gap-2.5 text-left" onClick={() => setOpen((o) => { const n = new Set(o); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); return n })} aria-expanded={open}>
                      <Icon.Chevron className={`shrink-0 text-muted transition ${open ? 'rotate-90' : ''}`} />
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: subjectDot(s.order) }} />
                      <span className="truncate font-medium">{s.name}</span>
                      <span className="text-xs text-muted">{Object.keys(ws.topics).length} topics</span>
                    </button>
                    {ws.pack && <Links e={ws.pack} label="Mixed review" />}
                  </div>
                  {open && (
                    <div className="divide-y divide-line border-t border-line">
                      {topics.map((t) => (
                        <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 pl-12 hover:bg-surface2/50">
                          <div className="min-w-0">
                            <div className="truncate text-sm">{t.name}</div>
                            <div className="text-[11px] text-muted">{t.section ? `${t.section} · ` : ''}{ws.topics[t.id].exercises} exercises</div>
                          </div>
                          <Links e={ws.topics[t.id]} />
                        </div>
                      ))}
                    </div>
                  )}
                </Panel>
              )
            })}
          </div>
          <p className="mt-6 text-xs text-muted">Worksheets are generated from the built-in curriculum on {new Date(manifest.generated).toLocaleDateString()}. Cards you add yourself are not included in these PDFs.</p>
        </>
      )}
    </div>
  )
}
