import { useEffect, useState } from 'react'
import { getDashboard, type Dashboard as Data } from '../lib/api'
import { day, mandiName, num, rupees, useUi } from '../lib/i18n'

const copy = {
  en: {
    h1: 'Mandi watch, Uttar Pradesh',
    lead: (d: Data) => `Agmarknet prices via data.gov.in for the last ${d.days} days, latest ${d.latest_price_date ? day(d.latest_price_date, 'en', true) : '—'}.`,
    headline: (s: Data['msp_summary'][string], msp: number) => <>
      <b>{s.below} of {s.sales}</b> paddy sales ({Math.round((100 * s.below) / Math.max(1, s.sales))}%) in <b>{s.mandis_below} mandis</b> cleared
      below the {rupees(msp)} MSP while government buying was open. The typical shortfall was <b>{rupees(s.median_gap)} a quintal</b>.
    </>,
    caveat: 'A sale below MSP signals possible distress, not proof: quality, moisture and FAQ norms also move the price.',
    reporting: 'Mandis reporting each day', notCollected: 'not collected', mandis: 'mandis',
    notCollectedNote: 'Days marked "not collected" are days our daily pull did not run, not days the mandis were silent.',
    below: 'Sold below MSP while government buying is open', mandi: 'Mandi', district: 'District', date: 'Date',
    price: 'Price', short: 'Below MSP', until: 'Buying until', showAll: (n: number) => `Show all ${n}`,
    unusual: 'Prices to check', unusualLead: 'More than 40% away from the median of at least 3 mandis within 100 km that day. Usually a data-entry slip or a variety entered under the wrong name.',
    crop: 'Crop', nearby: 'Nearby median', times: 'Times nearby', none: 'Nothing to show for these days.',
    loading: 'Loading the last week of prices…',
  },
  hi: {
    h1: 'मंडी निगरानी, उत्तर प्रदेश',
    lead: (d: Data) => `पिछले ${d.days} दिन के एगमार्कनेट भाव (data.gov.in), ताज़ा ${d.latest_price_date ? day(d.latest_price_date, 'hi', true) : '—'}।`,
    headline: (s: Data['msp_summary'][string], msp: number) => <>
      सरकारी ख़रीद चालू रहते हुए धान की <b>{s.sales} में से {s.below}</b> बिक्री ({Math.round((100 * s.below) / Math.max(1, s.sales))}%),
      <b> {s.mandis_below} मंडियों</b> में, {rupees(msp)} के MSP से नीचे हुई। आम तौर पर <b>{rupees(s.median_gap)} प्रति क्विंटल</b> कम मिला।
    </>,
    caveat: 'MSP से नीचे बिक्री मजबूरी का संकेत है, सबूत नहीं: गुणवत्ता, नमी और FAQ मानक भी भाव बदलते हैं।',
    reporting: 'हर दिन भाव भेजने वाली मंडियाँ', notCollected: 'जमा नहीं', mandis: 'मंडियाँ',
    notCollectedNote: '"जमा नहीं" वाले दिन हमारा रोज़ का संग्रह नहीं चला था; मंडियाँ चुप नहीं थीं।',
    below: 'सरकारी ख़रीद चालू रहते MSP से नीचे बिक्री', mandi: 'मंडी', district: 'ज़िला', date: 'तारीख़',
    price: 'भाव', short: 'MSP से कम', until: 'ख़रीद कब तक', showAll: (n: number) => `सभी ${n} दिखाएँ`,
    unusual: 'जाँचने लायक भाव', unusualLead: 'उस दिन 100 किमी के भीतर कम से कम 3 मंडियों के मध्य भाव से 40% से ज़्यादा अलग। अक्सर लिखने की गलती या ग़लत नाम से दर्ज किस्म।',
    crop: 'फ़सल', nearby: 'आस-पास का मध्य', times: 'कितने गुना', none: 'इन दिनों में कुछ नहीं।',
    loading: 'पिछले हफ़्ते के भाव आ रहे हैं…',
  },
}

const th = 'pb-1.5 text-xs font-bold text-muted'

