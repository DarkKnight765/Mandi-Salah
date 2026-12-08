import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import GoogleButton from '../components/GoogleButton'
import { Icon, Loading, Note, Page, Plate, Sign, Title } from '../components/ui'
import FarmerDashboardTools from '../components/FarmerDashboardTools'
import './farmer-dashboard.css'
import { copy } from '../copy/my'
import { allCrops } from '../lib/crops'
import { accountConfig, answerHref, ask, cropSchemes, getAnswer, getMandi, type Advice, type Facts, type MandiView, type Option } from '../lib/api'
import { cropName, day, mandiName, rupees, useUi, type UiLang } from '../lib/i18n'
import { addSale, eraseAccount, forgetMine, getAccount, getMine, getSales, leftOf, pastAnswers, pull, remember, removeSale, saveMine,
  setTransport, signIn, signOut, type Mine } from '../lib/mine'

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)
const panel = 'panel p-4 sm:p-5'
const quantity = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 2 })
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
  const num2 = (k: 'qty' | 'rate' | 'paid' | 'freight', label: string, required = false, min = '0') => (
    <label className="block">
      <span className="label">{label}</span>
      <input required={required} type="number" inputMode="decimal" min={min} step="any" value={form[k]}
             onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="field tabular-nums" />
    </label>
  )

  return (
    <section aria-labelledby="sales-h" className={`mt-6 ${panel}`}>
      <h2 id="sales-h" className="h-sec">{c.sales}</h2>
      {lo && lo.sold > 0 && <p className="mt-1.5 font-bold">{lo.left > 0 ? c.left(quantity(lo.left), quantity(lo.load)) : c.allSold}</p>}
      {list.length === 0 && !open && <p className="cap mt-1.5">{c.noSales}</p>}
      {list.length > 0 && (
        <ul className="mt-2">
          {list.slice(0, 10).map((s) => {
            const k = cmp[s.id]
            const own = s.paid != null && s.freight != null ? Math.round((s.paid - s.freight) / s.qty) : null
            return (
              <li key={s.id} className="border-t border-lane py-2.5 first:border-t-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span><b className="font-bold">{day(s.at, lang)}</b> · {c.saleLine(quantity(s.qty), rupees(s.rate), s.mandi ? m(s.mandi) : '')}
                    {(s.paid || s.freight) && <span className="text-muted"> ({c.paidLine(s.paid ? rupees(s.paid) : '', s.freight ? rupees(s.freight) : '')})</span>}</span>
                  <button type="button" onClick={() => { removeSale(s.id); changed() }} className="link min-h-11 text-[0.875rem]">{c.remove}</button>
                </div>
                {k && (k.gone ? <p className="cap mt-0.5">{c.noLonger}</p> : <p className="mt-0.5 text-[0.9375rem]">
                  {c.thatDay(day(k.date, lang), (c.acts[k.action] ?? k.action) + (!k.centre && k.best ? `: ${m(k.best)}` : ''), rupees(k.net))}{' '}
                  {own != null
                    ? <b className={`font-bold ${own >= k.net ? 'text-reflect' : 'text-stop'}`}>{c.youGot(rupees(own), rupees(Math.abs(own - k.net)), own >= k.net)}</b>
                    : <span className="text-muted">{c.addToCompare}</span>}
                </p>)}
              </li>
            )
          })}
        </ul>
      )}
      {offer && t && tAt && (
        <Note kind="caution" className="mt-3">
          <p>{c.transport(m(t.mandi), rupees(t.freight!), rupees(Math.round(t.freight! / t.qty)), rupees(tAt.transport_per_qtl))}</p>
          <button type="button" onClick={() => { setTransport(x!); onChange() }} className="btn btn-white btn-sm mt-2">{c.useMine}</button>
        </Note>
      )}
      {open ? (
        <form onSubmit={submit} className="mt-3 grid grid-cols-2 gap-x-3 gap-y-3 sm:grid-cols-3">
          {num2('qty', c.saleQty, true, '0.01')}
          {num2('rate', c.saleRate, true, '1')}
          <label className="block">
            <span className="label">{c.saleDate}</span>
            <input type="date" max={today()} value={form.at} onChange={(e) => setForm({ ...form, at: e.target.value })} className="field" />
          </label>
          <label className="block">
            <span className="label">{c.saleMandi}</span>
            <select value={form.mandi} onChange={(e) => setForm({ ...form, mandi: e.target.value })} className="field">
              <option value="">—</option>
              {markets.map((x) => <option key={x} value={x}>{m(x)}</option>)}
              <option value="-">{c.other}</option>
            </select>
          </label>
          {form.mandi === '-' && <label className="block">
            <span className="label">{c.otherName}</span>
            <input value={form.other} maxLength={60} onChange={(e) => setForm({ ...form, other: e.target.value })} className="field" lang={lang} />
          </label>}
          {num2('paid', c.salePaid)}
          {num2('freight', c.saleFreight)}
          <div className="col-span-full flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary px-5">{c.saveSale}</button>
            <button type="button" onClick={() => setOpen(false)} className="btn btn-line">{c.cancel}</button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" onClick={() => setOpen(true)} className="btn btn-line btn-sm">{c.record}</button>
          <Link to="/slip" className="link">{c.scan}</Link>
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
    <section aria-labelledby="schemes-h" className="mt-6">
      <h2 id="schemes-h" className="h-sec">{c.schemes}</h2>
      <p className="cap mt-1">{c.schemesLead}</p>
      <ul className="mt-3 flex flex-col gap-3">
        {list.map((p) => (
          <li key={p.id}>
            <Sign tone="blue" className="!px-5 !py-4">
              <p className="flex flex-wrap gap-1.5">
                <Plate>{p.official ? c.official : c.news}</Plate>
                <Plate>{p.publisher} · {day(p.date, lang, true)}</Plate>
              </p>
              <h3 className="mt-2.5 text-[1.125rem] font-extrabold leading-tight">{p.title[lang]}</h3>
              <blockquote lang={p.lang} className="mt-2 border-l-4 border-facility-ink/60 pl-4 leading-relaxed whitespace-pre-line">“{p.quote}”</blockquote>
              <a href={p.url} target="_blank" rel="noreferrer" className="btn btn-white btn-sm mt-3">{c.read}<Icon name="out" className="size-4" /></a>
            </Sign>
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
  const balance = leftOf(mine)
  const allSold = !!balance && balance.sold > 0 && balance.left === 0
  const submitted = useRef<{ mine: Mine; advice: Advice } | null>(null)
  const past = pastAnswers()
  const first = past[0]
  const [form, setForm] = useState({ crop: mine?.slots.crop ?? first?.crop ?? 'paddy', qty: String(balance?.load ?? first?.qty ?? ''),
                                     place: mine?.place ?? first?.place ?? '' })

  // today's advice for the saved question: the same engine as Ask (logged as channel my_mandi)
  useEffect(() => {
    if (!mine || editing) return
    let live = true
    // with sales recorded against this load, the advice is for what is left (in quintals)
    const lo = leftOf(mine)
    if (lo && lo.sold > 0 && lo.left <= 0) return
    const slots = lo && lo.sold > 0 ? { ...mine.slots, quantity: lo.left, unit: 'qtl' } : mine.slots
    const saved = submitted.current
    const request = saved?.mine === mine ? Promise.resolve(saved.advice) : ask({ slots, ...(mine.lat != null ? { lat: mine.lat, lon: mine.lon } : {}), lang: mine.lang, channel: 'my_mandi' })
    request.then((r) => {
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
  }, [mine, editing, c.needMore, salesAt])

  // what this phone shows after a sign-in or another phone's save: the saved question again, worked out afresh
  function reload() {
    const m = getMine()
    setMine(m)
    setA(null)
    setTrend(null)
    setError('')
    setEditing(!m)
    setSalesAt(n => n + 1)
  }
  // signed in: take what other phones saved first
  useEffect(() => {
    accountConfig().then(setCfg).catch(() => {})
    pull().then((changed) => {
      setAcc(getAccount())
      if (changed) reload()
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
        // A correction to the current load keeps the sales already made against it.
        const sameLoad = mine?.slots.crop === r.facts.crop && !allSold
        saveMine(r, sameLoad ? mine?.since ?? 0 : undefined)
        setA(null)
        setTrend(null)
        const next = getMine()
        if (next && !leftOf(next)?.sold) submitted.current = { mine: next, advice: r }
        setMine(next)
        setEditing(!next)
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setBusy(false))
  }

  const f = a?.facts
  const m = (s?: string) => (s ? mandiName(s, lang, a?.names_hi ?? trend?.names_hi ?? {}) : '')
  const best = f?.options?.find((o) => o.market === f.best_mandi)
  const w = f?.msp.window
  const hi = lang === 'hi'
  const centre = f?.action === 'sell_msp' ? f.msp_centre : null
  const netTotal = centre ? centre.net_total : best?.net_total
  const rate = centre ? centre.net_per_qtl : best?.net_per_qtl
  const loadSummary = balance ? (balance.sold > 0 ? c.left(quantity(balance.left), quantity(balance.load)) : quantity(balance.load) + ' ' + c.qtl) : ''
  const place = centre ? centre.centre?.name || (hi ? 'सरकारी क्रय केंद्र' : 'Government purchase centre') : m(best?.market)
  function editLoad() {
    setForm({ crop: mine?.slots.crop || 'paddy', qty: String(balance?.load ?? ''), place: mine?.place ?? '' })
    setError('')
    setEditing(true)
  }

  return (
    <Page wide className="farmer-dashboard">
      <div className="farmer-dashboard-heading">
        <Title sub={mine ? [cropName(mine.slots.crop ?? '', lang), mine.place, loadSummary].filter(Boolean).join(' · ') : c.lead}>{c.h1}</Title>
        {!editing && mine && <button className="action-outline" onClick={editLoad}>{hi ? 'माल का विवरण बदलें' : 'Edit my load'}</button>}
      </div>
      <div className="farmer-dashboard-grid">
      <div className="farmer-dashboard-primary">

      {editing ? (
        <form onSubmit={submit} aria-labelledby="setup-h" className={`farmer-load-form grid gap-4 ${panel}`}>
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
            <button type="submit" disabled={busy || !allCrops().length} className="btn btn-primary px-5">
              {busy ? c.saving : c.save}<Icon name="arrow" turn={90} className="size-4" />
            </button>
            {mine && <button type="button" disabled={busy} className="btn btn-line" onClick={() => { setError(''); setEditing(false) }}>{c.cancel}</button>}
            <p className="cap">{acc ? c.onAccount : cfg?.enabled ? c.onPhone : (hi ? 'इस फ़ोन पर सहेजा जाता है।' : 'Saved on this device.')}</p>
          </div>
        </form>
      ) : null}
      {error && <Note kind="stop" role="alert" className="mt-4">{error}
        {!editing && <button className="btn btn-line btn-sm mt-2" onClick={reload}>{hi ? 'फिर कोशिश करें' : 'Try again'}</button>}</Note>}
      {!editing && allSold && <section className="farmer-decision"><h2>{c.allSold}</h2>
        <button className="btn btn-line mt-3" onClick={editLoad}>{hi ? 'अगला माल चुनें' : 'Set up my next load'}</button></section>}
      {!editing && mine && !a && !error && !allSold && <div className="mt-5"><Loading>{c.saving}</Loading></div>}
      {!editing && a && f && <>
        <section aria-labelledby="today-h" className="farmer-decision">
          <h2 id="today-h" className="decision-date">{hi ? 'बेचने की सलाह' : 'Selling advice'} · {day(f.today, lang, true)}</h2>
          <p lang={a.answer.lang === 'en' ? 'en' : 'hi'} className="mt-1.5 text-[1.375rem] font-extrabold leading-snug">
            {(a.answer.part_texts?.[0] ?? a.answer.text).split(/(?<=[।.])\s/)[0]}
          </p>
          {(netTotal != null || rate != null) && <dl className="load-figures">
            {netTotal != null && <div><dt>{hi ? 'अभी बेचने पर अनुमानित बचत' : 'Estimated take-home if sold now'}</dt>
              <dd>{rupees(netTotal)}</dd>{f.qty_qtl != null && <small>{quantity(f.qty_qtl)} {c.qtl}{place && ' · ' + place}</small>}</div>}
            {rate != null && <div><dt>{hi ? 'प्रति क्विंटल हाथ में' : 'Take-home per quintal'}</dt><dd>{rupees(rate)}</dd></div>}
          </dl>}
          {centre && <p>{c.centreHome(rupees(centre.net_per_qtl), rupees(centre.gain_per_qtl), m(centre.mandi))}</p>}
          <p className="mt-3 flex flex-wrap gap-1.5">
            {f.price_date && <Plate>{lang === 'hi' ? 'भाव' : 'Prices'}: {sourceName(f)}, {day(f.price_date, lang, true)}</Plate>}
            {f.assumed && <Plate assumed>{lang === 'hi' ? 'ख़र्च: अनुमान' : 'Costs: assumed'}</Plate>}
          </p>
          <Link to={answerHref(a)} state={a} className="action-filled mt-4">{c.full.replace(/\s*→$/, '')}<Icon name="arrow" turn={90} className="size-4" /></Link>
        </section>
      </>}
      </div>
      <FarmerDashboardTools mine={mine} advice={!editing ? a : null} remaining={balance?.left} />
      </div>

      <div className="farmer-dashboard-history">
      <div>
      {!editing && a && f && <>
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

      {!editing && mine && <Sales key={`${mine.slots.crop}:${mine.since ?? 0}:${salesAt}`} mine={mine} a={a} c={c} lang={lang} m={m}
                                  onChange={reload} />}
      </div>
      <div>
      {(!editing || past.length > 0) && (
        <section aria-labelledby="past-h" className={`mt-6 ${panel}`}>
          <h2 id="past-h" className="h-sec">{c.past}</h2>
          {past.length === 0 ? <p className="cap mt-1.5">{c.nonePast}</p> : (
            <ul className="mt-2">
              {past.map((p) => (
                <li key={p.id} className="border-t border-lane first:border-t-0">
                  <Link to={answerHref(p)} className="group flex min-h-12 flex-wrap items-center justify-between gap-x-3 py-2 no-underline">
                    <span className="font-bold group-hover:underline">{[cropName(p.crop, lang), p.qty && `${quantity(p.qty)} ${c.qtl}`, p.place].filter(Boolean).join(' · ')}</span>
                    <span className="text-[0.875rem] text-muted">{day(p.at, lang)} · {c.acts[p.action] ?? p.action}{p.best && p.action !== 'sell_msp' ? `: ${m(p.best)}` : ''}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {mine && <button type="button" onClick={() => { forgetMine(); reload(); setForm({ crop: 'paddy', qty: '', place: '' }) }}
                           className="btn btn-line btn-sm mt-4">{lang === 'hi' ? 'सहेजी जानकारी हटाएँ' : 'Remove saved details'}</button>}
        </section>
      )}

      {!editing && mine?.slots.crop && <SchemeCards key={mine.slots.crop} crop={mine.slots.crop} c={c} lang={lang} />}
      </div>
      </div>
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
