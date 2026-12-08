// The top bar on asphalt: the wordmark on a small green sign, standard navigation (a second row on phones, where the
// Android app has no address bar), a "More" menu, the look (night or day, and a crop's field), and the EN/हिं toggle.
import { useEffect, useRef, useState, type RefObject } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { useUi } from '../lib/i18n'
import { FIELDS, setField, setMode, useTheme, type FieldChoice } from '../lib/theme'
import { Icon, Segmented } from './ui'

const MAIN: [string, string, string][] = [['/ask', 'Ask', 'सवाल'], ['/my', 'My Mandi', 'मेरी मंडी'],
  ['/dashboard', 'Mandi watch', 'निगरानी'], ['/evidence', 'Evidence', 'सबूत']]
const MORE: [string, string, string][] = [['/slip', 'Check a sale slip', 'बिक्री पर्ची जाँचें'],
  ['/schemes', 'Government schemes', 'सरकारी योजनाएँ'], ['/complaint', 'Report a problem', 'शिकायत बताएँ'], ['/privacy', 'Privacy', 'निजता']]

// a menu closes on a tap outside it or on Escape
function useDismiss(open: boolean, close: () => void, box: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) close() }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('pointerdown', out)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', esc) }
  }, [open, close, box])
}

function More({ className = '', cls = '' }: { className?: string; cls?: string }) {
  const { lang } = useUi()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  useDismiss(open, () => setOpen(false), box)
  const active = MORE.some(([to]) => to === pathname)
  return (
    <div ref={box} className={`relative ${className}`}>
      <button type="button" aria-expanded={open} aria-controls="more-menu" onClick={() => setOpen(!open)}
              className={`nav-link flex w-full items-center justify-center gap-1 ${cls} ${active ? 'is-active' : ''}`}>
        {lang === 'hi' ? 'और' : 'More'}
        <Icon name="chevron" className={`size-3.5 transition-transform duration-200 ${open ? '-rotate-90' : 'rotate-90'}`} />
      </button>
      {open && (
        <ul id="more-menu" className="absolute right-0 top-full z-30 mt-1 w-60 overflow-hidden rounded-md border-[1.5px] border-edge bg-asphalt-2 py-1 shadow-[var(--lift)]">
          {MORE.map(([to, en, hi]) => (
            <li key={to}>
              <NavLink to={to} onClick={() => setOpen(false)} className={({ isActive }) => `flex min-h-11 items-center px-4 font-semibold no-underline hover:bg-asphalt-3 ${isActive ? 'text-milestone-text' : ''}`}>
                {lang === 'hi' ? hi : en}
              </NavLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// the field's own colours, for its swatch in the menu (the same inks NightRoad draws by day)
const SWATCH: Record<FieldChoice, string> = {
  auto: 'conic-gradient(#8dbd7a 0 25%, #d4b45e 0 50%, #f2d43a 0 75%, #a58668 0)',
  paddy: 'repeating-linear-gradient(90deg, #8dbd7a 0 3px, #b7d3c4 3px 6px)',
  wheat: 'repeating-linear-gradient(90deg, #c99a35 0 3px, #e2cd8c 3px 6px)',
  mustard: 'radial-gradient(circle at 30% 35%, #f2d43a 0 2px, transparent 2.5px), radial-gradient(circle at 70% 65%, #f2d43a 0 2px, transparent 2.5px), #88a646',
  potato: 'repeating-linear-gradient(0deg, #5c8a3c 0 3px, #a58668 3px 7px)',
  plain: 'linear-gradient(90deg, #a6a8a5 0 42%, #fff 0 58%, #a6a8a5 0)',
}

/** The look: the road by night or by day (by day for a phone in the sun), and the crop field beside it. Saved on this
 *  phone. "Match my crop" takes the crop of the page in view. */
function Look({ className = '' }: { className?: string }) {
  const { lang } = useUi()
  const { mode, choice, field } = useTheme()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useDismiss(open, () => setOpen(false), box)
  const hi = lang === 'hi'
  const name = (k: FieldChoice) => { const f = FIELDS.find(([x]) => x === k)!; return hi ? f[2] : f[1] }
  return (
    <div ref={box} className={`relative ${className}`}>
      <button type="button" aria-expanded={open} aria-controls="look-menu" onClick={() => setOpen(!open)}
              aria-label={hi ? 'रूप: रात या दिन, और खेत' : 'Look: night or day, and the field'}
              className="btn btn-line !min-w-11 !px-2.5">
        <Icon name={mode === 'day' ? 'sun' : 'moon'} className="size-5" />
        {field !== 'plain' && <span aria-hidden="true" className="size-3 rounded-[3px] ring-1 ring-edge max-sm:hidden" style={{ background: SWATCH[field] }} />}
      </button>
      {open && (
        <div id="look-menu" role="group" aria-label={hi ? 'रूप' : 'Look'}
             className="absolute right-0 top-full z-30 mt-1 w-[17.5rem] rounded-md max-sm:fixed max-sm:inset-x-3 max-sm:top-16 max-sm:mt-0 max-sm:w-auto border-[1.5px] border-edge bg-asphalt-2 p-3 shadow-[var(--lift)]">
          <Segmented label={hi ? 'सड़क' : 'Road'} value={mode} onChange={setMode} className="w-full [&>button]:flex-1"
                     options={[['night', hi ? 'रात' : 'Night'], ['day', hi ? 'दिन' : 'Day']]} />
          <p className="label mt-3">{hi ? 'सड़क के किनारे खेत' : 'Fields beside the road'}</p>
          <ul className="flex flex-col">
            {FIELDS.map(([k]) => (
              <li key={k}>
                <button type="button" aria-pressed={choice === k} onClick={() => setField(k)}
                        className={`flex min-h-11 w-full items-center gap-2.5 rounded-[5px] px-2 text-left font-semibold hover:bg-asphalt-3 ${choice === k ? 'text-reflect' : 'text-muted'}`}>
                  <span aria-hidden="true" className="size-5 shrink-0 rounded-[4px] ring-1 ring-edge" style={{ background: SWATCH[k] }} />
                  <span className="grow">{name(k)}{k === 'auto' && choice === 'auto' && <span className="block text-[0.75rem] font-normal text-muted">{hi ? 'अभी' : 'Now'}: {name(field)}</span>}</span>
                  {choice === k && <Icon name="check" className="size-4" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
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
      <div className="mx-auto flex h-16 max-w-[74rem] items-center gap-2 px-4 sm:gap-4 sm:px-6">
        <Link to="/" aria-label="Mandi Salah, मंडी सलाह" className="wordmark no-underline">
          <Icon name="arrow" className="size-4" />
          {/* under 400px only the name in the interface language fits beside the look and language buttons */}
          <span lang="hi" className={`font-bold ${lang === 'en' ? 'max-[399px]:hidden' : ''}`}>मंडी सलाह</span>
          <span aria-hidden="true" className="h-4 w-px bg-reflect/60 max-[399px]:hidden" />
          <span className={`font-extrabold tracking-[0.01em] ${lang === 'hi' ? 'max-[399px]:hidden' : ''}`}>Mandi Salah</span>
        </Link>
        {!compact && <nav aria-label={lang === 'hi' ? 'पन्ने' : 'Pages'} className="ml-auto hidden items-stretch gap-1 lg:flex">
          {links('px-3')}
          <More className="flex" />
        </nav>}
        <Look className={compact ? 'ml-auto shrink-0' : 'ml-auto shrink-0 lg:ml-2'} />
        <Segmented label={lang === 'hi' ? 'इंटरफ़ेस की भाषा' : 'Interface language'} value={lang}
                   options={[['en', 'EN'], ['hi', 'हिं', 'hi']]} onChange={setLang} className="shrink-0" />
      </div>
      {!compact && <nav aria-label={lang === 'hi' ? 'पन्ने' : 'Pages'} className="flex justify-between gap-1 border-t border-lane px-3 max-[359px]:gap-0 max-[359px]:px-2 sm:justify-start sm:gap-4 sm:px-5 lg:hidden">
        {links('whitespace-nowrap px-1 text-[0.8125rem]')}
        <More cls="px-1 text-[0.8125rem]" />
      </nav>}
    </header>
  )
}
