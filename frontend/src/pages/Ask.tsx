import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { answerHref, ask, type NeedMore, type Slots } from '../lib/api'
import { allCrops } from '../lib/crops'
import { useUi } from '../lib/i18n'
import { useDictation } from '../lib/speech'

const EXAMPLES = [
  'मेरे पास 40 क्विंटल आलू है, बाराबंकी में, आज बेचूं या रुकूं?',
  'Hamre paas 30 kuntal dhan hai Sitapur mein, tractor se le jaabe. Aaj bechi ki ruki?',
  'हमरा लगे 40 क्विंटल आलू बा, ट्रैक्टर से लखनऊ ले जा सकत बानी, आज बेचीं कि रुकीं?',
]
const DISTRICTS = ['Lucknow', 'Barabanki', 'Sitapur', 'Unnao', 'Hardoi', 'Rae Bareli', 'Ayodhya', 'Sultanpur',
  'Kanpur Nagar', 'Lakhimpur Kheri', 'Bahraich', 'Gonda', 'Agra', 'Farrukhabad', 'Kannauj']

const copy = {
  en: {
    h1: 'Sell today, wait, or go to another mandi?',
    lead: 'Ask in Hindi, Awadhi or Bhojpuri. Say the crop, how much you have, and where you are.',
    label: 'Your question', speak: 'Speak your question', listening: 'Listening… tap to stop',
    micDenied: 'The microphone is blocked. Allow it in the browser, or type your question.',
    micFailed: 'Could not hear that. Try again, or type your question.', try: 'Try one of these', locate: 'Use my location', located: 'Location added',
    locating: 'Finding you…', locateFail: 'Could not get your location. Type your village or district instead.',
    submit: 'Get advice', working: 'Working it out…', more: 'A little more to go on',
    crop: 'Crop', qty: 'How much', unit: 'Unit', where: 'District', pick: 'Choose…',
    units: { qtl: 'quintal', bag: 'bori (50 kg)', kg: 'kg' },
    data: 'Prices: Agmarknet via data.gov.in, updated daily. Transport and mandi charges are estimates until field quotes arrive.',
    slip: 'Sold already? Check your sale slip: photograph it, and we check every sum and your rate.',
    schemes: 'Ask about a government scheme: MSP buying, payment, help for potato and pulses.',
    complaint: 'A problem? Payment late, weighed short, centre closed: find who handles it.',
  },
  hi: {
    h1: 'आज बेचें, रुकें, या दूसरी मंडी?',
    lead: 'हिंदी, अवधी या भोजपुरी में पूछें। फ़सल, कितना माल है और आप कहाँ हैं, बताएँ।',
    label: 'आपका सवाल', speak: 'बोलकर पूछें', listening: 'सुन रहे हैं… रोकने के लिए दबाएँ',
    micDenied: 'माइक की अनुमति नहीं है। ब्राउज़र में अनुमति दें, या सवाल लिखें।',
    micFailed: 'आवाज़ समझ नहीं आई। फिर से बोलें, या सवाल लिखें।', try: 'ऐसे पूछें', locate: 'मेरी जगह लें', located: 'जगह जुड़ गई',
    locating: 'जगह ढूँढ रहे हैं…', locateFail: 'जगह नहीं मिल पाई। अपना गाँव या ज़िला लिखें।',
    submit: 'सलाह लें', working: 'हिसाब लग रहा है…', more: 'थोड़ी और जानकारी चाहिए',
    crop: 'फ़सल', qty: 'कितना', unit: 'इकाई', where: 'ज़िला', pick: 'चुनें…',
    units: { qtl: 'क्विंटल', bag: 'बोरी (50 किलो)', kg: 'किलो' },
    data: 'भाव: एगमार्कनेट (data.gov.in), रोज़ अपडेट। भाड़ा और मंडी ख़र्च अभी अनुमानित हैं।',
    slip: 'बेच चुके हैं? अपनी बिक्री पर्ची जाँचें: फ़ोटो लें, हम हर जोड़-घटाव और आपकी दर जाँचेंगे।',
    schemes: 'सरकारी योजना के बारे में पूछें: MSP ख़रीद, भुगतान, आलू और दलहन के लिए मदद।',
    complaint: 'कोई शिकायत? भुगतान में देरी, कम तौल, केंद्र बंद: जानिए कौन सुनता है।',
  },
}

const field = 'min-h-12 w-full border-[1.5px] border-ink bg-paper px-3 text-base'

