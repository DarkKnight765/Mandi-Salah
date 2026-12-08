import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useUi } from '../lib/i18n'

const icons = {
  home: 'm3 10 9-7 9 7M5 9v11h14V9m-9 11v-6h4v6',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'm6 6 12 12M6 18 18 6',
  ask: 'M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-9l-5 4v-4H4V6a1 1 0 0 1 1-1Z M8 9h8m-8 3h5',
  market: 'M4 10v10h16V10M3 10l2-5h14l2 5H3Zm6 10v-6h6v6',
  evidence: 'M5 4h14v16H5zM9 16v-3m3 3V8m3 8v-5',
  light: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
  dark: 'M20 15a8.5 8.5 0 0 1-11-11A8.5 8.5 0 1 0 20 15Z',
  person: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM5 21v-2a7 7 0 0 1 14 0v2',
  chevron: 'm6 9 6 6 6-6',
  arrow: 'm9 6 6 6-6 6',
} as const

function Icon({ name }: { name: keyof typeof icons }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="nav-icon"><path d={icons[name]} /></svg>
}

const destinations = [
  { to: '/', icon: 'home', en: 'Home', hi: 'होम', detail: ['Start here', 'यहाँ से शुरू करें'] },
  { to: '/ask', icon: 'ask', en: 'Ask', hi: 'पूछें', detail: ['Get advice on where and when to sell', 'जानें कहाँ और कब बेचें'] },
  { to: '/dashboard', icon: 'market', en: 'Mandi prices', hi: 'मंडी भाव', detail: ['Browse crop prices and nearby markets', 'फ़सल के भाव और पास की मंडियाँ देखें'] },
  { to: '/my', icon: 'person', en: 'My Mandi', hi: 'मेरी मंडी', detail: ['See your crop, sales and selling advice', 'अपनी फ़सल, बिक्री और सलाह देखें'] },
] as const
const farmerTools = [
  { to: '/evidence', icon: 'evidence', en: 'Evidence', hi: 'नतीजे', detail: ['See how the advice was tested', 'देखें सलाह की जाँच कैसे हुई'] },
  { to: '/slip', icon: 'evidence', en: 'Check a sale slip', hi: 'बिक्री पर्ची जाँचें', detail: ['Check the amount on a mandi receipt', 'मंडी की पर्ची में रकम जाँचें'] },
  { to: '/complaint', icon: 'ask', en: 'Find complaint help', hi: 'शिकायत में मदद', detail: ['Find the office or helpline for a problem', 'समस्या के लिए दफ़्तर या हेल्पलाइन खोजें'] },
  { to: '/privacy', icon: 'person', en: 'Privacy', hi: 'निजता', detail: ['See how your details are handled', 'जानें आपकी जानकारी कैसे रखी जाती है'] },
  { to: '/schemes', icon: 'market', en: 'Government schemes', hi: 'सरकारी योजनाएँ', detail: ['Find answers about MSP and support', 'MSP और सरकारी मदद के जवाब पाएँ'] },
] as const

