import { useEffect, useRef, useState, type ReactNode } from 'react'
import PageState from '../components/PageState'
import MarketStats from '../components/MarketStats'
import { Icon, Page, Plate, Sign, Title } from '../components/ui'
import { copy, signed, signedRs } from '../copy/evidence'
import { copy as how } from '../copy/howitworks'
import { getEvidence, type BacktestStats, type Evidence as Data, type LangTally, type MlCompare } from '../lib/api'
import { cropName, day, mandiName, num, useUi, type UiLang } from '../lib/i18n'

// gains are drawn in reflective white, losses in the road-edge grey; the zero line and the legend's counts carry the
// same split, so the colour is never the only signal
function Histogram({ gains, lang }: { gains: number[]; lang: UiLang }) {
  const c = copy[lang]
  // drawn at the box's own width, so its labels stay a readable 12 px on a phone
  const box = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(640)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // the axis spans the 2nd to 98th percentile; the rare extremes beyond it are counted in the two end bins
  const sorted = [...gains].sort((a, b) => a - b)
  const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]
  const lo = Math.min(0, q(0.02)), hi = Math.max(0, q(0.98))
  const step = [5, 10, 20, 25, 50, 100, 200].find((s) => (hi - lo) / s <= 16) ?? 500
  const start = Math.floor(lo / step) * step
  const end = Math.max(Math.ceil(hi / step) * step, start + step)
  const bins: { from: number; to: number; n: number }[] = []
  for (let x = start; x < end; x += step) bins.push({ from: x, to: x + step, n: 0 })
  for (const g of gains) bins[Math.max(0, Math.min(bins.length - 1, Math.floor((g - start) / step)))].n++
  const below = gains.filter((g) => g < start).length, above = gains.filter((g) => g >= end).length
  const top = Math.max(...bins.map((b) => b.n), 1)
  const mag = 10 ** Math.floor(Math.log10(top))
  const yMax = [1, 2, 5, 10].map((k) => k * mag).find((v) => v >= top) ?? top
  const ticks = [0, yMax / 2, yMax]

  const narrow = W < 480, H = narrow ? 220 : 260, L = 38, R = 4, T = 12, B = 38
  const slot = (W - L - R) / bins.length
  const bw = Math.min(24, slot - 2)
  const y = (n: number) => T + (H - T - B) * (1 - n / yMax)
  const xOf = (v: number) => L + ((v - start) / step) * slot
  const labelEvery = Math.ceil(bins.length / (narrow ? 5 : 8))
  const lostN = gains.filter((g) => g < 0).length
  const range = (b: typeof bins[number], i: number) =>
    i === 0 && below ? `≤ ${signed(b.to)}` : i === bins.length - 1 && above ? `≥ ${signed(b.from)}` : `${signed(b.from)} … ${signed(b.to)}`

  return (
    <figure className="m-0">
      <figcaption className="h-sec">{c.chart}</figcaption>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[0.9375rem]">
        <li className="flex items-center gap-2"><i aria-hidden="true" className="inline-block size-3.5 bg-reflect" />
          {c.gained}: <b className="tabular-nums">{num(gains.length - lostN)}</b> {c.decisions}</li>
        <li className="flex items-center gap-2"><i aria-hidden="true" className="inline-block size-3.5 bg-edge" />
          {c.lost}: <b className="tabular-nums">{num(lostN)}</b> {c.decisions}</li>
      </ul>
      <div ref={box} className="mt-3">
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full" role="img"
           aria-label={`${c.chart}: ${gains.length - lostN} ${c.gained}, ${lostN} ${c.lost}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--color-lane)" strokeWidth={1} />
            <text x={L - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={12} fill="var(--color-muted)">{num(t)}</text>
          </g>
        ))}
        {bins.map((b, i) => {
          const h = (H - T - B) * (b.n / yMax)
          const x = L + i * slot + (slot - bw) / 2
          const label = `${range(b, i)} ₹: ${b.n} ${c.decisions}`
          return (
            <g key={b.from}>
              {b.n > 0 && <rect x={x} y={H - B - h} width={bw} height={h} fill={b.from >= 0 ? 'var(--color-reflect)' : 'var(--color-edge)'} />}
              <rect x={L + i * slot} y={T} width={slot} height={H - T - B} fill="transparent" tabIndex={0} aria-label={label}
                    className="outline-none hover:fill-[rgb(245_244_238/0.06)] focus-visible:fill-[rgb(245_244_238/0.1)] focus-visible:stroke-[var(--color-reflect)] focus-visible:stroke-2">
                <title>{label}</title>
              </rect>
            </g>
          )
        })}
        <line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke="var(--color-edge)" strokeWidth={1.5} />
        <line x1={xOf(0)} x2={xOf(0)} y1={T - 4} y2={H - B + 4} stroke="var(--color-reflect)" strokeWidth={2} />
        {bins.map((b, i) => (i % labelEvery === 0 || b.from === 0) && (
          <text key={b.from} x={L + i * slot} y={H - B + 17} textAnchor="middle" fontSize={12}
                fontWeight={b.from === 0 ? 800 : 400} fill={b.from === 0 ? 'var(--color-reflect)' : 'var(--color-muted)'}>{signed(b.from)}</text>
        ))}
        <text x={W - R} y={H - 3} textAnchor="end" fontSize={12} fill="var(--color-muted)">{c.range}</text>
      </svg>
      </div>
      <details className="group mt-2">
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-bold">
          <Icon name="chevron" className="size-4 transition-transform group-open:rotate-90 motion-reduce:transition-none" />
          {c.table}
        </summary>
        <table className="tbl mt-1 max-w-sm">
          <thead><tr><th scope="col">{c.range}</th><th scope="col" className="num">{c.count}</th></tr></thead>
          <tbody>{bins.map((b, i) => b.n > 0 && (
            <tr key={b.from}><td className="tabular-nums">{range(b, i)}</td><td className="num">{num(b.n)}</td></tr>
          ))}</tbody>
        </table>
      </details>
    </figure>
  )
}

const pct = (x: number | null | undefined) => (x == null ? '—' : `${Math.round(100 * x)}%`)
const outOf = (t: LangTally | undefined) => (t ? `${t.all} / ${t.n}` : '—')
const panel = 'panel p-4 sm:p-5'

/** a titled block of the page; tables and lists sit on the dark panel so the road never runs under small type */
function Block({ id, title, lead, children, className = '' }: { id: string; title: ReactNode; lead?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={`${panel} ${className}`}>
      <h2 id={id} className="h-sec">{title}</h2>
      {lead && <p className="cap mt-1.5 max-w-[70ch] text-[0.875rem]">{lead}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

function Stats({ first, rows, c }: { first: string; rows: [string, BacktestStats][]; c: typeof copy['en'] }) {
  return (
    <div className="overflow-x-auto">
      <table className="tbl">
        <thead><tr>
          <th scope="col">{first}</th>
          <th scope="col" className="num">{c.differed}</th>
          <th scope="col" className="num">{c.winRate}</th>
          <th scope="col" className="num">{c.avg}</th>
        </tr></thead>
        <tbody>{rows.map(([label, s]) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            <td className="num">{num(s.advice_differed)} <span className="text-[0.8125rem] text-muted">/ {num(s.decisions)}</span></td>
            <td className="num">{pct(s.share_differed_and_won)}</td>
            <td className="num font-bold">{s.mean_gain_when_differed == null ? '—' : signed(s.mean_gain_when_differed)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}

const Bullets = ({ items, muted }: { items: ReactNode[]; muted?: boolean }) => (
  <ul className={`flex flex-col gap-2 text-[0.9375rem] leading-relaxed ${muted ? 'text-muted' : ''}`}>
    {items.map((x, i) => (
      <li key={i} className="flex gap-2.5"><span aria-hidden="true" className="mt-[0.7em] h-[3px] w-3 shrink-0 bg-edge" /><span>{x}</span></li>
    ))}
  </ul>
)

/** the offline machine-learning comparison: the same weekly cases, scored by quantile loss and band coverage */
function MlOutlook({ report, lang }: { report: MlCompare; lang: UiLang }) {
  const c = copy[lang].ml
  const { verdict } = report
  const interval = report.intervals.find((row) => row.horizon === verdict.horizon && row.crop === 'all')?.interval
  const locale = lang === 'hi' ? 'hi-IN' : 'en-IN'
  const loss = new Intl.NumberFormat(locale, { maximumFractionDigits: 3 })
  const money = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  const share = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })
  const metric = (value: number | null, f: Intl.NumberFormat) => (value == null ? '—' : f.format(value))
  const bound = (value: number) => (value !== 0 && Math.abs(value) < 0.001 ? value.toExponential(1) : loss.format(value))
  const winners = verdict.lowest_pinball.map((method) => c.names[method]).join(' / ')
  const overall = report.scores.filter((row) => row.crop === 'all')
  const waiting = report.waiting.filter((row) => row.crop === 'all')
  const mlWon = waiting.find((row) => row.method === 'ml')?.share_waits_won
  const oursWon = waiting.find((row) => row.method === 'ours')?.share_waits_won

  return (
    <Block id="ml-h" title={c.title} className="lg:col-span-2">
      {winners && <p className="max-w-[70ch] text-[1.0625rem] font-bold">{c.best(verdict.horizon, winners)}</p>}
      <div className="mt-2 flex max-w-[70ch] flex-col gap-1.5 text-[0.9375rem] leading-relaxed">
        {report.horizons.map((horizon) => {
          const rows = overall.filter((row) => row.horizon === horizon)
          const ml = rows.find((row) => row.method === 'ml')?.coverage
          const ours = rows.find((row) => row.method === 'ours')?.coverage
          if (ml == null || ours == null) return null
          return <p key={horizon}>{c.coverage(horizon, share.format(ml), share.format(report.coverage_target), share.format(ours), ml < report.coverage_target - 0.03)}</p>
        })}
        <p>{c.keepSeasonal}</p>
        <p className="text-muted">{c.scope}</p>
      </div>
      <p className="mt-3 flex flex-wrap gap-1.5">
        <Plate>{report.crops.map((crop) => cropName(crop, lang)).join(', ')} · {day(report.period[0], lang, true)} – {day(report.period[1], lang, true)}</Plate>
      </p>
      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {report.horizons.map((horizon) => (
          <div key={horizon} className="overflow-x-auto">
            <table className="tbl min-w-[30rem]">
              <caption className="pb-1.5 text-left font-bold">{c.horizon(horizon)}</caption>
              <thead><tr>
                {c.headers.map((header, i) => (
                  <th key={header} scope="col" className={i ? 'num' : ''}>
                    {header}{i === 2 && <span className="block font-normal">{c.target(pct(report.coverage_target))}</span>}
                  </th>
                ))}
              </tr></thead>
              <tbody>{overall.filter((row) => row.horizon === horizon).map((row) => (
                <tr key={row.method}>
                  <th scope="row">{c.names[row.method]}</th>
                  <td className="num">{num(row.n)}</td>
                  <td className="num">{metric(row.coverage, share)}</td>
                  <td className={`num ${verdict.lowest_pinball.includes(row.method) && horizon === verdict.horizon ? 'font-bold' : ''}`}>{metric(row.pinball, loss)}</td>
                  <td className="num">{metric(row.p50_error_pct == null ? null : row.p50_error_pct / 100, share)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ))}
      </div>
      <p className="cap mt-2">{c.lossUnits}</p>
      <p className="mt-1.5 max-w-[70ch] text-[0.9375rem]">
        {interval
          ? <>{verdict.ml_beats_ours ? c.mlWins : verdict.ours_beats_ml ? c.oursWins : c.inconclusive} {c.interval(pct(report.interval_level), bound(interval[0]), bound(interval[1]))}</>
          : c.noInterval}
      </p>

      <h3 id="ml-waiting" className="mt-6 font-bold">{c.waiting(report.hold_horizon_days)}</h3>
      <p className="cap mt-1 max-w-[70ch] text-[0.875rem]">
        {c.waitingLead(share.format(report.min_hold_win_share))}
        {mlWon != null && oursWon != null && <>
          {' '}{c.waitsPaid(share.format(mlWon), share.format(oursWon))}
          {mlWon < report.min_hold_win_share && oursWon < report.min_hold_win_share && <> {c.overconfident}</>}
        </>}
      </p>
      <div className="mt-2 overflow-x-auto">
        <table aria-labelledby="ml-waiting" className="tbl min-w-[36rem]">
          <thead><tr>
            {c.waitHeaders.map((header, i) => <th key={header} scope="col" className={i ? 'num' : ''}>{header}</th>)}
          </tr></thead>
          <tbody>{waiting.map((row) => (
            <tr key={row.method}>
              <th scope="row">{c.names[row.method]}</th>
              <td className="num">{num(row.n)}</td>
              <td className="num">{num(row.waits)}</td>
              <td className="num">{metric(row.mean_gain_rs_per_qtl, money)}</td>
              <td className="num">{metric(row.mean_gain_when_waited, money)}</td>
              <td className="num">{metric(row.share_waits_won, share)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="mt-3 flex flex-wrap gap-1.5"><Plate>{c.source(report.data)}</Plate><Plate assumed>{lang === 'hi' ? 'ख़र्च: अनुमान' : 'Costs: assumed'}</Plate></p>
      <details className="group mt-2">
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-bold">
          <Icon name="chevron" className="size-4 transition-transform group-open:rotate-90 motion-reduce:transition-none" />
          {c.method}
        </summary>
        <Bullets muted items={[
          ...Object.values(report.methods).map((description) => description[lang]),
          c.paired(report.retrain.months),
          c.limits,
        ]} />
      </details>
    </Block>
  )
}

export default function Evidence() {
  const { lang } = useUi()
  const c = copy[lang], h = how[lang]
  const [d, setD] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let live = true
    getEvidence().then((data) => { if (live) setD(data) }).catch(() => { if (live) setError(c.missing) })
    return () => { live = false }
  }, [attempt, c.missing])

  if (error) return <PageState kind="error" title={c.missing} retry={() => { setError(''); setAttempt(attempt + 1) }} />
  if (!d) return <PageState kind="loading" title={c.loading} />
  if (!d.summary) return <PageState kind="empty" title={c.missing} />

  const s = d.summary.overall
  const paid = (s.mean_gain_when_differed ?? 0) > 0 && (s.share_differed_and_won ?? 0) > 0.5
  const typical = s.median_gain_when_differed ?? s.mean_gain_when_differed ?? 0
  const qtl = lang === 'hi' ? 'क्विंटल' : 'quintals'
  const assumed = lang === 'hi' ? 'अनुमान' : 'assumed'
  const ts = d.transport_stress, le = d.language_eval, fe = d.followup_eval

  return (
    <Page wide>
      <Title sub={c.lead}>{c.h1}</Title>
      <MarketStats readings={[
        { label: lang === 'hi' ? 'पुराने आँकड़ों पर जाँचे फ़ैसले' : 'Historical decisions tested', value: num(s.decisions), tone: "info" },
        { label: lang === 'hi' ? 'नज़दीकी मंडी से अलग सलाह' : 'Decisions that changed the sale', value: num(s.advice_differed) },
        { label: lang === 'hi' ? 'बदली हुई सलाह में फ़ायदा' : 'Changed decisions that paid more', tone: "primary", value: s.share_differed_and_won == null ? '—' : Math.round(s.share_differed_and_won * 100) + '%', note: lang === 'hi' ? 'पुराने भावों पर अनुमान' : 'Based on historical prices' },
      ]} />


      <Sign tone={paid ? 'green' : 'quiet'} aria-labelledby="ev-h" className="max-w-[56rem]">
        <h2 id="ev-h" className="sr-only">{c.h1}</h2>
        {paid && (
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-[2.75rem] font-extrabold leading-none tracking-[-0.02em] tabular-nums sm:text-[3.5rem]">{signedRs(typical)}</span>
            <span className="text-[1.125rem] font-bold">{lang === 'hi' ? 'प्रति क्विंटल, आम तौर पर' : 'a quintal, in the typical case'}</span>
          </p>
        )}
        <p className="mt-3 max-w-[62ch] text-[1.1875rem] leading-snug [&_b]:font-extrabold">{paid ? c.won(s) : c.notYet(s)}</p>
        <p className="mt-4 flex flex-wrap gap-1.5">
          <Plate>{Object.keys(d.summary.by_crop).map((k) => cropName(k, lang)).join(', ')} · {Object.keys(d.summary.by_district).join(', ')}</Plate>
          <Plate>{day(d.period[0], lang, true)} – {day(d.period[1], lang, true)} · {num(d.load.qty_qtl)} {qtl}</Plate>
          <Plate>Data: CEDA Agri Market Data, Ashoka University · data.gov.in</Plate>
          <Plate assumed>{lang === 'hi' ? 'ढुलाई ख़र्च: अनुमान' : 'Transport cost: assumed'}</Plate>
        </p>
      </Sign>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {d.all_gains_when_differed?.length
          ? <section aria-label={c.chart} className={`${panel} self-start`}><Histogram gains={d.all_gains_when_differed} lang={lang} /></section>
          : null}
        <div className="flex flex-col gap-6">
          {d.summary.by_era && <Block id="era-h" title={c.byEra}><Stats c={c} first={c.period} rows={Object.entries(d.summary.by_era)} /></Block>}
          <Block id="act-h" title={c.byAction}>
            <Stats c={c} first={c.kind} rows={Object.entries(d.summary.by_action).filter(([a]) => a !== 'sell_here').map(([a, v]) => [c.action[a] ?? a, v])} />
          </Block>
        </div>
      </div>

      <Block id="place-h" title={c.byPlace} className="mt-6">
        <Stats c={c} first={c.place} rows={[
          ...Object.entries(d.summary.by_crop).map(([k, v]) => [cropName(k, lang), v] as [string, BacktestStats]),
          ...Object.entries(d.summary.by_district),
        ]} />
      </Block>

      {d.more_crops?.summary && (() => {
        const m = d.more_crops
        const names = m.crops.map((k) => cropName(k, lang)).join(', ')
        return (
          <Block id="more-h" title={c.more(names, day(m.period[0], lang, true), day(m.period[1], lang, true))} lead={c.moreLead} className="mt-6">
            <Stats c={c} first={lang === 'hi' ? 'फ़सल' : 'Crop'} rows={[
              ...Object.entries(m.summary!.by_crop).map(([k, v]) => [cropName(k, lang), v] as [string, BacktestStats]),
              [c.all, m.summary!.overall],
            ]} />
            {m.skipped_typos > 0 && <p className="cap mt-3 max-w-[70ch]">{c.moreTypos(m.skipped_typos)}</p>}
          </Block>
        )
      })()}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {ts && (() => {
          const worst = ts.results[ts.results.length - 1]
          const rows: [string, BacktestStats][] = [[c.assumedCost, s], ...ts.results.map((r) => [c.times(r.transport_cost_x), r] as [string, BacktestStats])]
          return (
            <Block id="stress-h" title={c.stress} lead={c.stressLead(ts.assumed_vehicle.base_trip_rs, ts.assumed_vehicle.per_km_rs)} className="lg:col-span-2">
              <div className="overflow-x-auto">
                <table className="tbl">
                  <thead><tr>
                    <th scope="col">{c.cost}</th><th scope="col" className="num">{c.winRate}</th>
                    <th scope="col" className="num">{c.typical}</th><th scope="col" className="num">{c.overall}</th>
                  </tr></thead>
                  <tbody>{rows.map(([label, r], i) => (
                    <tr key={label}>
                      <th scope="row">{label}{i === 0 && <Plate assumed className="ml-2">{assumed}</Plate>}</th>
                      <td className="num">{pct(r.share_differed_and_won)}</td>
                      <td className="num font-bold">{r.median_gain_when_differed == null ? '—' : signed(r.median_gain_when_differed)}</td>
                      <td className="num">{r.mean_gain_per_qtl == null ? '—' : signed(r.mean_gain_per_qtl)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              <p className="mt-3 max-w-[70ch] font-semibold">{c.stressSays(worst.transport_cost_x, Math.round(100 * (worst.share_differed_and_won ?? 0)), worst.median_gain_when_differed ?? 0)}</p>
            </Block>
          )
        })()}

        {d.ml_compare && <MlOutlook report={d.ml_compare} lang={lang} />}

        {le && (() => {
          const langs = ['hi', 'awadhi', 'bhojpuri'].filter((l) => le.by_language[l])
          const first = le.first_run?.by_language
          const fellBack = langs.reduce((n, l) => n + (le.by_language[l].llm_fell_back ?? 0), 0)
          return (
            <Block id="lang-h" title={c.understood} lead={c.understoodLead(le.by_language[langs[0]]?.rules.n ?? 0)}>
              <table className="tbl">
                <thead><tr><th scope="col">{c.language}</th><th scope="col" className="num">{c.withAi}</th><th scope="col" className="num">{c.rulesOnly}</th></tr></thead>
                <tbody>{langs.map((l) => (
                  <tr key={l}>
                    <th scope="row">{c.langNames[l]}</th>
                    <td className="num font-bold">{outOf(le.by_language[l].llm)}</td>
                    <td className="num">{outOf(le.by_language[l].rules)}</td>
                  </tr>
                ))}</tbody>
              </table>
              <div className="mt-3"><Bullets muted items={[
                first && c.firstRun(langs.map((l) => first[l]?.llm?.all ?? '—').join(', '), langs.map((l) => first[l]?.rules.all ?? '—').join(', ')),
                fellBack > 0 && c.fellBack(fellBack),
                c.notSpeech,
              ].filter(Boolean)} /></div>
            </Block>
          )
        })()}

        {fe && (() => {
          const langs = ['hi', 'awadhi', 'bhojpuri', 'en'].filter((l) => fe.by_language[l])
          const first = fe.first_run?.by_language
          const fellBack = langs.reduce((n, l) => n + (fe.by_language[l].llm_fell_back ?? 0), 0)
          const of = (k: number | undefined, n: number) => (k == null ? '—' : `${k} / ${n}`)
          return (
            <Block id="fu-h" title={c.followups} lead={c.followupsLead(fe.by_language[langs[0]]?.n ?? 0)}>
              <table className="tbl">
                <thead><tr><th scope="col">{c.language}</th><th scope="col" className="num">{c.withAi}</th><th scope="col" className="num">{c.rulesOnly}</th></tr></thead>
                <tbody>{langs.map((l) => (
                  <tr key={l}>
                    <th scope="row">{c.langNames[l]}</th>
                    <td className="num font-bold">{of(fe.by_language[l].llm, fe.by_language[l].n)}</td>
                    <td className="num">{of(fe.by_language[l].rules, fe.by_language[l].n)}</td>
                  </tr>
                ))}</tbody>
              </table>
              <div className="mt-3"><Bullets muted items={[
                first ? c.fuFirstRun(langs.map((l) => first[l]?.llm ?? '—').join(', '), langs.map((l) => first[l]?.rules ?? '—').join(', ')) : c.fuHeldOut,
                fellBack > 0 && c.fellBack(fellBack),
                c.notSpeech,
              ].filter(Boolean)} /></div>
            </Block>
          )
        })()}
      </div>

      <Block id="recent-h" title={c.recent} className="mt-6">
        <div className="overflow-x-auto">
          <table className="tbl min-w-[38rem]">
            <thead><tr>
              {[c.date, c.kind, c.sold, c.nearest].map((x) => <th key={x} scope="col">{x}</th>)}
              <th scope="col" className="num">{c.gain}</th>
            </tr></thead>
            <tbody>{d.decisions.slice(-15).reverse().map((r) => (
              <tr key={`${r.date}-${r.district}-${r.crop}`}>
                <td>{day(r.date, lang, true)} <span className="block text-[0.8125rem] text-muted">{cropName(r.crop, lang)} · {r.district}</span></td>
                <td>{r.action === 'sell_here' ? (lang === 'hi' ? 'पास की मंडी' : 'Nearest') : c.action[r.action] ?? r.action}</td>
                <td>{mandiName(r.sold_at, 'en', {})} <span className="block text-[0.8125rem] text-muted">{day(r.sold_on, lang)}</span></td>
                <td className="text-muted">{mandiName(r.nearest, 'en', {})}</td>
                <td className={`num font-bold ${r.gain_per_qtl < 0 ? 'text-muted' : ''}`}>{signed(r.gain_per_qtl)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Block>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Block id="method-h" title={c.method}>
          <Bullets muted items={[
            `${lang === 'hi' ? 'तुलना' : 'Baseline'}: ${d.baseline}.`,
            `${d.data}.`,
            <>{d.assumptions} <Plate assumed>{assumed}</Plate></>,
            lang === 'hi' ? `हर ${d.step_days} दिन पर एक फ़ैसला, ${d.load.qty_qtl} क्विंटल, ट्रैक्टर-ट्रॉली।`
              : `One decision every ${d.step_days} days per crop and district, ${d.load.qty_qtl} quintals by tractor-trolley.`,
          ]} />
        </Block>
        <Block id="cav-h" title={c.caveats}><Bullets muted items={d.caveats} /></Block>
        <Block id="safe-h" title={h.safe}><Bullets items={h.safeguards} /></Block>
        <Block id="diff-h" title={h.diff}><Bullets items={h.different} /></Block>
      </div>

      <Block id="prod-h" title={h.prod} lead={h.prodLead} className="mt-6">
        <div className="overflow-x-auto">
          <table className="tbl min-w-[40rem]">
            <thead><tr><th scope="col">{h.part}</th><th scope="col">{h.today}</th><th scope="col">{h.state}</th></tr></thead>
            <tbody>{h.rows.map(([part, today, state]) => (
              <tr key={part}><th scope="row">{part}</th><td className="text-muted">{today}</td><td>{state}</td></tr>
            ))}</tbody>
          </table>
        </div>
        <div className="mt-4"><Bullets muted items={[h.rules, h.cost]} /></div>
      </Block>

      <footer className="mt-12 flex flex-wrap gap-1.5 border-t border-lane pt-4">
        <Plate>Data: CEDA Agri Market Data, Ashoka University</Plate>
        <Plate>{lang === 'hi' ? 'भाव' : 'Prices'}: data.gov.in (Agmarknet)</Plate>
        <Plate>{lang === 'hi' ? 'तैयार' : 'Generated'} {day(d.generated_at.slice(0, 10), lang, true)}</Plate>
      </footer>
    </Page>
  )
}
