// Ask the dashboard in your own words. The LLM (or keyword rules) only picks which list and how many days; the rows
// are the dashboard's own data, filtered by code, so every figure here is one the tables below would show.
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { copy } from '../copy/askdata'
import { askDashboard, type DashAnswer, type DashRow } from '../lib/api'
import { saveCsv, type Cell } from '../lib/csv'
import { cropName, day, mandiName, useUi } from '../lib/i18n'
import { useDictation } from '../lib/speech'
import { MicButton } from './FollowUp'
import { Note } from './ui'

type Kind = NonNullable<DashAnswer['understood']['kind']>
type Col = [label: string, value: (r: DashRow) => Cell, align?: 'right']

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
  const mandiCols: Col[] = [[c.mandi, (r) => m(r.market)], [c.district, (r) => r.district ?? ''], [c.date, (r) => day(r.date, lang)]]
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
    <section aria-labelledby="askdata-h" className="rounded-[10px] border-[1.5px] border-lane bg-asphalt-2/95 p-4">
      <h2 id="askdata-h" className="h-sec">{c.h}</h2>
      <form onSubmit={submit} aria-busy={busy} className="mt-2.5 flex flex-wrap gap-2">
        <label className="min-w-0 grow basis-full sm:basis-64">
          <span className="sr-only">{c.label}</span>
          <input value={text} onChange={(e) => setText(e.target.value)} lang={lang} maxLength={300} placeholder={c.examples[0]}
                 className="field text-[1.0625rem]" />
        </label>
        <MicButton mic={mic} text={text} label={c.speak} listening={c.listening} />
        <button type="submit" disabled={busy} className="btn btn-white shrink-0 px-5">{busy ? c.asking : c.ask}</button>
      </form>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {c.examples.map((x) => (
          <button key={x} type="button" onClick={() => { setText(x); ask(x) }} disabled={busy} lang={lang}
                  className="btn btn-line btn-sm text-left font-semibold">{x}</button>
        ))}
      </div>
      {error && <Note kind="stop" role="alert" className="mt-2.5">{error}</Note>}
      <div aria-live="polite">
        {a && q && !q.kind && <p className="mt-3 text-sm">{c.notData}</p>}
        {a && q?.kind && (
          <div className="mt-3.5">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
              <p className="text-sm"><span className="text-muted">{c.understood}: </span><b>{title}</b>
                <span className="text-muted"> · {c.rows(a.total)} · {c.by(q.by)}</span></p>
              {a.rows.length > 0 && (
                <button type="button" onClick={() => saveCsv(`mandi-salah-ask-${q.kind}-${a.today}.csv`,
                                                             [shown.map(([h]) => h), ...a.rows.map((r) => shown.map(([, v]) => v(r)))])}
                        className="btn btn-line btn-sm">{c.csv}</button>
              )}
            </div>
            {q.kind === 'reporting' && q.district && <p className="cap">{c.allUp}</p>}
            {a.rows.length === 0 ? <p className="cap mt-2">{c.none}</p> : (
              <div className="mt-2 max-h-96 overflow-auto rounded-[6px] border border-lane">
                <table className="tbl">
                  <thead className="sticky top-0 bg-asphalt-2"><tr>
                    {shown.map(([h, , al]) => <th key={h} scope="col" className={`!pl-2.5 ${al ? 'num' : ''}`}>{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {a.rows.map((r, i) => (
                      <tr key={i}>
                        {shown.map(([h, v, al], j) => (
                          <td key={h} className={`!pl-2.5 whitespace-nowrap ${al ? 'num' : ''} ${j === 0 ? 'font-bold' : ''}`}>
                            {j === 0 && r.market && q.crop
                              ? <Link to={`/mandi/${encodeURIComponent(r.market)}?crop=${q.crop}`} className="link">{v(r)}</Link>
                              : v(r)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="cap mt-1.5">{c.honest}</p>
          </div>
        )}
      </div>
    </section>
  )
}
