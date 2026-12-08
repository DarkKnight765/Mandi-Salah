import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import ArrivalSeason from '../components/ArrivalSeason'
import AskData from '../components/AskData'
import CropSwitch from '../components/CropSwitch'
import { findCrop } from '../lib/crops'
import { getBrief, getComplaintSummary, getDashboard, getQuestionSummary, type Brief, type ComplaintSummary, type Dashboard as Data, type QuestionSummary } from '../lib/api'
import { saveCsv, type Cell } from '../lib/csv'
import { cropName, day, mandiName, num, rupees, useUi, type UiLang } from '../lib/i18n'

const MandiMap = lazy(() => import('../components/MandiMap'))   // MapLibre loads only on this page

const pct = (a: number, b: number) => Math.round((100 * a) / Math.max(1, b))
type Msp = Data['msp']

const copy = {
  en: {
    h1: 'Mandi watch, Uttar Pradesh',
    lead: (d: Data) => `Agmarknet prices via data.gov.in for the last ${d.days} days, latest ${d.latest_price_date ? day(d.latest_price_date, 'en', true) : '—'}.`,
    open: (s: Msp, c: string) => <>
      <b>{num(s.below ?? 0)} of {num(s.sales)}</b> {c} sales ({pct(s.below ?? 0, s.sales)}%) in <b>{s.mandis_below} mandis</b> cleared
      below the {rupees(s.msp ?? 0)} MSP while government buying was open. The typical shortfall was <b>{rupees(s.median_gap ?? 0)} a quintal</b>.
    </>,
    closed: (s: Msp, c: string) => <>
      Government buying of {c} is not open now. This week’s median price was <b>{rupees(s.median_price ?? 0)}</b> against
      the {s.season} MSP of {rupees(s.msp ?? 0)}; {num(s.below ?? 0)} of {num(s.sales)} sales were under it.
    </>,
    noMsp: (s: Msp, c: string) => <>
      {c[0].toUpperCase() + c.slice(1)} has no MSP, so its prices are judged against nearby mandis. This week’s median price
      was <b>{rupees(s.median_price ?? 0)}</b> across {num(s.sales)} sales.
    </>,
    lowLine: (n: number, mandis: number) => n
      ? <><b>{n} sales in {mandis} mandis</b> were 20–40% below nearby mandis the same day, for the same variety and grade.</>
      : <>No mandi paid 20–40% below its neighbours this week.</>,
    caveat: 'A low price signals possible distress, not proof: quality, moisture and FAQ norms also move the price.',
    closedNote: 'Not listed as distress: with no government buying open, the farmer had no MSP sale to choose.',
    reporting: (c: string) => `Mandis reporting ${c} each day`, notCollected: 'not collected', notYet: 'pulled at 6:30 pm', of: (n: number) => `of ${n}`,
    map: (c: string) => `Where ${c} sold low this week`, mapRegion: (c: string) => `Map of mandis that reported ${c} this week`,
    mapBelow: (g: number) => `Sold ${rupees(g)} a quintal below MSP`, mapLow: (g: number) => `${rupees(g)} a quintal below nearby mandis`,
    mapCheck: 'A price far out of line with nearby mandis', mapReported: 'Reported prices this week',
    mapPrice: (p: number, d: string) => `${rupees(p)} a quintal on ${day(d, 'en')}`, mapOpen: 'Click to open: prices and a selling plan', mapTap: 'Open prices and a selling plan →',
    legendLow: (msp: boolean) => msp ? 'below MSP while buying is open, or 20–40% below nearby mandis (bigger = further below)'
      : '20–40% below nearby mandis (bigger = further below)',
    legendCheck: 'price to check', legendReported: 'other mandis that reported', mapLoading: 'Loading the map…',
    mapFailed: 'The map could not load on this connection. The tables below list the same mandis.',
    arrivals: 'Arrival season (from history)', arrivalsLead: 'No free live source publishes arrival volumes, so this shows when surges usually come, from 2019–2025 history.',
    noArrivals: (c: string) => `Arrival history is downloaded for potato and paddy only, not yet for ${c}.`,
    notCollectedNote: 'Days marked "not collected" are days our daily pull did not run, not days the mandis were silent.',
    below: 'Sold below MSP while government buying is open', mandi: 'Mandi', district: 'District', date: 'Date',
    price: 'Price', short: 'Below MSP', until: 'Buying until', showAll: (n: number) => `Show all ${n}`,
    low: 'Low-price hotspots', lowLead: '20–40% below the median of at least 3 mandis within 100 km that day, same variety and grade.',
    lowBy: 'Below nearby',
    unusual: 'Prices to check', unusualLead: 'More than 40% away from the median of at least 3 mandis within 100 km that day, same variety and grade; for crops with an MSP, also any price over twice or under half the UP median for the week (marked UP). Usually a data-entry slip.',
    upWide: 'UP',
    nearby: 'Nearby median', times: 'Times nearby', none: 'Nothing to show for these days.',
    csv: 'Download CSV', variety: 'Variety', peers: 'Mandis compared', pctCol: '% below',
    brief: 'This week in brief', briefLoading: 'Writing the brief…',
    notice: 'Notice', noticeFor: (x: string) => `Draft a notice about ${x}`,
    briefBy: (by: string) => by === 'rules' ? 'Figures from the tables below, in fixed sentences.'
      : `Figures computed from the tables below; wording by AI (${by}), checked that every figure and fact is unchanged.`,
    loading: 'Loading the last week of prices…',
  },
  hi: {
    h1: 'मंडी निगरानी, उत्तर प्रदेश',
    lead: (d: Data) => `पिछले ${d.days} दिन के एगमार्कनेट भाव (data.gov.in), ताज़ा ${d.latest_price_date ? day(d.latest_price_date, 'hi', true) : '—'}।`,
    open: (s: Msp, c: string) => <>
      सरकारी ख़रीद चालू रहते हुए {c} की <b>{num(s.sales)} में से {num(s.below ?? 0)}</b> बिक्री ({pct(s.below ?? 0, s.sales)}%),
      <b> {s.mandis_below} मंडियों</b> में, {rupees(s.msp ?? 0)} के MSP से नीचे हुई। आम तौर पर <b>{rupees(s.median_gap ?? 0)} प्रति क्विंटल</b> कम मिला।
    </>,
    closed: (s: Msp, c: string) => <>
      {c} की सरकारी ख़रीद अभी चालू नहीं है। इस हफ़्ते का मध्य भाव <b>{rupees(s.median_price ?? 0)}</b> रहा, जबकि {s.season} का
      MSP {rupees(s.msp ?? 0)} है; {num(s.sales)} में से {num(s.below ?? 0)} बिक्री इससे नीचे हुई।
    </>,
    noMsp: (s: Msp, c: string) => <>
      {c} का कोई MSP नहीं है, इसलिए भाव आस-पास की मंडियों से मिलाए जाते हैं। इस हफ़्ते {num(s.sales)} बिक्री का मध्य भाव
      <b> {rupees(s.median_price ?? 0)}</b> रहा।
    </>,
    lowLine: (n: number, mandis: number) => n
      ? <><b>{mandis} मंडियों में {n} बिक्री</b> उसी दिन आस-पास की मंडियों से 20–40% कम भाव पर हुई (वही किस्म और ग्रेड)।</>
      : <>इस हफ़्ते किसी मंडी ने आस-पास से 20–40% कम भाव नहीं दिया।</>,
    caveat: 'कम भाव मजबूरी का संकेत है, सबूत नहीं: गुणवत्ता, नमी और FAQ मानक भी भाव बदलते हैं।',
    closedNote: 'इसे मजबूरी में नहीं गिना: सरकारी ख़रीद बंद थी, तो किसान के पास MSP पर बेचने का रास्ता नहीं था।',
    reporting: (c: string) => `हर दिन ${c} के भाव भेजने वाली मंडियाँ`, notCollected: 'जमा नहीं', notYet: 'शाम 6:30 बजे आएगा', of: (n: number) => `${n} में से`,
    map: (c: string) => `इस हफ़्ते ${c} कहाँ सस्ता बिका`, mapRegion: (c: string) => `इस हफ़्ते ${c} के भाव भेजने वाली मंडियों का नक्शा`,
    mapBelow: (g: number) => `MSP से ${rupees(g)} प्रति क्विंटल नीचे बिका`, mapLow: (g: number) => `आस-पास की मंडियों से ${rupees(g)} प्रति क्विंटल कम`,
    mapCheck: 'भाव आस-पास की मंडियों से बहुत अलग', mapReported: 'इस हफ़्ते भाव भेजे',
    mapPrice: (p: number, d: string) => `${day(d, 'hi')} को ${rupees(p)} प्रति क्विंटल`, mapOpen: 'खोलने के लिए क्लिक करें: भाव और बेचने की योजना', mapTap: 'भाव और बेचने की योजना खोलें →',
    legendLow: (msp: boolean) => msp ? 'ख़रीद चालू रहते MSP से नीचे, या आस-पास से 20–40% कम (बड़ा = ज़्यादा कम)'
      : 'आस-पास की मंडियों से 20–40% कम (बड़ा = ज़्यादा कम)',
    legendCheck: 'जाँचने लायक भाव', legendReported: 'भाव भेजने वाली बाकी मंडियाँ', mapLoading: 'नक्शा आ रहा है…',
    mapFailed: 'इस नेटवर्क पर नक्शा नहीं खुल पाया। नीचे की तालिकाओं में यही मंडियाँ हैं।',
    arrivals: 'आवक का मौसम (पुराने आँकड़ों से)', arrivalsLead: 'आवक की मात्रा कोई मुफ़्त लाइव स्रोत नहीं देता, इसलिए यह 2019–2025 के आँकड़ों से बताता है कि आवक आम तौर पर कब बढ़ती है।',
    noArrivals: (c: string) => `आवक के पुराने आँकड़े अभी सिर्फ़ आलू और धान के हैं, ${c} के नहीं।`,
    notCollectedNote: '"जमा नहीं" वाले दिन हमारा रोज़ का संग्रह नहीं चला था; मंडियाँ चुप नहीं थीं।',
    below: 'सरकारी ख़रीद चालू रहते MSP से नीचे बिक्री', mandi: 'मंडी', district: 'ज़िला', date: 'तारीख़',
    price: 'भाव', short: 'MSP से कम', until: 'ख़रीद कब तक', showAll: (n: number) => `सभी ${n} दिखाएँ`,
    low: 'कम भाव वाली मंडियाँ', lowLead: 'उस दिन 100 किमी के भीतर कम से कम 3 मंडियों के मध्य भाव से 20–40% कम, वही किस्म और ग्रेड।',
    lowBy: 'आस-पास से कम',
    unusual: 'जाँचने लायक भाव', unusualLead: 'उस दिन 100 किमी के भीतर कम से कम 3 मंडियों के मध्य भाव से 40% से ज़्यादा अलग, वही किस्म और ग्रेड; MSP वाली फ़सलों में हफ़्ते के UP मध्य भाव के दोगुने से ज़्यादा या आधे से कम भी (UP लिखा)। अक्सर लिखने की गलती।',
    upWide: 'UP',
    nearby: 'आस-पास का मध्य', times: 'कितने गुना', none: 'इन दिनों में कुछ नहीं।',
    csv: 'CSV डाउनलोड करें', variety: 'किस्म', peers: 'कितनी मंडियों से तुलना', pctCol: '% कम',
    brief: 'इस हफ़्ते का सार', briefLoading: 'सार लिखा जा रहा है…',
    notice: 'नोटिस', noticeFor: (x: string) => `${x} के बारे में नोटिस का मसौदा`,
    briefBy: (by: string) => by === 'rules' ? 'आँकड़े नीचे की तालिकाओं से, तय वाक्यों में।'
      : `आँकड़े नीचे की तालिकाओं से गिने गए; भाषा AI (${by}) की, जाँचा गया कि हर आँकड़ा और तथ्य वही है।`,
    loading: 'पिछले हफ़्ते के भाव आ रहे हैं…',
  },
}

