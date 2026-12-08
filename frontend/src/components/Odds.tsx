// The odds of waiting as ten amber beacons: how many times in ten waiting paid off here before, with the holding cost
// and the likely range. Amber is reserved for odds, caution and "assumed".
import type { Facts } from '../lib/api'
import { day, num, rupees, useUi } from '../lib/i18n'

export default function Odds({ f }: { f: Facts }) {
  const { lang, t } = useUi()
  if (f.hold_wins === undefined || !f.hold_days) return null
  const wins = f.hold_wins
  const by = f.calendar?.days.at(-1)?.date
  return (
    <section aria-labelledby="odds-h" className="rounded-[10px] border-[1.5px] border-caution bg-asphalt-2 px-4 py-3.5">
      <h2 id="odds-h" className="h-sec">{t.oddsTitle(f.hold_days)}</h2>
      <div className="mt-2.5 flex gap-1.5" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className={`size-4 rounded-full border-2 ${i < wins
            ? 'border-caution bg-beacon shadow-[0_0_10px_rgb(255_154_31/0.7)]' : 'border-caution/45 bg-transparent'}`} />
        ))}
      </div>
      {lang === 'hi' ? (
        <p className="mt-2.5 text-[0.9375rem] leading-relaxed">{f.hold_days} दिन रोकने का ख़र्च <b>{rupees(f.hold_cost ?? 0)} प्रति क्विंटल</b>।{by && <> {day(by, lang)} तक भाव लगभग <b>{rupees(f.p10 ?? 0)}–{num(f.p90 ?? 0)}</b>।</>} पहले <b className="text-caution">10 में से {wins} बार</b> रुकना फ़ायदेमंद रहा ({num(f.outlook_samples ?? 0)} पुराने मौके{f.outlook_pooled ? ', आस-पास की मंडियों से' : ''})।</p>
      ) : (
        <p className="mt-2.5 text-[0.9375rem] leading-relaxed">Holding {f.hold_days} days costs <b>{rupees(f.hold_cost ?? 0)} a quintal</b>.{by && <> By {day(by, lang)} the price is likely <b>{rupees(f.p10 ?? 0)}–{num(f.p90 ?? 0)}</b>.</>} Waiting paid off <b className="text-caution">{wins} {wins === 1 ? 'time' : 'times'} in 10</b> before ({num(f.outlook_samples ?? 0)} past cases{f.outlook_pooled ? ', pooled across nearby mandis' : ''}).</p>
      )}
    </section>
  )
}
