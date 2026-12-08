import type { Facts } from '../lib/api'
import { num, rupees, type UiLang } from '../lib/i18n'

/** Ten squares: how many times in ten waiting paid off at this mandi, with the holding cost and the likely range. */
export default function Odds({ f, lang }: { f: Facts; lang: UiLang }) {
  if (f.hold_wins === undefined || !f.hold_days) return null
  const wins = f.hold_wins
  const hasRange = f.p10 !== undefined && f.p90 !== undefined
  return (
    <section aria-label={lang === 'hi' ? 'रुकने की संभावना' : 'Odds of waiting'}
             className="rounded-xl border-2 border-marigold bg-marigold-wash px-3 py-2.5 text-base leading-relaxed">
      <div className="mb-2 flex gap-1" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className={`size-4 border-2 ${i < wins ? 'border-ink bg-ink' : 'border-ink/60 bg-paper'}`} />
        ))}
      </div>
      {lang === 'hi' ? (
        <p>{f.hold_days} दिन रोकने का ख़र्च <b>{rupees(f.hold_cost ?? 0)} प्रति क्विंटल</b>।{hasRange && <> {f.hold_days} दिन बाद अनुमानित भाव <b>{rupees(f.p10 ?? 0)}–{num(f.p90 ?? 0)}</b>।</>} पहले <b>10 में से {wins} बार</b> रुकना फ़ायदेमंद रहा ({num(f.outlook_samples ?? 0)} पुराने मौके{f.outlook_pooled ? ', आस-पास की मंडियों से' : ''})।</p>
      ) : (
        <p>Holding {f.hold_days} days costs <b>{rupees(f.hold_cost ?? 0)} a quintal</b>.{hasRange && <> In {f.hold_days} days, the estimated price is <b>{rupees(f.p10 ?? 0)}–{num(f.p90 ?? 0)}</b>.</>} Waiting paid off <b>{wins} {wins === 1 ? 'time' : 'times'} in 10</b> before ({num(f.outlook_samples ?? 0)} past cases{f.outlook_pooled ? ', pooled across nearby mandis' : ''}).</p>
      )}
    </section>
  )
}
