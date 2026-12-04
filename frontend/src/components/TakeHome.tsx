import type { Option } from '../lib/api'
import { day, mandiName, num, rupees, useUi, vehicleName } from '../lib/i18n'

/** Ranked take-home per quintal: each row shows the price and what transport and charges take out of it. */
export default function TakeHome({ options, pick, namesHi, today }: {
  options: Option[]; pick: string; namesHi: Record<string, string>; today: string
}) {
  const { lang, t } = useUi()
  return (
    <table className="w-full border-collapse text-[0.95rem]">
      <caption className="sr-only">{t.takeHome}</caption>
      <thead>
        <tr className="border-b-2 border-ink text-xs font-bold text-muted">
          <th scope="col" className="pb-1.5 text-left">{t.mandi}</th>
          <th scope="col" className="pb-1.5 text-right">{t.price}</th>
          <th scope="col" className="pb-1.5 text-right">{t.takeHome}<span className="block font-medium">{t.perQtl}</span></th>
        </tr>
      </thead>
      <tbody>
        {options.map((o, i) => {
          const chosen = o.market === pick
          return (
            <tr key={o.market} className={`border-b border-rule align-top ${chosen ? 'font-bold' : ''}`}>
              <th scope="row" className="py-2.5 pr-2 text-left font-[inherit]">
                <span className="mr-1.5 font-display text-lg font-normal leading-none">{i + 1}</span>
                {mandiName(o.market, lang, namesHi)}
                <span className="block text-xs font-normal text-muted">
                  {num(o.road_km)} {t.km}{o.distance_how === 'estimate' ? ` (${t.est})` : ''}
                  {' · '}{vehicleName(o.vehicle, lang)}{o.trips > 1 ? ` ×${o.trips}` : ''}
                  {' · '}−{rupees(o.transport_per_qtl + o.charges_per_qtl)}
                </span>
                {o.unusual_price && (
                  <span className="mt-1 inline-block border border-marigold bg-marigold-wash px-1.5 text-xs font-semibold text-ink">
                    {/* never the recommendation unless it is the nearest mandi: say so, or a higher take-home
                        above the verdict reads as a contradiction */}
                    {chosen ? t.checkPrice : t.notAdvised}
                  </span>
                )}
              </th>
              <td className="py-2.5 text-right">
                {num(o.modal_price)}
                {o.date !== today && <span className="block text-xs font-normal text-muted">{day(o.date, lang)}</span>}
              </td>
              <td className={`py-2.5 text-right ${chosen ? 'text-panchang' : ''}`}>{num(o.net_per_qtl)}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
