import type { Difficulty, QType, Settings } from './types'
import type { StudyScope, SessionKind } from './queue'

export type StudyMode = 'typed' | 'choice' | 'mixed'

export interface SessionConfig {
  subjects: string[]
  topics: string[]
  kind: SessionKind
  mode: StudyMode
  size: number
  newLimit: number
  important: boolean
  weak: boolean
  diffs: Difficulty[]
  types: QType[]
}

export function defaultConfig(s: Settings): SessionConfig {
  return { subjects: [], topics: [], kind: 'scheduled', mode: 'typed', size: s.sessionSize, newLimit: s.newPerSession, important: false, weak: false, diffs: [], types: [] }
}

export function toQuery(c: Partial<SessionConfig>): string {
  const p = new URLSearchParams()
  if (c.subjects?.length) p.set('s', c.subjects.join(','))
  if (c.topics?.length) p.set('t', c.topics.join(','))
  if (c.kind) p.set('kind', c.kind)
  if (c.mode) p.set('mode', c.mode)
  if (c.size !== undefined) p.set('size', String(c.size))
  if (c.newLimit !== undefined) p.set('new', String(c.newLimit))
  if (c.important) p.set('imp', '1')
  if (c.weak) p.set('weak', '1')
  if (c.diffs?.length) p.set('d', c.diffs.join(','))
  if (c.types?.length) p.set('ty', c.types.join(','))
  return p.toString()
}

export function fromQuery(sp: URLSearchParams, settings: Settings): SessionConfig {
  const d = defaultConfig(settings)
  const list = (k: string) => (sp.get(k) ?? '').split(',').filter(Boolean)
  const num = (k: string, fallback: number) => {
    const v = Number(sp.get(k))
    return sp.get(k) !== null && Number.isFinite(v) ? v : fallback
  }
  return {
    subjects: list('s'),
    topics: list('t'),
    kind: sp.get('kind') === 'practice' ? 'practice' : 'scheduled',
    mode: (['typed', 'choice', 'mixed'] as const).find((m) => m === sp.get('mode')) ?? d.mode,
    size: num('size', d.size),
    newLimit: num('new', d.newLimit),
    important: sp.get('imp') === '1',
    weak: sp.get('weak') === '1',
    diffs: list('d').map(Number).filter((n): n is Difficulty => n === 1 || n === 2 || n === 3),
    types: list('ty') as QType[],
  }
}

export function toScope(c: SessionConfig): StudyScope {
  return {
    subjectIds: c.subjects,
    topicIds: c.topics,
    importantOnly: c.important,
    weakOnly: c.weak,
    difficulties: c.diffs,
    types: c.types,
  }
}

export const sessionUrl = (c: Partial<SessionConfig>) => `/session?${toQuery(c)}`
