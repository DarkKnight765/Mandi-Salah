import type { Dashboard } from '../lib/api'
import { cropName, day, mandiName, monthName, useUi } from '../lib/i18n'
import { Plate } from './ui'

type Season = NonNullable<Dashboard['arrivals']>[string]

const monthOfWeek = (w: number) => new Date(Date.UTC(2025, 0, 1 + (w - 1) * 7 + 3)).getUTCMonth() + 1

/** 52 cells, one a week: how bright the cell is says how heavy arrivals usually are (one hue, magnitude only); this
 *  week is boxed in white. */
export default function ArrivalSeason({ crop, s, namesHi }: { crop: string; s: Season; namesHi: Record<string, string> }) {
  const { lang } = useUi()
  const name = cropName(crop, lang)
  const months = [...new Set(s.surge_weeks.map(monthOfWeek))].map((m) => monthName(m, lang, lang === 'en'))
  const x = (r: number) => `${r.toFixed(1)}×`
  const alpha = (r: number) => Math.min(0.92, Math.max(0.07, r / 3))
  const sentence = lang === 'hi'
    ? `अगले चार हफ़्तों में आवक आम तौर पर सामान्य हफ़्ते की ${x(s.next4_rel)} रहती है।${months.length ? ` सबसे ज़्यादा: ${months.join(', ')}।` : ''}`
    : `Arrivals over the next four weeks usually run at ${x(s.next4_rel)} a typical week.${months.length ? ` Busiest: ${months.join(', ')}.` : ''}`

  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-[0.95rem]"><b className="font-bold">{name}.</b> {sentence}</p>
      <div role="img" aria-label={`${name}: ${sentence}`}
           className="grid grid-cols-[repeat(26,minmax(0,1fr))] gap-[3px] lg:grid-cols-[repeat(52,minmax(0,1fr))]">
        {s.weeks.map((w) => (
          <span key={w.week} title={lang === 'hi' ? `हफ़्ता ${w.week}: सामान्य का ${x(w.rel)}` : `Week ${w.week}: ${x(w.rel)} a typical week`}
                className={`block h-7 rounded-[2px] ${w.week === s.this_week ? 'outline-2 outline-offset-1 outline-reflect' : ''}`}
                style={{ background: `rgb(236 235 228 / ${alpha(w.rel)})` }} />
        ))}
      </div>
      <div aria-hidden="true" className="hidden grid-cols-12 text-[0.7rem] text-muted lg:grid">
        {Array.from({ length: 12 }, (_, i) => <span key={i}>{monthName(i + 1, lang, true)}</span>)}
      </div>
      {s.hot_mandis.length > 0 && (
        <p className="text-sm text-muted">
          {lang === 'hi' ? 'जहाँ अभी आम तौर पर आवक बढ़ती है: ' : 'Where arrivals usually surge now: '}
          {s.hot_mandis.slice(0, 6).map((h, i) => (
            <span key={h.market}>{i ? ', ' : ''}<b className="font-bold text-reflect">{mandiName(h.market, lang, namesHi)}</b> {x(h.ratio)}</span>
          ))}
        </p>
      )}
      <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <Plate>{lang === 'hi' ? 'इतिहास' : 'History'}: CEDA Agri Market Data, Ashoka University, {day(s.history[0], lang, true)} – {day(s.history[1], lang, true)}</Plate>
        {s.mandis} {lang === 'hi' ? 'मंडियाँ' : 'mandis'} · {lang === 'hi' ? 'सामान्य हफ़्ते के मुक़ाबले (इकाई प्रकाशित नहीं)' : 'relative to a typical week (the unit is not published)'}
      </p>
    </div>
  )
}
