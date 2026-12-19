/** LaTeX + light-markdown to HTML. Shared by the app (Rich.tsx) and the Node worksheet generator. */
import katex from 'katex'

const MACROS = {
  '\\R': '\\mathbb{R}',
  '\\N': '\\mathbb{N}',
  '\\Z': '\\mathbb{Z}',
  '\\Q': '\\mathbb{Q}',
  '\\d': '\\mathrm{d}',
  '\\ee': '\\mathrm{e}',
  '\\sgn': '\\operatorname{sgn}',
  '\\rank': '\\operatorname{rank}',
  '\\span': '\\operatorname{span}',
  '\\proj': '\\operatorname{proj}',
  '\\tr': '\\operatorname{tr}',
}

const cache = new Map<string, string>()

export function renderMath(tex: string, display: boolean, output: 'htmlAndMathml' | 'html' = 'htmlAndMathml'): string {
  const key = (display ? 'D' : 'I') + (output === 'html' ? 'h' : 'm') + tex
  const hit = cache.get(key)
  if (hit) return hit
  let html: string
  try {
    html = katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: 'ignore', trust: false, macros: { ...MACROS }, output })
  } catch {
    html = `<code>${escapeHtml(tex)}</code>`
  }
  if (cache.size > 4000) cache.clear()
  cache.set(key, html)
  return html
}

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function inlineMarkdown(s: string): string {
  let t = escapeHtml(s)
  t = t.replace(/`([^`]+)`/g, '<code>$1</code>')
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  t = t.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>')
  return t
}

/** One paragraph: text with $inline$ and $$display$$ maths. Punctuation right after inline maths stays with it. */
function paragraph(text: string, output: 'htmlAndMathml' | 'html'): string {
  const parts: string[] = []
  const re = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g
  let last = 0
  let m: RegExpExecArray | null
  const pushText = (chunk: string) => {
    if (chunk) parts.push(inlineMarkdown(chunk).replace(/\n/g, '<br/>').replace(/\u0000/g, '$'))
  }
  while ((m = re.exec(text))) {
    pushText(text.slice(last, m.index))
    if (m[1] !== undefined) parts.push(renderMath(m[1].trim(), true, output))
    else {
      const tail = /^[.,;:!?)\]]+/.exec(text.slice(re.lastIndex))?.[0] ?? ''
      const math = renderMath(m[2].trim(), false, output)
      // keep a following comma or full stop on the same line as the formula
      parts.push(tail ? `<span class="mw">${math}${escapeHtml(tail)}</span>` : math)
      re.lastIndex += tail.length
    }
    last = re.lastIndex
  }
  pushText(text.slice(last))
  return parts.join('')
}

/** Convert text containing $inline$ and $$display$$ LaTeX plus light markdown to safe HTML. */
export function richToHtml(src: string, output: 'htmlAndMathml' | 'html' = 'htmlAndMathml'): string {
  const paras = src.replace(/\\\$/g, '\u0000').split(/\n{2,}/)
  const html = paras.map((p) => paragraph(p, output))
  return html.length > 1 ? html.map((h) => `<p>${h}</p>`).join('') : html[0] ?? ''
}
