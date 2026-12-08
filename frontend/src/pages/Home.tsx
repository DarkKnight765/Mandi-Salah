import { useEffect, useState, type MouseEvent } from 'react'
import { Link } from 'react-router'
import AdviceForm from '../components/AdviceForm'
import { answerHref, health } from '../lib/api'
import { cropName, day, useUi } from '../lib/i18n'
import { getAccount, getMine, pastAnswers } from '../lib/mine'
import { useWatches } from '../lib/watchContext'
import { copy as welcomeCopy } from '../copy/home'
import FarmerServices from '../components/FarmerServices'
import { hasStarted, rememberStarted } from '../lib/welcome'

function MarketFinder() {
  const { lang, crops } = useUi()
  const hi = lang === 'hi'
  const { list, snapshots, checkedAt } = useWatches()
  const alertCount = list.filter(w => w.alert !== 'off' && (w.snoozeUntil ?? 0) <= checkedAt && snapshots[w.crop]?.changes.includes(w.alert)).length
  const [crop, setCrop] = useState(() => getMine()?.slots.crop || '')
  const [latest, setLatest] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    health().then((result) => { if (active) setLatest(result.latest_price_date) }).catch(() => {})
    return () => { active = false }
  }, [])
  const selected = crops.find((item) => item.key === crop) ?? crops[0]
  const query = new URLSearchParams({ view: 'markets' })
  if (selected) query.set('crop', selected.key)
  return (
    <section className="home-market" aria-labelledby="home-market-title">
      <div className="market-landscape">
        <h2 id="home-market-title">{hi ? 'मंडी भाव की तुलना करें' : 'Compare mandi prices'}</h2>
        <p>{hi ? 'उत्तर प्रदेश की मंडियाँ' : 'Markets across Uttar Pradesh'}</p>
      </div>
      <div className="market-finder">
        {selected && <label>{hi ? 'कौन सी फ़सल?' : 'Which crop?'}
          <select value={selected.key} onChange={(e) => setCrop(e.target.value)}>
            {crops.map((item) => <option key={item.key} value={item.key}>{item[lang]}</option>)}
          </select>
        </label>}
        <Link className="action-outline" to={'/dashboard?' + query}>{hi ? 'मंडी के भाव देखें' : 'See market prices'} <span aria-hidden="true">→</span></Link>
        <Link className="home-saved" to="/dashboard/saved">{hi ? 'मेरी सहेजी फ़सलें' : 'My saved crops'}{alertCount > 0 && <span> · {alertCount} {hi ? 'सूचना' : (alertCount === 1 ? 'alert' : 'alerts')}</span>}</Link>
        {latest && <p className="market-feed-date">{hi ? 'एगमार्कनेट का आख़िरी अपडेट' : 'Latest Agmarknet report'}<br />
          <time dateTime={latest}>{day(latest, lang, true)}</time></p>}
      </div>
    </section>
  )
}

export default function Home() {
  const { lang } = useUi()
  const hi = lang === 'hi'
  const [started, setStarted] = useState(() => hasStarted() || Boolean(getAccount()))

  const previous = started ? pastAnswers()[0] : undefined

  function start() {
    rememberStarted()
    setStarted(true)
  }

  function beginBrowsing(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    rememberStarted()
  }

  if (!started) return (
    <main className="landing-page welcome-page">
      <section className="landing-hero" aria-labelledby="welcome-title">
        <picture aria-hidden="true">
          <source media="(max-width: 640px)" srcSet="/images/wheat-hero-mobile.webp" />
          <img src="/images/wheat-hero.webp" alt="" fetchPriority="high" />
        </picture>
        <div className="landing-hero-content">
          <p className="landing-location">{hi ? 'उत्तर प्रदेश की मंडियों के लिए' : 'For Uttar Pradesh mandis'}</p>
          <h1 id="welcome-title">{hi ? 'फ़सल कहाँ बेचें, कितना बचेगा?' : 'Where to sell. What you could keep.'}</h1>
          <p>{hi ? 'मंडी भाव और भाड़े की तुलना करें। अपनी फ़सल बेचने की सलाह हिंदी, अवधी या भोजपुरी में लें।' : 'Compare mandi prices and travel costs. Get selling advice in Hindi, Awadhi or Bhojpuri.'}</p>
          <div className="landing-actions welcome-actions">
            <button type="button" onClick={start}>{welcomeCopy[lang].guest} <span aria-hidden="true">→</span></button>
            <Link to="/signin">{welcomeCopy[lang].signIn}</Link>
            <Link to="/dashboard" onClick={beginBrowsing}>{hi ? 'मंडी भाव देखें' : 'Browse mandi prices'}</Link>
          </div>
        </div>
      </section>
      <section className="welcome-breakdown" aria-labelledby="welcome-costs">
        <div><h2 id="welcome-costs">{hi ? 'बेचने पर हाथ में कितना आएगा?' : 'What will you take home?'}</h2>
          <p>{hi ? 'ज़्यादा भाव देने वाली मंडी दूर भी हो सकती है। हम हर मंडी के लिए आपके पूरे माल का हिसाब लगाते हैं।'
            : 'A higher price can mean a longer trip. Compare what each mandi could pay you for your whole load.'}</p>
          <Link to="/evidence">{hi ? 'देखें सलाह कैसे जाँची गई' : 'See how the advice was tested'} <span aria-hidden="true">→</span></Link>
        </div>
        <dl className="welcome-ledger">
          <div><dt>{hi ? 'माल की बिक्री' : 'Sale value'}</dt><dd>{hi ? 'दर्ज भाव × मात्रा' : 'Reported price × quantity'}</dd></div>
          <div><dt>{hi ? 'घटाएँ' : 'Subtract'}</dt><dd>{hi ? 'अनुमानित भाड़ा और मंडी ख़र्च' : 'Estimated transport and mandi charges'}</dd></div>
          <div><dt>{hi ? 'हाथ में रकम' : 'Take-home'}</dt><dd>{hi ? 'ख़र्च काटकर बची रकम' : 'What you keep after costs'}</dd></div>
        </dl>
      </section>
    </main>
  )

  return (
    <main className="returning-home">
      <header className="home-heading">
        <h1 tabIndex={-1} ref={(node) => { if (node && document.activeElement === document.body) node.focus({ preventScroll: true }) }}>
          {hi ? 'फ़सल बेचने की तैयारी' : 'Plan your sale'}
        </h1>
        <Link className="home-saved" to="/my">{hi ? 'मेरी मंडी' : 'My Mandi'} <span aria-hidden="true">→</span></Link>
      </header>
      {previous?.id && <Link to={answerHref(previous)} className="home-resume">
        <span><strong>{hi ? 'पिछली सलाह खोलें' : 'Reopen your last advice'}</strong>
          <span>{[cropName(previous.crop, lang), previous.place, day(previous.at, lang, true)].filter(Boolean).join(' · ')}</span></span>
        <span aria-hidden="true">→</span>
      </Link>}
      <div className="home-workspace">
        <section className="home-advice" aria-labelledby="home-question">
          <h2 id="home-question">{hi ? 'कहाँ और कब बेचें?' : 'Where and when should I sell?'}</h2>
          <AdviceForm />
        </section>
        <MarketFinder />
      </div>
      <FarmerServices />
    </main>
  )
}
