import { Link, NavLink } from 'react-router'
import { useUi } from '../lib/i18n'

export default function Masthead() {
  const { lang, setLang } = useUi()
  const nav: [string, string, string][] = [['/', 'Ask', 'सवाल'], ['/my', 'My Mandi', 'मेरी मंडी'], ['/dashboard', 'Mandi watch', 'निगरानी'], ['/evidence', 'Evidence', 'सबूत']]
  const links = (cls: string) => nav.map(([to, en, hi]) => (
    <NavLink key={to} to={to} end
             className={({ isActive }) => `${cls} text-sm font-semibold text-white ${isActive ? 'underline decoration-2' : 'no-underline hover:underline'}`}>
      {lang === 'hi' ? hi : en}
    </NavLink>
  ))
  return (
    <header className="bg-panchang text-white print:hidden">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link to="/" className="font-display text-[1.45rem] leading-none text-white no-underline">
          मंडी सलाह <span aria-hidden="true">·</span> Mandi Salah
        </Link>
        <nav aria-label="Pages" className="ml-auto mr-4 hidden gap-5 sm:flex">{links('')}</nav>
        <div role="group" aria-label="Interface language" className="flex border-[1.5px] border-white">
          {(['en', 'hi'] as const).map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={lang === l}
              onClick={() => setLang(l)}
              className={`min-h-10 min-w-11 px-3 text-sm font-semibold transition-colors ${
                lang === l ? 'bg-white text-panchang' : 'text-white hover:bg-white/15'
              } focus-visible:outline-white`}
            >
              {l === 'en' ? 'EN' : 'हिं'}
            </button>
          ))}
        </div>
      </div>
      {/* a phone has no room beside the name, and the Android app has no address bar: the pages get their own row */}
      <nav aria-label="Pages" className="flex border-t border-white/25 sm:hidden">
        {links('flex min-h-11 flex-1 items-center justify-center underline-offset-4')}
      </nav>
    </header>
  )
}
