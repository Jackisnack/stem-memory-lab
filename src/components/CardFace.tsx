import type { Card, Subject, Topic } from '../lib/types'
import { DIFFICULTY_LABEL, QTYPE_LABEL } from '../lib/types'
import { Chip } from './ui'
import { Rich } from './Rich'

export function CardMeta({ card, subject, topic }: { card: Card; subject?: Subject; topic?: Topic }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {subject && <Chip tone="accent">{subject.name}</Chip>}
      {topic && <Chip>{topic.name}</Chip>}
      <Chip tone={card.difficulty === 1 ? 'good' : card.difficulty === 2 ? 'warn' : 'bad'}>{DIFFICULTY_LABEL[card.difficulty]}</Chip>
      <Chip>{QTYPE_LABEL[card.type]}</Chip>
    </div>
  )
}

/** Answer + explanation block shown after answering and in the card browser. */
export function AnswerBlock({ card, compact }: { card: Card; compact?: boolean }) {
  return (
    <div className="space-y-3">
      <div>
        <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">Answer</div>
        <Rich text={card.answer} large={!compact} className={compact ? '' : 'text-lg'} />
        {card.accept.length > 0 && (
          <div className="mt-2 text-xs text-muted">
            Also accepted: {card.accept.map((a, i) => <span key={i} className="mr-2 inline-block rounded bg-surface2 px-1.5 py-0.5 align-middle"><Rich as="span" text={a} /></span>)}
          </div>
        )}
        {card.units && card.check.mode === 'num' && <div className="mt-1 text-xs text-muted">Units: <code>{card.units}</code></div>}
      </div>
      {card.explanation && (
        <div>
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">Explanation</div>
          <Rich text={card.explanation} className="text-sm text-ink/90" />
        </div>
      )}
      {card.formula && (
        <div>
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">Formula / concept</div>
          <Rich text={card.formula.includes('$') ? card.formula : `$${card.formula}$`} className="text-sm" />
        </div>
      )}
    </div>
  )
}
