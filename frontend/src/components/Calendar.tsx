import { useId, useState } from 'react'
import type { Calendar as Cal } from '../lib/api'
import { day, monthName, num, rupees, useUi } from '../lib/i18n'

const iso = (d: Date) => d.toISOString().slice(0, 10)
const addDays = (s: string, n: number) => {
  const d = new Date(`${s}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return iso(d)
}

/** The 14-day outlook as a panchang page: three weeks, Monday first, Sundays in red, the sell window filled. */
export default function Calendar({ cal, today, mandi }: { cal: Cal; today: string; mandi: string }) {
  const { lang, t } = useUi()
  const hi = lang === 'hi'
  const titleId = useId()
  const subtitleId = useId()
  const [view, setView] = useState<'list' | 'calendar'>(() =>
    window.matchMedia('(max-width: 640px)').matches ? 'list' : 'calendar')
  const [showAll, setShowAll] = useState(false)
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7 // Monday = 0
  const start = addDays(today, -weekday)
  const ahead = new Map(cal.days.map((d) => [d.date, d]))
  const past = new Map(cal.recent.map((r) => [r.date, r.price]))
  const sell = new Set(cal.sell_window)
  const last = cal.days[cal.days.length - 1]
  // a panchang page is headed by its month: name both when the three weeks cross a month turn
  const end = addDays(start, 20)
  const [m1, m2] = [Number(start.slice(5, 7)), Number(end.slice(5, 7))]
  const month = m1 === m2 ? `${monthName(m1, lang)} ${end.slice(0, 4)}`
    : `${monthName(m1, lang, true)}–${monthName(m2, lang, true)} ${end.slice(0, 4)}`

  const cells = Array.from({ length: 21 }, (_, i) => {
    const date = addDays(start, i)
    const dd = Number(date.slice(8))
    const sunday = i % 7 === 6
    if (date < today) {
      const p = past.get(date)
      return { date, dd, sunday, kind: 'past' as const, price: p,
        label: `${day(date, lang)}: ${p ? `${t.actual} ${rupees(p)}` : '—'}` }
    }
    if (date === today) {
      const price = past.get(date) ?? (cal.anchor_date === date ? cal.anchor_price : undefined)
      return { date, dd, sunday, kind: 'today' as const, price,
        label: `${t.today}, ${day(date, lang)}: ${price == null ? '—' : rupees(price)}` }
    }
    const a = ahead.get(date)
    return a
      ? { date, dd, sunday, kind: 'ahead' as const, price: a.p50,
          label: `${day(date, lang)}: ${t.likely} ${rupees(a.p50)} (${num(a.p10)}–${num(a.p90)})` }
      : { date, dd, sunday, kind: 'out' as const, price: undefined, label: day(date, lang) }
  })

  return (
    <section aria-labelledby={titleId} className="forecast-calendar">
      <h2 id={titleId}>{t.nextDays(cal.days.length, mandi)}</h2>
      <dl className="forecast-summary">
        <div>
          <dt>{hi ? 'आख़िरी दर्ज भाव' : 'Last reported price'}</dt>
          <dd><strong>{rupees(cal.anchor_price)}</strong> {hi ? '/ क्विंटल' : '/ quintal'}</dd>
          <dd><time dateTime={cal.anchor_date}>{day(cal.anchor_date, lang, true)}</time></dd>
        </div>
        <div className="forecast-window">
          <dt>{hi ? 'बेचने के सुझाए दिन' : 'Suggested selling dates'}</dt>
          <dd>{cal.sell_window.length > 1
            ? day(cal.sell_window[0], lang, true) + ' – ' + day(cal.sell_window[cal.sell_window.length - 1], lang, true)
            : cal.sell_window.length === 1 ? day(cal.sell_window[0], lang, true)
            : (hi ? 'इस कैलेंडर में कोई तारीख़ नहीं' : 'No dates in this outlook')}</dd>
        </div>
      </dl>
      <div className="forecast-switch" role="group" aria-label={hi ? 'पूर्वानुमान देखने का तरीका' : 'Forecast display'}>
        <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>{hi ? 'दिनवार सूची' : 'Daily list'}</button>
        <button type="button" aria-pressed={view === 'calendar'} onClick={() => setView('calendar')}>{hi ? 'कैलेंडर' : 'Calendar'}</button>
      </div>
      {view === 'list' ? <>
        <p className="forecast-explanation">{hi ? 'अनुमानित भाव और उसकी सीमा · रुपये प्रति क्विंटल' : 'Estimated prices and ranges · rupees per quintal'}</p>
        {cal.days.length > 0 ? <ol className="forecast-days">
          {(showAll ? cal.days : cal.days.slice(0, 7)).map((entry) => (
            <li key={entry.date} data-sell={sell.has(entry.date)}>
              <div><time dateTime={entry.date}>{day(entry.date, lang)}</time>
                {sell.has(entry.date) && <span className="sell-date-label">{hi ? 'बेचने का सुझाया दिन' : 'Suggested selling day'}</span>}
              </div>
              <div><strong>{rupees(entry.p50)}</strong><span>{rupees(entry.p10)}–{rupees(entry.p90)}</span></div>
            </li>
          ))}
        </ol> : <p>{hi ? 'दिनवार अनुमान उपलब्ध नहीं है।' : 'No daily forecast is available.'}</p>}
        {cal.days.length > 7 && <button className="action-outline mt-3" type="button" onClick={() => setShowAll(!showAll)}>
          {showAll ? (hi ? 'पहले 7 दिन देखें' : 'Show first 7 days') : (hi ? `सभी ${cal.days.length} दिन देखें` : `Show all ${cal.days.length} days`)}
        </button>}
      </> : <>
      <p id={subtitleId} className="forecast-explanation">{month} · {t.likely}</p>
      <table aria-labelledby={subtitleId} className="w-full table-fixed border-collapse border-l border-rule">
        <thead>
          <tr>
            {t.weekdays.map((w, i) => (
              <th key={w} scope="col"
                  className={`border-r border-b border-r-rule border-b-ink py-1 text-xs font-bold ${i === 6 ? 'text-panchang' : ''}`}>
                {w}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[0, 1, 2].map((row) => (
            <tr key={row}>
              {cells.slice(row * 7, row * 7 + 7).map((c) => {
                const inWindow = sell.has(c.date)
                const bg = inWindow ? 'bg-panchang text-white' : c.kind === 'past' ? 'bg-paper-dim' : ''
                // Sundays stay panchang red outside the sell window; past and beyond-outlook weekdays are muted
                // (having no price under them is what marks the days past the outlook)
                const numeral = inWindow ? 'text-white' : c.sunday ? 'text-panchang'
                  : c.kind === 'out' || c.kind === 'past' ? 'text-muted' : 'text-ink'
                return (
                  <td key={c.date}
                      className={`relative h-14 border-r border-b border-rule p-1 align-top sm:h-16 lg:h-[4.5rem] ${bg} ${
                        c.kind === 'today' ? 'outline-[2.5px] outline-ink -outline-offset-[2.5px]' : ''}`}>
                    <span className="sr-only">{c.label}{inWindow ? ` · ${t.sellWindow}` : ''}</span>
                    <span aria-hidden="true" className={`block font-display text-[1.35rem] leading-none sm:text-2xl lg:text-[1.75rem] ${numeral}`}>
                      {c.dd}
                      {c.dd === 1 && ( // the month turn, so "1" can't be mistaken for the month just left
                        <span className="ml-1 align-top font-sans text-[0.65rem] font-bold tracking-wide">{monthName(Number(c.date.slice(5, 7)), lang, true)}</span>
                      )}
                    </span>
                    {c.price !== undefined && (
                      <span aria-hidden="true"
                            className={`absolute bottom-1 left-1 text-[0.8125rem] font-semibold leading-none sm:text-sm lg:text-[0.95rem] ${
                              inWindow ? 'text-white' : c.kind === 'ahead' ? 'text-ink' : 'text-muted'}`}>
                        {num(c.price)}
                      </span>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 pt-2 text-xs text-muted">
        <li className="flex items-center gap-1.5"><i aria-hidden="true" className="inline-block size-2.5 bg-panchang" />{t.sellWindow}</li>
        <li className="flex items-center gap-1.5"><i aria-hidden="true" className="inline-block size-2.5 outline-2 outline-ink -outline-offset-2" />{t.today}</li>
        <li className="flex items-center gap-1.5"><i aria-hidden="true" className="inline-block size-2.5 bg-paper-dim outline-1 outline-rule" />{t.actual}</li>
        {last && <li>{t.range} {cal.days.length}: {rupees(last.p10)}–{num(last.p90)}</li>}
      </ul>
      </>}
    </section>
  )
}
