import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useWatches } from '../lib/watchContext'
import { answerHref } from '../lib/api'
import { day, mandiName, rupees, useUi } from '../lib/i18n'
import { getAccount, getMine, pastAnswers, pull, updateWatch } from '../lib/mine'
import { updateLabels, watchScope, type Watch } from '../lib/watch'
import { Icon, Page, Plate, Title } from '../components/ui'
import { allCrops } from '../lib/crops'

const blank: Watch = { crop: '', variety: '', district: '', updated: 0, alert: 'off', delivery: 'digest' }
const source = 'https://www.data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi'
type Offer = NonNullable<Watch['target']> & { crop: string; district: string }
type District = { en: string; hi: string }

export default function SavedCrops() {
  const { lang } = useUi()
  const crops = allCrops()
  const hi = lang === 'hi'
  const { list, snapshots, state, checkedAt, refresh, markRead } = useWatches()
  const location = useLocation()
  const navigate = useNavigate()
  const followParams = new URLSearchParams(location.search)
  const follow = crops.find(c => c.key === followParams.get('follow'))
  const isFollowing = list.some(w => w.crop === follow?.key)
  const offer: Offer | undefined = location.state?.watchOffer
  const [draft, setDraft] = useState<Watch | null>(null)
  const [removed, setRemoved] = useState<Watch | null>(null)
  const [districts, setDistricts] = useState<District[]>([])
  const [districtError, setDistrictError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [note, setNote] = useState('')
  const [notifyError, setNotifyError] = useState(false)
  const [editing, setEditing] = useState(false)
  const today = checkedAt

  useEffect(() => { void pull() }, [])
  useEffect(() => {
    const ctl = new AbortController()
    fetch('/api/schemes/districts', { signal: ctl.signal }).then(r => {
      if (!r.ok) throw new Error()
      return r.json()
    }).then((d: District[]) => { if (!ctl.signal.aborted) { setDistricts(d); setDistrictError(false) } })
      .catch(() => { if (!ctl.signal.aborted) setDistrictError(true) })
    return () => ctl.abort()
  }, [attempt])
  const available = crops.filter(c => !list.some(w => w.crop === c.key))
  const currentCrop = crops.find(c => c.key === draft?.crop)
  const cropTitle = (key: string) => crops.find(c => c.key === key)?.[lang] ?? key
  const districtTitle = (key: string) => districts.find(d => d.en === key)?.[lang] || key
  function edit(w: Watch, existing: boolean) {
    setDraft({ ...w }); setEditing(existing); setNote(''); setNotifyError(false)
  }
  function add() {
    edit({ ...blank, crop: available[0]?.key || '', district: getMine()?.slots.district || '' }, false)
  }
  function useOffer() {
    if (!offer || !Number.isFinite(offer.minPrice) || offer.minPrice <= 0) return
    const existing = list.find(w => w.crop === offer.crop)
    edit({ ...(existing ?? blank), crop: offer.crop, district: offer.district, variety: '',
      alert: 'price', target: { market: offer.market, grade: offer.grade, variety: offer.variety, minPrice: offer.minPrice } }, true)
  }
  async function save(event: FormEvent) {
    event.preventDefault()
    if (!draft?.crop || !currentCrop) return
    let delivery = draft.delivery
    if (delivery === 'browser' && draft.alert !== 'off') {
      try {
        if (!('Notification' in window) || await Notification.requestPermission() !== 'granted') delivery = 'digest'
        // Android's Chrome (and the app) refuses page notifications without a service worker: a test one shows
        // whether this phone can get them, so an alert set here is never one that silently never arrives
        else new Notification(cropTitle(draft.crop), { body: hi ? 'इस फ़सल की सूचनाएँ चालू हैं।' : 'Alerts are on for this crop.', tag: 'mandi-' + draft.crop })
      } catch { delivery = 'digest' }
    }
    updateWatch({ ...draft, delivery, removed: false })
    setNote(hi ? 'फ़सल सहेजी गई।' : 'Crop saved.')
    setNotifyError(delivery !== draft.delivery)
    setDraft(null); setRemoved(null)
    if (offer || follow) navigate('/dashboard/saved', { replace: true, state: null })
  }
  const modes = [
    ['off', hi ? 'बंद' : 'Off'], ['report', hi ? 'नई मंडी रिपोर्ट' : 'A newer mandi report'],
    ['buying', hi ? 'सरकारी ख़रीद खुले' : 'Government buying opens'],
    ...(draft?.target ? [['price', hi ? 'मेरा तय भाव मिले' : 'My watched price is reached']] : []),
  ]
  return <Page>
    <Title sub={hi ? 'अपने ज़िले की रिपोर्ट और सरकारी ख़रीद के बदलाव देखें।' : 'Follow price reports and government buying for the crops you grow.'}>
      {hi ? 'मेरी सहेजी फ़सलें' : 'My saved crops'}
    </Title>
    <div className="mb-5 flex flex-wrap gap-2">
      {available.length > 0 && <button className="btn btn-primary" onClick={add}>
        <Icon name="sprout" className="size-4" />{hi ? 'फ़सल जोड़ें' : 'Follow a crop'}
      </button>}
      <Link className="btn btn-line" to="/my">{hi ? 'मेरी मंडी' : 'My Mandi'}</Link>
      <Link className="btn btn-line" to="/dashboard">{hi ? 'मंडी भाव देखें' : 'Mandi watch'}</Link>
    </div>
    {follow && !draft && !offer && <section className="panel mb-4 grid justify-items-start gap-3 p-4 sm:p-5">
      <h2 className="h-sec">{follow[lang]}</h2>
      <button className="btn btn-line btn-sm" onClick={() => edit(list.find(w => w.crop === follow.key) ?? {
        ...blank, crop: follow.key, district: followParams.get('district') || '',
        variety: follow.varieties.some(v => v.key === followParams.get('variety')) ? followParams.get('variety') || '' : '',
      }, true)}>{isFollowing ? (hi ? 'पसंद बदलें' : 'Edit this followed crop') : (hi ? 'इस फ़सल को सहेजें' : 'Follow this crop')}</button>
    </section>}
    {offer && !draft && <section className="panel mb-4 grid justify-items-start gap-3 p-4 sm:p-5">
      <h2 className="h-sec">{hi ? 'इस भाव की सूचना रखें' : 'Watch the price from your comparison'}</h2>
      <p>{offer.market} · {rupees(offer.minPrice)} {hi ? 'प्रति क्विंटल' : 'per quintal'}</p>
      <button className="btn btn-line btn-sm" onClick={useOffer}>{hi ? 'सूचना सेट करें' : 'Set up this alert'}</button>
    </section>}
    {draft && <form className="panel my-4 grid gap-3 p-4 sm:p-5" onSubmit={save}>
      <h2 className="h-sec">{editing ? (hi ? 'पसंद बदलें' : 'Edit crop preferences') : (hi ? 'फ़सल चुनें' : 'Choose a crop to follow')}</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block min-w-0 font-semibold">{hi ? 'फ़सल' : 'Crop'}<select className="field mt-1" required value={draft.crop} disabled={editing}
          onChange={e => setDraft({ ...draft, crop: e.target.value, variety: '', target: undefined })}>
          {(editing ? crops : available).map(c => <option key={c.key} value={c.key}>{c[lang]}</option>)}
        </select></label>
        <label className="block min-w-0 font-semibold">{hi ? 'ज़िला' : 'District'}<select className="field mt-1" value={draft.district} onChange={e => setDraft({ ...draft, district: e.target.value, alert: draft.alert === 'price' || (draft.alert === 'buying' && !e.target.value) ? 'off' : draft.alert, target: undefined })}>
          <option value="">{hi ? 'पूरा उत्तर प्रदेश' : 'All Uttar Pradesh'}</option>
          {draft.district && !districts.some(d => d.en === draft.district) && <option>{draft.district}</option>}
          {districts.map(d => <option key={d.en} value={d.en}>{d[lang]}</option>)}
        </select></label>
        <label className="block min-w-0 font-semibold">{hi ? 'किस्म' : 'Variety'}<select className="field mt-1" value={draft.variety} onChange={e => setDraft({ ...draft, variety: e.target.value, alert: draft.alert === 'price' ? 'off' : draft.alert, target: undefined })}>
          <option value="">{hi ? 'सभी किस्में' : 'All varieties'}</option>
          {currentCrop?.varieties.map(v => <option key={v.key} value={v.key}>{v[lang]}</option>)}
        </select></label>
        <label className="block min-w-0 font-semibold">{hi ? 'कब सूचना चाहिए?' : 'Alert me when'}<select className="field mt-1" value={draft.alert} onChange={e => setDraft({ ...draft, alert: e.target.value as Watch['alert'] })}>
          {modes.map(([key, label]) => <option disabled={key === 'buying' && !draft.district} key={key} value={key}>{label}</option>)}
        </select></label>
        {draft.alert !== 'off' && <label className="block min-w-0 font-semibold">{hi ? 'सूचना कहाँ दिखे?' : 'Alert delivery'}<select className="field mt-1" value={draft.delivery} onChange={e => setDraft({ ...draft, delivery: e.target.value as Watch['delivery'] })}>
          <option value="digest">{hi ? 'इसी पन्ने पर' : 'On this page'}</option>
          <option value="browser">{hi ? 'ऐप खुला हो तो ब्राउज़र सूचना' : 'Browser notification while using the app'}</option>
        </select></label>}
      </div>
      {districtError && <button type="button" className="btn btn-line btn-sm" onClick={() => setAttempt(n => n+1)}>{hi ? 'ज़िलों की सूची फिर खोलें' : 'Retry district list'}</button>}
      {draft.target && draft.alert === 'price' && <p>{hi ? 'आज या कल की रिपोर्ट' : 'Reports from today or yesterday'} · {draft.target.market} · {draft.target.variety} {draft.target.grade} · ≥ {rupees(draft.target.minPrice)} / {hi ? 'क्विंटल' : 'quintal'}</p>}
      <p>{hi ? 'ऐप खुला होने पर अपडेट जाँचे जाते हैं।' : 'Updates are checked while the app is open.'} {getAccount() ? (hi ? 'साइन इन होने पर पसंद आपके खाते में भी सहेजी जाती है।' : 'Your preferences also sync to your signed-in account.') : (hi ? 'पसंद इस डिवाइस पर सहेजी जाती है।' : 'Your preferences are saved on this device.')}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2"><button className="btn btn-primary" type="submit" disabled={!draft.crop || (draft.alert === 'buying' && !draft.district)}>{hi ? 'पसंद सहेजें' : 'Save preferences'}</button>
        <button className="btn btn-line btn-sm" type="button" onClick={() => setDraft(null)}>{hi ? 'रद्द करें' : 'Cancel'}</button></div>
    </form>}
    <div role="status">{note} {notifyError && (hi ? 'ब्राउज़र की अनुमति नहीं मिली। सूचना यहीं दिखेगी।' : 'Browser notifications are unavailable. Check alerts on this page.')}
      {removed && <button className="btn btn-line btn-sm" onClick={() => { updateWatch({ ...removed, removed:false }); setRemoved(null); setNote('') }}>{hi ? 'वापस लाएँ' : 'Undo removal'}</button>}</div>
    {!list.length && !draft && <div className="panel my-4 p-4 sm:p-5"><h2 className="h-sec">{hi ? 'आप किन फ़सलों का भाव देखना चाहते हैं?' : 'Which crops do you want to keep an eye on?'}</h2>
      <p>{hi ? 'एक फ़सल चुनें। अगली बार उसकी रिपोर्ट यहीं मिलेगी।' : 'Choose your first crop. Its reports will be here the next time you visit.'}</p></div>}
    {list.length > 0 && <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="h-sec">{hi ? 'मेरी फ़सलों के अपडेट' : 'Updates for my crops'}</h2>
      <button className="btn btn-line btn-sm" onClick={refresh} disabled={state === 'loading'}>{state === 'loading' ? (hi ? 'जाँच जारी…' : 'Checking…') : (hi ? 'फिर जाँचें' : 'Check for updates')}</button></div>}
    {state === 'failed' && list.length > 0 && <p role="status" className="note note-caution my-3">{hi ? 'नए अपडेट नहीं खुल पाए। पहले सहेजे अपडेट नीचे हैं।' : 'Could not refresh. Previously saved updates are shown where available.'}</p>}
    <div className="grid gap-4">{list.map(w => {
      const snap = snapshots[w.crop]?.scope === watchScope(w) ? snapshots[w.crop] : undefined
      const d = snap?.digest
      const r = d?.report
      const rule = d?.procurement
      const recent = pastAnswers().filter(p => p.crop === w.crop)
      const qp = new URLSearchParams({ crop:w.crop, view:'markets' })
      const changed = recent.length > 1 && (recent[0].action !== recent[1].action || recent[0].best !== recent[1].best)
      const statuses: Record<string, string[]> = { open:['Buying open', 'ख़रीद खुली है'], upcoming:['Buying opens later','ख़रीद बाद में खुलेगी'], over:['Buying window closed','ख़रीद अवधि समाप्त'], no_dates:['Dates unconfirmed','तारीख़ें तय नहीं'], by_district:['Choose a district for buying dates','ख़रीद की तारीख़ों के लिए ज़िला चुनें'], not_here:['No published window for this district','इस ज़िले की ख़रीद अवधि उपलब्ध नहीं'] }
      const signals = snap?.changes ?? []
      return <article className="panel grid gap-3 p-4 sm:p-5" key={w.crop}><header className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="h-sec">{cropTitle(w.crop)}</h3>
        <p>{districtTitle(w.district) || (hi ? 'पूरा उत्तर प्रदेश' : 'All Uttar Pradesh')}{w.variety && ' · '+(crops.find(c => c.key === w.crop)?.varieties.find(v => v.key === w.variety)?.[lang] || w.variety)}</p></div>
        <button className="btn btn-line btn-sm" onClick={() => edit(w,true)}>{hi ? 'पसंद बदलें' : 'Edit preferences'}</button></header>
        {w.alert !== 'off' && (w.snoozeUntil ?? 0) <= today && signals.includes(w.alert) &&
          <p role="status" className="note note-caution my-3"><strong>{hi ? 'आपकी सूचना' : 'Your alert'} · </strong>{updateLabels[w.alert][hi ? 1 : 0]}</p>}
        {signals.length > 0 && <div className="flex flex-wrap items-center gap-2">{signals.map(k => <Plate key={k}>{updateLabels[k][hi ? 1 : 0]}</Plate>)}<button className="btn btn-line btn-sm" onClick={() => markRead(w.crop)}>{hi ? 'पढ़ लिया' : 'Mark as read'}</button></div>}
        {d && <p className="cap">{hi ? 'जाँच की तारीख़' : 'Checked'} <time dateTime={d.today}>{day(d.today,lang,true)}</time></p>}
        {r ? <div className="grid gap-1 border-y border-lane py-3"><strong className="text-2xl">{rupees(r.modal_price)} <small className="text-base">/ {hi ? 'क्विंटल' : 'quintal'}</small></strong>
          <p>{mandiName(r.market,lang,r.name_hi ? {[r.market]: r.name_hi} : {})} · {r.variety} {r.grade} · {day(r.date,lang,true)}</p>
          {r.unusual && <p className="font-bold text-caution">{hi ? 'यह भाव बाक़ी मंडियों से बहुत अलग है: शायद लिखने में गलती। मंडी से पूछ लें।' : 'This price is far out of line with the rest of UP, likely an entry slip. Check with the mandi.'}</p>}
          {d?.previous && <p>{hi ? 'इसी मंडी, किस्म और ग्रेड का पिछला भाव' : 'Previous price for the same mandi, variety and grade'} · {rupees(d.previous.price)} · {day(d.previous.date,lang,true)}</p>}
          <p className="flex flex-wrap gap-x-4 gap-y-1"><Link className="link" to={'/mandi/'+encodeURIComponent(r.market)+'?'+new URLSearchParams({ crop:w.crop })}>{hi ? 'इस मंडी का भाव देखें' : 'Open this mandi'}</Link>
          <a className="link" href={source} rel="noreferrer" target="_blank">{hi ? 'स्रोत · एगमार्कनेट' : 'Source · Agmarknet'}</a></p>
        </div> : <p>{d ? (hi ? 'इन फ़िल्टरों के लिए हाल का भाव उपलब्ध नहीं है।' : 'No recent market report matches these preferences.') : (hi ? 'अभी कोई सहेजी रिपोर्ट नहीं है।' : 'No saved report yet.')}</p>}
        {rule?.has_msp && rule.status && <div className="grid gap-1"><strong>{statuses[rule.status]?.[hi ? 1 : 0] || rule.status}</strong>
          {rule.window?.start && rule.window.end && <p>{day(rule.window.start,lang,true)} – {day(rule.window.end,lang,true)}</p>}
          {rule.season && <p>{rule.season}{rule.msp_rs_per_qtl != null && <> · MSP {rupees(rule.msp_rs_per_qtl)} / {hi ? 'क्विंटल' : 'quintal'}</>}</p>}
          {(rule.window?.source_url || rule.source_url) && <a className="link" target="_blank" rel="noreferrer" href={rule.window?.source_url || rule.source_url}>{hi ? 'सरकारी स्रोत' : 'Official source'}</a>}
        </div>}
        {changed && <p>{recent[0].q === recent[1].q ? (hi ? 'इसी सवाल की सहेजी सलाह बदली। नए भाव और नियम देखें।' : 'Your saved decision changed for the same question. Review the price dates and rules.') : (hi ? 'आपके पिछले दो सवाल या बिक्री की जानकारी अलग थी।' : 'Your last two selling decisions used different question details.')}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2"><Link className="link" to={'/dashboard?'+qp} state={w.district ? { marketStart:{ district:w.district, village:'', quantity:'', unit:'qtl', vehicle:'', variety:w.variety } } : undefined}>{hi ? 'मंडी भाव देखें' : 'See mandi prices'}</Link>
          <Link className="link" to={'/schemes?'+new URLSearchParams({crop:w.crop,district:w.district})}>{hi ? 'योजना जाँचें' : 'Check schemes'}</Link>
          {recent[0] && <Link className="link" to={answerHref(recent[0])}>{hi ? 'पिछली सलाह' : 'Last advice'}</Link>}</div>
        <footer className="border-t border-lane pt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          {w.alert !== 'off' && <><span>{(w.snoozeUntil ?? 0) > today ? (hi ? 'सूचनाएँ रुकी हैं' : 'Alerts snoozed') : (hi ? 'सूचना चालू' : 'Alerts on')} · {updateLabels[w.alert][hi ? 1 : 0]}</span>
          <button className="btn btn-line btn-sm" onClick={() => updateWatch({ ...w, snoozeUntil:(w.snoozeUntil ?? 0) > today ? 0 : Date.now()+86400000 })}>{(w.snoozeUntil ?? 0) > today ? (hi ? 'फिर चालू करें' : 'Resume') : (hi ? '24 घंटे रोकें' : 'Snooze 24h')}</button>
          <button className="btn btn-line btn-sm" onClick={() => updateWatch({ ...w, alert:'off' })}>{hi ? 'सूचना बंद' : 'Turn off alerts'}</button></>}
          <button className="btn btn-line btn-sm" onClick={() => { updateWatch({ ...blank, crop:w.crop, removed:true }); setRemoved(w); setDraft(null); setNote(hi ? 'फ़सल हटाई गई।' : 'Crop removed.') }}>{hi ? 'फ़सल हटाएँ' : 'Unfollow crop'}</button>
        </footer></article>
    })}</div>
  </Page>
}
