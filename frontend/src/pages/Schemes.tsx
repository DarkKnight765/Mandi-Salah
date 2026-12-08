// Scheme questions answered with the government's own words: the AI (or keyword rules) only picks which quoted
// passage answers; the page shows it as written, with its publisher, date and link. Nothing fits: the helpline.
import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { MicButton } from '../components/FollowUp'
import { Icon, Loading, Note, Page, Plate, Sign, Title } from '../components/ui'
import { copy } from '../copy/schemes'
import { askScheme, listSchemes, type SchemeAnswer, type SchemeSource } from '../lib/api'
import { day, useUi } from '../lib/i18n'
import { useDictation } from '../lib/speech'

const SchemeFinder = lazy(() => import('../components/SchemeFinder'))

function FarmMatches({ initiallyOpen }: { initiallyOpen: boolean }) {
  const { lang } = useUi()
  const hi = lang === 'hi'
  const [visited, setVisited] = useState(initiallyOpen)
  return (
    <details open={initiallyOpen} onToggle={event => { if (event.currentTarget.open) setVisited(true) }} className="group mt-6 panel px-4 sm:px-5">
      <summary className="flex min-h-12 cursor-pointer items-center gap-2 font-bold">
        <Icon name="chevron" className="size-4 transition-transform group-open:rotate-90 motion-reduce:transition-none" />
        {hi ? 'मेरे खेत के लिए योजनाएँ खोजें' : 'Find schemes for my farm'}
      </summary>
      {visited && <Suspense fallback={<Loading>{hi ? 'फ़ॉर्म खुल रहा है…' : 'Opening the form…'}</Loading>}>
        <SchemeFinder />
      </Suspense>}
    </details>
  )
}

export default function Schemes() {
  const { lang } = useUi()
  const c = copy[lang]
  const { search } = useLocation()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [a, setA] = useState<SchemeAnswer | null>(null)
  const [error, setError] = useState('')
  const [sources, setSources] = useState<SchemeSource[]>([])
  const mic = useDictation(setText)
  useEffect(() => { listSchemes().then(setSources).catch(() => {}) }, [])

  const ask = (q: string) => {
    if (q.trim().length < 2 || busy) return
    setBusy(true)
    setError('')
    askScheme(q.trim()).then(setA).catch((e: Error) => setError(e.message)).finally(() => setBusy(false))
  }
  const submit = (e: FormEvent) => { e.preventDefault(); ask(text) }
  const p = a?.passage

  return (
    <Page busy={busy}>
      <Title sub={c.lead}>{c.h1}</Title>

      <section className="panel p-4 sm:p-5">
        <form onSubmit={submit} className="flex flex-wrap gap-2">
          <label className="min-w-0 grow basis-full sm:basis-64">
            <span className="sr-only">{c.label}</span>
            <input value={text} onChange={(e) => setText(e.target.value)} lang="hi" maxLength={300} placeholder={c.examples[0]}
                   className="field text-[1.0625rem]" />
          </label>
          <MicButton mic={mic} text={text} label={c.speak} listening={c.listening} />
          <button type="submit" disabled={busy} className="btn btn-primary shrink-0 px-5">
            {busy ? c.asking : c.ask}<Icon name="arrow" turn={90} className="size-4" />
          </button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {c.examples.map((x) => (
            <button key={x} type="button" onClick={() => { setText(x); ask(x) }} disabled={busy} lang="hi"
                    className="btn btn-line btn-sm text-left font-semibold">{x}</button>
          ))}
        </div>
      </section>
      {error && <Note kind="stop" role="alert" className="mt-4">{error}</Note>}

      <div aria-live="polite" className="mt-6">
        {busy && <Loading>{c.asking}</Loading>}
        {!busy && a && !p && <Note kind="caution">{c.none(a.helpline)}</Note>}
        {!busy && a && p && <>
          <Sign tone="blue" arrive={p.url} aria-labelledby="scheme-h">
            <p className="flex flex-wrap gap-1.5">
              <Plate>{p.official ? c.official : c.news}</Plate>
              <Plate>{p.publisher} · {day(p.date, lang, true)}</Plate>
            </p>
            <h2 id="scheme-h" className="mt-3 text-[1.375rem] font-extrabold leading-tight">{p.title[lang]}</h2>
            <blockquote lang={p.lang} className="mt-3 border-l-4 border-facility-ink/60 pl-4 text-[1.0625rem] leading-relaxed whitespace-pre-line">“{p.quote}”</blockquote>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <a href={p.url} target="_blank" rel="noreferrer" className="btn btn-white">{c.read}<Icon name="out" className="size-4" /></a>
              <span className="text-[0.8125rem] text-facility-ink">{c.by(a.by)}</span>
            </div>
          </Sign>
          <p className="cap mt-3 flex items-center gap-2"><Icon name="phone" className="size-4" />{c.unsure(a.helpline)}</p>
        </>}
      </div>

      <FarmMatches key={search} initiallyOpen={new URLSearchParams(search).has('crop')} />

      {sources.length > 0 && (
        <details className="group mt-8 panel px-4 sm:px-5">
          <summary className="flex min-h-12 cursor-pointer items-center gap-2 font-bold">
            <Icon name="chevron" className="size-4 transition-transform group-open:rotate-90 motion-reduce:transition-none" />
            {c.all} ({sources.length})
          </summary>
          <ul className="pb-3">
            {sources.map((s) => (
              <li key={s.id} className="border-t border-lane py-2.5">
                <a href={s.url} target="_blank" rel="noreferrer" className="link">{s.title[lang]}</a>
                <span className="cap block">{s.official ? c.official : c.news} · {s.publisher} · {day(s.date, lang, true)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="mt-10 border-t border-lane pt-4"><Link to="/ask" className="link">{c.back}</Link></p>
    </Page>
  )
}
