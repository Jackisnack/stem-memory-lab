/**
 * Generates the printable A4 worksheets (and a separate answer-key PDF for each) that ship with the app.
 *
 *   npm run worksheets
 *
 * Output goes to public/worksheets/<subject>/<topic>.pdf, <topic>-key.pdf and manifest.json; Vite copies the
 * folder into the build and the service worker precaches it, so every worksheet works offline.
 *
 * Exercises are the built-in cards themselves (hand-written and code-computed), so the answer keys are
 * exactly as verified as the flashcards. Selection is deterministic: re-running gives identical sheets.
 *
 * Needs Google Chrome (or set CHROME_PATH) – puppeteer-core drives it to print the HTML to PDF.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import puppeteer from 'puppeteer-core'
import { PDFDocument } from 'pdf-lib'
import { loadContentFromDisk, loadLearningFromDisk } from '../src/content/load-node'
import { richToHtml } from '../src/lib/richtext'
import { hash53 } from '../src/lib/util'
import type { CardSeed, Difficulty, Lesson } from '../src/lib/types'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(root, 'public', 'worksheets')
const katexCss = pathToFileURL(path.join(root, 'node_modules', 'katex', 'dist', 'katex.min.css')).href

const PER_TOPIC = 12
const PER_TOPIC_QUICK = 16 // topics made only of short mental-arithmetic items
const PER_PACK = 24

function chromePath(): string {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean) as string[]
  const hit = candidates.find((p) => fs.existsSync(p))
  if (!hit) throw new Error('Chrome not found – set CHROME_PATH to a Chrome/Chromium executable.')
  return hit
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const rich = (s: string) => richToHtml(s, 'html')

/** working space (mm) for an exercise, by kind and difficulty */
function space(c: CardSeed): number {
  const d = c.difficulty as Difficulty
  switch (c.type) {
    case 'arithmetic':
      return 11 + 3 * (d - 1)
    case 'memorization':
      return 13
    case 'conceptual':
      return 20 + 4 * (d - 1)
    default:
      return 28 + 10 * (d - 1)
  }
}

const jitter = (c: CardSeed, salt: string) => hash53(c.id, hash53(salt) & 0xffff)

/** pick `n` exercises for a topic: prefer problems over pure recall, then order basic → challenging */
function pick(cards: CardSeed[], n: number, salt: string): CardSeed[] {
  const shuffled = [...cards].sort((a, b) => jitter(a, salt) - jitter(b, salt))
  const recall = shuffled.filter((c) => c.type === 'memorization')
  const rest = shuffled.filter((c) => c.type !== 'memorization')
  const maxRecall = Math.max(2, Math.floor(n * 0.3))
  const chosen = rest.slice(0, n)
  for (const c of recall) {
    if (chosen.length >= n) break
    if (chosen.length >= n - maxRecall && chosen.filter((x) => x.type === 'memorization').length >= maxRecall) break
    chosen.push(c)
  }
  for (const c of shuffled) {
    if (chosen.length >= n) break
    if (!chosen.includes(c)) chosen.push(c)
  }
  // spread difficulty: stable sort keeps the shuffled order inside a level
  return chosen.slice(0, n).sort((a, b) => a.difficulty - b.difficulty)
}

/** Fallback hint: the opening words of the worked explanation, when they describe a method without numbers or maths. */
function methodHint(c: CardSeed): string {
  const lead = (c.explanation.split(/[:.$\n]/)[0] ?? '').trim()
  if (lead.length < 12 || lead.length > 110 || /\d|\\/.test(lead)) return ''
  return `<em>Method</em>${esc(lead)}.`
}