const th = 'pb-1.5 text-xs font-bold text-muted'
const cropIn = (crop: string, lang: UiLang) => (lang === 'hi' ? cropName(crop, lang) : cropName(crop, lang).toLowerCase())

function Table({ head, children }: { head: [string, 'left' | 'right'][]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[34rem] border-collapse text-[0.95rem]">
        <thead><tr className="border-b-2 border-ink">
          {head.map(([h, align]) => <th key={h} scope="col" className={`${th} ${align === 'left' ? 'text-left' : 'text-right'}`}>{h}</th>)}
        </tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

// what farmers are asking, all crops: weekly counts of answered questions and the last 7 days by crop, district and
// channel, with one line filled by code (AI-worded only when it passes the number checks); counts only, never words
function Asking({ lang }: { lang: 'en' | 'hi' }) {
  const [s, setS] = useState<QuestionSummary | null>(null)
  useEffect(() => { getQuestionSummary(lang).then(setS).catch(() => {}) }, [lang])
  if (!s) return null
  const t = lang === 'hi'
    ? { h: 'किसान क्या पूछ रहे हैं', lead: 'सभी फ़सलें और सभी माध्यम। सिर्फ़ गिनती: दिन, फ़सल, ज़िला, माध्यम और भाषा; सवाल के शब्द या पूछने वाले की पहचान नहीं रखी जाती।',
        weeks: 'हफ़्ते दर हफ़्ते सवाल', crops: 'पिछले 7 दिन: फ़सल', districts: 'ज़िला', channels: 'माध्यम', unknown: 'पता नहीं',
        by: (b: string) => (b === 'rules' ? 'तय वाक्य, आँकड़े कोड से।' : `AI (${b}) ने शब्द सँवारे; हर आँकड़ा कोड से और जाँचा गया।`) }
    : { h: 'What farmers are asking', lead: 'All crops and channels. Counts only: the day, crop, district, channel and language; never the words of a question or who asked.',
        weeks: 'Questions week by week', crops: 'Last 7 days: crop', districts: 'District', channels: 'Channel', unknown: 'not known',
        by: (b: string) => (b === 'rules' ? 'Fixed sentences; figures from code.' : `Worded by AI (${b}); every figure from code, checked.`) }
  const ch: Record<string, [string, string]> = { web: ['Web app', 'वेब ऐप'], whatsapp: ['WhatsApp', 'WhatsApp'], telegram: ['Telegram', 'Telegram'], sms: ['SMS', 'SMS'], ivr: ['Phone call', 'फ़ोन कॉल'] }
  const weeks = [...s.weekly].reverse()
  const top = Math.max(1, ...weeks.map((w) => w.n))
  const list = (title: string, items: { label: string; n: number }[]) => (
    <div>
      <h3 className="text-xs font-bold tracking-wide text-muted uppercase">{title}</h3>
      <ul className="mt-1 text-sm">
        {items.slice(0, 5).map((x) => <li key={x.label} className="flex justify-between gap-2 border-b border-rule py-1"><span>{x.label}</span><b>{num(x.n)}</b></li>)}
      </ul>
    </div>
  )
  return (
    <section aria-labelledby="ask-h" className="mt-8 border-t-2 border-ink pt-2">
      <h2 id="ask-h" className="text-[0.95rem] font-bold">{t.h}</h2>
      <p className="pb-2 text-sm text-muted">{t.lead}</p>
      <p className="max-w-[70ch] text-[1.05rem]">{s.line.text}</p>
      <p className="mt-1 text-xs text-muted">{t.by(s.line.by)}</p>
      <div className="mt-4 grid gap-x-8 gap-y-5 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <figure>
          <figcaption className="text-xs font-bold tracking-wide text-muted uppercase">{t.weeks}</figcaption>
          <ol className="mt-2 flex h-28 items-end gap-1.5">
            {weeks.map((w, i) => (
              <li key={w.end} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${day(w.start, lang)} – ${day(w.end, lang)}: ${w.n}`}>
                <span className="text-xs font-semibold">{num(w.n)}</span>
                <span aria-hidden="true" className={`block w-full ${i === weeks.length - 1 ? 'bg-panchang' : 'bg-ink/70'}`} style={{ height: `${Math.max(2, (w.n / top) * 72)}px` }} />
              </li>
            ))}
          </ol>
          <p className="mt-1 flex justify-between text-[0.7rem] whitespace-nowrap text-muted">
            <span>{day(weeks[0].start, lang)}</span><span>{lang === 'hi' ? 'पिछले 7 दिन' : 'last 7 days'}</span>
          </p>
        </figure>
        {list(t.crops, s.crops.map((x) => ({ label: x.key ? (x[lang] ?? x.key) : t.unknown, n: x.n })))}
        {list(t.districts, s.districts.map((x) => ({ label: x.key ? (lang === 'hi' ? x.hi ?? x.key : x.key) : t.unknown, n: x.n })))}
        {list(t.channels, s.channels.map((x) => ({ label: ch[x.key]?.[lang === 'hi' ? 1 : 0] ?? x.key, n: x.n })))}
      </div>
    </section>
  )
}

// farmers' complaints from the complaint page: counts only (problem, district, day), all crops, from the lasting database;
// hidden where that database isn't set up
function Complaints({ lang }: { lang: 'en' | 'hi' }) {
  const [s, setS] = useState<ComplaintSummary | null>(null)
  useEffect(() => { getComplaintSummary(30).then(setS).catch(() => {}) }, [])
  if (!s) return null
  const t = lang === 'hi'
    ? { h: 'किसानों की शिकायतें', lead: (a: string, b: string) => `${a} से ${b} तक, सभी फ़सलें। सिर्फ़ गिनती: समस्या, ज़िला और दिन; किसान के शब्द नहीं रखे जाते।`,
        none: 'इन दिनों कोई शिकायत नहीं आई।', district: 'ज़िला', problem: 'समस्या', n: 'शिकायतें', unknown: 'ज़िला नहीं बताया' }
    : { h: 'Farmers’ complaints', lead: (a: string, b: string) => `${a} to ${b}, all crops. Counts only: the problem, the district and the day; the farmer’s words are never kept.`,
        none: 'No complaints in these days.', district: 'District', problem: 'Problem', n: 'Complaints', unknown: 'no district given' }
  const label = (k: string) => s.labels[k]?.[lang] ?? k
  const top = Math.max(1, ...s.by_problem.map((x) => x.n))
  return (
    <section aria-labelledby="cmp-h" className="mt-8 border-t-2 border-ink pt-2">
      <h2 id="cmp-h" className="text-[0.95rem] font-bold">{t.h} <span className="font-normal text-muted">({num(s.total)})</span></h2>
      <p className="pb-2 text-sm text-muted">{t.lead(day(s.since, lang), day(s.today, lang))}</p>
      {s.total === 0 ? <p className="text-sm text-muted">{t.none}</p> : (
        <div className="grid gap-x-8 gap-y-4 md:grid-cols-2">
          <ul>
            {s.by_problem.map((x) => (
              <li key={x.problem} className="py-1.5">
                <span className="flex justify-between gap-2 text-sm"><span>{label(x.problem)}</span><b>{num(x.n)}</b></span>
                <span aria-hidden="true" className="mt-1 block h-2 bg-paper-dim"><span className="block h-2 bg-panchang" style={{ width: `${(x.n / top) * 100}%` }} /></span>
              </li>
            ))}
          </ul>
          <table className="w-full text-sm">
            <thead><tr className="border-b-[1.5px] border-ink text-left"><th className="py-1 pr-2">{t.district}</th><th className="py-1 pr-2">{t.problem}</th><th className="py-1 text-right">{t.n}</th></tr></thead>
            <tbody>
              {s.by_district.slice(0, 8).map((x) => (
                <tr key={`${x.district}-${x.problem}`} className="border-b border-rule">
                  <th scope="row" className="py-1.5 pr-2 text-left font-semibold">{x.district ? (lang === 'hi' ? x.hi : x.district) : <span className="font-normal text-muted">{t.unknown}</span>}</th>
                  <td className="py-1.5 pr-2">{label(x.problem)}</td>
                  <td className="py-1.5 text-right font-bold">{num(x.n)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default function Dashboard() {
  const { lang } = useUi()
  const c = copy[lang]
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const crop = findCrop(params.get('crop'))?.key ?? 'paddy'
  const [d, setD] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [brief, setBrief] = useState<(Brief & { key: string }) | null>(null)

  useEffect(() => {
    let live = true
    getDashboard(crop).then((x) => { if (live) { setD(x); setError('') } })
      .catch((e: Error) => { if (live) setError(e.message) })
    return () => { live = false }
  }, [crop])

  // the brief loads after the page (one LLM rewording and its check, cached for the day); a failure just hides it
  useEffect(() => {
    let live = true
    const key = `${crop}-${lang}`
    getBrief(crop, lang).then((b) => live && setBrief({ ...b, key }))
      .catch(() => live && setBrief({ key, text: '', by: '', since: '', today: '' }))
    return () => { live = false }
  }, [crop, lang])

  if (error) return <main className="mx-auto max-w-5xl px-4 py-10"><p role="alert">{error}</p></main>
  if (!d) return <main className="mx-auto max-w-5xl px-4 py-10 text-muted" aria-busy="true">{c.loading}</main>

  const m = (s: string) => mandiName(s, lang, d.names_hi)
  const mandiHref = (x: string) => `/mandi/${encodeURIComponent(x)}?crop=${d.crop}`
  const open_ = (x: string) => <Link to={mandiHref(x)} className="underline decoration-rule underline-offset-4 hover:decoration-ink">{m(x)}</Link>
  const name = cropIn(d.crop, lang)
  const s = d.msp
  const shown = <T,>(key: string, list: T[]) => (open[`${d.crop}-${key}`] ? list : list.slice(0, 15))
  const more = (key: string, n: number) => n > 15 && !open[`${d.crop}-${key}`] && (
    <button type="button" onClick={() => setOpen({ ...open, [`${d.crop}-${key}`]: true })}
            className="mt-3 min-h-11 border-[1.5px] border-ink px-4 font-semibold hover:bg-paper-dim">{c.showAll(n)}</button>
  )
  // a table's heading with its download button (the file holds every row, in the page's language)
  const heading = (id: string, title: string, key: string, rows: Cell[][], pad = true) => (
    <div className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 ${pad ? 'pb-2' : ''}`}>
      <h2 id={id} className="text-[0.95rem] font-bold">{title}</h2>
      {rows.length > 1 && (
        <button type="button" aria-label={`${c.csv}: ${title}`}
                onClick={() => saveCsv(`mandi-salah-${d.crop}-${key}-${d.today}.csv`, rows)}
                className="min-h-10 border-[1.5px] border-ink px-3 text-sm font-semibold hover:bg-paper-dim">{c.csv}</button>
      )}
    </div>
  )
  const near = (u: Data['unusual'][number]) => [m(u.market), u.district, u.variety, u.date, Math.round(u.modal_price),
                                                Math.round(u.nearby_median), u.scope === 'up' ? c.upWide : u.peers]
  const draft = (kind: 'below' | 'low', market: string, date: string, variety: string | null) => (
    <Link to={`/notice?${new URLSearchParams({ crop: d.crop, kind, market, day: date, variety: variety ?? '' })}`}
          aria-label={c.noticeFor(m(market))} className="font-semibold underline decoration-rule underline-offset-4 hover:decoration-ink">{c.notice}</Link>
  )
  const arrival = d.arrivals?.[d.crop]
  const loading = d.crop !== crop

  return (
    <main className="mx-auto max-w-5xl px-4 pt-6 pb-12">
      <h1 className="font-display text-[2.125rem] leading-[1.05] lg:text-[2.75rem]">{c.h1}</h1>
      <p className="mt-1 text-sm text-muted">{c.lead(d)}</p>

      <div className="mt-4"><CropSwitch crop={crop} onChange={(x) => setParams(x === 'paddy' ? {} : { crop: x }, { replace: true })} /></div>

      <div aria-busy={loading} className={`transition-opacity ${loading ? 'opacity-50' : ''}`}>
        {!(brief?.key === `${crop}-${lang}` && !brief.text) && <section aria-labelledby="brief-h" aria-busy={brief?.key !== `${crop}-${lang}`}
                 className="mt-5 border-2 border-ink bg-paper-dim px-4 py-3">
          <h2 id="brief-h" className="text-xs font-bold tracking-wide text-muted uppercase">{c.brief}</h2>
          {brief?.key === `${crop}-${lang}` ? <>
            <p lang={lang} className="mt-1 max-w-[70ch] text-[1.05rem] leading-snug">{brief.text}</p>
            <p className="mt-1.5 text-xs text-muted">{c.briefBy(brief.by)}</p>
          </> : <p className="mt-1 text-sm text-muted">{c.briefLoading}</p>}
        </section>}
        <AskData />
        <section className="mt-5 border-t-2 border-ink pt-3">
          <p className="max-w-[62ch] text-[1.2rem] leading-snug [&_b]:font-bold">
            {s.has_msp ? (s.buying_open ? c.open(s, name) : c.closed(s, name)) : c.noMsp(s, name)}
          </p>
          <p className="mt-2 max-w-[62ch] text-[1.05rem] leading-snug [&_b]:font-bold">
            {c.lowLine(d.low.length, new Set(d.low.map((x) => x.market)).size)}
          </p>
          <p className="mt-2 max-w-[70ch] text-sm text-muted">{s.has_msp && !s.buying_open ? `${c.closedNote} ` : ''}{c.caveat}</p>
        </section>

        <section aria-labelledby="map-h" className="mt-6 border-t-2 border-ink pt-2">
          <h2 id="map-h" className="pb-2 text-[0.95rem] font-bold">{c.map(name)}</h2>
          <Suspense fallback={<div className="h-80 w-full border border-rule bg-paper-dim p-3 text-sm text-muted lg:h-[30rem]">{c.mapLoading}</div>}>
            <MandiMap points={d.map} name={m} onOpen={(x) => navigate(mandiHref(x))}
                      label={{ below: c.mapBelow, low: c.mapLow, check: c.mapCheck, reported: c.mapReported, region: c.mapRegion(name),
                               price: c.mapPrice, open: c.mapOpen, tap: c.mapTap,
                               loading: c.mapLoading, failed: c.mapFailed }} />
          </Suspense>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 pt-2 text-xs text-muted">
            <li className="flex items-center gap-1.5"><i aria-hidden="true" className="inline-block size-3 bg-panchang" />{c.legendLow(s.has_msp && s.buying_open)}</li>
            <li className="flex items-center gap-1.5"><i aria-hidden="true" className="inline-block size-3 border-[1.5px] border-ink bg-marigold" />{c.legendCheck}</li>
            <li className="flex items-center gap-1.5"><i aria-hidden="true" className="inline-block size-2.5 bg-ink" />{c.legendReported}</li>
          </ul>
        </section>

        <section aria-labelledby="arr-h" className="mt-6 border-t-2 border-ink pt-2">
          <h2 id="arr-h" className="text-[0.95rem] font-bold">{c.arrivals}</h2>
          {arrival ? <>
            <p className="pb-3 text-sm text-muted">{c.arrivalsLead}</p>
            <ArrivalSeason crop={d.crop} s={arrival} namesHi={d.names_hi} />
          </> : <p className="text-sm text-muted">{c.noArrivals(name)}</p>}
        </section>

        <section aria-labelledby="rep-h" className="mt-6 border-t-2 border-ink pt-2">
          <h2 id="rep-h" className="pb-2 text-[0.95rem] font-bold">{c.reporting(name)}</h2>
          <ol className="grid grid-cols-7 border-l border-t border-rule">
            {d.reporting.map((r) => (
              <li key={r.date} className={`flex h-20 flex-col justify-between border-r border-b border-rule p-1.5 ${r.collected ? '' : 'bg-paper-dim'}`}>
                <span className="font-display text-2xl leading-none">{Number(r.date.slice(8))}</span>
                <span className="text-xs leading-tight">
                  {r.collected ? <><b className="text-sm">{r.crops[d.crop]}</b> <span className="text-muted">{c.of(r.mandis)}</span></>
                    : <span className="text-muted">{r.date === d.today ? c.notYet : c.notCollected}</span>}
                </span>
              </li>
            ))}
          </ol>
          {d.reporting.some((r) => !r.collected && r.date !== d.today) && <p className="mt-1.5 text-xs text-muted">{c.notCollectedNote}</p>}
        </section>

        {s.has_msp && s.buying_open && (
          <section aria-labelledby="below-h" className="mt-8 border-t-2 border-ink pt-2">
            {heading('below-h', c.below, 'below-msp', [
              [c.mandi, c.district, c.variety, c.date, c.price, 'MSP', c.short, c.pctCol, c.until],
              ...d.below_msp.map((b) => [m(b.market), b.district, b.variety, b.date, Math.round(b.modal_price), b.msp,
                                         Math.round(b.gap), b.pct_below, b.buying_until])])}
            {d.below_msp.length === 0 ? <p className="text-sm text-muted">{c.none}</p> : (
              <Table head={[[c.mandi, 'left'], [c.district, 'left'], [c.date, 'left'], [c.price, 'right'], [c.short, 'right'], [c.until, 'right'], [c.notice, 'right']]}>
                {shown('below', d.below_msp).map((b) => (
                  <tr key={`${b.market}-${b.date}-${b.variety}`} className="border-b border-rule">
                    <th scope="row" className="py-2 pr-2 text-left font-semibold">
                      {open_(b.market)}{b.variety && <span className="block text-xs font-normal text-muted">{b.variety}</span>}
                    </th>
                    <td className="py-2 pr-2 text-muted">{b.district}</td>
                    <td className="py-2 pr-2">{day(b.date, lang)}</td>
                    <td className="py-2 text-right">{num(b.modal_price)}</td>
                    <td className="py-2 text-right font-bold text-panchang">−{num(b.gap)} <span className="font-normal text-muted">({b.pct_below}%)</span></td>
                    <td className="py-2 text-right text-muted">{b.buying_until && day(b.buying_until, lang, true)}</td>
                    <td className="py-2 pl-2 text-right">{draft('below', b.market, b.date, b.variety)}</td>
                  </tr>
                ))}
              </Table>
            )}
            {more('below', d.below_msp.length)}
          </section>
        )}

        <section aria-labelledby="low-h" className="mt-8 border-t-2 border-ink pt-2">
          {heading('low-h', c.low, 'low-price', [
            [c.mandi, c.district, c.variety, c.date, c.price, c.nearby, c.peers, c.lowBy, c.pctCol],
            ...d.low.map((u) => [...near(u), Math.round(u.gap), u.pct_below])], false)}
          <p className="pb-2 text-sm text-muted">{c.lowLead}</p>
          {d.low.length === 0 ? <p className="text-sm text-muted">{c.none}</p> : (
            <Table head={[[c.mandi, 'left'], [c.date, 'left'], [c.price, 'right'], [c.nearby, 'right'], [c.lowBy, 'right'], [c.notice, 'right']]}>
              {shown('low', d.low).map((u) => (
                <tr key={`${u.market}-${u.date}-${u.variety}-${u.modal_price}`} className="border-b border-rule">
                  <th scope="row" className="py-2 pr-2 text-left font-semibold">
                    {open_(u.market)} <span className="font-normal text-muted">{u.district}</span>
                    <span className="block text-xs font-normal text-muted">{u.variety}</span>
                  </th>
                  <td className="py-2 pr-2">{day(u.date, lang)}</td>
                  <td className="py-2 text-right">{num(u.modal_price)}</td>
                  <td className="py-2 text-right text-muted">{num(u.nearby_median)} <span className="text-xs">({u.peers})</span></td>
                  <td className="py-2 text-right font-bold text-panchang">−{num(u.gap)} <span className="font-normal text-muted">({u.pct_below}%)</span></td>
                  <td className="py-2 pl-2 text-right">{draft('low', u.market, u.date, u.variety)}</td>
                </tr>
              ))}
            </Table>
          )}
          {more('low', d.low.length)}
        </section>

        <section aria-labelledby="odd-h" className="mt-8 border-t-2 border-ink pt-2">
          {heading('odd-h', c.unusual, 'prices-to-check', [
            [c.mandi, c.district, c.variety, c.date, c.price, c.nearby, c.peers, c.times],
            ...d.unusual.map((u) => [...near(u), Number(u.ratio.toFixed(2))])], false)}
          <p className="pb-2 text-sm text-muted">{c.unusualLead}</p>
          {d.unusual.length === 0 ? <p className="text-sm text-muted">{c.none}</p> : (
            <Table head={[[c.mandi, 'left'], [c.date, 'left'], [c.price, 'right'], [c.nearby, 'right'], [c.times, 'right']]}>
              {shown('odd', d.unusual).map((u) => (
                <tr key={`${u.market}-${u.date}-${u.variety}-${u.modal_price}`} className="border-b border-rule">
                  <th scope="row" className="py-2 pr-2 text-left font-semibold">
                    {open_(u.market)} <span className="font-normal text-muted">{u.district}</span>
                    <span className="block text-xs font-normal text-muted">{u.variety}</span>
                  </th>
                  <td className="py-2 pr-2">{day(u.date, lang)}</td>
                  <td className="py-2 text-right">{num(u.modal_price)}</td>
                  <td className="py-2 text-right text-muted">{num(u.nearby_median)} <span className="text-xs">({u.scope === 'up' ? c.upWide : u.peers})</span></td>
                  <td className="py-2 text-right font-bold">×{u.ratio.toFixed(2)}</td>
                </tr>
              ))}
            </Table>
          )}
          {more('odd', d.unusual.length)}
        </section>
        <Asking lang={lang} />
        <Complaints lang={lang} />
      </div>

      <footer className="mt-8 border-t border-rule pt-3 text-xs text-muted">
        {lang === 'hi' ? 'भाव' : 'Prices'}: <b className="font-semibold text-ink">{d.source}</b>. MSP: Government of India (CCEA), UP procurement windows as announced.
      </footer>
    </main>
  )
}
