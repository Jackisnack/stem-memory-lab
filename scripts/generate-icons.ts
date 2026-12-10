/**
 * Draws the app icon as SVG and rasterises the PNG sizes with Chrome (puppeteer-core).
 *
 *   npm run icons
 *
 * Writes public/favicon.svg, apple-touch-icon.png, icon-192.png, icon-512.png, icon-maskable-512.png.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pub = path.join(root, 'public')

function chromePath(): string {
  const c = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean) as string[]
  const hit = c.find((p) => fs.existsSync(p))
  if (!hit) throw new Error('Chrome not found – set CHROME_PATH.')
  return hit
}

/** glyph: a summation sign with an orbit ring – "maths + physics". `pad` shrinks it for maskable safe-zone. */
function svg(size: number, opts: { rounded: boolean; pad: number }): string {
  const { rounded, pad } = opts
  const s = 512
  const k = 1 - pad * 2
  const t = (s * pad).toFixed(1)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${s} ${s}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4c6ef5"/><stop offset="1" stop-color="#3b3fcb"/></linearGradient></defs>
<rect width="${s}" height="${s}" ${rounded ? 'rx="112"' : ''} fill="url(#g)"/>
<g transform="translate(${t} ${t}) scale(${k})" fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round">
  <ellipse cx="256" cy="256" rx="196" ry="74" stroke-width="14" opacity=".38" transform="rotate(-28 256 256)"/>
  <path d="M338 132H186l92 124-92 124h156" stroke-width="40"/>
  <circle cx="398" cy="184" r="22" fill="#ffd43b" stroke="none"/>
</g></svg>`
}

async function main() {
  const jobs: Array<[string, number, { rounded: boolean; pad: number }]> = [
    ['apple-touch-icon.png', 180, { rounded: false, pad: 0.04 }],
    ['icon-192.png', 192, { rounded: true, pad: 0 }],
    ['icon-512.png', 512, { rounded: true, pad: 0 }],
    ['icon-maskable-512.png', 512, { rounded: false, pad: 0.16 }], // keep the glyph inside the 80 % safe zone
  ]
  fs.writeFileSync(path.join(pub, 'favicon.svg'), svg(512, { rounded: true, pad: 0 }).replace(/ width="512" height="512"/, ''))
  const browser = await puppeteer.launch({ executablePath: chromePath(), headless: true, args: ['--no-sandbox'] })
  const page = await browser.newPage()
  for (const [name, size, o] of jobs) {
    await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 })
    await page.setContent(`<style>html,body{margin:0;background:transparent}</style>${svg(size, o)}`)
    const buf = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } })
    fs.writeFileSync(path.join(pub, name), buf)
    console.log('wrote', name)
  }
  await browser.close()
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})
