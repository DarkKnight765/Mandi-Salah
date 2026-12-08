import { useEffect, useId, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { day, rupees, useUi } from '../lib/i18n'
import type { Msp } from '../lib/api'
import { getMine } from '../lib/mine'
import { allCrops } from '../lib/crops'
import { Icon, Loading, Note, Plate } from './ui'

type Profile = {
  crop: string; district: string; sale_date: string; need: string
  registration: string; land: string; insured: string
}
type Question = 'registration' | 'land' | 'insured'
type Card = {
  id: string; title: string; reason: string; check: string; action: string; url: string; source: string
  reviewed: string; status: string; documents?: string; season?: string
  window?: { start?: string; end?: string; source?: string } | null
}
type Result = { matches: Card[]; questions: Question[]; sale_date: string; msp: Msp }
type Progress = { status: string; date?: string }
type Statuses = Record<string, Progress>
type District = { en: string; hi: string }

const profileKey = 'mandi-scheme-profile-v1'
const progressKey = 'mandi-scheme-progress-v1'
const choices = {
  need: [['all', 'Show all support', 'सभी मदद देखें'], ['selling', 'Selling and MSP', 'बिक्री और MSP'], ['storage', 'Storage', 'भंडारण'], ['loss', 'Crop loss', 'फ़सल का नुकसान'], ['income', 'Income support', 'आय सहायता']],
  registration: [['unknown', 'I don’t know', 'मालूम नहीं'], ['yes', 'Yes', 'हाँ'], ['no', 'No', 'नहीं']],
  land: [['unknown', 'Skip for now', 'अभी छोड़ें'], ['family_owned', 'Family owns cultivable land', 'परिवार के नाम खेती की ज़मीन है'], ['tenant_only', 'Only rented land, none owned by family', 'सिर्फ़ किराये की ज़मीन, परिवार के नाम ज़मीन नहीं']],
  insured: [['unknown', 'I don’t know', 'मालूम नहीं'], ['yes', 'Insured for this season', 'इस मौसम का बीमा है'], ['no', 'No policy this season', 'इस मौसम की पॉलिसी नहीं है']],
  progress: [['', 'Choose progress', 'स्थिति चुनें'], ['applied', 'Applied', 'आवेदन किया'], ['receiving', 'Already receiving', 'पहले से लाभ मिल रहा है'], ['remind', 'Remind me here', 'यहाँ याद दिलाएँ'], ['dismissed', 'Not relevant', 'मेरे लिए लागू नहीं']],
} as const

const questionLabels = {
  registration: ['Is your registration or Farmer ID ready?', 'क्या पंजीकरण या फ़ार्मर आईडी तैयार है?'],
  land: ['Does your family own cultivable land?', 'क्या परिवार के नाम खेती की ज़मीन है?'],
  insured: ['Is this crop insured for this season?', 'क्या इस फ़सल का इस मौसम के लिए बीमा है?'],
} as const

const statuses: Record<string, [string, string]> = {
  open: ['Window open on selected date', 'चुनी तारीख़ पर ख़रीद चालू'],
  upcoming: ['Buying starts later', 'ख़रीद बाद में शुरू होगी'],
  over: ['Buying window ended', 'ख़रीद की अवधि समाप्त'],
  no_dates: ['Buying dates unconfirmed', 'ख़रीद की तारीख़ों की पुष्टि बाक़ी'],
  not_here: ['No listed window in this district', 'इस ज़िले की अवधि सूची में नहीं है'],
  by_district: ['Choose a district to check dates', 'तारीख़ों के लिए ज़िला चुनें'],
  possible: ['Check eligibility', 'पात्रता जाँचें'],
  reported: ['Government order unverified', 'सरकारी आदेश की पुष्टि बाक़ी'],
}

function readLocal<T>(key: string): T | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null')
    return value && typeof value === 'object' && !Array.isArray(value) ? value as T : null
  } catch { return null }
}

function writeLocal(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch { return false }
}

function today() {
  const p = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
  return ['year', 'month', 'day'].map(k => p.find(x => x.type === k)?.value).join('-')
}

