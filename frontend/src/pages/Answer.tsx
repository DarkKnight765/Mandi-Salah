import PageState from '../components/PageState'
import MarketStats from '../components/MarketStats'
import RouteBoundary from '../components/RouteBoundary'
import { Suspense, lazy, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import Calendar from '../components/Calendar'
import FollowUp from '../components/FollowUp'
import MspSign from '../components/MspSign'
import Odds from '../components/Odds'
import TakeHome from '../components/TakeHome'
import SaleComparison from '../components/SaleComparison'
import SaleInputs from '../components/SaleInputs'
import DepartureSummary from '../components/DepartureSummary'
import { answerHref, ask, getAnswer, type Advice, type AnswerLang, type Facts, type Option, type Slots } from '../lib/api'
import { directions, atDistrictCentre } from '../lib/directions'
import { findCrop } from '../lib/crops'
import { cropName, day, mandiName, num, rupees, useUi, varietyName, vehicleName, type Strings, type UiLang } from '../lib/i18n'
import { remember, saveMine } from '../lib/mine'
import { useSpeaker } from '../lib/speech'

const RouteMap = lazy(() => import('../components/RouteMap'))

// Compare calendar days in the markets' time zone, including when an old answer is reopened abroad.
function todayInUP() {
  const fields = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date())
  const part = (key: string) => fields.find((field) => field.type === key)?.value
  return `${part('year')}-${part('month')}-${part('day')}`
}

/** Google Maps directions from where we located the farmer (their pin, or the place they typed or said) to the mandi.
 *  A mandi we could only place at its district centre is looked up by name instead. */
// the price row's own source (CEDA's history fills days the live feed lacks)
const sourceName = (f: Facts) => f.source === 'ceda' ? 'CEDA Agri Market Data, Ashoka University' : 'Agmarknet via data.gov.in'
const DIALECTS: [AnswerLang, string][] = [['hi', 'हिंदी'], ['awadhi', 'अवधी'], ['bhojpuri', 'भोजपुरी'], ['en', 'English']]

function headline(f: Facts, m: (s?: string) => string, lang: UiLang) {
  const em = (s: string) => <em className="not-italic text-panchang">{s}</em>
  const n = f.hold_days ?? 14
  const crop = cropName(f.crop, lang)
  if (lang === 'hi') {
    switch (f.action) {
      case 'move': case 'sell_here': return <>{em(m(f.best_mandi))} में इस हफ़्ते बेचें</>
      case 'hold': return <>{n} दिन रुकें, फिर {em(m(f.best_mandi))} में बेचें</>
      case 'store': return <>कोल्ड स्टोर में रखें, {n} दिन बाद {em(m(f.best_mandi))} में बेचें</>
      case 'sell_msp': return <>सरकारी क्रय केंद्र पर {em('MSP')} पर बेचें</>
      case 'no_price': return <>आस-पास {crop} का हाल का भाव नहीं आया</>
      case 'no_location': return <>अपना गाँव या ज़िला बताएँ</>
      default: return <>{crop} का MSP</>
    }
  }
  switch (f.action) {
    case 'move': case 'sell_here': return <>Sell at {em(m(f.best_mandi))} this week</>
    case 'hold': return <>Wait {n} days, then sell at {em(m(f.best_mandi))}</>
    case 'store': return <>Cold-store it, sell at {em(m(f.best_mandi))} in {n} days</>
    case 'sell_msp': return <>Sell at a government centre at {em('MSP')}</>
    case 'no_price': return <>No mandi near you reported {crop} this week</>
    case 'no_location': return <>Tell us your village or district</>
    default: return <>MSP for {crop}</>
  }
}

