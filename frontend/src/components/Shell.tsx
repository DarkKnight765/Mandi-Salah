// The top bar on asphalt: the wordmark on a small green sign, standard navigation (a second row on phones, where the
// Android app has no address bar), a "More" menu, and the EN/हिं toggle.
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { useUi } from '../lib/i18n'
import { Icon, Segmented } from './ui'

const MAIN: [string, string, string][] = [['/ask', 'Ask', 'सवाल'], ['/my', 'My Mandi', 'मेरी मंडी'],
  ['/dashboard', 'Mandi watch', 'निगरानी'], ['/evidence', 'Evidence', 'सबूत']]
const MORE: [string, string, string][] = [['/slip', 'Check a sale slip', 'बिक्री पर्ची जाँचें'],
  ['/schemes', 'Government schemes', 'सरकारी योजनाएँ'], ['/complaint', 'Report a problem', 'शिकायत बताएँ'], ['/privacy', 'Privacy', 'निजता']]

function More({ className = '', cls = '' }: { className?: string; cls?: string }) {
  const { lang } = useUi()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', out)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', esc) }
  }, [open])
  const active = MORE.some(([to]) => to === pathname)
  return (
    <div ref={box} className={`relative ${className}`}>
      <button type="button" aria-expanded={open} aria-controls="more-menu" onClick={() => setOpen(!open)}
              className={`nav-link flex w-full items-center justify-center gap-1 ${cls} ${active ? 'is-active' : ''}`}>
        {lang === 'hi' ? 'और' : 'More'}
        <Icon name="chevron" className={`size-3.5 transition-transform duration-200 ${open ? '-rotate-90' : 'rotate-90'}`} />
      </button>
      {open && (
        <ul id="more-menu" className="absolute right-0 top-full z-30 mt-1 w-60 overflow-hidden rounded-md border-[1.5px] border-edge bg-asphalt-2 py-1 shadow-[0_10px_30px_rgb(0_0_0/0.55)]">
          {MORE.map(([to, en, hi]) => (
            <li key={to}>
              <NavLink to={to} onClick={() => setOpen(false)} className={({ isActive }) => `flex min-h-11 items-center px-4 font-semibold no-underline hover:bg-asphalt-3 ${isActive ? 'text-milestone' : ''}`}>
                {lang === 'hi' ? hi : en}
              </NavLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function Shell({ compact = false }: { compact?: boolean }) {
  const { lang, setLang } = useUi()
  const links = (cls: string) => MAIN.map(([to, en, hi]) => (
    <NavLink key={to} to={to} end className={({ isActive }) => `nav-link ${cls} ${isActive ? 'is-active' : ''}`}>
      {lang === 'hi' ? hi : en}
    </NavLink>
  ))
  return (
    <header className="no-print relative z-20 border-b border-lane bg-asphalt/85 backdrop-blur-[6px]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-reflect focus:px-3 focus:py-2 focus:text-asphalt">
        {lang === 'hi' ? 'सीधे सामग्री पर जाएँ' : 'Skip to content'}
      </a>
      <div className="mx-auto flex h-16 max-w-[74rem] items-center gap-4 px-4 sm:px-6">
        <Link to="/" aria-label="Mandi Salah, मंडी सलाह" className="wordmark no-underline">
          <Icon name="arrow" className="size-4" />
          {/* under 360px only the name in the interface language fits beside the toggle */}
          <span lang="hi" className={`font-bold ${lang === 'en' ? 'max-[359px]:hidden' : ''}`}>मंडी सलाह</span>
          <span aria-hidden="true" className="h-4 w-px bg-reflect/60 max-[359px]:hidden" />
          <span className={`font-extrabold tracking-[0.01em] ${lang === 'hi' ? 'max-[359px]:hidden' : ''}`}>Mandi Salah</span>
        </Link>
        {!compact && <nav aria-label={lang === 'hi' ? 'पन्ने' : 'Pages'} className="ml-auto hidden items-stretch gap-1 lg:flex">
          {links('px-3')}
          <More className="flex" />
        </nav>}
        <Segmented label={lang === 'hi' ? 'इंटरफ़ेस की भाषा' : 'Interface language'} value={lang}
                   options={[['en', 'EN'], ['hi', 'हिं', 'hi']]} onChange={setLang} className={compact ? 'ml-auto shrink-0' : 'ml-auto shrink-0 lg:ml-2'} />
      </div>
      {!compact && <nav aria-label={lang === 'hi' ? 'पन्ने' : 'Pages'} className="flex justify-between gap-1 border-t border-lane px-3 max-[359px]:gap-0 max-[359px]:px-2 sm:justify-start sm:gap-4 sm:px-5 lg:hidden">
        {links('whitespace-nowrap px-1 text-[0.8125rem]')}
        <More cls="px-1 text-[0.8125rem]" />
      </nav>}
    </header>
  )
}
