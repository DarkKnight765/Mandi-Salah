import PageState from '../components/PageState'
import MarketStats from '../components/MarketStats'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router'
import Calendar from '../components/Calendar'
import CropSwitch from '../components/CropSwitch'
import { findCrop } from '../lib/crops'
import Odds from '../components/Odds'
import TakeHome from '../components/TakeHome'
import { getMandi, type MandiView } from '../lib/api'
import { cropName, day, mandiName, num, rupees, useUi, type UiLang } from '../lib/i18n'

const cropIn = (crop: string, lang: UiLang) => (lang === 'hi' ? cropName(crop, lang) : cropName(crop, lang).toLowerCase())

const copy = {
  en: {
    back: 'Mandi watch', load: 'Your load', qtl: 'quintals', apply: 'Work it out',
    sellHere: (q: number) => `If you sell ${num(q)} quintals here`,
    takeHome: 'You take home', perQtl: 'a quintal',
    breakdown: (p: number, t: number, c: number) => `Price ${rupees(p)}, minus transport ${rupees(t)} and mandi charges ${rupees(c)}, a quintal.`,
    priceOf: (d: string) => `Price reported ${d}`, assumed: 'transport and charges are estimates',
    fromHere: 'Worked out for a farmer next to this mandi: every distance is measured from here.',
    noHere: (c: string) => `This mandi has not reported a ${c} price in the last 7 days, so there is no take-home to work out here.`,
    elsewhere: 'Or take it to another mandi',
    move: (m: string, g: number, t: number, q: number) => <><b>{m}</b> pays <b>{rupees(g)} a quintal more</b> after transport and charges: about <b>{rupees(t)}</b> on your {num(q)} quintals.</>,
    stay: 'No mandi within reach beats selling here, once transport and charges are taken out.',
    noOutlook: 'Not enough past seasons at this mandi to draw an outlook.',
    prices: 'Prices here, last 14 days', date: 'Date', variety: 'Variety · grade', min: 'Min', max: 'Max', modal: 'Modal',
    noPrices: 'No prices from this mandi in the last 14 days.',
    flags: 'This week', below: (g: number, msp: number) => `Sold ${rupees(g)} a quintal below the ${rupees(msp)} MSP while government buying is open`,
    low: (g: number, mid: number) => `${rupees(g)} a quintal below nearby mandis (median ${rupees(mid)})`,
    check: (r: number, mid: number) => `×${r.toFixed(2)} the nearby median of ${rupees(mid)}: check this price`,
    checkUp: (r: number, mid: number) => `×${r.toFixed(2)} the UP median of ${rupees(mid)} this week: check this price`,
    noFlags: 'Nothing unusual this week.',
    mspOpen: (m: number, until: string) => `MSP ${rupees(m)}. Government buying is open until ${until}.`,
    mspClosed: (m: number) => `MSP ${rupees(m)}. Government buying is not open now.`,
    noMsp: (c: string) => `${c[0].toUpperCase() + c.slice(1)} has no MSP.`,
    notFound: 'We could not open this mandi.', loading: 'Working out the plan…',
  },
  hi: {
    back: 'मंडी निगरानी', load: 'आपका माल', qtl: 'क्विंटल', apply: 'हिसाब लगाएँ',
    sellHere: (q: number) => `यहाँ ${num(q)} क्विंटल बेचें तो`,
    takeHome: 'आपके हाथ आएगा', perQtl: 'प्रति क्विंटल',
    breakdown: (p: number, t: number, c: number) => `भाव ${rupees(p)}, उसमें से ढुलाई ${rupees(t)} और मंडी ख़र्च ${rupees(c)} घटाकर, प्रति क्विंटल।`,
    priceOf: (d: string) => `भाव ${d} का`, assumed: 'ढुलाई और ख़र्च अनुमान हैं',
    fromHere: 'हिसाब इस मंडी के पास के किसान के लिए है: हर दूरी यहीं से नापी गई है।',
    noHere: (c: string) => `इस मंडी ने पिछले 7 दिन में ${c} का भाव नहीं भेजा, इसलिए यहाँ का हिसाब नहीं बनता।`,
    elsewhere: 'या दूसरी मंडी ले जाएँ',
    move: (m: string, g: number, t: number, q: number) => <><b>{m}</b> में ढुलाई और ख़र्च के बाद <b>{rupees(g)} प्रति क्विंटल ज़्यादा</b> मिलेगा: आपके {num(q)} क्विंटल पर लगभग <b>{rupees(t)}</b>।</>,
    stay: 'ढुलाई और ख़र्च घटाने के बाद पास की कोई मंडी यहाँ से ज़्यादा नहीं देती।',
    noOutlook: 'इस मंडी के पुराने मौसम कम हैं, इसलिए आगे का अनुमान नहीं।',
    prices: 'यहाँ के भाव, पिछले 14 दिन', date: 'तारीख़', variety: 'किस्म · ग्रेड', min: 'न्यूनतम', max: 'अधिकतम', modal: 'मॉडल',
    noPrices: 'पिछले 14 दिन में इस मंडी से कोई भाव नहीं।',
    flags: 'इस हफ़्ते', below: (g: number, msp: number) => `सरकारी ख़रीद चालू रहते ${rupees(msp)} के MSP से ${rupees(g)} प्रति क्विंटल नीचे बिका`,
    low: (g: number, mid: number) => `आस-पास की मंडियों से ${rupees(g)} प्रति क्विंटल कम (मध्य ${rupees(mid)})`,
    check: (r: number, mid: number) => `आस-पास के मध्य भाव ${rupees(mid)} का ×${r.toFixed(2)}: यह भाव जाँचें`,
    checkUp: (r: number, mid: number) => `इस हफ़्ते UP के मध्य भाव ${rupees(mid)} का ×${r.toFixed(2)}: यह भाव जाँचें`,
    noFlags: 'इस हफ़्ते कुछ असामान्य नहीं।',
    mspOpen: (m: number, until: string) => `MSP ${rupees(m)}। सरकारी ख़रीद ${until} तक चालू है।`,
    mspClosed: (m: number) => `MSP ${rupees(m)}। सरकारी ख़रीद अभी चालू नहीं है।`,
    noMsp: (c: string) => `${c} का कोई MSP नहीं है।`,
    notFound: 'यह मंडी नहीं खुल पाई।', loading: 'योजना बन रही है…',
  },
}

