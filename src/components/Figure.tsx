import { memo } from 'react'
import type { FigureSpec } from '../lib/types'
import { AreaFig, BalanceFig, ChipsFig, DsqFig, MachineFig, MappingFig, PascalFig, SciFig, TableFig } from './figures/diagrams'
import { GraphFig, LineFig, NumLineFig, QuadFig } from './figures/plane'
import { Rich } from './Rich'

const KINDS = {
  graph: GraphFig, line: LineFig, quad: QuadFig, numline: NumLineFig,
  area: AreaFig, dsq: DsqFig, pascal: PascalFig, chips: ChipsFig, machine: MachineFig,
  table: TableFig, balance: BalanceFig, sci: SciFig, mapping: MappingFig,
} as const

/** A lesson diagram with its caption. Interactive ones (sliders) say so in the caption area. */
export const Figure = memo(function Figure({ spec }: { spec: FigureSpec }) {
  const Comp = KINDS[spec.kind as keyof typeof KINDS]
  if (!Comp) return null
  const interactive = spec.args.live === '1' || !!spec.args.slide
  return (
    <figure className="my-3">
      <Comp key={JSON.stringify(spec.args)} args={spec.args} />
      {(spec.caption || interactive) && (
        <figcaption className="mt-1.5 px-1 text-xs text-muted">
          {interactive && <span className="mr-1.5 rounded bg-accentsoft px-1.5 py-0.5 font-semibold text-accent">Try it: drag the sliders</span>}
          {spec.caption && <Rich as="span" text={spec.caption} />}
        </figcaption>
      )}
    </figure>
  )
})
