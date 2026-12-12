import { useState } from 'react'
import { parseVerdict, type Mark } from '../lib/marking'
import { Btn, Panel, Textarea } from './ui'

const step = 'grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accentsoft text-xs font-semibold text-accent'

/** Hand-in screen for "mark with Claude": copy a message, paste it into a Claude chat, paste the verdict back. */
export function ClaudeMarking({
  prompt,
  token,
  expected,
  busy,
  onApply,
  onMarkHere,
  onBack,
}: {
  prompt: string
  token: string
  expected: number[]
  busy: boolean
  onApply: (marks: Map<number, Mark>, summary: string) => void
  onMarkHere: () => void
  onBack: () => void
}) {
  const [copied, setCopied] = useState(false)
  const [reply, setReply] = useState('')
  const [error, setError] = useState('')
  const [show, setShow] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt)
    } catch {
      // clipboard blocked: show the text so it can be copied by hand
      setShow(true)
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 4000)
  }
  const paste = async () => {
    try {
      setReply(await navigator.clipboard.readText())
      setError('')
    } catch {
      setError('Your browser did not allow pasting with the button – paste into the box with Cmd/Ctrl+V instead.')
    }
  }
  const apply = () => {
    const parsed = parseVerdict(reply, token, expected)
    if (!parsed.ok) return setError(parsed.error)
    setError('')
    onApply(parsed.marks, parsed.summary)
  }

  return (
    <Panel className="anim-in p-6 sm:p-8">
      <h1 className="text-xl font-semibold">Mark with Claude</h1>
      <p className="mt-1 text-sm text-muted">Your answers are saved. Claude marks the {expected.length} typed {expected.length === 1 ? 'answer' : 'answers'}; the multiple-choice ones are marked here.</p>

      <ol className="mt-5 space-y-5 text-sm">
        <li className="flex gap-3">
          <span className={step}>1</span>
          <div className="min-w-0 flex-1">
            <div className="font-medium">Copy the marking message</div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Btn variant="primary" onClick={() => void copy()}>{copied ? 'Copied ✓' : 'Copy message'}</Btn>
              <button className="text-xs text-muted hover:text-ink hover:underline" onClick={() => setShow((v) => !v)}>{show ? 'Hide' : 'Show'} the message</button>
            </div>
            {show && <textarea readOnly value={prompt} onFocus={(e) => e.currentTarget.select()} className="mt-2 h-48 w-full rounded-lg border border-line bg-surface2 p-2 font-mono text-xs" />}
          </div>
        </li>
        <li className="flex gap-3">
          <span className={step}>2</span>
          <div className="min-w-0 flex-1">
            <div className="font-medium">Paste it into a new chat with Claude and send it</div>
            <a href="https://claude.ai/new" target="_blank" rel="noreferrer" className="mt-2 inline-block text-accent hover:underline">Open claude.ai in a new tab ↗</a>
            <span className="text-muted"> (or use the Claude app)</span>
          </div>
        </li>
        <li className="flex gap-3">
          <span className={step}>3</span>
          <div className="min-w-0 flex-1">
            <div className="font-medium">Copy Claude's reply (the code block) and paste it here</div>
            <Textarea className="mt-2 h-32 font-mono text-xs" value={reply} onChange={(e) => { setReply(e.target.value); setError('') }} placeholder='{"exam":"…","marks":[…],"summary":"…"}' spellCheck={false} />
            {error && <p role="alert" className="mt-2 text-sm text-bad">{error}</p>}
            <div className="mt-2 flex flex-wrap gap-2">
              <Btn variant="primary" disabled={!reply.trim() || busy} onClick={apply}>Apply marks</Btn>
              <Btn variant="ghost" onClick={() => void paste()}>Paste from clipboard</Btn>
            </div>
          </div>
        </li>
      </ol>

      <div className="mt-7 flex flex-wrap items-center gap-2 border-t border-line pt-4 text-sm">
        <Btn variant="ghost" onClick={onBack}>← Back to the exam</Btn>
        <Btn variant="ghost" className="ml-auto" disabled={busy} onClick={onMarkHere}>No Claude right now – mark it here instead</Btn>
      </div>
    </Panel>
  )
}