const CSS = `
@page { size: A4; margin: 15mm 16mm 17mm 16mm }
* { box-sizing: border-box }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact }
body { font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; font-size: 10.5pt; line-height: 1.38; color: #14161a; margin: 0 }
.katex { font-size: 1.06em }
.katex-display { margin: 0.5em 0 }
header.top { border-bottom: 2px solid #14161a; padding-bottom: 5mm; margin-bottom: 6mm }
.kicker { font-size: 8pt; letter-spacing: .14em; text-transform: uppercase; color: #5b6270; font-weight: 700 }
h1 { font-size: 19pt; line-height: 1.15; margin: 1.5mm 0 0; font-weight: 700 }
h1 small { display: block; font-size: 10.5pt; font-weight: 400; color: #4a5160; margin-top: 1.5mm }
.fields { display: flex; gap: 8mm; margin-top: 5mm; font-size: 9.5pt; color: #3a4150 }
.fields span { display: flex; align-items: flex-end; gap: 2mm; flex: 1 }
.fields span.score { flex: 0 0 34mm }
.fields i { flex: 1; border-bottom: 1px solid #14161a; height: 4.5mm; display: block }
.note { font-size: 9pt; color: #4a5160; margin: 0 0 5mm }
.ex { break-inside: avoid; margin: 0 0 5.5mm; display: grid; grid-template-columns: 8mm 1fr; column-gap: 1mm }
.ex .n { font-weight: 700; font-size: 11pt; padding-top: .3mm }
.ex .tags { font-size: 7.5pt; color: #6a7180; margin-top: .5mm; letter-spacing: .02em }
.ex .q { padding-right: 1mm }
.ex .work { margin-top: 2mm; border: 1px solid #c9ced8; border-radius: 1.5mm;
  background-image: repeating-linear-gradient(to bottom, transparent 0, transparent 6.9mm, #e4e7ee 6.9mm, #e4e7ee 7.2mm) }
.ex .ans { margin-top: 2mm; font-size: 9.5pt; color: #3a4150; display: flex; align-items: flex-end; gap: 2mm }
.ex .ans i { flex: 1; border-bottom: 1px solid #14161a; height: 4.5mm; display: block; max-width: 80mm }
.ex.key { grid-template-columns: 8mm 1fr; margin-bottom: 4.2mm }
.ex.key .a { margin-top: 1.2mm; padding: 1.4mm 2.6mm; background: #eef3ff; border-left: 1.2mm solid #3b5bdb; border-radius: 0 1.2mm 1.2mm 0; font-weight: 700 }
.ex.key .x { margin-top: 1.4mm; font-size: 9.6pt; color: #2a3140 }
.ex.key .x b { color: #5b6270; font-weight: 700; font-size: 8pt; letter-spacing: .08em; text-transform: uppercase }
.hints { break-before: page }
.hints h2 { font-size: 14pt; margin: 0 0 1.5mm }
.hints .lead { font-size: 9.5pt; color: #4a5160; margin: 0 0 5mm }
.hint { display: grid; grid-template-columns: 8mm 1fr; margin: 0 0 3mm; break-inside: avoid; font-size: 10pt }
.hint .n { font-weight: 700 }
.hint .t { color: #14161a }
.hint .t em { color: #6a7180; font-style: normal; font-size: 8.5pt; letter-spacing: .06em; text-transform: uppercase; margin-right: 1.5mm }
.guide { break-after: page }
.guide h2 { font-size: 14pt; margin: 0 0 4mm }
.lesson { margin: 0 0 6mm; padding-bottom: 5mm; border-bottom: 1px solid #c9ced8 }
.lesson h3 { font-size: 11.5pt; margin: 0 0 1.5mm; break-after: avoid }
.lesson p { margin: 0 0 1.8mm }
.lesson .rule { padding: 1.6mm 2.8mm; background: #eef3ff; border-left: 1.2mm solid #3b5bdb; break-inside: avoid }
.lesson ol { margin: 1mm 0 1.8mm; padding-left: 6mm }
.lesson li { margin-bottom: 1.2mm; break-inside: avoid }
.lesson .warn { font-size: 9.5pt; color: #5b4300; break-inside: avoid }
`

interface Sheet {
  /** instructional pages printed before the exercises */
  lessons?: Lesson[]
  title: string
  subtitle: string
  kicker: string
  cards: CardSeed[]
  topicName: (c: CardSeed) => string
  intro: string
}

const DIFF = ['', 'Basic', 'Intermediate', 'Challenging']

function guide(lessons: Lesson[]): string {
  const items = lessons
    .map(
      (l) => `<article class="lesson"><h3>${rich(l.title)}</h3><p>${rich(l.why)}</p>${l.rule ? `<p class="rule">${rich(l.rule)}</p>` : ''}
<p><strong>Example.</strong> ${rich(l.example)}</p>
<ol>${l.steps.map((s) => `<li>${s.title ? `<strong>${rich(s.title)}.</strong> ` : ''}${rich(s.body)}</li>`).join('')}</ol>
${l.warn ? `<p class="warn"><strong>Watch out:</strong> ${rich(l.warn)}</p>` : ''}</article>`,
    )
    .join('\n')
  return `<section class="guide"><h2>How it works</h2>${items}</section>`
}

