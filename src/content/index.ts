import curriculumText from './curriculum.txt?raw'
import { buildContent } from './build'

const files = import.meta.glob('./data/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

const built = buildContent(curriculumText, files)
if (built.errors.length) console.warn('Content errors:\n' + built.errors.join('\n'))

export const builtinContent = built.content
