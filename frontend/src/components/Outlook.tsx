// The outlook as a row of kilometre stones: one stone a day, carrying that day's likely price, with the range expected
// that day as the shoulder band under it. Days in the sell window wear the national-highway yellow cap.
import type { Calendar } from '../lib/api'
import { day, num, rupees, useUi } from '../lib/i18n'
import { Plate } from './ui'

const weekday = (iso: string) => (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7   // Monday = 0

export default function Outlook({ cal, mandi }: { cal: Calendar; mandi: string }) {
  const { lang, t } = useUi()
  const sell = new Set(cal.sell_window)
  const lo = Math.min(...cal.days.map((d) => d.p10)), hi = Math.max(...cal.days.map((d) => d.p90))
  const at = (v: number) => (hi === lo ? 50 : ((v - lo) / (hi - lo)) * 100)
  const win = [...cal.sell_window].sort()
  const last = cal.days.at(-1)
  return (
    <section aria-labelledby="out-h">
      <h2 id="out-h" className="h-sec">{t.outlook(cal.days.length, mandi)}</h2>
      <p className="cap mt-0.5">{t.outlookSub}</p>
      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">{t.reported}:</span>
        {cal.recent.slice(-3).map((r) => <span key={r.date} className="font-bold">{rupees(r.price)} <span className="font-normal text-muted">{day(r.date, lang)}</span></span>)}
        {!cal.recent.length && <span className="font-bold">{rupees(cal.anchor_price)} <span className="font-normal text-muted">{day(cal.anchor_date, lang)}</span></span>}
      </p>
      <ol className="mt-3 grid grid-cols-7 gap-x-1.5 gap-y-3 sm:gap-x-2.5">
        {cal.days.map((d) => {
          const lit = sell.has(d.date)
          return (
            <li key={d.date} className="min-w-0">
              <span className="sr-only">{day(d.date, lang)}: {t.likely} {rupees(d.p50)}, {t.likelyRange} {num(d.p10)}–{num(d.p90)}{lit ? `, ${t.inWindow}` : ''}</span>
              <span aria-hidden="true" className="relative block overflow-hidden stone-edge rounded-t-[999px] rounded-b-[4px] bg-stone px-0.5 pb-1.5 text-center text-ink">
                <span className={`block h-[38%] min-h-6 pt-1.5 text-[0.625rem] font-bold leading-none sm:text-[0.7rem] ${lit ? 'bg-milestone' : 'bg-[#c9c8c0]'}`}>
                  {t.weekdays[weekday(d.date)]}
                </span>
                <span className="mt-1 block text-[0.95rem] font-extrabold leading-none sm:text-[1.05rem]">{Number(d.date.slice(8))}</span>
                <span className="mt-1 block text-[0.8125rem] font-bold leading-none sm:text-[0.95rem]">{num(d.p50)}</span>
              </span>
              {/* the shoulder band: this day's likely range on the scale shared by all fourteen stones */}
              <span aria-hidden="true" className="relative mt-1.5 block h-1.5 rounded-full bg-lane">
                <span className="absolute inset-y-0 rounded-full bg-reflect/55" style={{ left: `${at(d.p10)}%`, right: `${100 - at(d.p90)}%` }} />
                <span className="absolute -top-0.5 h-2.5 w-[3px] -translate-x-1/2 rounded-sm bg-reflect" style={{ left: `${at(d.p50)}%` }} />
              </span>
              <span aria-hidden="true" className="mt-1 block truncate text-center text-[0.625rem] leading-none text-muted sm:text-[0.6875rem]">
                {num(d.p10)}–{num(d.p90)}
              </span>
            </li>
          )
        })}
      </ol>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.8125rem] text-muted">
        {win.length > 0 && (
          <span className="flex items-center gap-1.5">
            <i aria-hidden="true" className="inline-block h-3 w-3 rounded-t-full bg-milestone" />
            {t.windowDays(day(win[0], lang), day(win[win.length - 1], lang))}
          </span>
        )}
        {last && <span>{t.range} {cal.days.length}: <b className="text-reflect">{rupees(last.p10)}–{num(last.p90)}</b></span>}
      </div>
      <p className="mt-2"><Plate>{t.history}: CEDA Agri Market Data, Ashoka University</Plate></p>
    </section>
  )
}