function html(body: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${katexCss}"><style>${CSS}</style></head><body>${body}</body></html>`
}

function header(s: Sheet, key: boolean): string {
  return `<header class="top">
  <div class="kicker">STEM Memory Lab · ${esc(s.kicker)}${key ? ' · Answer key' : ' · Worksheet'}</div>
  <h1>${esc(s.title)}<small>${esc(s.subtitle)}</small></h1>
  ${key ? '' : '<div class="fields"><span>Name <i></i></span><span>Date <i></i></span><span class="score">Score <i></i> / ' + s.cards.length + '</span></div>'}
</header>`
}

function worksheetHtml(s: Sheet): string {
  const ex = s.cards
    .map((c, i) => {
      const tag = [DIFF[c.difficulty], s.topicName(c)].filter(Boolean).join(' · ')
      return `<section class="ex"><div class="n">${i + 1}.</div><div class="q">${rich(c.question)}<div class="tags">${esc(tag)}</div><div class="work" style="height:${space(c)}mm"></div><div class="ans">Answer <i></i></div></div></section>`
    })
    .join('\n')
  const hints = s.cards
    .map((c, i) => {
      const text = c.hint ? rich(c.hint) : c.formula ? `<em>Formula</em>${rich(c.formula.includes('$') ? c.formula : `$${c.formula}$`)}` : methodHint(c)
      return text ? `<div class="hint"><div class="n">${i + 1}.</div><div class="t">${text}</div></div>` : ''
    })
    .filter(Boolean)
    .join('\n')
  const hintPage = `<section class="hints"><h2>Hints</h2><p class="lead">Try each exercise first. Look here only when you are stuck – the full worked solutions are in the separate answer key.</p>${hints || '<p class="lead">No hints for this sheet – every exercise uses ideas from the topic itself.</p>'}</section>`
  return html(`${header(s, false)}${s.lessons?.length ? guide(s.lessons) : ''}<p class="note">${esc(s.intro)}</p>${ex}${hintPage}`)
}

function keyHtml(s: Sheet): string {
  const ex = s.cards
    .map(
      (c, i) => `<section class="ex key"><div class="n">${i + 1}.</div><div>
<div class="q">${rich(c.question)}</div>
<div class="a">${rich(c.answer)}</div>
${c.explanation ? `<div class="x"><b>Why</b>&nbsp; ${rich(c.explanation)}</div>` : ''}
</div></section>`,
    )
    .join('\n')
  return html(`${header(s, true)}<p class="note">Check your work against these answers, then re-read the explanation for anything you missed.</p>${ex}`)
}