export default function Ask() {
  const { lang } = useUi()
  const c = copy[lang]
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null)
  const [locState, setLocState] = useState<'idle' | 'busy' | 'fail'>('idle')
  const [need, setNeed] = useState<NeedMore | null>(null)
  const [extra, setExtra] = useState<Partial<Slots>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [spoken, setSpoken] = useState(false)
  const mic = useDictation((t) => { setText(t); setSpoken(true); setNeed(null) })

  const locate = () => {
    if (!navigator.geolocation) return setLocState('fail')
    setLocState('busy')
    navigator.geolocation.getCurrentPosition(
      (p) => { setCoords({ lat: p.coords.latitude, lon: p.coords.longitude }); setLocState('idle') },
      () => setLocState('fail'), { timeout: 10000 })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim() && !need) return
    setBusy(true); setError('')
    try {
      const res = await ask({ text: text.trim() || undefined, slots: need ? { ...extra } : undefined,
        ...(coords ?? {}), channel: spoken ? 'web_voice' : 'web' })
      if (res.status === 'need_more') {
        setNeed(res)
        setExtra((x) => ({ unit: 'qtl', ...x }))
      } else navigate(answerHref(res))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const missing = new Set(need?.missing ?? [])
  return (
    <main className="mx-auto max-w-2xl px-4 pt-6 pb-12">
      <h1 className="font-display text-[2.125rem] leading-[1.05] text-balance">{c.h1}</h1>
      <p className="mt-2 max-w-[56ch] text-muted">{c.lead}</p>

      <form onSubmit={submit} className="mt-6 flex flex-col gap-4 border-t-2 border-ink pt-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-bold">{c.label}</span>
          <textarea value={text} onChange={(e) => { setText(e.target.value); if (!e.target.value) setSpoken(false) }} rows={3} lang="hi"
                    placeholder={EXAMPLES[0]}
                    className="w-full resize-y border-[1.5px] border-ink bg-paper px-3 py-2.5 text-lg leading-snug placeholder:text-muted" />
        </label>
        {mic.supported && (
          <div className="-mt-2 flex flex-col gap-1.5">
            <button type="button" onClick={() => mic.toggle(text.trim())} aria-pressed={mic.state === 'listening'}
                    className={`flex min-h-12 items-center gap-2 self-start border-[1.5px] border-ink px-4 font-semibold ${
                      mic.state === 'listening' ? 'bg-ink text-white' : 'hover:bg-paper-dim'}`}>
              <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 shrink-0">
                <rect x="5.5" y="1.5" width="5" height="8" fill="none" stroke="currentColor" strokeWidth="1.75" />
                <path d="M3 7.5v1a5 5 0 0 0 10 0v-1M8 13.5v1.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
              </svg>
              {mic.state === 'listening' ? c.listening : c.speak}
            </button>
            {(mic.state === 'denied' || mic.state === 'failed') && (
              <p role="alert" className="text-sm text-panchang">{mic.state === 'denied' ? c.micDenied : c.micFailed}</p>
            )}
          </div>
        )}

        <div>
          <span className="text-xs font-bold text-muted">{c.try}</span>
          <ul className="mt-1.5 flex flex-col gap-1.5">
            {EXAMPLES.map((ex) => (
              <li key={ex}>
                <button type="button" lang="hi" onClick={() => { setText(ex); setSpoken(false); setNeed(null) }}
                        className="min-h-11 w-full border border-rule px-3 py-2 text-left text-[0.95rem] leading-snug hover:border-ink">
                  {ex}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {need && (
          <fieldset className="flex flex-col gap-3 border-2 border-marigold bg-marigold-wash p-3">
            <legend className="bg-marigold px-2 text-sm font-bold">{c.more}</legend>
            {missing.has('crop') && (
              <label className="flex flex-col gap-1"><span className="text-sm font-semibold">{c.crop}</span>
                <select required className={field} value={extra.crop ?? ''} onChange={(e) => setExtra({ ...extra, crop: e.target.value })}>
                  <option value="" disabled>{c.pick}</option>
                  {allCrops().map((k) => <option key={k.key} value={k.key}>{k[lang]}</option>)}
                </select></label>
            )}
            {missing.has('quantity') && (
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <label className="flex flex-col gap-1"><span className="text-sm font-semibold">{c.qty}</span>
                  <input required type="number" inputMode="decimal" min="0.1" step="any" className={field}
                         value={extra.quantity ?? ''} onChange={(e) => setExtra({ ...extra, quantity: Number(e.target.value) })} /></label>
                <label className="flex flex-col gap-1"><span className="text-sm font-semibold">{c.unit}</span>
                  <select className={field} value={extra.unit ?? 'qtl'} onChange={(e) => setExtra({ ...extra, unit: e.target.value })}>
                    {Object.entries(c.units).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select></label>
              </div>
            )}
            {missing.has('location') && !coords && (
              <label className="flex flex-col gap-1"><span className="text-sm font-semibold">{c.where}</span>
                <select required className={field} value={extra.district ?? ''} onChange={(e) => setExtra({ ...extra, district: e.target.value })}>
                  <option value="" disabled>{c.pick}</option>
                  {DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select></label>
            )}
          </fieldset>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy}
                  className="min-h-12 bg-panchang px-6 text-lg font-bold text-white hover:bg-panchang-deep disabled:cursor-wait disabled:opacity-70">
            {busy ? c.working : c.submit}
          </button>
          <button type="button" onClick={locate} disabled={locState === 'busy'} aria-live="polite"
                  className="min-h-12 border-[1.5px] border-ink px-4 font-semibold hover:bg-paper-dim disabled:cursor-wait">
            {coords ? c.located : locState === 'busy' ? c.locating : c.locate}
          </button>
        </div>
        {locState === 'fail' && <p role="alert" className="text-sm text-panchang">{c.locateFail}</p>}
        {error && <p role="alert" className="border-2 border-panchang px-3 py-2 text-sm">{error}</p>}
      </form>

      <Link to="/slip" className="mt-8 flex min-h-12 items-center justify-between gap-3 border-2 border-ink px-4 py-2 font-semibold hover:bg-paper-dim">
        <span>{c.slip}</span><span aria-hidden="true">→</span>
      </Link>
      <Link to="/schemes" className="mt-2 flex min-h-12 items-center justify-between gap-3 border-2 border-ink px-4 py-2 font-semibold hover:bg-paper-dim">
        <span>{c.schemes}</span><span aria-hidden="true">→</span>
      </Link>
      <Link to="/complaint" className="mt-2 flex min-h-12 items-center justify-between gap-3 border-2 border-ink px-4 py-2 font-semibold hover:bg-paper-dim">
        <span>{c.complaint}</span><span aria-hidden="true">→</span>
      </Link>
      <p className="mt-10 border-t border-rule pt-3 text-xs text-muted">{c.data}</p>
    </main>
  )
}
