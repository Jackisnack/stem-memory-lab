import { loadContentFromDisk, loadLearningFromDisk } from '../src/content/load-node'
import { verify, verifyLearning } from '../src/content/verify'

const built = loadContentFromDisk()
const min = Number(process.argv[2] ?? 3)
const { issues, perTopic } = verify(built, { minPerTopic: min })
const learning = loadLearningFromDisk()
issues.push(...verifyLearning(built, learning))

const subjects = built.content.subjects
console.log('\nCards per subject')
for (const s of subjects) {
  const topics = built.content.topics.filter((t) => t.subjectId === s.id)
  const n = topics.reduce((a, t) => a + (perTopic.get(t.id) ?? 0), 0)
  const thin = topics.filter((t) => (perTopic.get(t.id) ?? 0) < min).length
  console.log(`  ${s.id.padEnd(8)} ${String(n).padStart(4)} cards · ${String(topics.length).padStart(3)} topics${thin ? ` · ${thin} below ${min}` : ''}`)
}
console.log(`  TOTAL    ${built.content.cards.length} cards, ${built.content.topics.length} topics`)
console.log(`  LEARNING ${learning.sets.length} concept sets, ${learning.lessons.length} lessons`)
// a "full" lesson has an idea, two or more worked examples, three or more practice questions and a recap
const full = (l: (typeof learning.lessons)[number]) => !!l.idea && l.examples.length >= 2 && l.practice.length >= 3 && l.recap.length > 0
for (const s of subjects.filter((x) => x.group === 'Mathematics')) {
  const mine = learning.lessons.filter((l) => l.subjectId === s.id)
  const figs = mine.reduce((n, l) => n + l.ideaFigs.length + l.ruleFigs.length + l.examples.reduce((m, e) => m + (e.fig ? 1 : 0) + e.steps.filter((x) => x.fig).length, 0), 0)
  console.log(`    ${s.id.padEnd(8)} ${String(mine.filter(full).length).padStart(3)}/${String(mine.length).padEnd(3)} full lessons · ${figs} diagrams`)
}

const byKind = new Map<string, number>()
for (const i of issues) byKind.set(i.kind, (byKind.get(i.kind) ?? 0) + 1)
console.log('\nIssues:', issues.length ? Object.fromEntries(byKind) : 'none')
for (const i of issues.slice(0, Number(process.env.MAX ?? 60))) console.log(` - [${i.kind}] ${i.topic} :: ${i.detail}  (${i.id})`)
if (issues.length > Number(process.env.MAX ?? 60)) console.log(`   …and ${issues.length - Number(process.env.MAX ?? 60)} more`)
process.exit(issues.length ? 1 : 0)
