import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { MicButton } from '../components/FollowUp'
import { Icon, Loading, Milestone, Note, Page, Plate, Sign, Title } from '../components/ui'
import { copy } from '../copy/complaint'
import { sendComplaint, type ComplaintPick, type ComplaintReply } from '../lib/api'
import { day, useUi } from '../lib/i18n'
import { useDictation } from '../lib/speech'

export default function Complaint() {
  const { lang } = useUi()
  const c = copy[lang]
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [r, setR] = useState<ComplaintReply | null>(null)
  const [error, setError] = useState('')
  const mic = useDictation(setText)

  const [sent, setSent] = useState('')
  const send = (q: string) => {
    if (q.trim().length < 3 || busy || (r && q.trim() === sent)) return     // counted once, not per press
    setSent(q.trim())
    setBusy(true)
    setError('')
    sendComplaint(q.trim(), lang).then(setR).catch((e: Error) => setError(e.message)).finally(() => setBusy(false))
  }
  const submit = (e: FormEvent) => { e.preventDefault(); send(text) }

  // opened from a failed slip check: the problem was picked by code; asked once, then the page forgets it (a reload
  // must not count it again)
  const location = useLocation()
  const navigate = useNavigate()
  const asked = useRef(false)
  useEffect(() => {
    const pick = (location.state as { pick?: ComplaintPick } | null)?.pick
    if (!pick || asked.current) return
    asked.current = true
    navigate(location.pathname, { replace: true, state: null })
    setBusy(true)
    sendComplaint('', lang, pick).then(setR).catch((e: Error) => setError(e.message)).finally(() => setBusy(false))
  }, [location, navigate, lang])

  return (
    <Page busy={busy}>
      <Title sub={c.lead}>{c.h1}</Title>

      <section className="panel p-4 sm:p-5">
        <form onSubmit={submit} className="grid gap-3">
          <label className="block">
            <span className="label">{c.label}</span>
            <textarea value={text} onChange={(e) => setText(e.target.value)} lang="hi" maxLength={500} rows={3} placeholder={c.examples[0]}
                      className="field text-[1.0625rem]" />
          </label>
          <div className="flex flex-wrap gap-2">
            <MicButton mic={mic} text={text} label={c.speak} listening={c.listening} />
            <button type="submit" disabled={busy} className="btn btn-primary grow px-5 sm:grow-0">
              {busy ? c.sending : c.send}<Icon name="arrow" turn={90} className="size-4" />
            </button>
          </div>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {c.examples.map((x) => (
            <button key={x} type="button" onClick={() => { setText(x); send(x) }} disabled={busy} lang="hi"
                    className="btn btn-line btn-sm text-left font-semibold">{x}</button>
          ))}
        </div>
      </section>
      {error && <Note kind="stop" role="alert" className="mt-4">{error}</Note>}

      <div aria-live="polite" className="mt-6">
        {busy && <Loading>{c.sending}</Loading>}
        {!busy && r && <>
          <Sign tone="blue" arrive={r.label} aria-labelledby="cmp-h">
            <h2 id="cmp-h" className="text-[1.375rem] font-extrabold leading-tight">{r.by === 'slip' && <span className="block text-[0.8125rem] font-bold text-facility-ink">{c.fromSlip}</span>}{r.label}</h2>
            {(r.where || r.district_label) && <p className="mt-1 text-facility-ink">{[r.where, r.district_label].filter(Boolean).join(' · ')}</p>}
            <h3 className="mt-4 text-[0.8125rem] font-bold text-facility-ink">{c.order}</h3>
            <ol className="mt-2 flex flex-col gap-2">
              {r.contacts.map((x, i) => (
                <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[6px] bg-[rgb(0_0_0/0.18)] p-2.5">
                  <Milestone n={i + 1} lit={i === 0} />
                  <span className="sr-only">{i + 1}.</span>
                  <span className="min-w-0 flex-1 basis-48">
                    <b className="font-bold">{x.name}</b>
                    <span className="mt-1 flex flex-wrap gap-1.5">
                      <Plate>{c.source}: {x.source_url
                        ? <a href={x.source_url} target="_blank" rel="noreferrer" title={x.source}>{new URL(x.source_url).hostname.replace(/^www\./, '')}</a>
                        : x.source} · {day(x.date, lang, true)}</Plate>
                      {x.assumption && <Plate assumed>{c.assumed}</Plate>}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-wrap gap-2">
                    {x.phone && <a href={`tel:${x.phone.replaceAll('-', '')}`} className="btn btn-white"><Icon name="phone" className="size-4" />{c.call} {x.phone}</a>}
                    {x.id === 'cm' && x.url && <a href={x.url} target="_blank" rel="noreferrer" className="btn btn-line">{c.open} Jansunwai<Icon name="out" className="size-4" /></a>}
                  </span>
                </li>
              ))}
            </ol>
            <p className="mt-4"><b>{c.keep}:</b> {r.keep}</p>
            <p className="mt-3 text-[0.8125rem] text-facility-ink">{c.by(r.by)}</p>
          </Sign>
          <p className="cap mt-3">{r.counted ? c.counted : c.notCounted}</p>
        </>}
      </div>
      <p className="mt-10 border-t border-lane pt-4"><Link to="/ask" className="link">{c.back}</Link></p>
    </Page>
  )
}
