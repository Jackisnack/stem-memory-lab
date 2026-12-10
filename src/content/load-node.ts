/** Node-side loader (worksheet generator, verification script, tests). */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildContent } from './build'
import { buildLearning } from './learning-content'

const here = path.dirname(fileURLToPath(import.meta.url))

export function loadContentFromDisk() {
  const curriculum = fs.readFileSync(path.join(here, 'curriculum.txt'), 'utf8')
  const dir = path.join(here, 'data')
  const files: Record<string, string> = {}
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.txt')).sort()) files[f] = fs.readFileSync(path.join(dir, f), 'utf8')
  return buildContent(curriculum, files)
}

export function loadLearningFromDisk() {
  const read = (p: string) => fs.readFileSync(path.join(here, p), 'utf8')
  const files: Record<string, string> = {}
  for (const f of fs.readdirSync(path.join(here, 'lessons')).filter((x) => x.endsWith('.txt')).sort()) files[f] = read(path.join('lessons', f))
  return buildLearning(read('curriculum.txt'), read('sets.txt'), files)
}
