import { StrictMode, Suspense, lazy, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router'
import NightRoad from './components/NightRoad'
import Shell from './components/Shell'
import { Loading, Page } from './components/ui'
import './index.css'
import { loadCrops } from './lib/crops'
import { UiLangContext, type UiLang } from './lib/i18n'
import { usePreloadMotion } from './lib/motion'
import Answer from './pages/Answer'
import Ask from './pages/Ask'
import NotFound from './pages/NotFound'

// the farmer's two pages come with the first load; every other page is fetched when it is opened
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Evidence = lazy(() => import('./pages/Evidence'))
const Mandi = lazy(() => import('./pages/Mandi'))
const Slip = lazy(() => import('./pages/Slip'))
const Notice = lazy(() => import('./pages/Notice'))
const My = lazy(() => import('./pages/My'))
const Schemes = lazy(() => import('./pages/Schemes'))
const Privacy = lazy(() => import('./pages/Privacy'))
const Complaint = lazy(() => import('./pages/Complaint'))

function readLang(): UiLang {
  // ?ui=hi opens the Hindi interface once (handy for a screenshot) without changing the saved choice
  if (new URLSearchParams(location.search).get('ui') === 'hi') return 'hi'
  try {
    return localStorage.getItem('ui-lang') === 'hi' ? 'hi' : 'en'
  } catch {
    return 'en'
  }
}

// the pages laid out wide (two columns on a desktop); the rest read in one narrow column
const WIDE = /^\/(answer|dashboard|evidence|mandi)\//

function Road() {
  const { pathname } = useLocation()
  return <NightRoad pulse={pathname} column={WIDE.test(`${pathname}/`) ? 1240 : 780} />
}

function App() {
  const [lang, setLangState] = useState<UiLang>(() => {
    const l = readLang()
    document.documentElement.lang = l
    return l
  })
  const setLang = (l: UiLang) => {
    setLangState(l)
    document.documentElement.lang = l
    try { localStorage.setItem('ui-lang', l) } catch { /* private mode: the toggle still works for this visit */ }
  }
  usePreloadMotion()
  const wait = <Page><Loading>{lang === 'hi' ? 'पन्ना खुल रहा है…' : 'Opening the page…'}</Loading></Page>
  return (
    <UiLangContext.Provider value={{ lang, setLang }}>
      <BrowserRouter>
        <Road />
        <Shell />
        <Suspense fallback={wait}>
          <Routes>
            <Route index element={<Ask />} />
            <Route path="answer/:id" element={<Answer />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="evidence" element={<Evidence />} />
            <Route path="mandi/:market" element={<Mandi />} />
            <Route path="slip" element={<Slip />} />
            <Route path="notice" element={<Notice />} />
            <Route path="my" element={<My />} />
            <Route path="schemes" element={<Schemes />} />
            <Route path="privacy" element={<Privacy />} />
            <Route path="complaint" element={<Complaint />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </UiLangContext.Provider>
  )
}

// crop and variety names come from the backend's catalogue; render once they're in (or failed: keys show instead)
loadCrops().then(() => createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>))