export default function Dashboard() {
  const { lang } = useUi()
  const c = copy[lang]
  const [d, setD] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [all, setAll] = useState(false)

  useEffect(() => { getDashboard(7).then(setD).catch((e: Error) => setError(e.message)) }, [])

  if (error) return <main className="mx-auto max-w-5xl px-4 py-10"><p role="alert">{error}</p></main>
  if (!d) return <main className="mx-auto max-w-5xl px-4 py-10 text-muted" aria-busy="true">{c.loading}</main>

  const m = (s: string) => mandiName(s, lang, d.names_hi)
  const paddy = d.msp_summary.paddy
  const rows = all ? d.below_msp : d.below_msp.slice(0, 15)

  return (
    <main className="mx-auto max-w-5xl px-4 pt-6 pb-12">
      <h1 className="font-display text-[2.125rem] leading-[1.05] lg:text-[2.75rem]">{c.h1}</h1>
      <p className="mt-1 text-sm text-muted">{c.lead(d)}</p>

      {paddy && (
        <section className="mt-5 border-t-2 border-ink pt-3">
          <p className="max-w-[62ch] text-[1.2rem] leading-snug [&_b]:font-bold">{c.headline(paddy, d.below_msp[0]?.msp ?? 2441)}</p>
          <p className="mt-2 max-w-[70ch] text-sm text-muted">{c.caveat}</p>
        </section>
      )}

      <section aria-labelledby="rep-h" className="mt-6 border-t-2 border-ink pt-2">
        <h2 id="rep-h" className="pb-2 text-[0.95rem] font-bold">{c.reporting}</h2>
        <ol className="grid grid-cols-7 border-l border-t border-rule">
          {d.reporting.map((r) => (
            <li key={r.date} className={`flex h-20 flex-col justify-between border-r border-b border-rule p-1.5 ${r.collected ? '' : 'bg-paper-dim'}`}>
              <span className="font-display text-2xl leading-none">{Number(r.date.slice(8))}</span>
              <span className="text-xs leading-tight">
                {r.collected ? <><b className="text-sm">{r.mandis}</b> <span className="text-muted">{c.mandis}</span></>
                  : <span className="text-muted">{c.notCollected}</span>}
              </span>
            </li>
          ))}
        </ol>
        {d.reporting.some((r) => !r.collected) && <p className="mt-1.5 text-xs text-muted">{c.notCollectedNote}</p>}
      </section>

      <section aria-labelledby="below-h" className="mt-8 border-t-2 border-ink pt-2">
        <h2 id="below-h" className="pb-2 text-[0.95rem] font-bold">{c.below}</h2>
        {d.below_msp.length === 0 ? <p className="text-sm text-muted">{c.none}</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] border-collapse text-[0.95rem]">
              <thead><tr className="border-b-2 border-ink">
                <th scope="col" className={`${th} text-left`}>{c.mandi}</th>
                <th scope="col" className={`${th} text-left`}>{c.district}</th>
                <th scope="col" className={`${th} text-left`}>{c.date}</th>
                <th scope="col" className={`${th} text-right`}>{c.price}</th>
                <th scope="col" className={`${th} text-right`}>{c.short}</th>
                <th scope="col" className={`${th} text-right`}>{c.until}</th>
              </tr></thead>
              <tbody>
                {rows.map((b) => (
                  <tr key={`${b.market}-${b.date}-${b.variety}`} className="border-b border-rule">
                    <th scope="row" className="py-2 pr-2 text-left font-semibold">
                      {m(b.market)}{b.variety && <span className="block text-xs font-normal text-muted">{b.variety}</span>}
                    </th>
                    <td className="py-2 pr-2 text-muted">{b.district}</td>
                    <td className="py-2 pr-2">{day(b.date, lang)}</td>
                    <td className="py-2 text-right">{num(b.modal_price)}</td>
                    <td className="py-2 text-right font-bold text-panchang">−{num(b.gap)} <span className="font-normal text-muted">({b.pct_below}%)</span></td>
                    <td className="py-2 text-right text-muted">{day(b.buying_until, lang, true)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {d.below_msp.length > 15 && !all && (
          <button type="button" onClick={() => setAll(true)} className="mt-3 min-h-11 border-[1.5px] border-ink px-4 font-semibold hover:bg-paper-dim">
            {c.showAll(d.below_msp.length)}
          </button>
        )}
      </section>

      <section aria-labelledby="odd-h" className="mt-8 border-t-2 border-ink pt-2">
        <h2 id="odd-h" className="text-[0.95rem] font-bold">{c.unusual}</h2>
        <p className="pb-2 text-sm text-muted">{c.unusualLead}</p>
        {d.unusual.length === 0 ? <p className="text-sm text-muted">{c.none}</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] border-collapse text-[0.95rem]">
              <thead><tr className="border-b-2 border-ink">
                <th scope="col" className={`${th} text-left`}>{c.crop}</th>
                <th scope="col" className={`${th} text-left`}>{c.mandi}</th>
                <th scope="col" className={`${th} text-left`}>{c.date}</th>
                <th scope="col" className={`${th} text-right`}>{c.price}</th>
                <th scope="col" className={`${th} text-right`}>{c.nearby}</th>
                <th scope="col" className={`${th} text-right`}>{c.times}</th>
              </tr></thead>
              <tbody>
                {d.unusual.slice(0, 15).map((u) => (
                  <tr key={`${u.market}-${u.date}-${u.commodity}-${u.modal_price}`} className="border-b border-rule">
                    <td className="py-2 pr-2">{u.commodity}</td>
                    <th scope="row" className="py-2 pr-2 text-left font-semibold">{m(u.market)} <span className="font-normal text-muted">{u.district}</span></th>
                    <td className="py-2 pr-2">{day(u.date, lang)}</td>
                    <td className="py-2 text-right">{num(u.modal_price)}</td>
                    <td className="py-2 text-right text-muted">{num(u.nearby_median)} <span className="text-xs">({u.peers})</span></td>
                    <td className="py-2 text-right font-bold">×{u.ratio.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <footer className="mt-8 border-t border-rule pt-3 text-xs text-muted">
        {lang === 'hi' ? 'भाव' : 'Prices'}: <b className="font-semibold text-ink">{d.source}</b>. MSP: Government of India (CCEA), UP procurement windows as announced.
      </footer>
    </main>
  )
}