function why(f: Facts, m: (s?: string) => string, lang: UiLang) {
  const q = f.qty_qtl ? num(f.qty_qtl) : ''
  const b = (s: string) => <b className="font-semibold text-ink">{s}</b>
  if (f.action === 'move' && f.gain_per_qtl) {
    return lang === 'hi'
      ? <>भाड़ा और ख़र्च काटकर {m(f.compare_mandi)} से {b(`${rupees(f.gain_per_qtl)} प्रति क्विंटल ज़्यादा`)}: आपके {q} क्विंटल पर लगभग {b(rupees(f.gain_total ?? 0))}।</>
      : <>You keep {b(`${rupees(f.gain_per_qtl)} more a quintal`)} than at {m(f.compare_mandi)} after transport and charges: about {b(rupees(f.gain_total ?? 0))} on your {q} quintals.</>
  }
  const c = f.msp_centre
  if (f.action === 'sell_msp' && c) {
    return lang === 'hi'
      ? <>भाड़ा काटकर केंद्र पर {b(`${rupees(c.net_per_qtl)} प्रति क्विंटल`)} बचेगा, {m(c.mandi)} मंडी में {rupees(c.mandi_net_per_qtl)}: {b(`${rupees(c.gain_per_qtl)} ज़्यादा`)}, आपके {q} क्विंटल पर लगभग {b(rupees(c.gain_total))}।</>
      : <>After transport you keep {b(`${rupees(c.net_per_qtl)} a quintal`)} at the centre against {rupees(c.mandi_net_per_qtl)} at {m(c.mandi)} mandi: {b(`${rupees(c.gain_per_qtl)} more`)}, about {b(rupees(c.gain_total))} on your {q} quintals.</>
  }
  if (f.action === 'sell_here') {
    return lang === 'hi'
      ? <>{m(f.best_mandi)} सबसे पास की मंडी है जहाँ हाल का भाव आया है। भाड़ा काटकर कोई दूसरी मंडी इतना ज़्यादा नहीं देती कि वहाँ जाना फ़ायदेमंद हो।</>
      : <>{m(f.best_mandi)} is the nearest mandi with a recent price. After transport, no other mandi pays enough more to be worth the trip.</>
  }
  if ((f.action === 'hold' || f.action === 'store') && f.hold_wins !== undefined) {
    return lang === 'hi'
      ? <>इस मौसम में पहले {b(`10 में से ${f.hold_wins} बार`)} रुकना फ़ायदेमंद रहा, {b(rupees(f.hold_cost ?? 0))} प्रति क्विंटल रोकने का ख़र्च काटकर भी।</>
      : <>At this time of year, waiting paid off {b(`${f.hold_wins} times in 10`)} before, even after holding costs of {b(rupees(f.hold_cost ?? 0))} a quintal.</>
  }
  return null
}

/** The same question with another load or vehicle: transport is paid per trip, so 45 quintals on a 40-quintal
 *  trolley is two trips, and the best mandi can change. Re-asks like the variety menu, so the engine does the sums. */
/** "How this answer was made": which part was AI, which was code. A rebuilt answer has no words to have read. */
function madeBy(a: Advice, t: Strings) {
  const parts = [t.madeHeard[a.channel ?? ''], a.query ? (a.slots.parser === 'llm'
    ? t.madeRead(a.model && a.model !== 'rules' ? a.model.split('/').pop() ?? a.model : 'LLM') : t.madeRules) : null,
  a.answer.rephrased_by_llm ? t.madeWorded : t.madeTemplate, t.madeNumbers]
  return parts.filter(Boolean)
}

