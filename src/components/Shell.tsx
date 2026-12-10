import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useCatalog, useSettings } from '../hooks/useCatalog'
import { usePwa } from '../hooks/usePwa'
import { saveSettings } from '../lib/db'
import { endOfToday } from '../lib/util'
import { subjectDot } from '../lib/subjectStyle'
import { Icon } from './ui'

const NAV = [
  { to: '/', label: 'Dashboard', icon: Icon.Dash, end: true },
  { to: '/study', label: 'Study', icon: Icon.Study },
  { to: '/learned', label: 'Learned', icon: Icon.Check },
  { to: '/cards', label: 'Cards', icon: Icon.Cards },
  { to: '/worksheets', label: 'Worksheets', icon: Icon.Print },
  { to: '/library', label: 'Library', icon: Icon.Library },
  { to: '/settings', label: 'Settings', icon: Icon.Settings },
]

function Logo() {
  return (
    <div className="flex items-center gap-2.5 px-2">
      <div className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-accentink">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M18 5H7l6 7-6 7h11" /></svg>
      </div>
      <div className="leading-tight">
        <div className="text-sm font-semibold">STEM Memory Lab</div>
        <div className="text-[11px] text-muted">Maths &amp; physics recall</div>
      </div>
    </div>
  )
}

export function Shell() {
  const [open, setOpen] = useState(false)
  const cat = useCatalog()
  const [settings] = useSettings()
  const pwa = usePwa()
  const nav = useNavigate()
  const loc = useLocation()
  const main = useRef<HTMLElement>(null)
  useEffect(() => {
    main.current?.scrollTo(0, 0)
  }, [loc.pathname, loc.search])

  const dueBySubject = useMemo(() => {
    const m = new Map<string, number>()
    const eod = endOfToday()
    for (const s of cat.states.values()) if (s.reps > 0 && s.due <= eod && cat.cardById.get(s.cardId)?.deleted !== true) m.set(s.subjectId, (m.get(s.subjectId) ?? 0) + 1)
    return m
  }, [cat.states, cat.cardById])

  const groups = useMemo(() => {
    const g = new Map<string, typeof cat.subjects>()
    for (const s of cat.subjects) (g.get(s.group) ?? g.set(s.group, []).get(s.group)!).push(s)
    return [...g.entries()]
  }, [cat.subjects])

  const dark = document.documentElement.classList.contains('dark')
  const toggleTheme = () => void saveSettings({ theme: dark ? 'light' : 'dark' })

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="px-3 pt-4 pb-3"><Logo /></div>
      <nav className="px-3" aria-label="Main">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            onClick={() => setOpen(false)}
            className={({ isActive }) => `mb-0.5 flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition ${isActive ? 'bg-accentsoft text-accent' : 'text-muted hover:bg-surface2 hover:text-ink'}`}
          >
            <n.icon />
            {n.label}
          </NavLink>
        ))}
      </nav>
      <div className="mt-4 min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {groups.map(([group, subs]) => (
          <div key={group} className="mb-4">
            <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted/80">{group}</div>
            {subs.map((s) => {
              const due = dueBySubject.get(s.id) ?? 0
              const active = loc.pathname === `/subject/${s.id}`
              return (
                <NavLink
                  key={s.id}
                  to={`/subject/${s.id}`}
                  onClick={() => setOpen(false)}
                  className={`group mb-px flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition ${active ? 'bg-surface2 font-medium text-ink' : 'text-muted hover:bg-surface2 hover:text-ink'}`}
                >
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: subjectDot(s.order) }} />
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  {due > 0 && <span className="rounded-full bg-accentsoft px-1.5 text-[11px] font-semibold tabular-nums text-accent">{due}</span>}
                </NavLink>
              )
            })}
          </div>
        ))}
      </div>
      <div className="border-t border-line p-3">
        <div className="flex items-center justify-between gap-2 px-1 text-xs text-muted">
          <span className="flex items-center gap-1.5">
            <span className={`h-1.5 w-1.5 rounded-full ${pwa.online ? 'bg-good' : 'bg-warn'}`} />
            {pwa.online ? 'Online' : 'Offline'}
            {pwa.offlineReady && <span className="text-good">· ready offline</span>}
          </span>
          <button onClick={toggleTheme} className="rounded-md p-1.5 hover:bg-surface2 hover:text-ink" aria-label="Toggle theme" title={`Theme: ${settings.theme}`}>
            {dark ? <Icon.Sun /> : <Icon.Moon />}
          </button>
        </div>
        {pwa.canInstall && !pwa.installed && (
          <button onClick={() => void pwa.install()} className="mt-2 w-full rounded-lg bg-accentsoft px-3 py-2 text-xs font-semibold text-accent hover:brightness-95">Install app</button>
        )}
        {pwa.needRefresh && <p className="mt-2 rounded-lg bg-warnsoft px-3 py-2 text-xs text-warn">Update downloaded – reload to apply.</p>}
      </div>
    </div>
  )

  return (
    <div className="flex h-full">
      <aside className="hidden w-64 shrink-0 border-r border-line bg-surface lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-black/40" />
          <aside className="anim-in absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-line bg-surface" onClick={(e) => e.stopPropagation()}>{sidebar}</aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex items-center justify-between border-b border-line bg-surface px-4 py-2.5 lg:hidden">
          <button onClick={() => setOpen(true)} className="rounded-md p-1.5 text-muted hover:bg-surface2" aria-label="Open menu"><Icon.Menu /></button>
          <div className="text-sm font-semibold">STEM Memory Lab</div>
          <button onClick={() => nav('/study')} className="rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-accentink">Study</button>
        </header>
        <main ref={main} className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
