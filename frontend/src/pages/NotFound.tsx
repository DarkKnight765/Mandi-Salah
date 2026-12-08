import { Link } from 'react-router'
import { Icon, Page, Sign } from '../components/ui'
import { useUi } from '../lib/i18n'

const copy = {
  en: { h1: 'This road ends here', p: 'There is no page at this address. The link may be cut short, or the page has moved.', ask: 'Ask about your crop', watch: 'Mandi watch' },
  hi: { h1: 'यह रास्ता यहीं ख़त्म', p: 'इस पते पर कोई पन्ना नहीं है। हो सकता है लिंक अधूरा हो, या पन्ना हट गया हो।', ask: 'अपनी फ़सल के बारे में पूछें', watch: 'मंडी निगरानी' },
}

export default function NotFound() {
  const { lang } = useUi()
  const c = copy[lang]
  return (
    <Page>
      <Sign tone="quiet" arrive="404" aria-labelledby="nf-h" className="!px-6 !py-7">
        <p aria-hidden="true" className="flex gap-1.5">
          {[0, 1, 2, 3, 4].map((i) => <span key={i} className="h-3 w-9 -skew-x-[30deg] bg-stop-fill odd:bg-reflect" />)}
        </p>
        <h1 id="nf-h" className="mt-5 text-[2rem] font-extrabold leading-tight sm:text-[2.5rem]">{c.h1}</h1>
        <p className="mt-2 max-w-[52ch] text-muted">{c.p}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/ask" className="btn btn-primary">{c.ask}<Icon name="arrow" turn={90} className="size-5" /></Link>
          <Link to="/dashboard" className="btn btn-line">{c.watch}</Link>
        </div>
      </Sign>
    </Page>
  )
}
