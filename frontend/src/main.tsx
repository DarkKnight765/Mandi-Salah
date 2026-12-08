import { StrictMode, Suspense, lazy, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router'
import NightRoad from './components/NightRoad'
import Shell from './components/Shell'
import { Loading, Page } from './components/ui'
import './index.css'
import { loadCrops } from './lib/crops'
import { UiLangContext, useUi, type UiLang } from './lib/i18n'
import { usePreloadMotion } from './lib/motion'
import Home, { WelcomeLayout } from './pages/Home'
import NotFound from './pages/NotFound'
import SignIn from './pages/SignIn'

// The welcome screen opens even while the API is asleep. Load the crop catalogue once on entry to the tools.
const CropPages = lazy(async () => {
  const [, routes] = await Promise.all([loadCrops(), import('./components/WatchUpdates')])
  return routes
})
const Answer = lazy(() => import('./pages/Answer'))
const Ask = lazy(() => import('./pages/Ask'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Evidence = lazy(() => import('./pages/Evidence'))
const Mandi = lazy(() => import('./pages/Mandi'))
const SavedCrops = lazy(() => import('./pages/SavedCrops'))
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

function AppPages() {
  const { pathname } = useLocation()
  const { lang } = useUi()
  usePreloadMotion()
  return <>
    <NightRoad pulse={pathname} column={WIDE.test(`${pathname}/`) ? 1240 : 780} />
    <Shell />
    <Suspense fallback={<Page><Loading>{lang === 'hi' ? 'पन्ना खुल रहा है…' : 'Opening the page…'}</Loading></Page>}>
      <CropPages />
    </Suspense>
  </>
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
  return (
    <UiLangContext.Provider value={{ lang, setLang }}>
      <BrowserRouter>
        <Routes>
          <Route element={<WelcomeLayout />}>
            <Route index element={<Home />} />
            <Route path="signin" element={<SignIn />} />
          </Route>
          <Route element={<AppPages />}>
            <Route path="ask" element={<Ask />} />
            <Route path="answer/:id" element={<Answer />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="dashboard/saved" element={<SavedCrops />} />
            <Route path="evidence" element={<Evidence />} />
            <Route path="mandi/:market" element={<Mandi />} />
            <Route path="slip" element={<Slip />} />
            <Route path="notice" element={<Notice />} />
            <Route path="my" element={<My />} />
            <Route path="schemes" element={<Schemes />} />
            <Route path="privacy" element={<Privacy />} />
            <Route path="complaint" element={<Complaint />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </UiLangContext.Provider>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
