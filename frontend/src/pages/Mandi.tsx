import { copy } from '../copy/mandi'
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
  const ahead = here && a.best_mandi && a.best_mandi !== here.market && (a.gain_per_qtl ?? 0) > 0
  const centre = a.action === 'sell_msp' ? a.msp_centre : null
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
                {ahead ? c.move(m(a.best_mandi), a.gain_per_qtl ?? 0, a.gain_total ?? 0, d.qty_qtl) : here ? c.stay : null}
                {here && centre && <> {c.centre(a.centre_near?.name ?? centre.centre?.name ?? c.aCentre, centre.km, centre.gain_per_qtl, m(centre.mandi))}</>}
              </p>
              <TakeHome options={a.options} pick={here && a.action !== 'sell_msp' ? (a.best_mandi ?? '') : ''} namesHi={d.names_hi} today={d.today} />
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
