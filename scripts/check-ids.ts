/**
 * Review history is keyed on card ids. Run once before changing generators to snapshot the ids
 * (the file is created if missing), and again afterwards to confirm none disappeared.
 *
 *   npx tsx scripts/check-ids.ts ids.txt
 */
import fs from 'node:fs'
import { loadContentFromDisk } from '../src/content/load-node'

const file = process.argv[2]
if (!file) throw new Error('usage: tsx scripts/check-ids.ts <ids file>')
const ids = new Set(loadContentFromDisk().content.cards.map((c) => c.id))
if (!fs.existsSync(file)) {
  fs.writeFileSync(file, [...ids].sort().join('\n'))
  console.log(`saved ${ids.size} ids to ${file}`)
} else {
  const old = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean)
  const lost = old.filter((i) => !ids.has(i))
  console.log(`previous ${old.length}, now ${ids.size}, lost ${lost.length}`)
  process.exit(lost.length ? 1 : 0)
}
