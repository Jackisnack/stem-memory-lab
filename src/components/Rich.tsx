import 'katex/dist/katex.min.css'
import { memo, useMemo } from 'react'
import { renderMath, richToHtml } from '../lib/richtext'

export { renderMath, richToHtml }

interface Props {
  text: string
  className?: string
  large?: boolean
  as?: 'div' | 'span'
}

export const Rich = memo(function Rich({ text, className = '', large, as = 'div' }: Props) {
  const html = useMemo(() => richToHtml(text ?? ''), [text])
  const Tag = as
  return <Tag className={`rich ${large ? 'rich-lg' : ''} ${className}`} dangerouslySetInnerHTML={{ __html: html }} />
})

/** Render a raw LaTeX string (no $ delimiters). */
export const Tex = memo(function Tex({ tex, display = false, className = '' }: { tex: string; display?: boolean; className?: string }) {
  const html = useMemo(() => renderMath(tex, display), [tex, display])
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />
})
