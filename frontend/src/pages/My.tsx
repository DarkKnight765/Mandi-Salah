import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Icon, Loading, Note, Page, Plate, Sign, Title } from '../components/ui'
import { copy } from '../copy/my'
import { allCrops } from '../lib/crops'
import { accountConfig, answerHref, ask, getMandi, type Advice, type Facts, type MandiView } from '../lib/api'
import { cropName, day, mandiName, num, rupees, useUi, type UiLang } from '../lib/i18n'
import { eraseAccount, forgetMine, getAccount, getMine, pastAnswers, pull, remember, saveMine, signIn, signOut, type Mine } from '../lib/mine'

// Google's own sign-in button (its script loads only on this page); it hands back an ID token that our server checks
type Gsi = { accounts: { id: { initialize(o: object): void; renderButton(el: HTMLElement, o: object): void } } }
let gsi: Promise<Gsi> | null = null
const loadGsi = () => gsi ??= new Promise<Gsi>((ok, fail) => {
  const s = Object.assign(document.createElement('script'), { src: 'https://accounts.google.com/gsi/client', async: true })
  s.onload = () => ok((window as unknown as { google: Gsi }).google)
  s.onerror = () => { gsi = null; s.remove(); fail(new Error('gsi')) }
  document.head.append(s)
})

function GoogleButton({ clientId, lang, onToken, failedText }: { clientId: string; lang: UiLang; onToken: (credential: string) => void; failedText: string }) {
  const box = useRef<HTMLDivElement>(null)
  const cb = useRef(onToken)
  useEffect(() => { cb.current = onToken })
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    loadGsi().then((g) => {
      if (!live || !box.current) return
      g.accounts.id.initialize({ client_id: clientId, callback: (r: { credential: string }) => cb.current(r.credential) })
      box.current.replaceChildren()
      g.accounts.id.renderButton(box.current, { theme: 'filled_black', size: 'large', text: 'signin_with', locale: lang, width: 260 })
    }).catch(() => live && setFailed(true))
    return () => { live = false }
  }, [clientId, lang])
  return failed ? <Note kind="stop" className="mt-3">{failedText}</Note> : <div ref={box} className="mt-3 min-h-11" />
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)
const panel = 'panel p-4 sm:p-5'
const sourceName = (f: Facts) => f.source === 'ceda' ? 'CEDA Agri Market Data, Ashoka University' : 'Agmarknet via data.gov.in'

