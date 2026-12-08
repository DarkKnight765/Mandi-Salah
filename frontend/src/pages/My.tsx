// "My Mandi": the farmer's saved crop, load and place, worked out again with today's prices each visit (the same
// engine and answer as Ask), the last 14 days at the advised mandi, the MSP window, and their past answers.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { allCrops } from '../lib/crops'
import { accountConfig, answerHref, ask, cropSchemes, getAnswer, getMandi, type Advice, type MandiView, type Option } from '../lib/api'
import { cropName, day, mandiName, num, rupees, useUi, type UiLang } from '../lib/i18n'
import { addSale, eraseAccount, forgetMine, getAccount, getMine, getSales, leftOf, pastAnswers, pull, remember, removeSale, saveMine,
  setTransport, signIn, signOut, type Mine } from '../lib/mine'

const copy = {
  en: {
    h1: 'My Mandi', lead: 'Your crop, load and place, worked out again with today’s prices every time you open this page.',
    setup: 'Tell us once', crop: 'Crop', qty: 'How much (quintals)', place: 'Village or district', save: 'Save and see today’s advice',
    saving: 'Working it out…', onPhone: 'Saved on this phone only, unless you sign in below.', edit: 'Change', today: 'Today',
    full: 'Full answer, map and calendar →', takeHome: (r: string, t: string, m: string) => `${r} a quintal in hand at ${m} (${t} for the load).`,
    centreHome: (r: string, g: string, m: string) => `${r} a quintal in hand at the purchase centre: ${g} more than at ${m}.`,
    trend: (m: string) => `Last 14 days at ${m}`, low: 'low', high: 'high', latest: 'latest',
    msp: 'Government buying (MSP)', open: (end: string, n: number) => `Open until ${end}: ${n} days left.`,
    soon: (start: string, n: number) => `Starts ${start}, in ${n} days.`, over: 'Closed for this season.',
    mspRate: (r: string) => `MSP ${r} a quintal.`, past: 'Your past answers', nonePast: 'Answers you open on this phone show here.',
    acts: { move: 'go to another mandi', sell_here: 'sell at the nearest mandi', hold: 'wait', store: 'store',
            sell_msp: 'sell at a purchase centre', no_price: 'no price', no_location: 'place needed', msp_only: 'MSP' } as Record<string, string>,
    needMore: 'Please give the crop, the quantity and a village or district.', qtl: 'qtl',
    sync: 'On every phone', privacy: 'Privacy',
    syncLead: 'Sign in with Google to see these details on any phone where you sign in. We keep only a coded form of your Google account and these details, not your name or email.',
    signedIn: (n: string) => `Signed in${n ? ` as ${n}` : ''}. These details are kept on every phone where you sign in.`,
    signOut: 'Sign out', erase: 'Delete my copy on the server', onAccount: 'Saved on this phone and with your Google sign-in.',
    erased: 'Deleted from the server. This phone keeps its own copy until you remove it here.',
    signInFailed: 'Could not sign in. Please try again.', failed: 'Could not reach the server. Please try again.',
    gsiFailed: 'Google sign-in could not load. Check the internet connection.',
    sales: 'Your sales', record: 'Record a sale', scan: 'Or check the sale slip →', cancel: 'Cancel', remove: 'Remove',
    saleQty: 'Sold (quintals)', saleRate: 'Rate (₹ a quintal)', saleMandi: 'Mandi', other: 'Another mandi', otherName: 'Mandi name',
    saleDate: 'Date', salePaid: 'Amount paid, if you know it (₹)', saleFreight: 'Transport for the trip, if you know it (₹)',
    saveSale: 'Save the sale', noSales: 'Sold some of it? Record the sale: the advice then works on what is left.',
    saleLine: (q: string, r: string, m: string) => `${q} quintals at ${r} a quintal${m ? `, ${m}` : ''}`,
    paidLine: (p: string, f: string) => [p && `paid ${p}`, f && `transport ${f}`].filter(Boolean).join(', '),
    left: (l: string, load: string) => `${l} of ${load} quintals still to sell.`, allSold: 'All of this load is sold.',
    thatDay: (d: string, v: string, n: string) => `That day's advice (${d}): ${v}, about ${n} a quintal in hand after transport and charges.`,
    youGot: (n: string, g: string, more: boolean) => `You got ${n} a quintal in hand: ${g} ${more ? 'more' : 'less'}.`,
    addToCompare: 'Add the amount paid and the transport cost to compare.',
    noLonger: 'That day’s answer is no longer kept, so it can’t be compared.',
    transport: (m: string, f: string, yours: string, ours: string) => `Transport to ${m} cost you ${f} (${yours} a quintal); we had estimated ${ours} a quintal.`,
    useMine: 'Use my cost for later answers',
    schemes: 'Schemes for your crop', official: 'Government release', news: 'News report of an announcement', read: 'Read the source',
    schemesLead: 'Quoted word for word from the source. They describe a scheme; they don’t decide whether it applies to you.',
  },
  hi: {
    h1: 'मेरी मंडी', lead: 'आपकी फ़सल, मात्रा और जगह: हर बार यह पन्ना खोलने पर आज के भाव से दोबारा हिसाब।',
    setup: 'एक बार बताएँ', crop: 'फ़सल', qty: 'कितना (क्विंटल)', place: 'गाँव या ज़िला', save: 'सहेजें और आज की सलाह देखें',
    saving: 'हिसाब हो रहा है…', onPhone: 'सिर्फ़ इसी फ़ोन पर सहेजा गया, जब तक आप नीचे साइन इन न करें।', edit: 'बदलें', today: 'आज',
    full: 'पूरा जवाब, नक्शा और कैलेंडर →', takeHome: (r: string, t: string, m: string) => `${m} में हाथ में ${r} प्रति क्विंटल (पूरे माल के ${t})।`,
    centreHome: (r: string, g: string, m: string) => `क्रय केंद्र पर हाथ में ${r} प्रति क्विंटल: ${m} से ${g} ज़्यादा।`,
    trend: (m: string) => `${m} में पिछले 14 दिन`, low: 'सबसे कम', high: 'सबसे ज़्यादा', latest: 'ताज़ा',
    msp: 'सरकारी ख़रीद (MSP)', open: (end: string, n: number) => `${end} तक चालू: ${n} दिन बचे।`,
    soon: (start: string, n: number) => `${start} से शुरू, ${n} दिन में।`, over: 'इस मौसम की ख़रीद बंद।',
    mspRate: (r: string) => `MSP ${r} प्रति क्विंटल।`, past: 'आपके पिछले जवाब', nonePast: 'इस फ़ोन पर खोले गए जवाब यहाँ दिखेंगे।',
    acts: { move: 'दूसरी मंडी जाएँ', sell_here: 'नज़दीकी मंडी में बेचें', hold: 'रुकें', store: 'भंडारण करें',
            sell_msp: 'क्रय केंद्र पर बेचें', no_price: 'भाव नहीं', no_location: 'जगह चाहिए', msp_only: 'MSP' } as Record<string, string>,
    needMore: 'फ़सल, मात्रा और गाँव या ज़िला बताएँ।', qtl: 'क्विंटल',
    sync: 'हर फ़ोन पर', privacy: 'निजता',
    syncLead: 'Google से साइन इन करें: जिस भी फ़ोन पर साइन इन करेंगे, ये जानकारी वहाँ दिखेगी। हम सिर्फ़ आपके Google खाते का एक कोड और यही जानकारी रखते हैं, आपका नाम या ईमेल नहीं।',
    signedIn: (n: string) => `${n ? `${n} के नाम से ` : ''}साइन इन है। ये जानकारी हर उस फ़ोन पर रहेगी जहाँ आप साइन इन करेंगे।`,
    signOut: 'साइन आउट', erase: 'सर्वर से मेरी जानकारी हटाएँ', onAccount: 'इस फ़ोन पर और आपके Google साइन इन के साथ सहेजा गया।',
    erased: 'सर्वर से हटा दी गई। इस फ़ोन की अपनी कॉपी तब तक रहेगी जब तक आप इसे यहाँ न हटाएँ।',
    signInFailed: 'साइन इन नहीं हो पाया। फिर कोशिश करें।', failed: 'सर्वर तक नहीं पहुँच पाए। फिर कोशिश करें।',
    gsiFailed: 'Google साइन इन नहीं खुल पाया। इंटरनेट देखें।',
    sales: 'आपकी बिक्री', record: 'बिक्री लिखें', scan: 'या बिक्री पर्ची जाँचें →', cancel: 'रद्द करें', remove: 'हटाएँ',
    saleQty: 'बेचा (क्विंटल)', saleRate: 'दर (₹ प्रति क्विंटल)', saleMandi: 'मंडी', other: 'दूसरी मंडी', otherName: 'मंडी का नाम',
    saleDate: 'तारीख़', salePaid: 'मिली रक़म, अगर पता हो (₹)', saleFreight: 'इस फेरे का भाड़ा, अगर पता हो (₹)',
    saveSale: 'बिक्री सहेजें', noSales: 'कुछ माल बेच दिया? बिक्री लिखें: फिर सलाह बचे हुए माल पर बनेगी।',
    saleLine: (q: string, r: string, m: string) => `${q} क्विंटल, ${r} प्रति क्विंटल${m ? `, ${m}` : ''}`,
    paidLine: (p: string, f: string) => [p && `मिले ${p}`, f && `भाड़ा ${f}`].filter(Boolean).join(', '),
    left: (l: string, load: string) => `${load} में से ${l} क्विंटल बेचना बाक़ी।`, allSold: 'यह पूरा माल बिक चुका है।',
    thatDay: (d: string, v: string, n: string) => `उस दिन की सलाह (${d}): ${v}, ढुलाई और ख़र्च के बाद हाथ में लगभग ${n} प्रति क्विंटल।`,
    youGot: (n: string, g: string, more: boolean) => `आपके हाथ ${n} प्रति क्विंटल आए: ${g} ${more ? 'ज़्यादा' : 'कम'}।`,
    addToCompare: 'मिलान के लिए मिली रक़म और भाड़ा भी लिखें।',
    noLonger: 'उस दिन का जवाब अब रखा नहीं है, इसलिए मिलान नहीं हो सकता।',
    transport: (m: string, f: string, yours: string, ours: string) => `${m} तक आपका भाड़ा ${f} लगा (${yours} प्रति क्विंटल); हमारा अनुमान ${ours} प्रति क्विंटल था।`,
    useMine: 'आगे की सलाह में मेरा भाड़ा लगाएँ',
    schemes: 'आपकी फ़सल की योजनाएँ', official: 'सरकारी विज्ञप्ति', news: 'घोषणा की समाचार रिपोर्ट', read: 'स्रोत पढ़ें',
    schemesLead: 'स्रोत से शब्दशः। ये योजना बताते हैं; यह तय नहीं करते कि योजना आप पर लागू है या नहीं।',
  },
}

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
      g.accounts.id.renderButton(box.current, { theme: 'outline', size: 'large', text: 'signin_with', locale: lang, width: 260 })
    }).catch(() => live && setFailed(true))
    return () => { live = false }
  }, [clientId, lang])
  return failed ? <p className="mt-3 text-sm text-panchang">{failedText}</p> : <div ref={box} className="mt-3 min-h-11" />
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)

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
    <section aria-labelledby="trend-h" className="mt-6 border-t-2 border-ink pt-2">
      <h2 id="trend-h" className="text-[0.95rem] font-bold">{label}</h2>
      <svg viewBox="0 0 300 60" role="img" aria-label={`${label}: ${c.low} ${rupees(lo)}, ${c.high} ${rupees(hi)}, ${c.latest} ${rupees(last.p)}`}
           className="mt-2 h-20 w-full">
        <polyline points={pts.map((q, i) => `${x(i)},${y(q.p)}`).join(' ')} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <rect x={x(pts.length - 1) - 3.5} y={y(last.p) - 3.5} width="7" height="7" className="fill-panchang" />
      </svg>
      <p className="flex flex-wrap gap-x-4 text-sm text-muted">
        <span>{c.low} <b className="text-ink">{rupees(lo)}</b></span><span>{c.high} <b className="text-ink">{rupees(hi)}</b></span>
        <span>{c.latest} ({day(last.d, lang)}) <b className="text-ink">{rupees(last.p)}</b></span>
      </p>
    </section>
  )
}

