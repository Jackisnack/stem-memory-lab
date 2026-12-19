export type QType = 'memorization' | 'arithmetic' | 'conceptual' | 'computational'
export type Difficulty = 1 | 2 | 3
export type CheckMode = 'text' | 'kw' | 'num' | 'expr' | 'list' | 'tuple' | 'mat'

export const QTYPE_LABEL: Record<QType, string> = {
  memorization: 'Memorization',
  arithmetic: 'Mental arithmetic',
  conceptual: 'Conceptual',
  computational: 'Computational',
}
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { 1: 'Basic', 2: 'Intermediate', 3: 'Challenging' }

export interface CheckSpec {
  mode: CheckMode
  /** num: expected value (SI-agnostic; expressed in the card's own unit) */
  value?: number
  /** relative tolerance, e.g. 0.01 = 1 % */
  tol?: number
  /** absolute tolerance */
  abs?: number
  /** unit string for num mode, e.g. "m/s^2" */
  unit?: string
  unitRequired?: boolean
  /** num: input fractions must be in lowest terms */
  simplified?: boolean
  /** expr/list/tuple/mat: machine-readable expected value (defaults to a conversion of the answer) */
  expected?: string
  /** kw: groups of synonyms; every group must be matched */
  keywords?: string[][]
  /** expr: result must be a product/quotient/power (factored form) */
  factored?: boolean
  /** expr: tolerate an additive constant "+ C" (antiderivatives) */
  constant?: boolean
  /** list: order matters */
  ordered?: boolean
  /** names that must be treated as variables (e.g. "e") */
  vars?: string[]
}

export interface Subject {
  id: string
  name: string
  group: string
  builtin: boolean
  order: number
  description?: string
}

export interface Topic {
  id: string
  subjectId: string
  name: string
  section?: string
  builtin: boolean
  order: number
}

export interface Card {
  id: string
  subjectId: string
  topicId: string
  question: string
  answer: string
  accept: string[]
  explanation: string
  hint?: string
  difficulty: Difficulty
  type: QType
  formula?: string
  units?: string
  check: CheckSpec
  /** hand-written wrong options for multiple choice */
  choices?: string[]
  important: boolean
  builtin: boolean
  deleted?: boolean
  userEdited?: boolean
  createdAt: number
  updatedAt: number
}

export type CardSeed = Omit<Card, 'createdAt' | 'updatedAt' | 'builtin' | 'important'> & { important?: boolean }

/** Scheduler state stored per card. `fsrs` is the opaque ts-fsrs card. */
export interface CardState {
  cardId: string
  subjectId: string
  topicId: string
  fsrs: Record<string, unknown>
  /** epoch ms of next due time (indexed) */
  due: number
  /** 0 New, 1 Learning, 2 Review, 3 Relearning */
  state: number
  reps: number
  lapses: number
  stability: number
  firstSeen: number
  lastReview: number
}

export interface ReviewLog {
  id?: number
  cardId: string
  subjectId: string
  topicId: string
  ts: number
  /** local YYYY-MM-DD */
  day: string
  /** 1 Again, 2 Hard, 3 Good, 4 Easy */
  rating: number
  correct: boolean
  mode: 'typed' | 'choice'
  /** whether the review changed the FSRS schedule */
  scheduled: boolean
  ms: number
}

export interface Settings {
  theme: 'system' | 'light' | 'dark'
  targetDate: string
  newPerSession: number
  desiredRetention: number
  strictUnits: boolean
  sessionSize: number
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  targetDate: '2026-12-31',
  newPerSession: 15,
  desiredRetention: 0.9,
  strictUnits: false,
  sessionSize: 30,
}

/** A group of closely related topics that is learned and re-examined together. */
export interface ConceptSet {
  id: string
  name: string
  area: string
  description: string
  order: number
  topicIds: string[]
}

/** A diagram attached to part of a lesson, e.g. `line m=2 c=1 live=1`. Drawn by components/figures. */
export interface FigureSpec {
  kind: string
  args: Record<string, string>
  caption?: string
}

export type IdeaBlock = { text: string } | { fig: FigureSpec }

export interface LessonStep {
  title: string
  body: string
  /** a diagram that appears together with this step */
  fig?: FigureSpec
}

export interface LessonExample {
  question: string
  steps: LessonStep[]
  fig?: FigureSpec
}

/**
 * A structured lesson: the idea, the rule, one or more worked examples revealed step by step,
 * the typical mistakes, a set of practice questions and a short recap.
 */
export interface Lesson {
  id: string
  topicId: string
  subjectId: string
  title: string
  /** the one-line hook */
  why: string
  /** the longer explanation (paragraphs) and its diagrams; `ideaBlocks` keeps them in the order they were written */
  idea?: string
  ideaFigs: FigureSpec[]
  ideaBlocks: IdeaBlock[]
  rule?: string
  ruleFigs: FigureSpec[]
  examples: LessonExample[]
  warns: string[]
  /** practice questions, each checked like any other card */
  practice: Card[]
  recap: string[]
  /** the first worked example, the first mistake and the first practice question (older code reads these) */
  example: string
  steps: LessonStep[]
  warn?: string
  check: Card
}

export interface LessonProgress {
  lessonId: string
  topicId: string
  subjectId: string
  completedAt: number
  /** whether the practice was answered correctly (every question, for structured lessons) */
  tryCorrect: boolean
  /** practice questions answered correctly / asked; absent on lessons finished before there were several */
  score?: number
  total?: number
  /** a solution was revealed instead of answering: the lesson counts as done only after another go */
  revisit?: boolean
}

export interface ExamResult {
  id?: number
  setId: string
  ts: number
  day: string
  score: number
  total: number
  topics: Array<{ topicId: string; score: number; total: number }>
  missed: string[]
  /** how the answers were marked; absent on older exams, which the app marked itself */
  marker?: 'app' | 'claude'
  /** cards that earned half marks (they are also in `missed`) */
  partial?: string[]
  /** Claude's one-line comment per card */
  notes?: Record<string, string>
  summary?: string
}