export default function SchemeFinder() {
  const { lang } = useUi()
  const crops = allCrops()
  const hi = lang === 'hi'
  const i = hi ? 2 : 1
  const t = (en: string, hindi: string) => hi ? hindi : en
  const [params] = useSearchParams()
  const { state } = useLocation()
  const prefix = useId()
  const [profile, setProfile] = useState<Profile>(() => {
    const saved = readLocal<Profile>(profileKey)
    const mine = getMine()
    const incomingCrop = params.get('crop')
    const incomingDate = params.get('date')
    return {
      crop: incomingCrop ?? saved?.crop ?? mine?.slots.crop ?? '',
      district: params.get('district') ?? saved?.district ?? mine?.slots.district ?? '',
      sale_date: incomingDate && incomingDate >= today() && /^\d{4}-\d{2}-\d{2}$/.test(incomingDate) ? incomingDate : saved?.sale_date && saved.sale_date >= today() ? saved.sale_date : today(),
      need: saved?.need ?? 'all', land: saved?.land ?? 'unknown',
      registration: saved?.registration ?? 'unknown', insured: incomingCrop && incomingCrop !== saved?.crop ? 'unknown' : saved?.insured ?? 'unknown',
    }
  })
  const [districts, setDistricts] = useState<District[]>([])
  const [districtError, setDistrictError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [response, setResponse] = useState<{ key: string; context: string; data?: Result; failed?: boolean }>()
  const [progress, setProgress] = useState<Statuses>(() => readLocal<Statuses>(progressKey) ?? {})
  const [includeTracked, setIncludeTracked] = useState(false)
  const [saveNote, setSaveNote] = useState('')
  const [savedProfile, setSavedProfile] = useState(() => !!readLocal<Profile>(profileKey))
  const request = JSON.stringify({ ...profile, sale_date: profile.sale_date || null, variety: params.get('crop') === profile.crop ? params.get('variety') : null, language: lang })
  // Include retries in the key so prior errors disappear immediately when a retry starts.
  const key = request + ':' + attempt
  const context = [profile.crop, profile.need, profile.district, profile.sale_date].join('|')
  const result = response?.key === key ? response.data : undefined
  const failed = response?.key === key && response.failed
  const chosenCrop = crops.find(item => item.key === profile.crop)
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/schemes/districts', { signal: controller.signal }).then(async r => {
      if (!r.ok) throw new Error()
      const rows: District[] = await r.json()
      setDistricts(rows)
      setDistrictError(false)
    }).catch(() => { if (!controller.signal.aborted) setDistrictError(true) })
    return () => controller.abort()
  }, [attempt])
  useEffect(() => {
    if (!chosenCrop) return
    const controller = new AbortController()
    fetch('/api/schemes/discover', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: request, signal: controller.signal })
      .then(async r => {
        if (!r.ok) throw new Error()
        const data: Result = await r.json()
        if (!controller.signal.aborted) setResponse({ key, context, data })
      }).catch(() => { if (!controller.signal.aborted) setResponse({ key, context, failed: true }) })
    return () => controller.abort()
  }, [key, request, chosenCrop, context])
  function change(name: keyof Profile, value: string) {
    setSaveNote('')
    setProfile(prev => ({ ...prev, ...(name === 'crop' && value !== prev.crop ? { insured: 'unknown' } : {}), [name]: value }))
  }
  function track(id: string, value: Progress) {
    const next = { ...progress }
    if (value.status) next[id] = value
    else delete next[id]
    setProgress(next)
    if (!writeLocal(progressKey, next)) setSaveNote(t('Progress is available for this visit only.', 'स्थिति सिर्फ़ इस बार उपलब्ध है।'))
  }
  function saveProfile() {
    const ok = writeLocal(profileKey, profile)
    setSavedProfile(ok)
    setSaveNote(ok ? t('Farm details saved on this device.', 'जानकारी इस डिवाइस पर सहेजी गई।') : t('Storage is unavailable on this device.', 'इस डिवाइस पर सहेजना उपलब्ध नहीं है।'))
  }
  const questions = response?.context === context ? response.data?.questions ?? [] : []
  const progressId = (card: Card) => [card.id, card.season || '', card.id === 'pmfby' ? profile.crop + ':' + profile.sale_date.slice(0, 4) : '', card.id === 'pm-kisan' ? '' : profile.district].join('|')
  const active = (card: Card) => !['dismissed', 'receiving', 'applied'].includes(progress[progressId(card)]?.status ?? '')
  const all = result?.matches ?? []
  const visible = all.filter(card => includeTracked || active(card))
  const tracked = all.filter(card => !active(card)).length
  const compareLink = '/dashboard?view=markets&crop=' + encodeURIComponent(profile.crop)
  const mine = getMine()
  const sameFarm = mine?.slots.crop === profile.crop && mine.slots.district === profile.district
  const compareState = profile.district ? { marketStart: { district: profile.district, village: sameFarm ? mine?.slots.village ?? '' : '',
    quantity: sameFarm && mine?.slots.quantity ? String(mine.slots.quantity) : '', unit: sameFarm ? mine?.slots.unit ?? 'qtl' : 'qtl',
    vehicle: sameFarm ? mine?.slots.vehicle ?? '' : '', variety: sameFarm ? mine?.slots.variety ?? '' : '' } } : undefined
  const returnTo = typeof state?.fromAnswer === 'string' && state.fromAnswer.startsWith('/answer/') ? state.fromAnswer : null

  return <div className="border-t border-lane pt-4 pb-2">
    <p className="text-muted">{t('Choose your crop to check selling windows, possible benefits and what to verify next.', 'फ़सल चुनें और देखें कि ख़रीद कब है, कौन सी मदद मिल सकती है और आगे क्या जाँचना है।')}</p>
    <div className="mt-4 grid gap-6">
      <section className="grid min-w-0 gap-3" aria-labelledby={prefix + 'farm'}>
        <h2 className="h-sec" id={prefix + 'farm'}>{t('Your farm in Uttar Pradesh', 'उत्तर प्रदेश में आपका खेत')}</h2>
        <label className="block min-w-0 font-semibold">{t('Crop', 'फ़सल')}<select className="field mt-1" value={profile.crop} onChange={e => change('crop', e.target.value)}>
          <option value="">{t('Choose your crop', 'अपनी फ़सल चुनें')}</option>
          {crops.map(c => <option key={c.key} value={c.key}>{c[lang]}</option>)}
        </select></label>
        <label className="block min-w-0 font-semibold">{t('District', 'ज़िला')}<select className="field mt-1" value={profile.district} onChange={e => change('district', e.target.value)}>
          <option value="">{t('Skip for now', 'अभी छोड़ें')}</option>
          {profile.district && !districts.some(d => d.en === profile.district) && <option value={profile.district}>{profile.district}</option>}
          {districts.map(d => <option key={d.en} value={d.en}>{d[lang]}</option>)}
        </select></label>
        {districtError && <button type="button" className="btn btn-line btn-sm" onClick={() => setAttempt(n => n + 1)}>{t('Reload district list', 'ज़िलों की सूची फिर खोलें')}</button>}
        <label className="block min-w-0 font-semibold">{t('What help do you want?', 'किस चीज़ में मदद चाहिए?')}<select className="field mt-1" value={profile.need} onChange={e => change('need', e.target.value)}>
          {choices.need.map(v => <option value={v[0]} key={v[0]}>{v[i]}</option>)}
        </select></label>
        {['all', 'selling'].includes(profile.need) && <label className="block min-w-0 font-semibold">{t('Intended sale date', 'बिक्री की तारीख़')}<input className="field mt-1" type="date" min={today()} value={profile.sale_date} onChange={e => change('sale_date', e.target.value)} /></label>}
        {questions.map(q => <label key={q} className="block min-w-0 font-semibold">{questionLabels[q][hi ? 1 : 0]}<select className="field mt-1" value={profile[q]} onChange={e => change(q, e.target.value)}>
          {choices[q].map(v => <option value={v[0]} key={v[0]}>{v[i]}</option>)}
        </select></label>)}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={!chosenCrop} className="btn btn-line btn-sm" onClick={saveProfile}>{t('Save farm details', 'खेत की जानकारी सहेजें')}</button>
          {savedProfile && <button type="button" className="btn btn-line btn-sm" onClick={() => {
            if (writeLocal(profileKey, null)) { setSavedProfile(false); setSaveNote(t('Saved profile removed from this device.', 'इस डिवाइस से सहेजी जानकारी हट गई।')) }
          }}>{t('Forget saved profile', 'सहेजी जानकारी हटाएँ')}</button>}
        </div>
        {saveNote && <p role="status">{saveNote}</p>}
      </section>

      <section className="grid min-w-0 gap-3" aria-labelledby={prefix + 'matches'}>
        <header><h2 className="h-sec" id={prefix + 'matches'}>{t('Support to check', 'इन योजनाओं को जाँचें')}</h2>
          {chosenCrop && <p className="text-muted">{[chosenCrop[lang], districts.find(d => d.en === profile.district)?.[lang] ?? profile.district].filter(Boolean).join(' · ')}</p>}
        </header>
        {!chosenCrop && <p className="text-muted">{t('Choose a crop to see matches. You can skip questions you are unsure about.', 'योजनाएँ देखने के लिए फ़सल चुनें। जिन सवालों का जवाब मालूम नहीं, वे छोड़ सकते हैं।')}</p>}
        {chosenCrop && !result && !failed && <Loading>{t('Checking the published rules…', 'प्रकाशित नियम जाँचे जा रहे हैं…')}</Loading>}
        {failed && <Note role="alert" kind="stop">{t('Scheme information could not load.', 'योजनाओं की जानकारी नहीं खुली।')} <button type="button" className="btn btn-line btn-sm" onClick={() => setAttempt(n => n + 1)}>{t('Try again', 'फिर कोशिश करें')}</button></Note>}
        {result && <>
          {tracked > 0 && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={includeTracked} onChange={e => setIncludeTracked(e.target.checked)} />
            {t(`Show handled or dismissed matches (${tracked})`, `देखी या हटाई गई योजनाएँ दिखाएँ (${tracked})`)}</label>}
          {!visible.length && <p className="text-muted">{tracked ? t('You have handled the matching schemes. Show them above to make changes.', 'मिलती योजनाएँ आप देख चुके हैं। उन्हें ऊपर से फिर दिखाएँ।') :
            t('No matching listing for these answers. Change the type of help or check the national scheme directory.', 'इन जवाबों के लिए कोई योजना नहीं मिली। मदद का प्रकार बदलें या राष्ट्रीय योजना सूची देखें।')} <a className="link" href="https://www.myscheme.gov.in/" target="_blank" rel="noreferrer">myScheme ↗</a></p>}
          {visible.map(card => {
            const id = progressId(card)
            const item = progress[id]
            const due = item?.status === 'remind' && item.date && item.date <= today()
            return <article key={card.id} className="panel grid gap-3 p-4">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><h3 className="h-sec">{card.title}</h3>
                <Plate>{(statuses[card.status] ?? statuses.possible)[hi ? 1 : 0]}</Plate></div>
              <p>{card.reason}</p>
              {card.id.startsWith('up-centre-') && <>
                {result.msp.msp_rs_per_qtl && <p><strong>{rupees(result.msp.msp_rs_per_qtl)} / {t('quintal', 'क्विंटल')}</strong> · {card.season}</p>}
                {card.window?.start && card.window.end && <p>{t('Published buying window', 'प्रकाशित ख़रीद अवधि')} · {day(card.window.start, lang, true)} – {day(card.window.end, lang, true)}</p>}
                {result.msp.quality?.moisture_max_pct && <p>{t('Maximum moisture', 'अधिकतम नमी')} · {result.msp.quality.moisture_max_pct}%</p>}
              </>}
              <div className="border-t border-lane pt-2"><strong>{t('Your next step', 'अगला क़दम')}</strong><p>{card.check}</p></div>
              <div className="flex flex-wrap items-center gap-2"><a className="btn btn-line btn-sm" href={card.url} target="_blank" rel="noreferrer">{card.action} ↗</a>
                {card.status === 'open' && <Link className="link" to={returnTo ?? compareLink} state={returnTo ? undefined : compareState}>{t('Compare selling options', 'बिक्री के विकल्पों की तुलना करें')}</Link>}</div>
              <details className="group/details border-y border-lane"><summary className="flex min-h-11 cursor-pointer items-center gap-2 font-bold"><Icon name="chevron" className="size-4 group-open/details:rotate-90" />{t('Documents, dates and source', 'दस्तावेज़, तारीख़ें और स्रोत')}</summary>
                <p>{card.documents || t('Confirm the required documents on the linked source or with the local office.', 'ज़रूरी दस्तावेज़ की पुष्टि स्रोत या स्थानीय कार्यालय से करें।')}</p>
                <p>{t('Application deadline', 'आवेदन की अंतिम तारीख़')} · {t('Confirm with the issuing office.', 'संबंधित कार्यालय से पुष्टि करें।')}</p>
                <a className="link" href={card.source} target="_blank" rel="noreferrer">{t('Read source', 'स्रोत पढ़ें')} ↗</a> · {t('Last reviewed', 'पिछली जाँच')} {day(card.reviewed, lang, true)}
              </details>
              <label className="block min-w-0 font-semibold">{t('My progress on this device', 'इस डिवाइस पर मेरी स्थिति')}<select className="field mt-1" value={item?.status || ''} onChange={e => track(id, { status: e.target.value, ...(e.target.value === 'remind' ? { date: today() } : {}) })}>
                {choices.progress.map(v => <option key={v[0]} value={v[0]}>{v[i]}</option>)}
              </select></label>
              {item?.status === 'remind' && <label className="block min-w-0 font-semibold">{t('Show reminder here from', 'इस तारीख़ से यहाँ याद दिलाएँ')}<input className="field mt-1" type="date" value={item.date ?? ''} onChange={e => track(id, { status: 'remind', date: e.target.value })} /></label>}
              {due && <p role="status" className="border-t border-lane pt-2">{t('Reminder due. Review your next step.', 'याद दिलाने का दिन आ गया है। अगला क़दम देखें।')}</p>}
            </article>
          })}
        </>}
        {returnTo && <Link className="btn btn-line btn-sm" to={returnTo}>{t('Back to my selling advice', 'मेरी बिक्री की सलाह पर लौटें')}</Link>}
      </section>
    </div>
  </div>
}