async function main() {
  const built = loadContentFromDisk()
  if (built.errors.length) throw new Error('Content has errors – run `npm run verify` first.\n' + built.errors.slice(0, 5).join('\n'))
  const { subjects, topics, cards } = built.content
  const learning = loadLearningFromDisk()
  if (learning.errors.length) throw new Error('Lessons have errors – run `npm run verify` first.')

  const browser = await puppeteer.launch({ executablePath: chromePath(), headless: true, args: ['--no-sandbox', '--font-render-hinting=none'] })
  const page = await browser.newPage()
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stem-ws-'))
  const tmpFile = path.join(tmp, 'sheet.html')

  const footer = (label: string) =>
    `<div style="width:100%;font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;font-size:7.5pt;color:#6a7180;padding:0 16mm;display:flex;justify-content:space-between"><span>${esc(label)}</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`

  async function render(markup: string, label: string, file: string): Promise<number> {
    fs.writeFileSync(tmpFile, markup)
    await page.goto(pathToFileURL(tmpFile).href, { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready)
    const buf = await page.pdf({
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate: footer(label),
      margin: { top: '15mm', bottom: '17mm', left: '16mm', right: '16mm' },
      tagged: false,
    })
    // re-save through pdf-lib: object streams make the file smaller and set tidy metadata
    const doc = await PDFDocument.load(buf)
    doc.setTitle(label)
    doc.setAuthor('STEM Memory Lab')
    doc.setCreator('STEM Memory Lab')
    doc.setProducer('STEM Memory Lab')
    const out = await doc.save({ useObjectStreams: true })
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, out)
    return doc.getPageCount()
  }

  if (!process.env.ONLY) fs.rmSync(outDir, { recursive: true, force: true })
  fs.mkdirSync(outDir, { recursive: true })

  const manifest: {
    generated: string
    paper: string
    subjects: Record<string, { pack?: Entry; topics: Record<string, Entry> }>
  } = { generated: new Date().toISOString().slice(0, 10), paper: 'A4', subjects: {} }
  type Entry = { file: string; key: string; exercises: number; pages: number; keyPages: number }

  async function build(sheet: Sheet, rel: string): Promise<Entry> {
    const file = `${rel}.pdf`
    const key = `${rel}-key.pdf`
    const pages = await render(worksheetHtml(sheet), `${sheet.title} – worksheet`, path.join(outDir, file))
    const keyPages = await render(keyHtml(sheet), `${sheet.title} – answer key`, path.join(outDir, key))
    return { file, key, exercises: sheet.cards.length, pages, keyPages }
  }

  const topicById = new Map(topics.map((t) => [t.id, t]))
  let sheets = 0
  for (const s of subjects) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(s.id)) continue
    const sTopics = topics.filter((t) => t.subjectId === s.id)
    const entry: { pack?: Entry; topics: Record<string, Entry> } = { topics: {} }
    const pools = new Map<string, CardSeed[]>()
    for (const t of sTopics) pools.set(t.id, cards.filter((c) => c.topicId === t.id))

    for (const t of sTopics) {
      const pool = pools.get(t.id)!
      if (!pool.length) continue
      const quick = pool.every((c) => c.type === 'arithmetic')
      const chosen = pick(pool, quick ? PER_TOPIC_QUICK : PER_TOPIC, t.id)
      const slug = t.id.slice(s.id.length + 1)
      entry.topics[t.id] = await build(
        {
          title: t.name,
          subtitle: s.name + (t.section ? ` · ${t.section}` : ''),
          kicker: s.name,
          cards: chosen,
          topicName: () => '',
          lessons: learning.lessonsByTopic.get(t.id),
          intro: `${chosen.length} exercises, ordered from basic to challenging. Work on paper, no calculator unless the question needs one. Give units where they apply.`,
        },
        `${s.id}/${slug}`,
      )
      sheets++
      if (sheets % 25 === 0) console.log(`  ${sheets} worksheets…`)
    }

    // mixed-review pack: round-robin across topics so every area appears
    const order = sTopics.filter((t) => pools.get(t.id)!.length).sort((a, b) => hash53(a.id, 7) - hash53(b.id, 7))
    if (order.length >= 3) {
      const taken = new Map<string, CardSeed[]>(order.map((t) => [t.id, pick(pools.get(t.id)!, PER_PACK, `pack/${t.id}`)]))
      const pack: CardSeed[] = []
      for (let round = 0; pack.length < PER_PACK && round < PER_PACK; round++) {
        for (const t of order) {
          const c = taken.get(t.id)![round]
          if (c && pack.length < PER_PACK) pack.push(c)
        }
      }
      pack.sort((a, b) => a.difficulty - b.difficulty)
      entry.pack = await build(
        {
          title: `${s.name}: mixed review`,
          subtitle: `${pack.length} exercises drawn from across the subject`,
          kicker: s.name,
          cards: pack,
          topicName: (c) => topicById.get(c.topicId)?.name ?? '',
          intro: `${pack.length} exercises from different topics, ordered from basic to challenging. The topic is printed under each question.`,
        },
        `${s.id}/_mixed-review`,
      )
      sheets++
    }
    manifest.subjects[s.id] = entry
  }
  await browser.close()
  fs.rmSync(tmp, { recursive: true, force: true })
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest))

  let bytes = 0
  const walk = (d: string) => {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) f.isDirectory() ? walk(path.join(d, f.name)) : (bytes += fs.statSync(path.join(d, f.name)).size)
  }
  walk(outDir)
  console.log(`\nWrote ${sheets} worksheets (+ answer keys) to public/worksheets – ${(bytes / 1e6).toFixed(1)} MB`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
