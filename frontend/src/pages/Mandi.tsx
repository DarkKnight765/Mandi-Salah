// One mandi, as a farmer standing next to it sees it: what the load takes home here, what the other mandis in reach
// pay after the trip (the same gantry as the answer, measured from here), the outlook, this week's flags and prices.
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import CropSwitch from '../components/CropSwitch'
import Gantry from '../components/Gantry'
import Odds from '../components/Odds'
import Outlook from '../components/Outlook'
import { Icon, Loading, Note, Page, Plate, Sign } from '../components/ui'
import { copy } from '../copy/mandi'
import { getMandi, type MandiView } from '../lib/api'
import { findCrop } from '../lib/crops'
import { cropName, day, mandiName, num, rupees, useUi, type UiLang } from '../lib/i18n'
import { useSceneCrop } from '../lib/theme'

const cropIn = (crop: string, lang: UiLang) => (lang === 'hi' ? cropName(crop, lang) : cropName(crop, lang).toLowerCase())

export default function Mandi() {
  const { lang } = useUi()
  const c = copy[lang]
  const { market = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const crop = findCrop(params.get('crop'))?.key ?? 'paddy'
  useSceneCrop(crop)
  const qty = Math.min(5000, Math.max(1, Number(params.get('qty')) || 40))
  const [load, setLoad] = useState(String(qty))
  const [d, setD] = useState<MandiView | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    getMandi(market, crop, qty).then((x) => { if (live) { setD(x); setError('') } })
      .catch(() => { if (live) setError('x') })
    return () => { live = false }
  }, [market, crop, qty])

  const set = (next: { crop?: string; qty?: number }) =>
    setParams({ crop: next.crop ?? crop, qty: String(next.qty ?? qty) }, { replace: true })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const q = Number(load)
    if (q > 0) set({ qty: Math.min(5000, q) })
  }

  if (error && !d) {
    return (
      <Page>
        <Note kind="stop" role="alert">{c.notFound}</Note>
        <Link to="/dashboard" className="btn btn-line mt-5">{c.back}</Link>
      </Page>
    )
  }
  if (!d) return <Page wide busy><Loading>{c.loading}</Loading></Page>

  const m = (s?: string) => (s ? mandiName(s, lang, d.names_hi) : '')
  const name = cropIn(d.crop, lang)
  const here = d.here
  const a = d.advice
  const plan = d.plan
  const latest = d.prices[0]
  const loading = d.crop !== crop || d.qty_qtl !== qty || d.mandi.name !== market
  const flags = [
    ...d.flags.below_msp.map((b) => ({ k: `b${b.date}${b.variety}`, date: b.date, text: c.below(b.gap, b.msp), stop: true })),
    ...d.flags.low.map((u) => ({ k: `l${u.date}${u.variety}`, date: u.date, text: c.low(u.gap, u.nearby_median), stop: true })),
    ...d.flags.unusual.map((u) => ({ k: `u${u.date}${u.variety}`, date: u.date, text: (u.scope === 'up' ? c.checkUp : c.check)(u.ratio, u.nearby_median), stop: false })),
  ].sort((x, y) => y.date.localeCompare(x.date))
  const msp = d.msp
  // gain_per_qtl is set only when another mandi pays more; the action may still say sell_msp, hold or store
  const move = here && a.best_mandi && a.best_mandi !== here.market && (a.gain_per_qtl ?? 0) > 0
  const centre = a.action === 'sell_msp' ? a.msp_centre : null

  return (
    <Page wide>
      <Link to={`/dashboard${d.crop === 'paddy' ? '' : `?crop=${d.crop}`}`} className="link inline-flex min-h-11 items-center gap-1.5 text-sm">
        <Icon name="arrow" turn={-90} className="size-4" />{c.back}
      </Link>
      <header className="mb-5 mt-1">
        <h1 className="text-[2rem] font-extrabold leading-[1.1] tracking-[-0.015em] sm:text-[2.5rem]">{m(d.mandi.name)}</h1>
        <p className="mt-1 text-muted">
          {d.mandi.district} · {cropName(d.crop, lang)}{latest && <> · <b className="font-bold text-reflect">{rupees(latest.modal_price)}</b> {day(latest.date, lang)}</>}
        </p>
      </header>

      <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
        <CropSwitch crop={crop} onChange={(x) => set({ crop: x })} />
        <form onSubmit={submit} className="flex items-end gap-2">
          <label>
            <span className="label">{c.load} ({c.qtl})</span>
            <input type="number" inputMode="decimal" min={1} max={5000} step="any" value={load} onChange={(e) => setLoad(e.target.value)}
                   className="field !w-28 text-right font-bold" />
          </label>
          <button type="submit" className="btn btn-line">{c.apply}</button>
        </form>
      </div>

      <div aria-busy={loading} className={`mt-7 grid gap-x-10 gap-y-8 transition-opacity duration-200 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] lg:items-start ${loading ? 'opacity-50' : ''}`}>
        <div className="flex flex-col gap-7">
          <Sign tone={here ? 'green' : 'quiet'} arrive={`${d.mandi.name}-${d.crop}-${d.qty_qtl}`} aria-labelledby="here-h" className="!px-6 !py-5">
            <h2 id="here-h" className="text-[1.0625rem] font-bold">{c.sellHere(d.qty_qtl)}</h2>
            <p className={`mt-0.5 text-sm ${here ? 'text-sign-ink' : 'text-muted'}`}>{c.fromHere}</p>
            {here ? <>
              <p className="mt-4 text-sm font-semibold text-sign-ink">{c.takeHome}</p>
              <p className="text-[2.75rem] font-extrabold leading-none tracking-[-0.02em]">{rupees(here.net_total)}</p>
              <p className="mt-1.5 text-[1.125rem]"><b className="font-extrabold">{rupees(here.net_per_qtl)}</b> {c.perQtl}</p>
              <p className="mt-3 max-w-[52ch] text-[0.95rem] text-sign-ink">{c.breakdown(here.modal_price, here.transport_per_qtl, here.charges_per_qtl)}</p>
              <p className="mt-3 flex flex-wrap gap-1.5">
                <Plate>{c.priceOf(day(here.date, lang, true))}</Plate><Plate assumed>{c.assumed}</Plate>
              </p>
            </> : <p className="mt-3 max-w-[52ch] text-[0.95rem] text-muted">{c.noHere(name)}</p>}
          </Sign>

          {a.options && a.options.length > 0 && (
            <section aria-labelledby="else-h" className="flex flex-col gap-3">
              <h2 id="else-h" className="h-sec">{c.elsewhere}</h2>
              {here && <p className="max-w-[60ch] text-[1.0625rem] leading-snug [&_b]:font-extrabold">
                {move ? c.move(m(a.best_mandi), a.gain_per_qtl ?? 0, a.gain_total ?? 0, d.qty_qtl) : c.stay}
                {centre && <> {c.centre(a.centre_near?.name ?? centre.centre?.name ?? c.aCentre, centre.km, centre.gain_per_qtl, m(centre.mandi))}</>}
              </p>}
              <Gantry options={a.options} pick={here ? (a.best_mandi ?? '') : ''} origin={d.mandi} namesHi={d.names_hi}
                      today={d.today} qty={d.qty_qtl} />
            </section>
          )}
        </div>

        <div className="flex flex-col gap-8">
          {plan && (plan.calendar
            ? <Outlook cal={plan.calendar} mandi={m(plan.calendar.market)} />
            : <p className="cap">{c.noOutlook}</p>)}
          {plan && <div className="empty:hidden"><Odds f={plan} /></div>}

          <section aria-labelledby="flags-h">
            <h2 id="flags-h" className="h-sec pb-2">{c.flags}</h2>
            {flags.length ? (
              <ul className="flex flex-col gap-2 text-[0.95rem]">
                {flags.map((f) => (
                  <li key={f.k} className="flex gap-2.5">
                    {f.stop ? <i aria-hidden="true" className="mt-1.5 inline-block size-2.5 shrink-0 bg-stop-fill" />
                      : <Icon name="warn" className="mt-0.5 size-4 text-caution" />}
                    <span><span className="text-muted">{day(f.date, lang)}:</span> {f.text}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="cap">{c.noFlags}</p>}
            {msp && (
              <p className="mt-3 text-sm text-muted">
                {msp.has_msp && msp.msp_rs_per_qtl
                  ? (msp.procurement_open && msp.window?.end ? c.mspOpen(msp.msp_rs_per_qtl, day(msp.window.end, lang, true)) : c.mspClosed(msp.msp_rs_per_qtl))
                  : c.noMsp(name)}
              </p>
            )}
          </section>

          <section aria-labelledby="prices-h">
            <h2 id="prices-h" className="h-sec pb-2">{c.prices}</h2>
            {d.prices.length === 0 ? <p className="cap">{c.noPrices}</p> : (
              <table className="tbl">
                <thead><tr>
                  <th scope="col">{c.date}</th><th scope="col">{c.variety}</th>
                  <th scope="col" className="num">{c.min}</th><th scope="col" className="num">{c.max}</th><th scope="col" className="num">{c.modal}</th>
                </tr></thead>
                <tbody>
                  {d.prices.map((p) => (
                    <tr key={`${p.date}-${p.variety}-${p.grade}`}>
                      <th scope="row" className="!font-normal">{day(p.date, lang)}</th>
                      <td className="text-muted">{p.variety} · {p.grade}</td>
                      <td className="num text-muted">{p.min_price ? num(p.min_price) : '—'}</td>
                      <td className="num text-muted">{p.max_price ? num(p.max_price) : '—'}</td>
                      <td className="num font-bold">{num(p.modal_price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      </div>

      <footer className="mt-12 flex flex-wrap gap-1.5 border-t border-lane pt-4">
        <Plate>{lang === 'hi' ? 'भाव' : 'Prices'}: Agmarknet via data.gov.in</Plate>
        <Plate assumed>{lang === 'hi' ? 'ढुलाई और मंडी ख़र्च: अनुमान' : 'Transport and mandi charges: assumed'}</Plate>
        <Plate>{lang === 'hi' ? 'आगे के अनुमान का इतिहास' : 'Outlook history'}: CEDA Agri Market Data, Ashoka University</Plate>
      </footer>
    </Page>
  )
}
