import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { BrowserRouter, Route, Routes, useLocation, useNavigationType } from 'react-router'
import PageState from './components/PageState'
import RouteBoundary from './components/RouteBoundary'
import WatchUpdates from './components/WatchUpdates'
import Masthead from './components/Masthead'
import { UiLangContext, type UiLang } from './lib/i18n'
import Home from './pages/Home'
import { loadCrops, type Crop } from './lib/crops'
import { usePreloadMotion } from './lib/motion'
import { rememberStarted } from './lib/welcome'

const NotFound = lazy(() => import('./pages/NotFound'))
const SignIn = lazy(() => import('./pages/SignIn'))
const Answer = lazy(() => import('./pages/Answer'))
const Complaint = lazy(() => import('./pages/Complaint'))
const Ask = lazy(() => import('./pages/Ask'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Evidence = lazy(() => import('./pages/Evidence'))
const Mandi = lazy(() => import('./pages/Mandi'))
const SavedCrops = lazy(() => import('./pages/SavedCrops'))
const My = lazy(() => import('./pages/My'))
const Notice = lazy(() => import('./pages/Notice'))
const Privacy = lazy(() => import('./pages/Privacy'))
const Schemes = lazy(() => import('./pages/Schemes'))
const Slip = lazy(() => import('./pages/Slip'))

function readLang(): UiLang {
  if (new URLSearchParams(location.search).get('ui') === 'hi') return 'hi'
  try {
    return localStorage.getItem('ui-lang') === 'hi' ? 'hi' : 'en'
  } catch {
    return 'en'
  }
}

export default function App() {
  const [lang, setLangState] = useState<UiLang>(readLang)
  const [crops, setCrops] = useState<Crop[]>([])
  const [cropStatus, setCropStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    let active = true
    const timer = window.setTimeout(() => controller.abort(), 15000)
    loadCrops(controller.signal).then((items) => {
      if (active) {
        setCrops(items)
        setCropStatus('ready')
      }
    }).catch(() => {
      if (active) setCropStatus('error')
    }).finally(() => window.clearTimeout(timer))
    return () => {
      active = false
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [attempt])
  const retryCrops = () => {
    setCropStatus('loading')
    setAttempt((n) => n + 1)
  }
  const setLang = (l: UiLang) => {
    setLangState(l)
    document.documentElement.lang = l
    try { localStorage.setItem('ui-lang', l) } catch { /* private mode: the toggle still works for this visit */ }
  }
  return (
    <UiLangContext.Provider value={{ lang, setLang, crops }}>
      <BrowserRouter>
        <WatchUpdates><AppRoutes lang={lang} cropStatus={cropStatus} retryCrops={retryCrops} /></WatchUpdates>
      </BrowserRouter>
    </UiLangContext.Provider>
  )
}

const pageTitles: Record<string, [string, string]> = {
  signin: ['Sign in to My Mandi', 'मेरी मंडी में साइन इन करें'],
  ask: ['Ask for advice', 'सलाह पूछें'], answer: ['Selling advice', 'बेचने की सलाह'],
  dashboard: ['Mandi prices', 'मंडी भाव'], evidence: ['Evidence', 'नतीजे'],
  mandi: ['Mandi details', 'मंडी की जानकारी'], my: ['My Mandi', 'मेरी मंडी'],
  slip: ['Check a sale slip', 'बिक्री पर्ची जाँचें'], notice: ['Draft a notice', 'नोटिस का मसौदा'],
  complaint: ['Find complaint help', 'शिकायत में मदद'],
  schemes: ['Government schemes', 'सरकारी योजनाएँ'], privacy: ['Privacy', 'गोपनीयता'],
}

function AppRoutes({ lang, cropStatus, retryCrops }: {
  lang: UiLang; cropStatus: 'loading' | 'ready' | 'error'; retryCrops: () => void
}) {
  usePreloadMotion()
  const { pathname, search } = useLocation()
  const marketPage = pathname === '/dashboard' || pathname.startsWith('/mandi/')
  // Validate a shared crop link before requesting prices. Otherwise it briefly shows paddy for every crop.
  const needsCrop = marketPage && Boolean(new URLSearchParams(search).get('crop'))
  const cropTitle = lang === 'hi' ? 'फ़सलों की सूची नहीं खुल पाई' : 'The crop list could not load'
  const cropLoading = lang === 'hi' ? 'फ़सलों की सूची खुल रही है…' : 'Loading crops…'
  const cropPages = marketPage || ['/', '/ask', '/my', '/dashboard/saved'].includes(pathname) || pathname.startsWith('/answer/')
  const navigationType = useNavigationType()
  const content = useRef<HTMLDivElement>(null)
  const previousPath = useRef(pathname)

  useEffect(() => {
    const hi = lang === 'hi'
    const brand = hi ? 'मंडी सलाह' : 'Mandi Salah'
    const title = pathname === '/dashboard/saved' ? (hi ? 'सहेजी फ़सलें' : 'Saved crops') : pageTitles[pathname.split('/')[1]]?.[hi ? 1 : 0] ?? (hi ? 'पेज नहीं मिला' : 'Page not found')
    document.title = pathname === '/' ? brand : title + ' · ' + brand
  }, [lang, pathname])

  useEffect(() => {
    const task = pathname.split('/')[1]
    if (['ask', 'answer', 'dashboard', 'mandi', 'my', 'slip', 'schemes', 'complaint'].includes(task)) rememberStarted()
  }, [pathname])

  useEffect(() => {
    if (pathname === previousPath.current) return
    previousPath.current = pathname
    if (navigationType === 'POP') return
    window.scrollTo({ top: 0 })
    content.current?.focus({ preventScroll: true })
  }, [pathname, navigationType])

  const cropGate = needsCrop && cropStatus !== 'ready'
    ? cropStatus === 'loading' ? <PageState kind="loading" title={cropLoading} />
      : <PageState kind="error" title={cropTitle} retry={retryCrops} />
    : null
  return (
    <>
      <a className="skip-link" href="#page-content">{lang === 'hi' ? 'मुख्य सामग्री पर जाएँ' : 'Skip to content'}</a>
      <Masthead />
      <div id="page-content" ref={content} tabIndex={-1}>
        {cropStatus === 'error' && cropPages && !needsCrop && (
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 pt-3">
            <span role="status">{cropTitle}</span>
            <button type="button" className="action-outline" onClick={retryCrops}>
              {lang === 'hi' ? 'सूची फिर खोलें' : 'Retry crop list'}
            </button>
          </div>
        )}
        <RouteBoundary key={pathname}>
          <Suspense fallback={<PageState kind="loading" />}>
            <Routes>
              <Route index element={<Home />} />
              <Route path="signin" element={<SignIn />} />
              <Route path="ask" element={<Ask />} />
              <Route path="answer/:id" element={<Answer />} />
              <Route path="dashboard" element={cropGate ?? <Dashboard />} />
              <Route path="dashboard/saved" element={<SavedCrops />} />
              <Route path="evidence" element={<Evidence />} />
              <Route path="mandi/:market" element={cropGate ?? <Mandi />} />
              <Route path="slip" element={<Slip />} />
              <Route path="notice" element={<Notice />} />
              <Route path="my" element={<My />} />
              <Route path="schemes" element={<Schemes />} />
              <Route path="complaint" element={<Complaint />} />
              <Route path="privacy" element={<Privacy />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </RouteBoundary>
      </div>
    </>
  )
}