const th = 'pb-1.5 text-xs font-bold text-muted'

export default function Mandi() {
  const { lang } = useUi()
  const c = copy[lang]
  const { market = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const previous = useLocation().state
  const crop = findCrop(params.get('crop'))?.key ?? 'paddy'
  const qty = Math.min(5000, Math.max(1, Number(params.get('qty')) || 40))
  const [load, setLoad] = useState(String(qty))
  const [d, setD] = useState<MandiView | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    getMandi(market, crop, qty).then((x) => { if (live) { setD(x); setError('') } })
      .catch(() => { if (live) setError(copy.en.notFound) })
    return () => { live = false }
  }, [market, crop, qty, attempt])

  const set = (next: { crop?: string; qty?: number }) =>
    setParams((current) => {
      const query = new URLSearchParams(current)
      query.set('crop', next.crop ?? crop)
      query.set('qty', String(next.qty ?? qty))
      return query
    }, { replace: true })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const q = Number(load)
    if (q > 0) set({ qty: Math.min(5000, q) })
  }

  if (error) return <PageState kind="error" title={c.notFound} retry={() => { setError(''); setAttempt(attempt + 1) }} />
  if (!d) return <PageState kind="loading" title={c.loading} />

  const m = (s?: string) => (s ? mandiName(s, lang, d.names_hi) : '')
  const name = cropIn(d.crop, lang)
  const here = d.here
  const a = d.advice
  const plan = d.plan
  const latest = d.prices[0]
  const loading = d.crop !== crop || d.qty_qtl !== qty || d.mandi.name !== market
  const flags = [
    ...d.flags.below_msp.map((b) => ({ k: `b${b.date}${b.variety}`, date: b.date, text: c.below(b.gap, b.msp), red: true })),
    ...d.flags.low.map((u) => ({ k: `l${u.date}${u.variety}`, date: u.date, text: c.low(u.gap, u.nearby_median), red: true })),
    ...d.flags.unusual.map((u) => ({ k: `u${u.date}${u.variety}`, date: u.date, text: (u.scope === 'up' ? c.checkUp : c.check)(u.ratio, u.nearby_median), red: false })),
  ].sort((x, y) => y.date.localeCompare(x.date))
  const msp = d.msp

  const fromView = params.get('fromView')
  const backQuery = new URLSearchParams({ crop: d.crop })
  if (fromView === 'markets' || fromView === 'checks') backQuery.set('view', fromView)
  const fromMap = params.get('fromLayout') === 'map'
  if (fromView === 'markets' && fromMap) backQuery.set('layout', 'map')
  const fromSearch = params.get('fromSearch')
  if (fromView === 'markets' && fromSearch) backQuery.set('q', fromSearch)
  const backAnchor = fromView === 'markets' && !fromMap ? `#market-${encodeURIComponent(d.mandi.name)}` : ''

  return (
    <main className="report-page mx-auto max-w-6xl px-4 pt-5 pb-12">
      <Link to={`/dashboard?${previous?.returnSearch || backQuery}${backAnchor}`} state={previous && { marketStart: previous.returnStart }} className="text-sm font-semibold underline decoration-rule underline-offset-4 hover:decoration-ink">
        ← {c.back}
      </Link>
      <h1 className="mt-2 font-display text-[2.125rem] leading-[1.05] lg:text-[2.75rem]">{m(d.mandi.name)}</h1>
      <p className="mt-1 text-sm text-muted">
        {d.mandi.district} · {cropName(d.crop, lang)}{latest && <> · <b className="font-semibold text-ink">{rupees(latest.modal_price)}</b> {day(latest.date, lang)}</>}
      </p>

      <div className="mt-4 flex flex-wrap items-end gap-x-5 gap-y-3">
        <CropSwitch crop={crop} onChange={(x) => set({ crop: x })} />
        <form onSubmit={submit} className="flex items-end gap-2">
          <label className="flex flex-col text-xs font-bold text-muted">
            {c.load}
            <span className="mt-1 flex items-center gap-1.5 text-[0.95rem] font-normal text-ink">
              <input type="number" inputMode="decimal" min={1} max={5000} step="any" value={load} onChange={(e) => setLoad(e.target.value)}
                     className="h-11 w-24 border-[1.5px] border-ink bg-paper px-2 text-right font-semibold" />
              {c.qtl}
            </span>
          </label>
          <button type="submit" className="h-11 border-[1.5px] border-ink px-3 font-semibold hover:bg-paper-dim">{c.apply}</button>
        </form>
      </div>

      <div aria-busy={loading} className={`mt-6 grid gap-x-10 gap-y-8 transition-opacity lg:grid-cols-[1fr_29rem] ${loading ? 'opacity-50' : ''}`}>
        <div className="flex flex-col gap-8">
          <section aria-labelledby="here-h" className="border-t-2 border-ink pt-2">
            <h2 id="here-h" className="text-[0.95rem] font-bold">{c.sellHere(d.qty_qtl)}</h2>
            <p className="text-xs text-muted">{c.fromHere}</p>
            {here ? <>
              <MarketStats readings={[
                { label: c.takeHome, value: rupees(here.net_total), tone: "primary", note: num(d.qty_qtl) + ' ' + c.qtl },
                { label: lang === 'hi' ? 'ख़र्च काटकर प्रति क्विंटल' : 'Take-home per quintal', value: rupees(here.net_per_qtl) },
              ]} />
              <p className="mt-2 max-w-[52ch] text-[0.95rem] text-muted">{c.breakdown(here.modal_price, here.transport_per_qtl, here.charges_per_qtl)}</p>
              <p className="mt-1 text-xs text-muted">
                {c.priceOf(day(here.date, lang, true))} · <span className="font-semibold text-assumed">{c.assumed}</span>
              </p>
            </> : <p className="mt-2 max-w-[52ch] text-[0.95rem] text-muted">{c.noHere(name)}</p>}
          </section>

          {a.options && a.options.length > 0 && (
            <section aria-labelledby="else-h" className="border-t-2 border-ink pt-2">
              <h2 id="else-h" className="text-[0.95rem] font-bold">{c.elsewhere}</h2>
              <p className="mt-2 mb-3 max-w-[56ch] text-[1.05rem] leading-snug [&_b]:font-bold">
                {here && a.action === 'move' && a.best_mandi
                  ? c.move(m(a.best_mandi), a.gain_per_qtl ?? 0, a.gain_total ?? 0, d.qty_qtl) : here ? c.stay : null}
              </p>
              <TakeHome options={a.options} pick={here ? (a.best_mandi ?? '') : ''} namesHi={d.names_hi} today={d.today} />
            </section>
          )}
        </div>

        <div className="flex flex-col gap-6">
          {plan && (plan.calendar
            ? <Calendar cal={plan.calendar} today={plan.today} mandi={m(plan.calendar.market)} />
            : <p className="border-t-2 border-ink pt-2 text-sm text-muted">{c.noOutlook}</p>)}
          {plan && <Odds f={plan} lang={lang} />}

          <section aria-labelledby="flags-h" className="border-t-2 border-ink pt-2">
            <h2 id="flags-h" className="pb-1 text-[0.95rem] font-bold">{c.flags}</h2>
            {flags.length ? (
              <ul className="flex flex-col gap-1.5 text-[0.95rem]">
                {flags.map((f) => (
                  <li key={f.k} className="flex gap-2">
                    <i aria-hidden="true" className={`mt-1.5 inline-block size-2.5 shrink-0 ${f.red ? 'bg-panchang' : 'border-[1.5px] border-ink bg-marigold'}`} />
                    <span><span className="text-muted">{day(f.date, lang)}:</span> {f.text}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">{c.noFlags}</p>}
            {msp && (
              <p className="mt-2 text-sm text-muted">
                {msp.has_msp && msp.msp_rs_per_qtl
                  ? (msp.procurement_open && msp.window?.end ? c.mspOpen(msp.msp_rs_per_qtl, day(msp.window.end, lang, true)) : c.mspClosed(msp.msp_rs_per_qtl))
                  : c.noMsp(name)}
              </p>
            )}
          </section>

          <section aria-labelledby="prices-h" className="border-t-2 border-ink pt-2">
            <h2 id="prices-h" className="pb-2 text-[0.95rem] font-bold">{c.prices}</h2>
            {d.prices.length === 0 ? <p className="text-sm text-muted">{c.noPrices}</p> : (
              <table className="w-full border-collapse text-[0.95rem]">
                <thead><tr className="border-b-2 border-ink">
                  <th scope="col" className={`${th} text-left`}>{c.date}</th>
                  <th scope="col" className={`${th} text-left`}>{c.variety}</th>
                  <th scope="col" className={`${th} text-right`}>{c.min}</th>
                  <th scope="col" className={`${th} text-right`}>{c.max}</th>
                  <th scope="col" className={`${th} text-right`}>{c.modal}</th>
                </tr></thead>
                <tbody>
                  {d.prices.map((p) => (
                    <tr key={`${p.date}-${p.variety}-${p.grade}`} className="border-b border-rule">
                      <th scope="row" className="py-1.5 pr-2 text-left font-normal">{day(p.date, lang)}</th>
                      <td className="py-1.5 pr-2 text-muted">{p.variety} · {p.grade}</td>
                      <td className="py-1.5 text-right text-muted">{p.min_price ? num(p.min_price) : '—'}</td>
                      <td className="py-1.5 text-right text-muted">{p.max_price ? num(p.max_price) : '—'}</td>
                      <td className="py-1.5 text-right font-semibold">{num(p.modal_price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      </div>

      <footer className="mt-8 flex flex-col gap-0.5 border-t border-rule pt-3 text-xs text-muted">
        <span>{lang === 'hi' ? 'भाव' : 'Prices'}: <b className="font-semibold text-ink">Agmarknet via data.gov.in</b></span>
        <span>{lang === 'hi' ? 'ढुलाई और मंडी ख़र्च' : 'Transport and mandi charges'}: <b className="font-semibold text-assumed">{lang === 'hi' ? 'अनुमान' : 'assumed'}</b></span>
        <span>{lang === 'hi' ? 'आगे के अनुमान का इतिहास' : 'Outlook history'}: CEDA Agri Market Data, Ashoka University</span>
      </footer>
    </main>
  )
}
