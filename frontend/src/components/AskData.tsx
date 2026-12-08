// Ask the dashboard in your own words. The LLM (or keyword rules) only picks which list and how many days; the rows
// are the dashboard's own data, filtered by code, so every figure here is one the tables below would show.
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { askDashboard, type DashAnswer, type DashRow } from '../lib/api'
import { saveCsv, type Cell } from '../lib/csv'
import { cropName, day, mandiName, num, useUi } from '../lib/i18n'
import { useDictation } from '../lib/speech'

type Kind = NonNullable<DashAnswer['understood']['kind']>
type Col = [label: string, value: (r: DashRow) => Cell, align?: 'right']

const copy = {
  en: {
    h: 'Ask the data', label: 'Your question', ask: 'Ask', asking: 'Looking…', speak: 'Speak', listening: 'Listening…',
    examples: ['Where did paddy sell below MSP in Sitapur in the last 10 days?', 'Which potato prices look wrong this week?',
               'How many mandis reported each day this week?'],
    kinds: { below_msp: 'Sales below MSP', low: 'Prices well below nearby mandis', check: 'Prices to check',
             prices: 'Latest price at each mandi', reporting: 'Mandis reporting each day' } as Record<Kind, string>,
    days: (n: number) => (n === 1 ? 'today' : `last ${n} days`), allCrops: 'all crops',
    understood: 'Understood as', by: (b: string) => (b === 'rules' ? 'picked by keyword rules' : `picked by AI (${b})`),
    honest: 'AI only chose the list and the period. The rows are the dashboard’s own data.',
    none: 'Nothing matches in this period.', notData: 'The mandi data can’t answer that. Try one of the examples.',
    allUp: 'Reporting is counted for all of Uttar Pradesh.', csv: 'Download CSV', rows: (n: number) => (n === 1 ? '1 row' : `${num(n)} rows`),
    mandi: 'Mandi', district: 'District', date: 'Date', variety: 'Variety', price: '₹/qtl', short: 'Below MSP',
    nearby: 'Nearby median', lowBy: 'Below nearby', ratio: '× usual', mandis: 'Mandis', notCollected: 'not collected', evening: 'due this evening',
  },
  hi: {
    h: 'आँकड़ों से पूछें', label: 'आपका सवाल', ask: 'पूछें', asking: 'देख रहे हैं…', speak: 'बोलें', listening: 'सुन रहे हैं…',
    examples: ['सीतापुर में पिछले 10 दिन धान MSP से नीचे कहाँ बिका?', 'इस हफ़्ते आलू के कौन से भाव ग़लत लगते हैं?',
               'इस हफ़्ते हर दिन कितनी मंडियों ने भाव भेजे?'],
    kinds: { below_msp: 'MSP से नीचे बिक्री', low: 'आसपास की मंडियों से बहुत कम भाव', check: 'जाँचने लायक भाव',
             prices: 'हर मंडी का ताज़ा भाव', reporting: 'हर दिन भाव भेजने वाली मंडियाँ' } as Record<Kind, string>,
    days: (n: number) => (n === 1 ? 'आज' : `पिछले ${n} दिन`), allCrops: 'सभी फ़सलें',
    understood: 'समझा गया', by: (b: string) => (b === 'rules' ? 'तय शब्दों से चुना' : `AI (${b}) ने चुना`),
    honest: 'AI ने सिर्फ़ सूची और अवधि चुनी। पंक्तियाँ डैशबोर्ड के अपने आँकड़े हैं।',
    none: 'इस अवधि में कुछ नहीं मिला।', notData: 'मंडी के आँकड़ों से इसका जवाब नहीं मिलता। कोई उदाहरण आज़माएँ।',
    allUp: 'भाव भेजने की गिनती पूरे उत्तर प्रदेश की है।', csv: 'CSV डाउनलोड', rows: (n: number) => (n === 1 ? '1 पंक्ति' : `${num(n)} पंक्तियाँ`),
    mandi: 'मंडी', district: 'ज़िला', date: 'तारीख़', variety: 'क़िस्म', price: '₹/क्विंटल', short: 'MSP से कम',
    nearby: 'आसपास का मध्य भाव', lowBy: 'आसपास से कम', ratio: '× सामान्य', mandis: 'मंडियाँ', notCollected: 'नहीं आया', evening: 'आज शाम आएँगे',
  },
}

