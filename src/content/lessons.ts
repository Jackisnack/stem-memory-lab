import curriculumText from './curriculum.txt?raw'
import setsText from './sets.txt?raw'
import { buildLearning } from './learning-content'

const files = import.meta.glob('./lessons/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

const built = buildLearning(curriculumText, setsText, files)
if (built.errors.length) console.warn('Lesson errors:\n' + built.errors.join('\n'))

export const learning = built
