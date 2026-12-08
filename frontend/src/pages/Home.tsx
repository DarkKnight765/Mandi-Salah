import { Link, Outlet } from 'react-router'
import Shell from '../components/Shell'
import { Icon } from '../components/ui'
import { copy } from '../copy/home'
import { useUi } from '../lib/i18n'
import { getAccount } from '../lib/mine'

export function WelcomeLayout() {
  const { lang } = useUi()
  const c = copy[lang]
  return (
    <div className="flex min-h-svh flex-col bg-asphalt">
      <Shell compact />
      <main id="main" className="welcome">
        <picture className="welcome-photo" aria-hidden="true">
          <source media="(max-width: 640px)" srcSet="/mandi-road-small.webp" />
          <img src="/mandi-road.webp" alt="" width="1536" height="1024" fetchPriority="high" />
        </picture>
        <div className="welcome-content mx-auto w-full max-w-[74rem] px-4 sm:px-6">
          <Outlet />
        </div>
      </main>
      <footer className="border-t border-lane text-sm text-muted">
        <div className="mx-auto flex min-h-14 max-w-[74rem] items-center justify-between gap-4 px-4 sm:px-6">
          <span className="inline-flex items-center gap-2"><Icon name="pin" className="size-4" />
            {c.region}
          </span>
          <Link to="/privacy" className="inline-flex min-h-11 items-center underline hover:text-reflect">{c.privacy}</Link>
        </div>
      </footer>
    </div>
  )
}

export default function Home() {
  const { lang } = useUi()
  const c = copy[lang]
  const account = getAccount()
  return (
    <>
      <h1 className="welcome-title">{c.title}</h1>
      <p className="welcome-lead">{c.lead}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/ask" className="btn btn-primary min-h-12 grow px-5 sm:grow-0">
          {account ? c.ask : c.guest}
          <Icon name="arrow" turn={90} className="size-4" />
        </Link>
        <Link to={account ? '/my' : '/signin'} className="btn btn-line min-h-12 grow bg-asphalt/60 px-6 sm:grow-0">
          {account ? c.my : c.signIn}
        </Link>
      </div>
    </>
  )
}
