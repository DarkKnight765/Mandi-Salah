import { Link } from 'react-router'
import { Page, Title } from '../components/ui'
import { copy } from '../copy/privacy'
import { useUi } from '../lib/i18n'

export default function Privacy() {
  const { lang } = useUi()
  const c = copy[lang]
  return (
    <Page>
      <Title sub={c.lead}>{c.h1}</Title>
      <div className="panel px-4 sm:px-6">
        {c.parts.map(([h, t], i) => (
          <section key={h} aria-labelledby={`pv-${i}`} className="border-t border-lane py-4 first:border-t-0">
            <h2 id={`pv-${i}`} className="h-sec">{h}</h2>
            <p className="mt-1.5 max-w-[65ch] leading-relaxed">{t}</p>
          </section>
        ))}
      </div>
      <p className="mt-10 border-t border-lane pt-4"><Link to="/my" className="link">← {c.back}</Link></p>
    </Page>
  )
}
