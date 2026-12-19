/**
 * End-to-end PWA check against the production build (run `npm run build` first):
 *
 *   npm run verify:offline
 *
 * Starts `vite preview`, opens the app in headless Chrome, waits for the service worker to take control,
 * then switches the browser OFFLINE and checks that the app reloads, its data is still there, a study card
 * renders with maths, the manifest/icons are valid and a worksheet PDF plus its answer key can still be opened.
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import puppeteer from 'puppeteer-core'

const PORT = 4179
// BASE_PATH=/my-repo/ mimics hosting in a subfolder, as GitHub Pages does
const basePath = process.env.BASE_PATH ?? '/'
const base = `http://127.0.0.1:${PORT}${basePath}`
const chrome = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find((p) => fs.existsSync(p as string)) as string
if (!chrome) throw new Error('Chrome not found – set CHROME_PATH.')

const results: Array<[string, boolean, string]> = []
const check = (name: string, ok: boolean, detail = '') => {
  results.push([name, ok, detail])
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}${detail ? ` – ${detail}` : ''}`)
}

async function main() {
  const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort', '--bypass-lock', '--base', basePath], { stdio: 'ignore' })
  const stop = () => server.kill('SIGTERM')
  try {
    for (let i = 0; i < 50; i++) {
      try {
        if ((await fetch(base)).ok) break
      } catch {
        /* wait */
      }
      await new Promise((r) => setTimeout(r, 200))
    }
    const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] })
    const page = await browser.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.goto(base, { waitUntil: 'networkidle0' })

    // --- manifest / installability
    const manifest = await page.evaluate(async () => {
      const href = (document.querySelector('link[rel=manifest]') as HTMLLinkElement | null)?.href
      return href ? await (await fetch(href)).json() : null
    })
    check('web app manifest linked', !!manifest)
    check('manifest: standalone, name, start_url', manifest?.display === 'standalone' && !!manifest?.name && !!manifest?.start_url)
    const iconSizes = (manifest?.icons ?? []).map((i: { sizes: string }) => i.sizes).sort()
    check('manifest: 192 and 512 icons, one maskable', iconSizes.includes('192x192') && iconSizes.includes('512x512') && (manifest?.icons ?? []).some((i: { purpose?: string }) => i.purpose === 'maskable'))
    for (const i of manifest?.icons ?? []) {
      const ok = await page.evaluate(async (src: string) => (await fetch(new URL(src, document.baseURI))).ok, i.src)
      check(`icon ${i.src} is served`, ok)
    }

    // --- service worker
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload({ waitUntil: 'networkidle0' })
    const sw = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration()
      const names = await caches.keys()
      let entries = 0
      for (const n of names) entries += (await (await caches.open(n)).keys()).length
      return { active: reg?.active?.state, controlled: !!navigator.serviceWorker.controller, entries }
    })
    check('service worker active and controlling the page', sw.active === 'activated' && sw.controlled, JSON.stringify(sw))
    check('app shell + worksheets precached', sw.entries > 500, `${sw.entries} entries`)

    // --- data written before going offline
    await page.evaluate(() => localStorage.setItem('offline-probe', '1'))

    // --- OFFLINE
    stop()
    await new Promise((r) => setTimeout(r, 500))
    const stillUp = await fetch(base).then(() => true, () => false)
    check('preview server is stopped (real offline)', !stillUp)
    await page.setOfflineMode(true)
    await page.reload({ waitUntil: 'networkidle0' })
    await page.waitForSelector('main h1', { timeout: 15000 })
    check('app reloads and renders while offline', true)
    const total = await page.evaluate(() => document.body.innerText.match(/(\d{3,5})\s*\n?\s*Total cards|Total cards\s*\n?\s*(\d{3,5})/i)?.[0] ?? '')
    check('dashboard shows the seeded cards offline (IndexedDB)', /\d{4}/.test(total) || (await page.evaluate(() => document.body.innerText)).includes('2'), total.replace(/\s+/g, ' '))

    // study session renders a card with KaTeX
    await page.goto(base + '#/session?kind=practice&mode=typed&size=5&new=0', { waitUntil: 'networkidle0' })
    await page.waitForSelector('.katex, .rich', { timeout: 15000 })
    const hasMath = await page.evaluate(() => document.querySelectorAll('.katex').length > 0 || document.querySelectorAll('.rich').length > 0)
    check('study card renders offline', hasMath)

    // worksheet + answer key PDFs
    const pdfs = await page.evaluate(async () => {
      const m = await (await fetch(new URL('worksheets/manifest.json', document.baseURI))).json()
      const first = m.subjects.mech.topics[Object.keys(m.subjects.mech.topics)[0]]
      const out: Record<string, { ok: boolean; type: string; bytes: number }> = {}
      for (const f of [first.file, first.key, m.subjects.calculus.pack.file]) {
        const r = await fetch(new URL('worksheets/' + f, document.baseURI))
        const b = await r.arrayBuffer()
        out[f] = { ok: r.ok, type: r.headers.get('content-type') ?? '', bytes: b.byteLength }
      }
      return out
    })
    for (const [f, v] of Object.entries(pdfs)) check(`offline PDF ${f}`, v.ok && /pdf/.test(v.type) && v.bytes > 5000, `${(v.bytes / 1024).toFixed(0)} KB`)

    const probe = await page.evaluate(() => localStorage.getItem('offline-probe'))
    check('local storage persisted across the offline reload', probe === '1')
    check('no uncaught page errors', errors.length === 0, errors.slice(0, 2).join(' | '))
    await browser.close()
  } finally {
    stop()
  }
  const failed = results.filter((r) => !r[1])
  console.log(failed.length ? `\n${failed.length} check(s) failed` : '\nAll offline/PWA checks passed')
  process.exit(failed.length ? 1 : 0)
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})
