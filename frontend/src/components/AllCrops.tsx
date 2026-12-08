// Several crops in one question: the best way to sell them all. Code tried every assignment of the crops to their
// mandis (and the purchase centre) with shared trips; this shows the winner, each crop's sum, and each crop alone.
import type { Combined, PlanRow } from '../lib/api'
import { cropName, num, rupees, useUi, vehicleName } from '../lib/i18n'
import { Plate } from './ui'

const COPY = {
  en: {
    h: 'Best way to sell all your crops', inHand: 'in hand for everything', qtl: 'qtl',
    more: (r: string) => `${r} more than taking each crop on its own trip`,
    checked: (n: string) => `${n} ways of selling checked`,
    differs: 'This differs from the crops’ separate answers: sharing a vehicle pays more.',
    trips: 'Trips', trip: (n: number) => (n === 1 ? '1 trip' : `${n} trips`), fare: 'transport',
    sum: ['sale', 'charges', 'transport', 'in hand'], centre: 'purchase centre',
    alone: 'Each crop alone, on its own trip', total: 'Total',
    left: 'Not in this plan', why: { store: 'its answer says store', hold: 'its answer says wait', no_price: 'no recent price',
      no_location: 'place not found', msp_only: 'no load given' } as Record<string, string>,
    assumed: 'Transport and mandi charges: assumed', shared: 'shared by load',
  },
  hi: {
    h: 'सब फ़सलें बेचने का सबसे अच्छा तरीका', inHand: 'सब मिलाकर हाथ में', qtl: 'क्विंटल',
    more: (r: string) => `हर फ़सल अलग गाड़ी से ले जाने से ${r} ज़्यादा`,
    checked: (n: string) => `बेचने के ${n} तरीके जाँचे`,
    differs: 'यह फ़सलों के अलग-अलग जवाबों से अलग है: एक गाड़ी में साथ ले जाने से ज़्यादा बचता है।',
    trips: 'गाड़ी के फेरे', trip: (n: number) => (n === 1 ? '1 फेरा' : `${n} फेरे`), fare: 'भाड़ा',
    sum: ['बिक्री', 'मंडी ख़र्च', 'भाड़ा', 'हाथ में'], centre: 'क्रय केंद्र',
    alone: 'हर फ़सल अलग, अपनी गाड़ी से', total: 'कुल',
    left: 'इस योजना में नहीं', why: { store: 'इसका जवाब कोल्ड स्टोर कहता है', hold: 'इसका जवाब रुकने को कहता है',
      no_price: 'हाल का भाव नहीं', no_location: 'जगह नहीं मिली', msp_only: 'मात्रा नहीं बताई' } as Record<string, string>,
    assumed: 'भाड़ा और मंडी ख़र्च: अनुमानित', shared: 'माल के हिस्से से बँटा',
  },
}

export default function AllCrops({ c, name }: { c: Combined; name: (market: string) => string }) {
  const { lang } = useUi()
  const t = COPY[lang]
  const place = (r: { place: string; kind: string }) => (r.kind === 'centre' ? `${r.place} (${t.centre})` : name(r.place))
  const row = (r: PlanRow) => (
    <li key={r.crop} className="py-2.5">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3">
        <b className="font-bold">{cropName(r.crop, lang)} · {num(r.qty_qtl)} {t.qtl} → {place(r)}</b>
        <b className="font-extrabold tabular-nums">{rupees(r.net)}</b>
      </p>
      {/* the sum, as the engine did it: sale − charges − this crop's share of the trip = in hand */}
      <p className="cap mt-0.5 tabular-nums">
        {rupees(r.price)}/{t.qtl} · {t.sum[0]} {rupees(r.gross)} − {t.sum[1]} {rupees(r.charges)} − {t.sum[2]} {rupees(r.transport)} = {t.sum[3]} {rupees(r.net)}
      </p>
    </li>
  )
  return (
    <section aria-labelledby="all-h" className="panel px-4 py-4 sm:px-5">
      <h2 id="all-h" className="text-[1.25rem] font-extrabold leading-tight">{t.h}</h2>
      <p className="mt-1.5 text-[1.5rem] font-extrabold tabular-nums text-reflect">{rupees(c.plan.total)}
        <span className="ml-2 text-[0.95rem] font-semibold text-muted">{t.inHand} · {num(c.qty_qtl)} {t.qtl}</span></p>
      {c.gain_vs_alone > 0 && <p className="font-semibold">{t.more(rupees(c.gain_vs_alone))}</p>}
      {c.differs && <p className="mt-1 text-[0.95rem]">{t.differs}</p>}

      <h3 className="mt-3 text-sm font-bold uppercase tracking-wide text-muted">{t.trips}</h3>
      <ul className="mt-1 flex flex-col gap-1">
        {c.plan.trips.map((tr) => (
          <li key={tr.place} className="text-[0.95rem]">
            <b>{place(tr)}</b> ({num(tr.km)} km): {tr.crops.map((k) => cropName(k, lang)).join(' + ')} · {num(tr.qty_qtl)} {t.qtl} ·{' '}
            {vehicleName(tr.vehicle, lang)}, {t.trip(tr.trips)} · {t.fare} {rupees(tr.transport)}
          </li>
        ))}
      </ul>

      <ul className="mt-2 divide-y divide-lane">{c.plan.rows.map(row)}</ul>
      {c.plan.trips.some((tr) => tr.crops.length > 1) && <p className="cap">{t.sum[2]}: {t.shared}</p>}

      <h3 className="mt-4 text-sm font-bold uppercase tracking-wide text-muted">{t.alone}</h3>
      <ul className="mt-1 flex flex-col gap-0.5 text-[0.95rem] tabular-nums">
        {c.alone.rows.map((r) => (
          <li key={r.crop} className="flex justify-between gap-3"><span>{cropName(r.crop, lang)} → {place(r)}</span><span>{rupees(r.net)}</span></li>
        ))}
        <li className="flex justify-between gap-3 border-t border-lane pt-1 font-bold"><span>{t.total}</span><span>{rupees(c.alone.total)}</span></li>
      </ul>

      {c.left_out.length > 0 && (
        <p className="mt-3 text-[0.95rem]">{t.left}: {c.left_out.map((l) => `${cropName(l.crop, lang)} (${t.why[l.why] ?? l.why})`).join(', ')}</p>
      )}
      <p className="mt-3 flex flex-wrap gap-1.5"><Plate>{t.checked(num(c.plans_checked))}</Plate><Plate assumed>{t.assumed}</Plate></p>
    </section>
  )
}
