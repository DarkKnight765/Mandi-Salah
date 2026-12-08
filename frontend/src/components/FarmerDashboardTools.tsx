import { Link } from 'react-router'
import { Icon } from './ui'
import { cropName, day, rupees, useUi } from '../lib/i18n'
import { updateLabels, watchScope } from '../lib/watch'
import { useWatches } from '../lib/watchContext'
import { type Mine } from '../lib/mine'
import { type Advice } from '../lib/api'
import { startFromSlots } from '../lib/marketPlan'

export default function FarmerDashboardTools({ mine, advice, remaining }: {
  mine: Mine | null; advice: Advice | null; remaining?: number
}) {
  const { lang } = useUi()
  const hi = lang === 'hi'
  const { list, snapshots, state, checkedAt, refresh } = useWatches()
  const crop = mine?.slots.crop
  const marketQuery = new URLSearchParams({ view: 'markets' })
  const schemeQuery = new URLSearchParams()
  if (crop) {
    marketQuery.set('crop', crop)
    schemeQuery.set('crop', crop)
  }
  if (mine?.slots.district) schemeQuery.set('district', mine.slots.district)
  const start = mine && startFromSlots(
    remaining == null ? mine.slots : { ...mine.slots, quantity: remaining > 0 ? remaining : undefined, unit: 'qtl' },
    mine.lat != null && mine.lon != null ? { lat: mine.lat, lon: mine.lon } : null,
  )
  if (start) marketQuery.set('sort', 'distance')
  const rows = list.map(w => {
    const snapshot = snapshots[w.crop]?.scope === watchScope(w) ? snapshots[w.crop] : undefined
    const alert = w.alert !== 'off' && (w.snoozeUntil ?? 0) <= checkedAt && snapshot?.changes.includes(w.alert) ? w.alert : null
    return { w, report: snapshot?.digest.report, alert }
  }).sort((a, b) => Number(!!b.alert) - Number(!!a.alert))
  const savedLink = '/dashboard/saved'
  return <aside className="farmer-dashboard-tools">
    <section className="farmer-watch" aria-labelledby="farmer-watch-title">
      <header><h2 id="farmer-watch-title">{hi ? 'मेरी सहेजी फ़सलें' : 'My saved crops'}</h2>
        {rows.length > 0 && <Link to={savedLink}>{hi ? 'सभी देखें' : 'View all'} <span aria-hidden="true">→</span></Link>}
      </header>
      {!rows.length ? <>
        <p>{hi ? 'अपनी फ़सल सहेजें। उसके भाव और सरकारी ख़रीद की ख़बर यहीं मिलेगी।'
          : 'Follow a crop to see its mandi prices and government buying updates here.'}</p>
        <Link className="action-outline" to={crop ? savedLink + '?' + new URLSearchParams({ follow: crop, district: mine?.slots.district ?? '' }) : savedLink}>
          {hi ? 'फ़सल सहेजें' : 'Follow a crop'}</Link>
      </> : <>
        <ul>{rows.slice(0, 3).map(({ w, report, alert }) => <li key={w.crop}>
          <div><strong>{cropName(w.crop, lang)}</strong>{alert && <span className="crop-update">{updateLabels[alert][hi ? 1 : 0]}</span>}</div>
          {report ? <><b>{rupees(report.modal_price)} <small>{hi ? 'प्रति क्विंटल' : '/ quintal'}</small></b>
            <p>{report.market} · <time dateTime={report.date}>{day(report.date, lang, true)}</time></p></>
            : <p>{state === 'failed' ? (hi ? 'भाव उपलब्ध नहीं' : 'Price unavailable') : state === 'ready' ? (hi ? 'इन फ़िल्टर पर कोई भाव नहीं मिला' : 'No report for these filters') : (hi ? 'भाव देख रहे हैं…' : 'Checking reports…')}</p>}
        </li>)}</ul>
        {state === 'failed' && <div role="status"><p>{hi ? 'नई रिपोर्ट अभी नहीं मिल पाई।' : 'Couldn’t refresh the reports.'}</p>
          <button onClick={refresh} className="action-outline">{hi ? 'फिर कोशिश करें' : 'Try again'}</button></div>}
      </>}
    </section>
    <nav aria-label={hi ? 'खेती के काम' : 'Farmer tools'} className="farmer-shortcuts">
      <Link to={'/dashboard?' + marketQuery} state={advice ? { marketAdvice: advice } : { marketStart: start }}>
        <Icon name="pin" /><span>{mine ? (hi ? 'पास की मंडियों की तुलना करें' : 'Compare nearby mandis') : (hi ? 'मंडी भाव देखें' : 'Compare mandi prices')}</span><Icon name="chevron" /></Link>
      <Link to={'/schemes' + (schemeQuery.size ? '?' + schemeQuery : '')}>
        <Icon name="info" /><span>{hi ? 'मेरे लिए योजनाएँ खोजें' : 'Find schemes for me'}</span><Icon name="chevron" /></Link>
      <Link to="/slip"><Icon name="camera" /><span>{hi ? 'बिक्री पर्ची जाँचें' : 'Check a sale slip'}</span><Icon name="chevron" /></Link>
    </nav>
  </aside>
}