export default function Masthead() {
  const { lang, setLang } = useUi()
  const { pathname, search } = useLocation()
  const drawer = useRef<HTMLDialogElement>(null)
  const jumpTarget = useRef<string | null>(null)
  const toolsMenu = useRef<HTMLDetailsElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [dark, setDark] = useState(() => {
    try {
      const saved = localStorage.getItem('color-mode')
      if (saved === 'dark' || saved === 'light') return saved === 'dark'
    } catch { /* storage can be disabled */ }
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = dark ? 'dark' : 'light'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',
      getComputedStyle(root).getPropertyValue('--color-paper').trim())
  }, [dark])
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  useEffect(() => {
    function dismissTools(event: PointerEvent) {
      const menu = toolsMenu.current
      if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false
    }
    document.addEventListener('pointerdown', dismissTools)
    return () => document.removeEventListener('pointerdown', dismissTools)
  }, [])

  useEffect(() => {
    if (toolsMenu.current) toolsMenu.current.open = false
  }, [pathname])

  function toggleTheme() {
    const next = !dark
    setDark(next)
    try { localStorage.setItem('color-mode', next ? 'dark' : 'light') } catch { /* preference applies for this visit */ }
  }

  const hi = lang === 'hi'
  const onAnswer = pathname.startsWith('/answer/')
  const onMandi = pathname.startsWith('/mandi/')
  const current = onAnswer ? '/ask' : onMandi || pathname === '/dashboard/saved' ? '/dashboard' : pathname
  const inFarmerTools = farmerTools.some((item) => item.to === current)
  const crop = new URLSearchParams(search).get('crop')
  const pagesLabel = hi ? 'मुख्य पेज' : 'Main pages'
  const modeLabel = dark ? (hi ? 'हल्का रंग लगाएँ' : 'Switch to light mode') : (hi ? 'गहरा रंग लगाएँ' : 'Switch to dark mode')

  function openMenu() {
    drawer.current?.showModal()
    setOpen(true)
  }

  function closeMenu() {
    drawer.current?.close()
  }

  function jumpTo(id: string) {
    jumpTarget.current = id
    closeMenu()
  }

  function restoreMenuFocus() {
    setOpen(false)
    const target = jumpTarget.current ? document.getElementById(jumpTarget.current) : null
    jumpTarget.current = null
    if (target) {
      target.focus({ preventScroll: true })
      target.scrollIntoView({ block: 'start' })
    } else if (document.activeElement === document.body || drawer.current?.contains(document.activeElement)) {
      menuButton.current?.focus()
    }
  }

  function links(detailed = false, items: readonly (typeof destinations[number] | typeof farmerTools[number])[] = destinations) {
    return items.map((item) => {
      const selected = item.to === current
      const exact = item.to === pathname
      const to = item.to === '/dashboard' && crop ? item.to + '?' + new URLSearchParams({ crop }) : item.to
      return (
        <Link key={item.to} to={to} className="nav-destination" data-selected={selected}
              aria-current={selected ? (exact ? 'page' : 'location') : undefined}
              onClick={detailed ? () => { closeMenu(); if (toolsMenu.current) toolsMenu.current.open = false } : undefined}>
          <span className="nav-indicator"><Icon name={item.icon} /></span>
          <span className="nav-label">{item[lang]}{detailed && <small>{item.detail[hi ? 1 : 0]}</small>}</span>
          {detailed && <Icon name="arrow" />}
        </Link>
      )
    })
  }

  function languageSwitch() {
    return <div role="group" aria-label={hi ? 'भाषा' : 'Language'} className="nav-segment">
      {(['hi', 'en'] as const).map((option) => (
        <button key={option} type="button" lang={option} aria-pressed={lang === option} onClick={() => setLang(option)}>
          {option === 'hi' ? 'हिंदी' : 'EN'}
        </button>
      ))}
    </div>
  }

  return (
    <>
      <header className="material-app-bar nav-glass print:hidden">
        <div className="app-bar-inner">
          <button ref={menuButton} type="button" className="nav-icon-button nav-menu-button" aria-label={hi ? 'मेन्यू खोलें' : 'Open menu'}
                  aria-haspopup="dialog" aria-expanded={open} aria-controls="navigation-drawer"
                  onClick={openMenu}><Icon name="menu" /></button>
          <Link to="/" className="nav-brand">{hi ? 'मंडी सलाह' : 'Mandi Salah'}</Link>
          <nav aria-label={pagesLabel} className="desktop-destinations">
            {links()}
            <details ref={toolsMenu} className="desktop-tools" onKeyDown={(event) => {
              if (event.key !== 'Escape' || !event.currentTarget.open) return
              event.stopPropagation()
              event.currentTarget.open = false
              event.currentTarget.querySelector('summary')?.focus()
            }}>
              <summary className="nav-destination" data-selected={inFarmerTools}>
                {hi ? 'किसान के काम' : 'Farmer tools'} <Icon name="chevron" />
              </summary>
              <div className="tools-popover nav-glass drawer-destinations">{links(true, farmerTools)}</div>
            </details>
          </nav>
          <div className="app-bar-actions">
            <button type="button" className="nav-icon-button" title={modeLabel} aria-label={modeLabel} onClick={toggleTheme}>
              <Icon name={dark ? 'light' : 'dark'} />
            </button>
            <div className="toolbar-language">{languageSwitch()}</div>
          </div>
        </div>
      </header>
      <nav aria-label={pagesLabel} className="mobile-destinations nav-glass print:hidden">{links()}</nav>

      <dialog ref={drawer} id="navigation-drawer" className="navigation-drawer nav-glass" aria-labelledby="navigation-title"
              onClose={restoreMenuFocus}
              onClick={(event) => {
                if (event.target !== event.currentTarget) return
                const rect = event.currentTarget.getBoundingClientRect()
                if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeMenu()
              }}>
        <div className="drawer-heading">
          <h2 id="navigation-title">{hi ? 'मंडी सलाह' : 'Mandi Salah'}</h2>
          <button type="button" autoFocus className="nav-icon-button" aria-label={hi ? 'मेन्यू बंद करें' : 'Close menu'} onClick={closeMenu}><Icon name="close" /></button>
        </div>
        <nav aria-label={pagesLabel} className="drawer-destinations">{links(true)}</nav>
        <details className="drawer-tool-group" open>
          <summary>{hi ? 'किसान के काम' : 'Farmer tools'} <Icon name="chevron" /></summary>
          <nav aria-label={hi ? 'किसान के काम' : 'Farmer tools'} className="drawer-destinations">{links(true, farmerTools)}</nav>
        </details>
        {onAnswer && <div className="drawer-section">
          <h3>{hi ? 'इस सलाह में' : 'In this advice'}</h3>
          <button type="button" className="drawer-action" onClick={() => jumpTo('advice-start')}>{hi ? 'सलाह का सार देखें' : 'View recommendation'} <Icon name="arrow" /></button>
          <button type="button" className="drawer-action" onClick={() => jumpTo('advice-follow-up')}>{hi ? 'आगे का सवाल पूछें' : 'Ask a follow-up'} <Icon name="arrow" /></button>
        </div>}
        {pathname === '/dashboard' && <div className="drawer-section">
          <h3>{hi ? 'मंडी भाव में' : 'In mandi prices'}</h3>
          <button type="button" className="drawer-action" onClick={() => jumpTo('market-filters')}>{hi ? 'फ़सल बदलें' : 'Choose a crop'} <Icon name="arrow" /></button>
        </div>}
      </dialog>
    </>
  )
}