// the farmer's own transport cost: what they pay to take this load to the nearest mandi. The engine then costs every
// trip at that rate (its estimate scaled by the ratio sent here); the page computes no take-home itself
function TripCost({ near, x, name, busy, onApply }: {
  near: Option; x: number | null; name: string; busy: boolean; onApply: (x: number) => void
}) {
  const { t } = useUi()
  const ours = near.transport / (x ?? 1)                 // our estimate for this load and this trip
  const [rs, setRs] = useState('')
  const n = Number(rs)
  const ok = rs !== '' && n >= ours * 0.1 && n <= ours * 10
  const field = 'min-h-10 w-28 border-[1.5px] border-ink bg-paper px-2 font-semibold disabled:cursor-wait'
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (ok) onApply(Math.round((n / ours) * 10000) / 10000) }} aria-busy={busy}
          className="mb-3 flex flex-wrap items-end gap-x-3 gap-y-2 border-b border-rule pb-2 text-sm">
      <p className="w-full font-semibold">{t.tripTitle}</p>
      <p className="w-full max-w-[62ch] text-xs text-muted">
        {x ? t.tripYours(rupees(near.transport), name, rupees(ours)) : t.tripOurs(rupees(ours), name, num(near.road_km))}
      </p>
      <label className="flex flex-col gap-0.5">
        <span className="text-xs text-muted">{t.tripLabel}</span>
        <span className="flex items-center gap-1.5">₹
          <input type="number" inputMode="numeric" min={Math.ceil(ours * 0.1)} max={Math.floor(ours * 10)} step="any"
                 required value={rs} disabled={busy} onChange={(e) => setRs(e.target.value)} className={field} />
        </span>
      </label>
      <button type="submit" disabled={busy || !ok}
              className="min-h-10 bg-ink px-3 font-semibold text-white hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-50">
        {busy ? t.recomputing : t.tripApply}
      </button>
    </form>
  )
}

