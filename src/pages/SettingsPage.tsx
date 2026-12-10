import { useEffect, useState } from 'react'
import { Btn, Field, Input, Modal, PageHeader, Panel, Select, Toggle } from '../components/ui'
import { useCatalog, useSettings } from '../hooks/useCatalog'
import { usePwa } from '../hooks/usePwa'
import { useToast } from '../hooks/useToast'
import { db, saveSettings } from '../lib/db'
import { resetAllProgress } from '../lib/review'
import { syncBuiltin } from '../lib/seed'
import { builtinContent } from '../content'

export default function SettingsPage() {
  const [s] = useSettings()
  const cat = useCatalog()
  const pwa = usePwa()
  const toast = useToast()
  const [confirmReset, setConfirmReset] = useState(false)
  const [storage, setStorage] = useState<{ usage?: number; quota?: number; persisted?: boolean }>({})

  useEffect(() => {
    void (async () => {
      try {
        const est = await navigator.storage?.estimate?.()
        const persisted = await navigator.storage?.persisted?.()
        setStorage({ usage: est?.usage, quota: est?.quota, persisted })
      } catch {
        /* ignore */
      }
    })()
  }, [])

  const mb = (n?: number) => (n === undefined ? '–' : `${(n / 1048576).toFixed(1)} MB`)

  return (
    <div className="anim-in max-w-3xl">
      <PageHeader title="Settings" subtitle="Everything is stored on this device – no account, no server." />

      <Panel className="mb-4 p-5">
        <h2 className="mb-3 text-sm font-semibold">Appearance</h2>
        <Field label="Theme" className="max-w-xs">
          <Select value={s.theme} onChange={(e) => void saveSettings({ theme: e.target.value as 'system' | 'light' | 'dark' })}>
            <option value="system">Match system</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </Select>
        </Field>
      </Panel>

      <Panel className="mb-4 p-5">
        <h2 className="mb-3 text-sm font-semibold">Studying</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Preparation target date" hint="Used for the dashboard progress only."><Input type="date" value={s.targetDate} onChange={(e) => e.target.value && void saveSettings({ targetDate: e.target.value })} /></Field>
          <Field label="Default session size"><Select value={s.sessionSize} onChange={(e) => void saveSettings({ sessionSize: Number(e.target.value) })}>{[10, 20, 30, 50, 100].map((n) => <option key={n} value={n}>{n} cards</option>)}</Select></Field>
          <Field label="Default new cards per session"><Select value={s.newPerSession} onChange={(e) => void saveSettings({ newPerSession: Number(e.target.value) })}>{[0, 5, 10, 15, 20, 30, 50].map((n) => <option key={n} value={n}>{n}</option>)}</Select></Field>
          <Field label="Desired retention (FSRS)" hint="Higher = more reviews, fewer forgotten cards. 0.90 is a good default."><Select value={String(s.desiredRetention)} onChange={(e) => void saveSettings({ desiredRetention: Number(e.target.value) })}>{[0.8, 0.85, 0.9, 0.93, 0.95].map((n) => <option key={n} value={n}>{Math.round(n * 100)}%</option>)}</Select></Field>
        </div>
        <div className="mt-4"><Toggle checked={s.strictUnits} onChange={(v) => void saveSettings({ strictUnits: v })} label="Require units on numeric answers (when the card has a unit)" /></div>
        <p className="mt-2 text-xs text-muted">With this off, a correct value without its unit is accepted (and you are reminded of the unit). A wrong unit is always marked incorrect.</p>
      </Panel>

      <Panel className="mb-4 p-5">
        <h2 className="mb-3 text-sm font-semibold">Offline &amp; installation</h2>
        <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1.5 text-sm">
          <dt className="text-muted">Connection</dt><dd>{pwa.online ? 'Online' : 'Offline'}</dd>
          <dt className="text-muted">Offline cache</dt><dd>{pwa.offlineReady ? 'Ready – the app works without internet' : 'serviceWorker' in navigator ? 'Caching… (reload once if this stays unset)' : 'Not supported in this browser'}</dd>
          <dt className="text-muted">Installed</dt><dd>{pwa.installed ? 'Yes (running as an app)' : pwa.canInstall ? 'Not yet' : 'Use your browser menu → Install / Add to Dock'}</dd>
          <dt className="text-muted">Storage</dt><dd>{mb(storage.usage)} used of {mb(storage.quota)} · {storage.persisted ? 'persistent' : 'best-effort (back up regularly)'}</dd>
        </dl>
        {pwa.canInstall && <Btn variant="primary" className="mt-3" onClick={() => void pwa.install()}>Install STEM Memory Lab</Btn>}
      </Panel>

      <Panel className="mb-4 p-5">
        <h2 className="mb-1 text-sm font-semibold">Content</h2>
        <p className="mb-3 text-xs text-muted">{cat.cards.length} cards across {cat.subjects.length} subjects and {cat.topics.length} topics. Built-in content updates are merged automatically; your edits, stars and progress are preserved.</p>
        <Btn onClick={async () => { const r = await syncBuiltin(db, builtinContent, true); toast(`Built-in content re-synced (${r.updated} cards refreshed)`, 'good') }}>Re-sync built-in content</Btn>
      </Panel>

      <Panel className="border-bad/30 p-5">
        <h2 className="mb-1 text-sm font-semibold text-bad">Danger zone</h2>
        <p className="mb-3 text-xs text-muted">Resets every review schedule and the whole study history. Cards and your own content are not touched. Export a backup first from the Library page.</p>
        <Btn variant="danger" onClick={() => setConfirmReset(true)}>Reset all progress…</Btn>
      </Panel>

      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Reset all progress?" footer={<><Btn onClick={() => setConfirmReset(false)}>Cancel</Btn><Btn variant="danger" onClick={async () => { await resetAllProgress(db); setConfirmReset(false); toast('All progress reset') }}>Reset everything</Btn></>}>
        <p className="text-sm">All FSRS schedules, streaks and statistics will be erased. This cannot be undone.</p>
      </Modal>
    </div>
  )
}
