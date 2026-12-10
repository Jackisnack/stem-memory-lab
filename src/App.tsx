import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { Shell } from './components/Shell'
import { useSettings } from './hooks/useCatalog'
import Dashboard from './pages/Dashboard'
import StudySetup from './pages/StudySetup'
import StudySession from './pages/StudySession'
import SubjectPage from './pages/SubjectPage'
import CardsPage from './pages/CardsPage'
import WorksheetsPage from './pages/WorksheetsPage'
import LibraryPage from './pages/LibraryPage'
import SettingsPage from './pages/SettingsPage'
import LearnedPage from './pages/LearnedPage'
import SetPage from './pages/SetPage'
import LessonPage from './pages/LessonPage'
import ExamPage from './pages/ExamPage'

function useTheme(theme: 'system' | 'light' | 'dark') {
  useEffect(() => {
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
      document.documentElement.classList.toggle('dark', dark)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0d1015' : '#3b5bdb')
    }
    apply()
    try {
      localStorage.setItem('theme', theme)
    } catch {
      /* ignore */
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
}

export default function App() {
  const [settings] = useSettings()
  useTheme(settings.theme)
  const loc = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname, loc.search])

  return (
    <Routes>
      <Route path="/session" element={<StudySession key={loc.search} />} />
      <Route path="/exam/:setId" element={<ExamPage key={loc.pathname} />} />
      <Route element={<Shell />}>
        <Route index element={<Dashboard />} />
        <Route path="study" element={<StudySetup />} />
        <Route path="learned" element={<LearnedPage />} />
        <Route path="learned/:id" element={<SetPage />} />
        <Route path="lesson" element={<LessonPage />} />
        <Route path="subject/:id" element={<SubjectPage />} />
        <Route path="cards" element={<CardsPage />} />
        <Route path="worksheets" element={<WorksheetsPage />} />
        <Route path="library" element={<LibraryPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<Dashboard />} />
      </Route>
    </Routes>
  )
}