export default function AskData() {
  const { lang } = useUi()
  const c = copy[lang]
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [a, setA] = useState<DashAnswer | null>(null)
  const [error, setError] = useState('')
  const mic = useDictation(setText)

  const ask = (q: string) => {
    if (q.trim().length < 2 || busy) return
    setBusy(true)
    setError('')
    askDashboard(q.trim()).then(setA).catch((e: Error) => setError(e.message)).finally(() => setBusy(false))
  }
  const submit = (e: FormEvent) => { e.preventDefault(); ask(text) }

  const q = a?.understood
  const m = (x?: string) => (x ? mandiName(x, lang, a?.names_hi ?? {}) : '')
  const rs = (n?: number) => (n == null ? '' : Math.round(n))
  const mandiCols: Col[] = [[c.mandi, (r) => m(r.market)], [c.district, (r) => r.district ?? ''],
                            [c.date, (r) => day(r.date, lang)]]
  const cols: Record<Kind, Col[]> = {
    below_msp: [...mandiCols, [c.variety, (r) => r.variety ?? ''], [c.price, (r) => rs(r.modal_price), 'right'],
                ['MSP', (r) => rs(r.msp), 'right'], [c.short, (r) => rs(r.gap), 'right']],
    low: [...mandiCols, [c.variety, (r) => r.variety ?? ''], [c.price, (r) => rs(r.modal_price), 'right'],
          [c.nearby, (r) => rs(r.nearby_median), 'right'], [c.lowBy, (r) => rs(r.gap), 'right']],
    check: [...mandiCols, [c.variety, (r) => r.variety ?? ''], [c.price, (r) => rs(r.modal_price), 'right'],
            [c.nearby, (r) => rs(r.nearby_median), 'right'], [c.ratio, (r) => r.ratio ?? '', 'right']],
    prices: [...mandiCols, [c.price, (r) => rs(r.price), 'right']],
    reporting: [[c.date, (r) => day(r.date, lang)], [c.mandis, (r) => (r.collected ? r.mandis ?? 0 : r.date === a?.today ? c.evening : c.notCollected), 'right']],
  }
  const shown = q?.kind ? cols[q.kind] : []
  const crop = q?.crop ? cropName(q.crop, lang) : c.allCrops
  const title = q?.kind ? [c.kinds[q.kind], crop, q.district, c.days(q.days)].filter(Boolean).join(' · ') : ''

  return (
    <section aria-labelledby="askdata-h" className="mt-5 border-t-2 border-ink pt-3">
      <h2 id="askdata-h" className="text-[0.95rem] font-bold">{c.h}</h2>
      <form onSubmit={submit} className="mt-2 flex flex-wrap gap-2">
        <label className="min-w-0 grow basis-full sm:basis-64">
          <span className="sr-only">{c.label}</span>
          <input value={text} onChange={(e) => setText(e.target.value)} lang={lang} maxLength={300} placeholder={c.examples[0]}
                 className="min-h-12 w-full border-[1.5px] border-ink bg-paper px-3 text-[1.05rem] placeholder:text-muted" />
        </label>
        {mic.supported && (
          <button type="button" onClick={() => mic.toggle(text.trim())} aria-pressed={mic.state === 'listening'}
                  className={`min-h-12 shrink-0 border-[1.5px] border-ink px-4 font-semibold ${mic.state === 'listening' ? 'bg-ink text-white' : 'hover:bg-paper-dim'}`}>
            {mic.state === 'listening' ? c.listening : c.speak}
          </button>
        )}
        <button type="submit" disabled={busy} className="min-h-12 shrink-0 bg-panchang px-5 font-bold text-white hover:bg-panchang-deep disabled:cursor-wait disabled:opacity-60">
          {busy ? c.asking : c.ask}
        </button>
      </form>
      <div className="mt-2 flex flex-wrap gap-2">
        {c.examples.map((x) => (
          <button key={x} type="button" onClick={() => { setText(x); ask(x) }} disabled={busy} lang={lang}
                  className="min-h-10 border border-rule px-3 text-left text-sm hover:border-ink hover:bg-paper-dim">{x}</button>
        ))}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-panchang">{error}</p>}
      <div aria-live="polite">
        {a && q && !q.kind && <p className="mt-3 text-sm">{c.notData}</p>}
        {a && q?.kind && (
          <div className="mt-3">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <p className="text-sm"><span className="text-muted">{c.understood}: </span><b>{title}</b>
                <span className="text-muted"> · {c.rows(a.total)} · {c.by(q.by)}</span></p>
              {a.rows.length > 0 && (
                <button type="button" onClick={() => saveCsv(`mandi-salah-ask-${q.kind}-${a.today}.csv`,
                                                             [shown.map(([h]) => h), ...a.rows.map((r) => shown.map(([, v]) => v(r)))])}
                        className="min-h-10 border-[1.5px] border-ink px-3 text-sm font-semibold hover:bg-paper-dim">{c.csv}</button>
              )}
            </div>
            {q.kind === 'reporting' && q.district && <p className="text-xs text-muted">{c.allUp}</p>}
            {a.rows.length === 0 ? <p className="mt-2 text-sm text-muted">{c.none}</p> : (
              <div className="mt-2 max-h-96 overflow-auto border-y border-rule">
                <table className="w-full border-collapse text-[0.95rem]">
                  <thead className="sticky top-0 bg-paper"><tr className="border-b-2 border-ink">
                    {shown.map(([h, , al]) => <th key={h} scope="col" className={`py-1.5 pr-2 text-xs font-bold text-muted ${al ? 'text-right' : 'text-left'}`}>{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {a.rows.map((r, i) => (
                      <tr key={i} className="border-b border-rule">
                        {shown.map(([h, v, al], j) => (
                          <td key={h} className={`py-1.5 pr-2 whitespace-nowrap ${al ? 'text-right tabular-nums' : ''} ${j === 0 ? 'font-semibold' : ''}`}>
                            {j === 0 && r.market && q.crop
                              ? <Link to={`/mandi/${encodeURIComponent(r.market)}?crop=${q.crop}`} className="underline decoration-rule underline-offset-4 hover:decoration-ink">{v(r)}</Link>
                              : v(r)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-1.5 text-xs text-muted">{c.honest}</p>
          </div>
        )}
      </div>
    </section>
  )
}
