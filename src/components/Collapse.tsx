import type { ReactNode } from 'react'
import { Icon } from './ui'

/** A small-caps heading that folds its section away. */
export function CollapseHeading({ title, count, open, onToggle, controls, children }: { title: ReactNode; count?: ReactNode; open: boolean; onToggle: () => void; controls?: string; children?: ReactNode }) {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={controls} className="group flex items-center gap-2 rounded-md py-1 pr-2 text-left">
        <Icon.Chevron className={`shrink-0 text-muted transition-transform ${open ? 'rotate-90' : ''}`} />
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted group-hover:text-ink">{title}</h2>
        {count !== undefined && <span className="text-[11px] text-muted">{count}</span>}
      </button>
      {children}
    </div>
  )
}
