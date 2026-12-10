import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { loadContentFromDisk } from '../src/content/load-node'
import type { WorksheetManifest } from '../src/lib/worksheets'

const dir = path.resolve(__dirname, '..', 'public', 'worksheets')
const manifest: WorksheetManifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'))
const content = loadContentFromDisk().content

describe('bundled PDF worksheets', () => {
  it('has a worksheet and a separate answer key for every built-in topic', () => {
    for (const s of content.subjects) {
      const entry = manifest.subjects[s.id]
      expect(entry, s.name).toBeDefined()
      for (const t of content.topics.filter((x) => x.subjectId === s.id)) {
        const e = entry.topics[t.id]
        expect(e, t.name).toBeDefined()
        expect(e.file).not.toBe(e.key)
      }
      expect(entry.pack, `${s.name} mixed review`).toBeDefined()
    }
  })

  it('every listed file exists, is a PDF, and matches the manifest', async () => {
    const entries = Object.values(manifest.subjects).flatMap((s) => [...Object.values(s.topics), ...(s.pack ? [s.pack] : [])])
    expect(entries.length).toBeGreaterThanOrEqual(238)
    // sample (loading all ~500 PDFs would be slow): every 9th plus the first and last
    const sample = entries.filter((_, i) => i % 9 === 0 || i === entries.length - 1)
    for (const e of entries) {
      for (const f of [e.file, e.key]) {
        const p = path.join(dir, f)
        expect(fs.existsSync(p), f).toBe(true)
        expect(fs.readFileSync(p).subarray(0, 5).toString()).toBe('%PDF-')
      }
    }
    for (const e of sample) {
      const ws = await PDFDocument.load(fs.readFileSync(path.join(dir, e.file)))
      const key = await PDFDocument.load(fs.readFileSync(path.join(dir, e.key)))
      expect(ws.getPageCount()).toBe(e.pages)
      expect(key.getPageCount()).toBe(e.keyPages)
      const { width, height } = ws.getPage(0).getSize()
      expect(Math.abs(width - 595.28)).toBeLessThan(1.5) // A4
      expect(Math.abs(height - 841.89)).toBeLessThan(1.5)
      expect(e.exercises).toBeGreaterThanOrEqual(3)
    }
  })

  it('stays a reasonable size for an offline-first app', () => {
    let bytes = 0
    const walk = (d: string) => fs.readdirSync(d, { withFileTypes: true }).forEach((f) => (f.isDirectory() ? walk(path.join(d, f.name)) : (bytes += fs.statSync(path.join(d, f.name)).size)))
    walk(dir)
    expect(bytes).toBeLessThan(80 * 1024 * 1024)
  })
})
