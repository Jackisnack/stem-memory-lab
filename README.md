# STEM Memory Lab

A personal, offline-first PWA for long-term retention of **Physics** and **Mathematics** (12 subjects, 238 topics, ~3,200 cards, 163 maths lessons (52 in the full format)) using spaced repetition (FSRS). No backend, accounts, paid APIs or subscriptions: everything lives in your browser's IndexedDB.

| Physics | Mathematics |
|---|---|
| Classical Mechanics · Electricity & Magnetism · Waves & Optics · Thermodynamics · Relativity · Intro Quantum · Modern & Nuclear | Fast Mental Maths · Pre-Algebra & Algebra Essentials · Trigonometry · Calculus · Linear Algebra |

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173
```

Production build and local preview:

```bash
npm run build        # type-check + vite build + service worker (dist/)
npm run preview      # http://127.0.0.1:4173
```

`dist/` is a static site: host it anywhere (GitHub Pages, Netlify, any static server) or just run `npm run preview`. The app uses hash routing, so no server rewrites are needed. Open it once online; after that it works fully offline. Use the browser's "Install" / "Add to Home Screen" to install it.

## Lessons, Learned and reevaluation (mathematics)

- **28 concept sets** (for example *Roots & Powers*) group the 151 maths topics.
- **Lessons come in two formats.** The 52 **Algebra** lessons are full lessons, played in parts with a progress bar (Idea, Example 1…n, Practice, Recap): a multi-paragraph explanation with **diagrams** (graphs, live sliders, number lines, area models, Pascal's triangle, balances, function machines, tables), worked examples revealed one step at a time, warnings, **3 practice questions that must all be answered**, and a recap. Showing a solution is allowed, but the lesson is then marked ↻ "needs another go" rather than done. The other 111 lessons (Mental Maths, Trigonometry, Calculus, Linear Algebra) are still in the older short format (idea, rule, one example, one question) and are next to be rewritten.
- A lesson page shows a map of the topic's lessons (✓ done, ↻ revisit, current) and, when you finish, offers **Study this topic's cards** or **Back to** wherever you came from. Nothing auto-advances to the next lesson.
- Sections on a subject page and groups on the Learned page **collapse**, and "Show only this" folds everything else away.
- In a scheduled session, a topic's lessons appear before its first new card. New cards are introduced a few topics at a time (5 per topic). Any card's feedback screen can reopen its lesson.
- **Learned** page: a set moves there once all its lessons are done, or once you pass its exam.
- **Reevaluate / Test out**: a 20-question exam across the set, no hints or feedback until you hand it in, pass mark 80%. Wrong answers are rated *Again* so they come back soon; "My answer was right" undoes that for a typed answer.

### Section exams and marking with Claude

Every named section of a mathematics subject (18 in total, e.g. *Algebra → Equations*) has its own exam: 20 questions across the section's topics, 80% pass mark. Start one from the section heading on the subject page or from the **Section exams** list on the Learned page.

- Typed questions have an optional **working** box. An unfinished exam is kept in the browser, so you can leave and **resume**.
- On hand-in choose **Mark it here** (the app's own checker) or **Mark with Claude**: the app writes a marking message with your answers, working and the reference answers; paste it into a chat on claude.ai (or the Claude app), then paste Claude's JSON reply back. Claude can give half marks and a one-line comment per mistake; multiple-choice questions are always marked by the app. No API key or extra cost, only your Claude subscription.
- The reply must carry the exam's code and cover every question, otherwise the app says what is wrong and nothing is recorded. Half marks count 0.5 and are rescheduled like mistakes; **My answer was right** still overrules a mark.

Sets live in `src/content/sets.txt`, lessons in `src/content/lessons/*.txt` (format documented at the top of `src/content/lessons-format.ts`; diagram kinds are listed in `src/lib/figures.ts`, e.g. `fig: graph fn=x^2-4 mark=roots :: caption`). `npm run verify` also validates every figure and prints how many lessons per subject are in the full format. `npm run verify` checks that every maths topic has a set and a lesson, that all maths renders, and that each lesson's own answer passes the checker. Lessons are not editable inside the app.

## Features

- **Study modes** – Typed answer (auto-checked, then Again / Hard / Good / Easy) and 4-option multiple choice with explanations and mistake tracking. Mix subjects/topics in one session.
- **Answer checking** that never marks formatting alone as wrong: equivalent fractions/decimals, decimal comma, tolerances, algebraic equivalence (`2 sin x cos x` = `sin 2x`), optional units with prefixes (`4.7 kΩ`), multiple accepted answers, keyword matching for conceptual answers, lists, tuples and matrices.
- **FSRS scheduling** via `ts-fsrs`; due queue, new-card limits, per-card history.
- **Dashboard** – total/studied/mastered/due, accuracy, streak, per-subject performance, weakest topics, history, and a *non-blocking* target date (31 Dec 2026, editable in Settings).
- **Card management** – create/edit/delete, custom subjects and topics, important flag, hints/explanations, search and filters, JSON export/import, CSV import, per-subject progress reset (keeps the cards).
- **PDF worksheets** – 250 pre-generated A4 worksheets (one per topic, plus one mixed-review pack per subject), each with a separate answer-key PDF and hints on the last page (maths topic sheets start with a "How it works" page). Bundled with the app and precached for offline use. Open them from the Worksheets page.
- **Dark / light theme**, collapsible sidebar, distraction-free study view, responsive layout.

### Keyboard shortcuts (study session)

| Key | Action |
|---|---|
| `Enter` | Check answer / accept the suggested grade |
| `1`–`4` | Grade Again / Hard / Good / Easy (after feedback); choose option (multiple choice) |
| `A`–`D` | Choose option (multiple choice) |
| `Alt+H` | Toggle hint |
| `Alt+S` | Star / unstar the card |
| `Alt+A` | Give up (show the answer) |
| `?` | Show shortcut help |
| `Esc` | Leave the session |

## Project layout

```
src/
  content/          curriculum + card sources
    curriculum.txt    subjects → topics (the 238-topic tree)
    data/*.txt        hand-written cards in the plain-text card format
    gen/*.ts          generators for numeric cards (answers computed in code)
    generators.ts     registers the generators
    verify.ts         content verifier
  lib/              checker, math-expression parser, units, FSRS scheduler,
                    Dexie database, import/export, queue building, stats
  pages/ components/ hooks/
scripts/            worksheets, icons, content verifier, offline verifier
public/worksheets/  generated PDFs + manifest.json
tests/              vitest suites
```

## Card format

Cards are plain text so they are easy to write and diff. A file has `# subject` headers, `## Topic` headers, then blank-line-separated cards:

```
## Photoelectric effect
Q: State Einstein's photoelectric equation.
A: $K_{\max}=hf-\phi$
chk: expr :: h*f-phi
alt: $hf=\phi+K_{\max}$
x: A photon of energy $hf$ ejects an electron if $hf\ge\phi$.
w: $K_{\max}=hf+\phi$ || $K_{\max}=\dfrac{hf}{\phi}$ || $K_{\max}=\phi-hf$
m: m1*
```

| Field | Meaning |
|---|---|
| `Q:` / `A:` | Question and model answer (Markdown-ish text with `$…$` / `$$…$$` KaTeX) |
| `alt:` | Extra accepted answer (repeatable) |
| `x:` | Explanation shown after answering |
| `h:` | Hint (optional, not penalised) |
| `f:` | Formula shown on the card/worksheet |
| `w:` | Wrong options for multiple choice, separated by ` \|\| ` (three of them; if absent, distractors are generated) |
| `u:` | Unit |
| `chk:` | `mode [options] [:: payload]`. Modes `text`, `kw`, `num`, `expr`, `list`, `tuple`, `mat`. Options `tol=` `abs=` `u=` `val=` `vars=` `ur` `simp` `ord` `fact` `intc`. For `kw` the payload is groups separated by `;`, alternatives by `\|` |
| `calc:` | Expression evaluated to produce the numeric answer |
| `m:` | Meta: type (`m` method, `a` application, `c` concept, `p` "when/how to use") + difficulty 1–3, `*` = important |
| `id:` | Optional stable id (otherwise derived from topic + question hash) |

Physics constants available to generators are in `src/content/format.ts` (`PHYS_CONSTANTS`).

### Generators

Computed physics, trig, algebra, calculus, linear-algebra and mental-maths cards come from seeded generators in `src/content/gen/`. They are **deterministic** (seeded per `subject/topic`), so card ids are stable across rebuilds and your review history is never orphaned. Numeric answers are always computed in code, never typed by hand.

### Verifying content

```bash
npm run verify              # whole library
MAX=200 npm run verify      # print up to 200 issues (default 60)
```

The verifier checks that every card parses, KaTeX renders, the card's own answer passes its checker, generated distractors are *rejected* by the checker, equivalence identities hold, there are no duplicates, and every topic has coverage. The current library reports `Issues: none` at 3,199 cards.

## Worksheets

```bash
npx tsx scripts/check-ids.ts ids.txt   # after generator changes: no card id (and so no history) was lost
npm run worksheets          # regenerate all PDFs + manifest (needs Chrome/Chromium)
ONLY=thermo npm run worksheets   # one subject – NOTE: rewrites manifest.json with only that subject
```

Uses `puppeteer-core` driving a local headless Chrome, KaTeX CSS from `node_modules`, then `pdf-lib` to re-save. Each topic gets 12 exercises (16 for pure-arithmetic topics, 24 per mixed pack), ordered by difficulty, with working space sized to the question type. The answer key is a separate file. Run the full command (not `ONLY`) before committing so the manifest stays complete. Output is ~46 MB in total (≈70 KB per PDF).

## Icons

```bash
npm run icons               # regenerates favicon, apple-touch-icon, 192/512 and maskable icons
```

## PWA and offline

`vite-plugin-pwa` generates a Workbox service worker (auto-update) that precaches the app shell, fonts, icons and all worksheet PDFs (~536 entries, ≈47 MB). PDFs are excluded from the SPA navigation fallback.

```bash
npm run build && npm run verify:offline
```

`verify:offline` serves the build, drives headless Chrome, waits for the service worker to take control, **stops the server**, then reloads and checks: app renders, IndexedDB data is intact, a study card renders, worksheet and answer-key PDFs open, and there are no page errors.

## Tests

```bash
npm test
```

Covers answer checking (including regressions), content library, IndexedDB persistence/progress, FSRS scheduling, import/export, worksheet manifest and PDF files (A4, page counts, key present).

## Publishing with GitHub Pages

`.github/workflows/deploy.yml` tests, builds and deploys the app on every push to `main`. Worksheet PDFs are committed, so the workflow does not need Chrome. Once, from the project folder (needs the [GitHub CLI](https://cli.github.com)):

```bash
git init -b main
git add -A
git commit -m "STEM Memory Lab"
gh repo create stem-memory-lab --public --source=. --push
gh api -X POST "repos/{owner}/{repo}/pages" -f build_type=workflow
gh workflow run deploy.yml
```

The app then lives at `https://<your-username>.github.io/stem-memory-lab/`. The repository and the site are public. Commits record your Git email address; to hide it, first set `git config user.email` to the `noreply` address shown under GitHub → Settings → Emails.

Progress is stored per browser and per address, so move your own with **Library → export / import**. To check the build behaves under a subfolder: `BASE_PATH=/stem-memory-lab/ npm run verify:offline` (after `npm run build`).

## Backup and data

All data is local to the browser profile. Use the **Library** page to export a JSON backup (cards, progress, settings) and to import one, restore it, or move to another device. Settings holds the theme, target date, session size, new cards per session and FSRS desired retention. Clearing site data erases progress, so export periodically.

## Notes and limitations

- Offline behaviour was verified with the scripted headless-Chrome test above. It has **not** been tested on a physical iPhone/iPad; iOS "Add to Home Screen" and its storage eviction rules may behave differently.
- The precache is large (~47 MB) because of the bundled PDFs; the first online load downloads all of it.
- Per-topic card counts are uneven (minimum 6); the library is designed to be extended by dropping cards into `src/content/data/*.txt` or adding generator templates, or by adding cards in the app.
- Worksheet hints for some mathematics topics are generic method hints rather than exercise-specific ones.