const today = () => new Date().toLocaleDateString('en-CA')   // the phone's own date, yyyy-mm-dd
type Compare = { gone: true } | { gone: false; date: string; action: string; best?: string; centre: boolean; net: number; at?: Option }

// the farmer's sales: typed here or saved from a checked slip; the newest three are set against that day's advice
function Sales({ mine, a, c, lang, m, onChange }: { mine: Mine; a: Advice | null; c: typeof copy.en; lang: UiLang;
                                                   m: (s?: string) => string; onChange: () => void }) {
  const crop = mine.slots.crop ?? ''
  const [list, setList] = useState(() => getSales().filter((s) => s.crop === crop))
  const [open, setOpen] = useState(false)
  const blank = { qty: '', rate: '', mandi: '', other: '', at: today(), paid: '', freight: '' }
  const [form, setForm] = useState(blank)
  const [cmp, setCmp] = useState<Record<string, Compare>>({})
  const asked = useRef(new Set<string>())
  const lo = leftOf(mine)
  const markets = [...(a?.facts.options ?? [])].sort((x, y) => x.road_km - y.road_km).map((o) => o.market)

  // each sale's comparison is fetched once (a re-render or a new sale never drops one in flight)
  useEffect(() => {
    const past = pastAnswers()
    for (const s of list.slice(0, 3)) {
      const p = past.find((x) => x.crop === s.crop && x.at <= s.at && daysBetween(x.at, s.at) <= 7)
      if (!p || asked.current.has(s.id)) continue
      asked.current.add(s.id)
      // the take-home kept with the answer here survives a server restart; the server's copy adds the transport offer
      const kept: Compare | null = p.net != null
        ? { gone: false, date: p.at, action: p.action, best: p.best, centre: p.action === 'sell_msp', net: p.net } : null
      if (kept) setCmp((x) => ({ ...x, [s.id]: kept }))
      getAnswer(p.id, undefined, p.q).then((r) => {
        const f = r.facts
        const best = f.options?.find((o) => o.market === f.best_mandi)
        const centre = f.action === 'sell_msp' && f.msp_centre
        const net = centre ? f.msp_centre!.net_per_qtl : best?.net_per_qtl
        // a link worked out again uses today's prices, not that day's: no comparison then
        const out: Compare = r.rebuilt || net == null ? kept ?? { gone: true }
          : { gone: false, date: f.today, action: f.action, best: f.best_mandi, centre: !!centre, net, at: f.options?.find((o) => o.market === s.mandi) }
        setCmp((x) => ({ ...x, [s.id]: out }))
      }).catch(() => { if (!kept) setCmp((x) => ({ ...x, [s.id]: { gone: true } })) })
    }
  }, [list])

  const changed = () => { setList(getSales().filter((s) => s.crop === crop)); onChange() }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const qty = Number(form.qty), rate = Number(form.rate)
    if (!(qty > 0 && rate > 0)) return
    const n = (v: string) => (Number(v) > 0 ? Number(v) : undefined)
    addSale({ at: form.at || today(), crop, qty, rate, mandi: form.mandi === '-' ? form.other.trim() : form.mandi,
              paid: n(form.paid), freight: n(form.freight) })
    setForm(blank)
    setOpen(false)
    changed()
  }

  // the newest sale with its transport cost, at a mandi that day's answer costed: offer it as the farmer's own rate
  const t = list.find((s) => s.freight && (cmp[s.id] as { at?: Option })?.at?.transport_per_qtl)
  const tAt = t && (cmp[t.id] as { at: Option }).at
  const x = t && tAt ? Math.min(10, Math.max(0.1, Math.round((t.freight! / t.qty / tAt.transport_per_qtl) * 100) / 100)) : null
  const offer = x != null && Math.abs(x - (mine.slots.transport_x ?? 1)) >= 0.1

  const field = 'min-h-11 w-full border-[1.5px] border-ink bg-paper px-2 font-semibold'
  return (
    <section aria-labelledby="sales-h" className="mt-6 border-t-2 border-ink pt-2">
      <h2 id="sales-h" className="text-[0.95rem] font-bold">{c.sales}</h2>
      {lo && lo.sold > 0 && <p className="mt-1 font-semibold">{lo.left > 0 ? c.left(num(lo.left), num(lo.load)) : c.allSold}</p>}
      {list.length === 0 && !open && <p className="mt-1 text-sm text-muted">{c.noSales}</p>}
      <ul className="mt-1">
        {list.slice(0, 10).map((s) => {
          const k = cmp[s.id]
          const own = s.paid != null && s.freight != null ? Math.round((s.paid - s.freight) / s.qty) : null
          return (
            <li key={s.id} className="border-b border-rule py-2">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span><b>{day(s.at, lang)}</b> · {c.saleLine(num(s.qty), rupees(s.rate), s.mandi ? m(s.mandi) : '')}
                  {(s.paid || s.freight) && <span className="text-muted"> ({c.paidLine(s.paid ? rupees(s.paid) : '', s.freight ? rupees(s.freight) : '')})</span>}</span>
                <button type="button" onClick={() => { removeSale(s.id); changed() }} className="min-h-10 px-1 text-sm text-muted underline underline-offset-4">{c.remove}</button>
              </div>
              {k && (k.gone ? <p className="mt-0.5 text-sm text-muted">{c.noLonger}</p> : <p className="mt-0.5 text-sm">
                {c.thatDay(day(k.date, lang), (c.acts[k.action] ?? k.action) + (!k.centre && k.best ? `: ${m(k.best)}` : ''), rupees(k.net))}{' '}
                {own != null ? c.youGot(rupees(own), rupees(Math.abs(own - k.net)), own >= k.net) : <span className="text-muted">{c.addToCompare}</span>}
              </p>)}
            </li>
          )
        })}
      </ul>
      {offer && t && tAt && (
        <div className="mt-3 border-[1.5px] border-ink px-3 py-2">
          <p>{c.transport(m(t.mandi), rupees(t.freight!), rupees(Math.round(t.freight! / t.qty)), rupees(tAt.transport_per_qtl))}</p>
          <button type="button" onClick={() => { setTransport(x!); onChange() }}
                  className="mt-2 min-h-11 bg-ink px-4 font-semibold text-white hover:bg-ink/90">{c.useMine}</button>
        </div>
      )}
      {open ? (
        <form onSubmit={submit} className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3">
          <label className="flex flex-col gap-0.5 text-xs text-muted">{c.saleQty}
            <input required type="number" inputMode="decimal" min="0.01" step="any" value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} className={field} /></label>
          <label className="flex flex-col gap-0.5 text-xs text-muted">{c.saleRate}
            <input required type="number" inputMode="decimal" min="1" step="any" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} className={field} /></label>
          <label className="flex flex-col gap-0.5 text-xs text-muted">{c.saleDate}
            <input type="date" max={today()} value={form.at} onChange={(e) => setForm({ ...form, at: e.target.value })} className={field} /></label>
          <label className="flex flex-col gap-0.5 text-xs text-muted">{c.saleMandi}
            <select value={form.mandi} onChange={(e) => setForm({ ...form, mandi: e.target.value })} className={field}>
              <option value="">—</option>
              {markets.map((x) => <option key={x} value={x}>{m(x)}</option>)}
              <option value="-">{c.other}</option>
            </select></label>
          {form.mandi === '-' && <label className="flex flex-col gap-0.5 text-xs text-muted">{c.otherName}
            <input value={form.other} maxLength={60} onChange={(e) => setForm({ ...form, other: e.target.value })} className={field} /></label>}
          <label className="flex flex-col gap-0.5 text-xs text-muted">{c.salePaid}
            <input type="number" inputMode="decimal" min="0" step="any" value={form.paid} onChange={(e) => setForm({ ...form, paid: e.target.value })} className={field} /></label>
          <label className="flex flex-col gap-0.5 text-xs text-muted">{c.saleFreight}
            <input type="number" inputMode="decimal" min="0" step="any" value={form.freight} onChange={(e) => setForm({ ...form, freight: e.target.value })} className={field} /></label>
          <div className="col-span-full flex flex-wrap gap-2">
            <button type="submit" className="min-h-11 bg-panchang px-4 font-bold text-white hover:bg-panchang-deep">{c.saveSale}</button>
            <button type="button" onClick={() => setOpen(false)} className="min-h-11 border-[1.5px] border-ink px-4 font-semibold hover:bg-paper-dim">{c.cancel}</button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" onClick={() => setOpen(true)} className="min-h-11 border-[1.5px] border-ink px-4 font-semibold hover:bg-paper-dim">{c.record}</button>
          <Link to="/slip" className="font-semibold underline underline-offset-4">{c.scan}</Link>
        </div>
      )}
    </section>
  )
}