// the last 14 days' prices at one mandi as a small line (median of each day's rows)
function Trend({ v, label, c, lang }: { v: MandiView; label: string; c: typeof copy.en; lang: 'en' | 'hi' }) {
  const byDay = new Map<string, number[]>()
  for (const p of v.prices) byDay.set(p.date, [...(byDay.get(p.date) ?? []), p.modal_price])
  const pts = [...byDay].sort(([a], [b]) => a.localeCompare(b)).map(([d, xs]) => {
    const s = [...xs].sort((x, y) => x - y)
    return { d, p: (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 }
  })
  if (pts.length < 2) return null
  const lo = Math.min(...pts.map((x) => x.p)), hi = Math.max(...pts.map((x) => x.p))
  const x = (i: number) => 4 + (i * 292) / (pts.length - 1), y = (p: number) => 56 - (hi === lo ? 26 : ((p - lo) * 52) / (hi - lo))
  const last = pts[pts.length - 1]
  return (
    <section aria-labelledby="trend-h" className={`mt-6 ${panel}`}>
      <h2 id="trend-h" className="h-sec">{label}</h2>
      <svg viewBox="0 0 300 60" role="img" aria-label={`${label}: ${c.low} ${rupees(lo)}, ${c.high} ${rupees(hi)}, ${c.latest} ${rupees(last.p)}`}
           preserveAspectRatio="none" className="mt-3 h-20 w-full">
        <line x1="4" x2="296" y1="58" y2="58" stroke="var(--color-lane)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <polyline points={pts.map((q, i) => `${x(i)},${y(q.p)}`).join(' ')} fill="none" stroke="var(--color-reflect)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        {/* the latest day: a square cap on a dot-long line, so the stretched box can't distort it */}
        <line x1={x(pts.length - 1)} x2={x(pts.length - 1) + 0.01} y1={y(last.p)} y2={y(last.p)} stroke="var(--color-reflect)"
              strokeWidth="8" strokeLinecap="square" vectorEffect="non-scaling-stroke" />
      </svg>
      <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[0.9375rem] text-muted">
        <span>{c.low} <b className="text-reflect tabular-nums">{rupees(lo)}</b></span>
        <span>{c.high} <b className="text-reflect tabular-nums">{rupees(hi)}</b></span>
        <span>{c.latest} ({day(last.d, lang)}) <b className="text-reflect tabular-nums">{rupees(last.p)}</b></span>
      </p>
      <p className="mt-3"><Plate>{lang === 'hi' ? 'भाव' : 'Prices'}: Agmarknet via data.gov.in</Plate></p>
    </section>
  )
}

export default function My() {
  const { lang } = useUi()
  const c = copy[lang]
  const [mine, setMine] = useState<Mine | null>(getMine)
  const [a, setA] = useState<Advice | null>(null)
  const [trend, setTrend] = useState<MandiView | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(!getMine())
  const [cfg, setCfg] = useState<{ client_id: string; enabled: boolean } | null>(null)
  const [acc, setAcc] = useState(getAccount)
  const [note, setNote] = useState('')
  const past = pastAnswers()
  const first = past[0]
  const [form, setForm] = useState({ crop: mine?.slots.crop ?? first?.crop ?? 'paddy', qty: String(mine?.slots.quantity ?? first?.qty ?? ''),
                                     place: mine?.place ?? first?.place ?? '' })

  // today's advice for the saved question: the same engine as Ask (logged as channel my_mandi)
  useEffect(() => {
    if (!mine || editing) return
    let live = true
    ask({ slots: mine.slots, ...(mine.lat != null ? { lat: mine.lat, lon: mine.lon } : {}), lang: mine.lang, channel: 'my_mandi' })
      .then((r) => {
        if (!live) return
        if (r.status === 'need_more') return setError(c.needMore)
        setError('')
        setA(r)
        remember(r)
        if (r.facts.best_mandi && r.facts.qty_qtl)
          getMandi(r.facts.best_mandi, r.facts.crop, r.facts.qty_qtl).then((v) => live && setTrend(v)).catch(() => {})
      })
      .catch((e: Error) => live && setError(e.message))
    return () => { live = false }
  }, [mine, editing, c.needMore])

  // what this phone shows after a sign-in or another phone's save: the saved question again, worked out afresh
  const reload = () => {
    const m = getMine()
    setMine(m)
    setA(null)
    setTrend(null)
    setError('')
    setEditing(!m)
  }
  // signed in: take what other phones saved first
  useEffect(() => {
    accountConfig().then(setCfg).catch(() => {})
    pull().then((changed) => {
      setAcc(getAccount())
      if (!changed) return
      const m = getMine()
      setMine(m)
      setEditing(!m)
    })
  }, [])
  const onToken = (credential: string) => {
    setNote('')
    signIn(credential).then(() => { setAcc(getAccount()); reload() }).catch(() => setNote(c.signInFailed))
  }

  // the first time: the farmer's own words go through the usual parser, and the answer's question is what gets saved
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const name = allCrops().find((x) => x.key === form.crop)?.en ?? form.crop
    setBusy(true)
    setError('')
    ask({ text: `${form.qty} quintal ${name} ${form.place}`, lang: lang === 'hi' ? 'hi' : 'en', channel: 'my_mandi' })
      .then((r) => {
        if (r.status === 'need_more') return setError(c.needMore)
        saveMine(r)
        setA(null)
        setTrend(null)
        setMine(getMine())
        setEditing(false)
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setBusy(false))
  }

  const f = a?.facts
  const m = (s?: string) => (s ? mandiName(s, lang, a?.names_hi ?? trend?.names_hi ?? {}) : '')
  const best = f?.options?.find((o) => o.market === f.best_mandi)
  const w = f?.msp.window

  return (
    <Page busy={busy || (!editing && !!mine && !a && !error)}>
      <Title sub={c.lead}>{c.h1}</Title>

      {editing ? (
        <form onSubmit={submit} aria-labelledby="setup-h" className={`grid gap-4 ${panel}`}>
          <h2 id="setup-h" className="h-sec">{c.setup}</h2>
          <label className="block">
            <span className="label">{c.crop}</span>
            <select value={form.crop} onChange={(e) => setForm({ ...form, crop: e.target.value })} className="field">
              {allCrops().map((x) => <option key={x.key} value={x.key}>{x[lang]}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="label">{c.qty}</span>
            <input type="number" inputMode="decimal" min="0.1" step="any" required value={form.qty}
                   onChange={(e) => setForm({ ...form, qty: e.target.value })} className="field tabular-nums" />
          </label>
          <label className="block">
            <span className="label">{c.place}</span>
            <input required value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} className="field" lang={lang} />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={busy} className="btn btn-primary px-5">
              {busy ? c.saving : c.save}<Icon name="arrow" turn={90} className="size-4" />
            </button>
            <p className="cap">{acc ? c.onAccount : c.onPhone}</p>
          </div>
        </form>
      ) : mine && (
        <div className="flex flex-wrap items-center justify-between gap-3 panel px-4 py-3">
          <p className="text-[1.125rem] font-bold">
            {[mine.slots.crop && cropName(mine.slots.crop, lang), mine.slots.quantity && `${num(mine.slots.quantity)} ${c.qtl}`, mine.place].filter(Boolean).join(' · ')}
          </p>
          <button type="button" onClick={() => setEditing(true)} className="btn btn-line btn-sm">{c.edit}</button>
        </div>
      )}
      {error && <Note kind="stop" role="alert" className="mt-4">{error}</Note>}

      {!editing && mine && !a && !error && <div className="mt-5"><Loading>{c.saving}</Loading></div>}
      {!editing && a && f && <>
        <Sign arrive={a.id} aria-labelledby="today-h" className="mt-5">
          <h2 id="today-h" className="text-[0.8125rem] font-bold text-sign-ink">{c.today} · {day(f.today, lang, true)}</h2>
          <p lang={a.answer.lang === 'en' ? 'en' : 'hi'} className="mt-1.5 text-[1.375rem] font-extrabold leading-snug">
            {(a.answer.part_texts?.[0] ?? a.answer.text).split(/(?<=[।.])\s/)[0]}
          </p>
          <p className="mt-2 text-[1.0625rem]">
            {f.action === 'sell_msp' && f.msp_centre
              ? c.centreHome(rupees(f.msp_centre.net_per_qtl), rupees(f.msp_centre.gain_per_qtl), m(f.msp_centre.mandi))
              : best && c.takeHome(rupees(best.net_per_qtl), rupees(best.net_total), m(best.market))}
          </p>
          <p className="mt-3 flex flex-wrap gap-1.5">
            {f.price_date && <Plate>{lang === 'hi' ? 'भाव' : 'Prices'}: {sourceName(f)}, {day(f.price_date, lang, true)}</Plate>}
            {f.assumed && <Plate assumed>{lang === 'hi' ? 'ख़र्च: अनुमान' : 'Costs: assumed'}</Plate>}
          </p>
          <Link to={answerHref(a)} state={a} className="btn btn-primary mt-4">{c.full.replace(/\s*→$/, '')}<Icon name="arrow" turn={90} className="size-4" /></Link>
        </Sign>

        {trend && f.best_mandi && <Trend v={trend} label={c.trend(m(f.best_mandi))} c={c} lang={lang} />}

        {f.msp.has_msp && w?.start && w.end && (
          <Sign tone="blue" aria-labelledby="msp-h" className="mt-6">
            <h2 id="msp-h" className="h-sec">{c.msp}</h2>
            <p className="mt-1.5">
              {f.msp.status === 'open' ? c.open(day(w.end, lang, true), daysBetween(f.today, w.end))
                : f.msp.status === 'upcoming' ? c.soon(day(w.start, lang, true), daysBetween(f.today, w.start)) : c.over}
              {' '}{f.msp.msp_rs_per_qtl ? c.mspRate(rupees(f.msp.msp_rs_per_qtl)) : null}
            </p>
          </Sign>
        )}
      </>}

      {!editing && (
        <section aria-labelledby="past-h" className={`mt-6 ${panel}`}>
          <h2 id="past-h" className="h-sec">{c.past}</h2>
          {past.length === 0 ? <p className="cap mt-1.5">{c.nonePast}</p> : (
            <ul className="mt-2">
              {past.map((p) => (
                <li key={p.id} className="border-t border-lane first:border-t-0">
                  <Link to={answerHref(p)} className="group flex min-h-12 flex-wrap items-center justify-between gap-x-3 py-2 no-underline">
                    <span className="font-bold group-hover:underline">{[cropName(p.crop, lang), p.qty && `${num(p.qty)} ${c.qtl}`, p.place].filter(Boolean).join(' · ')}</span>
                    <span className="text-[0.875rem] text-muted">{day(p.at, lang)} · {c.acts[p.action] ?? p.action}{p.best && p.action !== 'sell_msp' ? `: ${m(p.best)}` : ''}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {mine && <button type="button" onClick={() => { forgetMine(); setMine(null); setA(null); setEditing(true) }}
                           className="btn btn-line btn-sm mt-4">{lang === 'hi' ? 'सहेजी जानकारी हटाएँ' : 'Remove saved details'}</button>}
        </section>
      )}

      {cfg?.enabled && (
        <section aria-labelledby="sync-h" className={`mt-6 ${panel}`}>
          <h2 id="sync-h" className="h-sec">{c.sync}</h2>
          {acc ? <>
            <p className="mt-1.5">{c.signedIn(acc.name)}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => { signOut(); setAcc(null); setNote('') }} className="btn btn-line btn-sm">{c.signOut}</button>
              <button type="button" onClick={() => eraseAccount().then(() => { setAcc(null); setNote(c.erased) }).catch(() => setNote(c.failed))}
                      className="btn btn-line btn-sm">{c.erase}</button>
            </div>
          </> : <>
            <p className="cap mt-1.5 max-w-[60ch] text-[0.9375rem]">
              {c.syncLead} <Link to="/privacy" className="link text-reflect">{c.privacy}</Link>
            </p>
            <GoogleButton clientId={cfg.client_id} lang={lang} onToken={onToken} failedText={c.gsiFailed} />
          </>}
          {note && <p role="status" className="mt-2 text-[0.9375rem]">{note}</p>}
        </section>
      )}
    </Page>
  )
}
