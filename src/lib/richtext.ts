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

/** Convert text containing $inline$ and $$display$$ LaTeX plus light markdown to safe HTML. */
export function richToHtml(src: string, output: 'htmlAndMathml' | 'html' = 'htmlAndMathml'): string {
  const text = src.replace(/\\\$/g, '\u0000')
  const parts: string[] = []
  const re = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g
  let last = 0
  let m: RegExpExecArray | null
  const pushText = (chunk: string) => {
    if (!chunk) return
    const paras = chunk.split(/\n{2,}/)
    paras.forEach((p, i) => {
      const html = inlineMarkdown(p).replace(/\n/g, '<br/>').replace(/\u0000/g, '$')
      parts.push(paras.length > 1 ? `<p>${html}</p>` : html)
      void i
    })
  }
  while ((m = re.exec(text))) {
    pushText(text.slice(last, m.index))
    if (m[1] !== undefined) parts.push(renderMath(m[1].trim(), true, output))
    else parts.push(renderMath(m[2].trim(), false, output))
    last = re.lastIndex
  }
  pushText(text.slice(last))
  return parts.join('')
}