export default function Answer() {
  const { id = '' } = useParams()
  const q = useSearchParams()[0].get('q') ?? undefined
  const { lang, t } = useUi()
  const passed = useLocation().state as Advice | null
  const [held, setData] = useState<Advice | null>(null)
  const data = held?.id === id ? held : passed?.id === id ? passed : null
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [switching, setSwitching] = useState<AnswerLang | null>(null)
  const [reasking, setReasking] = useState(false)
  const [saved, setSaved] = useState(false)
  const [showMap, setShowMap] = useState(false)
  const navigate = useNavigate()
  const speaker = useSpeaker(data?.answer.lang === 'en' ? 'en' : 'hi')

  useEffect(() => {
    let live = true
    if (passed?.id === id) {
      remember(passed)
      return
    }
    getAnswer(id, undefined, q).then((d) => { if (live) { setData(d); setError(''); remember(d) } }).catch((e: Error) => live && setError(e.message))
    return () => { live = false }
  }, [id, q, attempt, passed])

  const switchDialect = (l: AnswerLang) => {
    if (!data || l === data.answer.lang) return
    setSwitching(l)
    getAnswer(id, l, q)
      .then((d) => setData({ ...data, answer: d.answer }))
      .catch((e: Error) => setError(e.message))
      .finally(() => setSwitching(null))
  }

  // the same question with one thing changed: a new answer
  const reask = (change: Partial<Slots>) => {
    if (!data) return
    const o = data.facts.origin
    const sharedPin = o && (o.how === 'device' || o.how === 'whatsapp' || !(data.slots.village || data.slots.district))
    const pin = sharedPin && change.district === undefined && change.village === undefined ? { lat: o.lat, lon: o.lon } : {}
    setReasking(true)
    ask({ slots: { ...data.slots, ...change }, lang: data.answer.lang, ...pin })
      .then((r) => (r.status === 'need_more' ? setError(t.notFound) : navigate(answerHref(r), { state: r, preventScrollReset: true })))
      .catch((e: Error) => setError(e.message))
      .finally(() => setReasking(false))
  }
  // another variety: compared on that variety where nearby mandis report it
  const pickVariety = (v: string) => reask({ variety: v || null })

  if (error && !data) return <PageState kind="error" title={t.notFound} to="/ask" linkLabel={t.askAgain}
    retry={() => { setError(''); setAttempt(attempt + 1) }} />
  if (!data) return <PageState kind="loading" title={t.loading} />

  const f = data.facts
  const hi = lang === 'hi'
  const visitDay = todayInUP()
  const historical = f.today < visitDay
  const priceAge = f.price_date ? (Date.parse(visitDay) - Date.parse(f.price_date)) / 86_400_000 : null
  const priceTiming = priceAge === 0 ? (hi ? 'आज दर्ज भाव' : 'Price reported today')
    : priceAge === 1 ? (hi ? 'कल दर्ज भाव' : 'Price reported yesterday')
    : priceAge !== null && priceAge > 1 ? (hi ? `${num(priceAge)} दिन पहले दर्ज भाव` : `Price reported ${num(priceAge)} days ago`)
    : (hi ? 'दर्ज मंडी भाव' : 'Reported mandi price')
  const m = (s?: string) => (s ? mandiName(s, lang, data.names_hi) : '')
  const s = data.slots
  const crop = cropName(f.crop, lang)
  const variety = f.variety ? varietyName(f.crop, f.variety, lang) : ''
  const varieties = findCrop(f.crop)?.varieties ?? []
  const asked = [
    variety ? `${variety} ${crop}` : crop,
    f.qty_qtl ? `${num(f.qty_qtl)} ${lang === 'hi' ? 'क्विंटल' : 'qtl'}` : null,
    s.vehicle ? vehicleName(s.vehicle, lang) : f.options?.length ? `${vehicleName(f.options[0].vehicle, lang)} (${t.assumed})` : null,
    s.village || s.district || f.origin?.label,
  ].filter(Boolean)

  // the road to the advised mandi, or to the purchase centre when the advice is to sell there at MSP
  const best = f.options?.find((o) => o.market === f.best_mandi)
  const place = s.village || s.district || f.origin?.label || ''
  const spot = f.action === 'sell_msp' ? f.msp_centre?.centre : null
  const dest = !f.origin ? null : spot
    ? { name: spot.name, lat: spot.lat, lon: spot.lon, km: f.msp_centre!.km, est: true, approx: false,
        url: 'https://www.google.com/maps/dir/?' + new URLSearchParams({ api: '1', travelmode: 'driving',
          origin: `${f.origin.lat},${f.origin.lon}`, destination: `${spot.lat},${spot.lon}` }) }
    : best && f.action !== 'sell_msp'
      ? { name: m(best.market), lat: best.lat, lon: best.lon, km: best.road_km, est: best.distance_how === 'estimate',
          approx: atDistrictCentre(best), url: directions(f.origin, best) }
      : null
  const route = f.origin && dest && (
    <section aria-labelledby="route-h" className="border-t border-rule pt-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 pb-2">
        <h2 id="route-h" className="text-[0.95rem] font-bold">{t.routeTo(dest.name)}</h2>
        <p className="text-sm text-muted">{t.byRoad(num(dest.km), dest.est)}</p>
      </div>
      <details onToggle={(event) => setShowMap(event.currentTarget.open)} className="route-preview">
        <summary className="min-h-11 cursor-pointer py-2 font-bold">{hi ? 'रास्ते का नक्शा देखें' : 'View route map'}</summary>
        {showMap && <>
          <RouteBoundary key={data.id} fallback={<p role="status" className="py-3 text-muted">{t.mapFailed}</p>}>
            <Suspense fallback={<p role="status" className="py-3 text-muted">{t.mapLoading}</p>}>
              <RouteMap from={f.origin} to={dest} region={t.routeRegion(place, dest.name)} straightNote={t.straightNote}
                        loading={t.mapLoading} failed={t.mapFailed} />
            </Suspense>
          </RouteBoundary>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 pt-2 text-xs text-muted">
            <li className="flex items-center gap-1.5"><i aria-hidden="true" className="inline-block size-3 border-2 border-asphalt bg-reflect" />{place}</li>
            <li className="flex items-center gap-1.5"><i aria-hidden="true" className="inline-block size-3 border-2 border-asphalt bg-milestone" />{dest.name}</li>
          </ul>
        </>}
      </details>
      {dest.approx && <p className="pt-1 text-sm text-muted">{t.approxNote}</p>}
    </section>
  )

  const answerLang = data.answer.lang === 'en' ? 'en' : 'hi'
  // the dialect line echoes only the action clause; the figures are stated once, in the line below it
  const lead = (data.answer.part_texts?.[0] ?? data.answer.text).split(/(?<=[।.])\s/)[0]

  const nearest = f.options?.find((o) => o.market === f.compare_mandi)
  const table = f.options?.length ? (
    <div>
      <h2 className="mb-1 text-xl font-bold">{hi ? 'मंडियों में कितना बचेगा?' : 'What would each mandi pay you?'}</h2>
      <p className="mb-3 text-sm text-muted">{hi ? 'प्रति क्विंटल भाव में से भाड़ा और मंडी ख़र्च काटकर तुलना की गई है।' : 'Compare the reported price per quintal with what you would keep after transport and mandi charges.'}</p>
      <TakeHome options={f.options} pick={f.action === 'sell_msp' ? '' : f.best_mandi ?? ''} namesHi={data.names_hi} today={visitDay} />
      {nearest && nearest.transport > 0 && <details className="cost-editor">
        <summary>{lang === 'hi' ? 'पास की मंडी के भाड़े से सभी अनुमानों को बदलें' : 'Adjust all fare estimates from your nearest mandi fare'}</summary>
        <TripCost key={`trip-${data.id}`} near={nearest} x={f.transport_x ?? null} name={m(nearest.market)} busy={reasking}
                  onApply={(x) => reask({ transport_x: x })} />
      </details>}
    </div>
  ) : null

  const reason = why(f, m, lang)
  const sources = (
    <>
      {f.msp.has_msp ? (
        <p><b className="font-semibold text-ink">{t.msp} {rupees(f.msp.msp_rs_per_qtl ?? 0)}</b> {t.perQtl}
          {f.msp.source_url && <> · <a href={f.msp.source_url} target="_blank" rel="noreferrer">{lang === 'hi' ? 'स्रोत' : 'source'}</a></>}
        </p>
      ) : f.msp.known ? <p>{t.noMsp(cropName(f.crop, lang))}</p> : null}
      {f.price_date && <p>{t.source}: <b className="font-semibold text-ink">{sourceName(f)}, {day(f.price_date, lang, true)}</b></p>}
      {f.assumed && <p>{t.costs}: <span className="font-semibold text-assumed">{t.assumed}</span></p>}
      {f.calendar && <p>{t.history}: CEDA Agri Market Data, Ashoka University</p>}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link to="/ask" className="text-sm font-semibold text-ink">{t.askAgain}</Link>
      </div>
    </>
  )

  return (
    <main className="answer-page mx-auto max-w-6xl px-4 pb-10">
      <p className="border-b border-rule py-2 text-sm text-muted">
        {t.youAsked}: <b className="font-semibold text-ink">{asked.join(' · ')}</b> · {t.realData}
        {data.query && <span className="mt-0.5 hidden truncate italic sm:block">“{data.query}”</span>}
      </p>
      <SaleInputs key={data.id} advice={data} busy={reasking} onApply={reask} />
      {data.rebuilt && <p role="note" className="mt-2 border-l-4 border-assumed bg-paper-dim px-3 py-2 text-sm">{t.rebuilt}</p>}

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10">
        <div>
          <section aria-labelledby="advice-headline" id="advice-start" tabIndex={-1} className="recommendation my-4 p-4 sm:p-6">
            {historical && <div className="mb-3 rounded-xl border border-marigold bg-marigold-wash px-3 py-2" role="note">
              <strong>{hi ? 'पुरानी सलाह' : 'Earlier advice'} · <time dateTime={f.today}>{day(f.today, lang, true)}</time></strong>
              <p className="text-sm">{hi ? 'यह सलाह उस दिन के भाव और ख़रीद की स्थिति पर आधारित है।' : 'This recommendation reflects prices and buying conditions on that date.'}</p>
              <button type="button" onClick={() => reask({})} disabled={reasking} className="min-h-11 font-bold underline underline-offset-4">
                {reasking ? t.recomputing : hi ? 'फिर से सलाह लें' : 'Recheck this advice'}
              </button>
            </div>}
            <h1 id="advice-headline" className="text-3xl font-bold leading-tight text-balance lg:text-4xl">{headline(f, m, lang)}</h1>
            {best && (f.action === 'move' || f.action === 'sell_here') && (
              <MarketStats readings={[
                { label: lang === 'hi' ? 'पूरे माल पर हाथ में' : 'Take-home for your load', value: rupees(best.net_total), tone: "primary", note: lang === 'hi' ? 'अनुमानित ख़र्च काटकर' : 'After estimated costs' },
                { label: lang === 'hi' ? 'प्रति क्विंटल हाथ में' : 'Take-home per quintal', value: rupees(best.net_per_qtl) },
              ]} />
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {f.options?.length ? <>
                <a href="#compare-sales" className="action-outline">{hi ? 'विकल्प और व्यापारी का भाव मिलाएँ' : 'Compare mandis and a trader offer'}</a>
                <Link className="action-outline" to={'/dashboard?view=markets&crop=' + encodeURIComponent(f.crop)} state={{marketAdvice:data}}>
                  {hi ? 'इस माल के लिए मंडियाँ छाँटें' : 'Filter and sort mandis for this load'}
                </Link>
              </> : null}
              <Link className="action-outline" to={'/schemes?' + new URLSearchParams({crop:f.crop, ...(s.district ? {district:s.district} : {})})}
                state={{fromAnswer:answerHref(data)}}>{hi ? 'इस फ़सल की योजनाएँ देखें' : 'Find schemes for this crop'}</Link>
            </div>
            {f.price_date && (
              <div className="advice-source advice-price-strip mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-base">
                <span><strong>{priceTiming}</strong>
                  {' · '}<time dateTime={f.price_date}>{day(f.price_date, lang, true)}</time>
                  {' · '}{sourceName(f)}</span>
                {f.assumed && <span className="cost-assumption font-semibold">{lang === 'hi' ? 'ख़र्च अनुमानित' : 'Estimated costs'}</span>}
              </div>
            )}
            {(f.price_check || (priceAge !== null && priceAge > 0)) && <p className="mt-2 rounded-xl border border-marigold bg-marigold-wash px-3 py-2 text-sm font-semibold" role="note">
              {f.price_check ? t.checkPriceNote : hi ? 'निकलने से पहले मंडी से आज का भाव पूछ लें।' : 'Confirm the current price with the mandi before travelling.'}
            </p>}
            {reason && <p className="advice-reason mt-2 max-w-[60ch] text-lg leading-relaxed">{reason}</p>}
            <div className="my-3 flex flex-wrap items-center gap-2">
              {dest && <a href={dest.url} target="_blank" rel="noreferrer" className="action-filled">
                {t.directions} <span aria-hidden="true">↗</span>
              </a>}
              {Boolean(f.qty_qtl) && f.action !== 'msp_only' && (saved
                ? <Link to="/my" className="action-outline">{t.savedMine}</Link>
                : <button type="button" className="action-outline" onClick={() => { saveMine(data); setSaved(true) }}>{t.saveMine}</button>)}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <p lang={answerLang} className="text-[1.15rem] leading-snug font-semibold">{lead}</p>
              <div className="flex flex-wrap gap-2">
              <div role="group" aria-label={t.inYourLanguage} className="flex flex-wrap rounded-lg border border-rule">
                {DIALECTS.map(([l, label]) => (
                  <button key={l} type="button" aria-pressed={data.answer.lang === l} disabled={switching !== null}
                          onClick={() => switchDialect(l)}
                          className={`min-h-10 px-2.5 text-sm font-semibold transition-colors disabled:cursor-wait ${
                            data.answer.lang === l ? 'bg-ink text-white' : 'hover:bg-paper-dim'}`}>
                    {switching === l ? '…' : label}
                  </button>
                ))}
              </div>
              {speaker.available && data.answer.voice_text && (
                <button type="button" onClick={() => speaker.toggle(data.answer.voice_text ?? '')} aria-pressed={speaker.speaking}
                        className={`flex min-h-10 items-center gap-1.5 border-[1.5px] border-ink px-3 text-sm font-semibold ${
                          speaker.speaking ? 'bg-ink text-white' : 'hover:bg-paper-dim'}`}>
                  <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 shrink-0">
                    <path d="M2 6h3l4-3.5v11L5 10H2z" fill="currentColor" />
                    <path d="M11.5 5.5a3.5 3.5 0 0 1 0 5M13.5 3.5a6.5 6.5 0 0 1 0 9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
                  </svg>
                  {speaker.speaking ? t.stop : t.listen}
                </button>
              )}
              </div>
            </div>
            {data.answer.dialect_fallback && data.answer.lang === 'hi' && <p role="note" className="mt-2 text-sm text-muted">{t.dialectFallback}</p>}
            {f.compared && f.options?.length ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-y border-rule py-2">
                <p className="text-sm">{t.comparedOn}: <b className="font-semibold">{f.compared[lang]}</b></p>
                {varieties.length > 0 && (
                  <label className="flex max-w-full items-center gap-2 text-sm">
                    <span className="whitespace-nowrap">{t.yourVariety}</span>
                    <select value={f.variety ?? ''} disabled={reasking} aria-busy={reasking}
                            onChange={(e) => pickVariety(e.target.value)}
                            className="min-h-10 min-w-0 border-[1.5px] border-ink bg-paper px-2 font-semibold disabled:cursor-wait">
                      <option value="">{t.anyVariety}</option>
                      {varieties.map((v) => <option key={v.key} value={v.key}>{v[lang]}{v.in_feed ? '' : t.notInFeed}</option>)}
                    </select>
                  </label>
                )}
              </div>
            ) : null}
            {f.variety_found === false && variety && f.compared_variety && (
              <p role="note" className="mt-2 border-2 border-marigold bg-marigold-wash px-3 py-2 text-sm font-medium">
                {t.varietyMissing(variety, lang === 'hi' ? crop : crop.toLowerCase(), f.compared_variety[lang])}
              </p>
            )}
            {error && <p role="alert" className="form-message mt-1">{error}</p>}
            {data.answer.part_texts?.length ? (
              <details className="group mt-1">
                <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 py-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                  <svg aria-hidden="true" viewBox="0 0 12 12" className="size-3 shrink-0 transition-transform group-open:rotate-90">
                    <path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
                  </svg>
                  {t.fullAnswer}
                </summary>
                <p lang={answerLang} className="pb-1 text-[1.05rem] leading-relaxed">{data.answer.text}</p>
              </details>
            ) : null}
            {!data.answer.wording_reviewed && data.answer.lang !== 'hi' && data.answer.lang !== 'en' && (
              <p className="text-xs text-muted">{t.reviewPending}</p>
            )}
            <p className="mt-2 text-xs leading-relaxed text-muted">
              <b className="font-semibold text-ink">{t.madeTitle}:</b> {madeBy(data, t).join(' · ')}
            </p>
          </section>
          {table && <div className="surface p-4 sm:p-5">{table}</div>}
        </div>

        <div className="flex flex-col gap-4 lg:pt-4">
          {/* a centre sale is the advice itself: the panel leads the column (and follows the advice on a phone) */}
          {f.action === 'sell_msp' && <MspSign lead f={f} lang={lang} namesHi={data.names_hi} />}
          {f.calendar
            ? <div className="forecast-panel p-3 sm:p-5"><Calendar cal={f.calendar} today={f.today} mandi={m(f.calendar.market)} /></div>
            : f.options?.length ? <p className="border-t-2 border-ink pt-2 text-sm text-muted">{t.noOutlook}</p> : null}
          <Odds f={f} lang={lang} />
          {f.action !== 'sell_msp' && <MspSign f={f} lang={lang} namesHi={data.names_hi} />}
          {route}
        </div>
      </div>

      <SaleComparison key={'offers-' + data.id} advice={data} />
      {f.action === 'sell_msp' && <DepartureSummary key={'trip-summary-' + data.id} advice={data} dest={dest ?? null} />}
      <div id="advice-follow-up" tabIndex={-1} className="surface mt-6 p-4 sm:p-6"><FollowUp key={data.id} data={data} /></div>
      <footer className="mt-6 border-t border-rule pt-3 text-xs leading-relaxed text-muted">{sources}</footer>
    </main>
  )
}