// the passages that name the farmer's crop, quoted as written; code picks them, nothing judges eligibility
function SchemeCards({ crop, c, lang }: { crop: string; c: typeof copy.en; lang: UiLang }) {
  const [list, setList] = useState<Awaited<ReturnType<typeof cropSchemes>>>([])
  useEffect(() => {
    let live = true
    cropSchemes(crop).then((x) => live && setList(x)).catch(() => {})
    return () => { live = false }
  }, [crop])
  if (!list.length) return null
  return (
    <section aria-labelledby="schemes-h" className="mt-6 border-t-2 border-ink pt-2">
      <h2 id="schemes-h" className="text-[0.95rem] font-bold">{c.schemes}</h2>
      <p className="mt-0.5 text-xs text-muted">{c.schemesLead}</p>
      <ul className="mt-2 flex flex-col gap-3">
        {list.map((p) => (
          <li key={p.id} className="border border-rule">
            <p className="border-b border-rule bg-paper-dim px-3 py-1.5 font-semibold">{p.title[lang]}
              <span className="block text-xs font-normal text-muted">{p.official ? c.official : c.news} · {p.publisher} · {day(p.date, lang, true)}</span></p>
            <blockquote lang={p.lang} className="px-3 py-2 leading-snug whitespace-pre-line">“{p.quote}”</blockquote>
            <a href={p.url} target="_blank" rel="noreferrer" className="block px-3 pb-2 text-sm font-semibold underline underline-offset-4">{c.read}</a>
          </li>
        ))}
      </ul>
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
  const [salesAt, setSalesAt] = useState(0)          // bumped when a sale or the transport cost changes: ask again
  const [allSold, setAllSold] = useState(false)
  const past = pastAnswers()
  const first = past[0]
  const [form, setForm] = useState({ crop: mine?.slots.crop ?? first?.crop ?? 'paddy', qty: String(mine?.slots.quantity ?? first?.qty ?? ''),
                                     place: mine?.place ?? first?.place ?? '' })

  // today's advice for the saved question: the same engine as Ask (logged as channel my_mandi)
  useEffect(() => {
    if (!mine || editing) return
    let live = true
    setError('')
    // with sales recorded against this load, the advice is for what is left (in quintals)
    const lo = leftOf(mine)
    setAllSold(!!lo && lo.sold > 0 && lo.left <= 0)
    if (lo && lo.sold > 0 && lo.left <= 0) return setA(null)
    const slots = lo && lo.sold > 0 ? { ...mine.slots, quantity: lo.left, unit: 'qtl' } : mine.slots
    ask({ slots, ...(mine.lat != null ? { lat: mine.lat, lon: mine.lon } : {}), lang: mine.lang, channel: 'my_mandi' })
      .then((r) => {
        if (!live) return
        if (r.status === 'need_more') return setError(c.needMore)
        setA(r)
        remember(r)
        if (r.facts.best_mandi && r.facts.qty_qtl)
          getMandi(r.facts.best_mandi, r.facts.crop, r.facts.qty_qtl).then((v) => live && setTrend(v)).catch(() => {})
      })
      .catch((e: Error) => live && setError(e.message))
    return () => { live = false }
  }, [mine, editing, c.needMore, salesAt])

  // what this phone shows after a sign-in or another phone's save: the saved question again, worked out afresh
  const reload = () => {
    const m = getMine()
    setMine(m)
    setA(null)
    setTrend(null)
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
  const field = 'min-h-12 w-full border-[1.5px] border-ink bg-paper px-3 text-[1.05rem]'

  return (
    <main className="mx-auto max-w-2xl px-4 pt-6 pb-12">
      <h1 className="font-display text-[2.125rem] leading-[1.05]">{c.h1}</h1>
      <p className="mt-2 max-w-[56ch] text-muted">{c.lead}</p>

      {editing ? (
        <form onSubmit={submit} className="mt-5 grid gap-3 border-t-2 border-ink pt-3">
          <h2 className="text-[0.95rem] font-bold">{c.setup}</h2>
          <label className="flex flex-col gap-1 text-sm font-semibold">{c.crop}
            <select value={form.crop} onChange={(e) => setForm({ ...form, crop: e.target.value })} className={field}>
              {allCrops().map((x) => <option key={x.key} value={x.key}>{x[lang]}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">{c.qty}
            <input type="number" inputMode="decimal" min="0.1" step="any" required value={form.qty}
                   onChange={(e) => setForm({ ...form, qty: e.target.value })} className={field} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">{c.place}
            <input required value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} className={field} />
          </label>
          <button type="submit" disabled={busy} className="min-h-12 bg-panchang px-5 font-bold text-white hover:bg-panchang-deep disabled:cursor-wait disabled:opacity-60">
            {busy ? c.saving : c.save}
          </button>
          <p className="text-xs text-muted">{acc ? c.onAccount : c.onPhone}</p>
        </form>
      ) : mine && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t-2 border-ink pt-3">
          <p className="text-lg font-semibold">
            {[mine.slots.crop && cropName(mine.slots.crop, lang), mine.slots.quantity && `${num(mine.slots.quantity)} ${c.qtl}`, mine.place].filter(Boolean).join(' · ')}
          </p>
          <button type="button" onClick={() => setEditing(true)} className="min-h-10 border-[1.5px] border-ink px-3 text-sm font-semibold hover:bg-paper-dim">{c.edit}</button>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-panchang">{error}</p>}

      {!editing && mine && !a && !error && !allSold && <p className="mt-4 text-muted" aria-busy="true">{c.saving}</p>}
      {!editing && a && f && <>
        <section aria-labelledby="today-h" className="mt-4 border-2 border-ink bg-paper-dim px-4 py-3">
          <h2 id="today-h" className="text-xs font-bold tracking-wide text-muted uppercase">{c.today}</h2>
          <p lang={a.answer.lang === 'en' ? 'en' : 'hi'} className="mt-1 text-[1.15rem] leading-snug font-semibold">
            {(a.answer.part_texts?.[0] ?? a.answer.text).split(/(?<=[।.])\s/)[0]}
          </p>
          {f.action === 'sell_msp' && f.msp_centre
            ? <p className="mt-1">{c.centreHome(rupees(f.msp_centre.net_per_qtl), rupees(f.msp_centre.gain_per_qtl), m(f.msp_centre.mandi))}</p>
            : best && <p className="mt-1">{c.takeHome(rupees(best.net_per_qtl), rupees(best.net_total), m(best.market))}</p>}
          <Link to={answerHref(a)} className="mt-2 inline-block font-semibold underline underline-offset-4">{c.full}</Link>
        </section>

        {trend && f.best_mandi && <Trend v={trend} label={c.trend(m(f.best_mandi))} c={c} lang={lang} />}

        {f.msp.has_msp && w?.start && w.end && (
          <section aria-labelledby="msp-h" className="mt-6 border-t-2 border-ink pt-2">
            <h2 id="msp-h" className="text-[0.95rem] font-bold">{c.msp}</h2>
            <p className="mt-1">
              {f.msp.status === 'open' ? c.open(day(w.end, lang, true), daysBetween(f.today, w.end))
                : f.msp.status === 'upcoming' ? c.soon(day(w.start, lang, true), daysBetween(f.today, w.start)) : c.over}
              {' '}{f.msp.msp_rs_per_qtl ? c.mspRate(rupees(f.msp.msp_rs_per_qtl)) : null}
            </p>
          </section>
        )}
      </>}

      {!editing && mine && <Sales mine={mine} a={a} c={c} lang={lang} m={m}
                                  onChange={() => { setMine(getMine()); setSalesAt(Date.now()) }} />}
      {!editing && mine?.slots.crop && <SchemeCards crop={mine.slots.crop} c={c} lang={lang} />}

      {!editing && (
        <section aria-labelledby="past-h" className="mt-6 border-t-2 border-ink pt-2">
          <h2 id="past-h" className="text-[0.95rem] font-bold">{c.past}</h2>
          {past.length === 0 ? <p className="mt-1 text-sm text-muted">{c.nonePast}</p> : (
            <ul className="mt-1">
              {past.map((p) => (
                <li key={p.id} className="border-b border-rule py-2">
                  <Link to={answerHref(p)} className="flex flex-wrap justify-between gap-x-3 no-underline hover:underline">
                    <span className="font-semibold">{[cropName(p.crop, lang), p.qty && `${num(p.qty)} ${c.qtl}`, p.place].filter(Boolean).join(' · ')}</span>
                    <span className="text-sm text-muted">{day(p.at, lang)} · {c.acts[p.action] ?? p.action}{p.best && p.action !== 'sell_msp' ? `: ${m(p.best)}` : ''}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {mine && <button type="button" onClick={() => { forgetMine(); setMine(null); setA(null); setEditing(true) }}
                           className="mt-4 text-sm text-muted underline underline-offset-4">{lang === 'hi' ? 'सहेजी जानकारी हटाएँ' : 'Remove saved details'}</button>}
        </section>
      )}

      {cfg?.enabled && (
        <section aria-labelledby="sync-h" className="mt-8 border-t-2 border-ink pt-2">
          <h2 id="sync-h" className="text-[0.95rem] font-bold">{c.sync}</h2>
          {acc ? <>
            <p className="mt-1">{c.signedIn(acc.name)}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => { signOut(); setAcc(null); setNote('') }}
                      className="min-h-10 border-[1.5px] border-ink px-3 text-sm font-semibold hover:bg-paper-dim">{c.signOut}</button>
              <button type="button" onClick={() => eraseAccount().then(() => { setAcc(null); setNote(c.erased) }).catch(() => setNote(c.failed))}
                      className="min-h-10 border-[1.5px] border-ink px-3 text-sm font-semibold hover:bg-paper-dim">{c.erase}</button>
            </div>
          </> : <>
            <p className="mt-1 max-w-[60ch] text-sm text-muted">
              {c.syncLead} <Link to="/privacy" className="font-semibold text-ink underline underline-offset-4">{c.privacy}</Link>
            </p>
            <GoogleButton clientId={cfg.client_id} lang={lang} onToken={onToken} failedText={c.gsiFailed} />
          </>}
          {note && <p role="status" className="mt-2 text-sm">{note}</p>}
        </section>
      )}
    </main>
  )
}
