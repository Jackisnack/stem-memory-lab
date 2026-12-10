import { useState } from 'react'
import type { DayBucket } from '../lib/stats'

export function HistoryChart({ data }: { data: DayBucket[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(5, ...data.map((d) => d.reviews))
  const W = 640
  const H = 150
  const pad = { l: 28, r: 6, t: 8, b: 20 }
  const bw = (W - pad.l - pad.r) / data.length
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max)
  const ticks = [0, Math.round(max / 2), max]
  const h = hover !== null ? data[hover] : null
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-40 w-full" role="img" aria-label="Reviews per day">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeDasharray={t === 0 ? undefined : '2 3'} />
            <text x={pad.l - 6} y={y(t) + 3} textAnchor="end" fontSize="9" fill="var(--muted)">{t}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = pad.l + i * bw + bw * 0.14
          const w = bw * 0.72
          const wrong = d.reviews - d.correct
          return (
            <g key={d.day} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={pad.l + i * bw} y={pad.t} width={bw} height={H - pad.t - pad.b} fill="transparent" />
              <rect x={x} y={y(d.correct)} width={w} height={Math.max(0, y(0) - y(d.correct))} rx="1.5" fill="var(--accent)" opacity={hover === i ? 1 : 0.9} />
              <rect x={x} y={y(d.reviews)} width={w} height={Math.max(0, y(d.correct) - y(d.reviews))} rx="1.5" fill="var(--bad)" opacity={0.75} />
              {wrong < 0 && null}
            </g>
          )
        })}
        {[0, Math.floor(data.length / 2), data.length - 1].map((i) => (
          <text key={i} x={pad.l + i * bw + bw / 2} y={H - 5} textAnchor="middle" fontSize="9" fill="var(--muted)">{data[i].day.slice(5)}</text>
        ))}
      </svg>
      <div className="mt-1 flex items-center gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-sm bg-accent" /> correct</span>
        <span className="flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-sm bg-bad opacity-75" /> missed</span>
        {h && <span className="ml-auto tabular-nums text-ink">{h.day}: {h.reviews} reviews · {h.reviews ? Math.round((h.correct / h.reviews) * 100) : 0}% correct</span>}
      </div>
    </div>
  )
}

export function RingGauge({ value, label, size = 88 }: { value: number; label?: string; size?: number }) {
  const r = (size - 10) / 2
  const c = 2 * Math.PI * r
  const v = Math.min(100, Math.max(0, value))
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth="8" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} style={{ transition: 'stroke-dashoffset .6s ease' }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-lg font-semibold tabular-nums leading-none">{Math.round(v)}%</div>
          {label && <div className="mt-0.5 text-[10px] text-muted">{label}</div>}
        </div>
      </div>
    </div>
  )
}
