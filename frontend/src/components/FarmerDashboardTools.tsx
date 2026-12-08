import { Link } from 'react-router'
import { cropName, day, mandiName, rupees, useUi } from '../lib/i18n'
import { startFromSlots } from '../lib/marketPlan'
import type { Mine } from '../lib/mine'
import { updateLabels, watchScope } from '../lib/watch'
import { useWatches } from '../lib/watchContext'

/** The crop reports belong to this farmer's watchlist. A saved load supplies the starting point for market comparison. */
export default function FarmerDashboardTools({ mine, remaining }: { mine: Mine | null; remaining?: number }) {
  const { lang } = useUi()
  const hi = lang === 'hi'
  const { list, snapshots, state, checkedAt, refresh } = useWatches()
  const crop = mine?.slots.crop
  const markets = new URLSearchParams({ view: 'markets' })
  const schemes = new URLSearchParams()
  const follow = new URLSearchParams()
  if (crop) {
    markets.set('crop', crop)
    schemes.set('crop', crop)
    follow.set('follow', crop)
  }
  if (mine?.slots.district) {
    schemes.set('district', mine.slots.district)
    follow.set('district', mine.slots.district)
  }
  const start = mine && startFromSlots(
    remaining == null ? mine.slots : { ...mine.slots, quantity: remaining || undefined, unit: 'qtl' },
    mine.lat != null && mine.lon != null ? { lat: mine.lat, lon: mine.lon } : null,
  )
  if (start) markets.set('sort', 'distance')

  const reports = list.map(w => {
    const snapshot = snapshots[w.crop]?.scope === watchScope(w) ? snapshots[w.crop] : undefined
    const alert = w.alert !== 'off' && (w.snoozeUntil ?? 0) <= checkedAt && snapshot?.changes.includes(w.alert) ? w.alert : null
    return { crop: w.crop, report: snapshot?.digest.report, alert }
  }).sort((a, b) => Number(!!b.alert) - Number(!!a.alert))

  return (
    <section className="panel mt-6 p-4 sm:p-5" aria-labelledby="saved-crops-h">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 id="saved-crops-h" className="h-sec">{hi ? 'मेरी सहेजी फ़सलें' : 'My saved crops'}</h2>
        <Link to={reports.length || !crop ? '/dashboard/saved' : '/dashboard/saved?' + follow} className="link">
          {reports.length ? (hi ? 'सभी देखें' : 'View all') : (hi ? 'फ़सल सहेजें' : 'Follow a crop')}
        </Link>
      </header>
      {reports.length ? (
        <ul className="mt-2">
          {reports.slice(0, 3).map(({ crop, report, alert }) => (
            <li key={crop} className="border-t border-lane py-2 first:border-t-0">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <b>{cropName(crop, lang)}</b>
                {report && <b className="tabular-nums">{rupees(report.modal_price)} {hi ? 'प्रति क्विंटल' : '/ quintal'}</b>}
              </div>
              {report ? <p className="cap">{mandiName(report.market, lang, report.name_hi ? { [report.market]: report.name_hi } : {})} · <time dateTime={report.date}>{day(report.date, lang, true)}</time>
                  {report.unusual && <b className="text-caution"> · {hi ? 'भाव की पुष्टि करें' : 'check this price'}</b>}</p>
                : <p className="cap">{state === 'failed' ? (hi ? 'भाव उपलब्ध नहीं' : 'Price unavailable')
                  : state === 'ready' ? (hi ? 'इन फ़िल्टर पर कोई भाव नहीं मिला' : 'No report for these filters')
                  : (hi ? 'भाव देख रहे हैं…' : 'Checking reports…')}</p>}
              {alert && <p className="text-sm font-bold text-reflect">{updateLabels[alert][hi ? 1 : 0]}</p>}
            </li>
          ))}
        </ul>
      ) : <p className="cap mt-1.5">{hi ? 'अपनी फ़सल सहेजें। उसके भाव और सरकारी ख़रीद की ख़बर यहीं मिलेगी।'
        : 'Follow a crop to see its mandi prices and government buying updates here.'}</p>}
      {reports.length > 0 && state === 'failed' && <p role="status" className="cap mt-1.5">
        {hi ? 'नई रिपोर्ट अभी नहीं मिल पाई।' : 'Couldn’t refresh the reports.'}{' '}
        <button type="button" onClick={refresh} className="link">{hi ? 'फिर कोशिश करें' : 'Try again'}</button>
      </p>}
      <nav aria-label={hi ? 'किसान के काम' : 'Farmer tools'} className="mt-3 flex flex-wrap gap-2 border-t border-lane pt-3">
        <Link to={'/dashboard?' + markets} state={start ? { marketStart: start } : undefined} className="btn btn-line btn-sm">
          {mine ? (hi ? 'पास की मंडियों की तुलना करें' : 'Compare nearby mandis') : (hi ? 'मंडी भाव देखें' : 'Compare mandi prices')}
        </Link>
        <Link to={'/schemes' + (schemes.size ? '?' + schemes : '')} className="btn btn-line btn-sm">
          {hi ? 'मेरे लिए योजनाएँ खोजें' : 'Find schemes for me'}
        </Link>
        <Link to="/slip" className="btn btn-line btn-sm">{hi ? 'बिक्री पर्ची जाँचें' : 'Check a sale slip'}</Link>
      </nav>
    </section>
  )
}
