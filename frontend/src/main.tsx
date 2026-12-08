import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import Masthead from './components/Masthead'
import './index.css'
import { loadCrops } from './lib/crops'
import { UiLangContext, type UiLang } from './lib/i18n'
import Answer from './pages/Answer'
import Ask from './pages/Ask'
import Complaint from './pages/Complaint'
import Dashboard from './pages/Dashboard'
import Evidence from './pages/Evidence'
import Mandi from './pages/Mandi'
import My from './pages/My'
import Notice from './pages/Notice'
import Privacy from './pages/Privacy'
import Schemes from './pages/Schemes'
import Slip from './pages/Slip'

function readLang(): UiLang {
  try {
    return localStorage.getItem('ui-lang') === 'hi' ? 'hi' : 'en'
  } catch {
    return 'en'
  }
}

function App() {
  const [lang, setLangState] = useState<UiLang>(readLang)
  const setLang = (l: UiLang) => {
    setLangState(l)
    document.documentElement.lang = l
    try { localStorage.setItem('ui-lang', l) } catch { /* private mode: the toggle still works for this visit */ }
  }
  return (
    <UiLangContext.Provider value={{ lang, setLang }}>
      <BrowserRouter>
        <Masthead />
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
        </Routes>
      </BrowserRouter>
    </UiLangContext.Provider>
  )
}

// crop and variety names come from the backend's catalogue; render once they're in (or failed: keys show instead)
loadCrops().then(() => createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>))
