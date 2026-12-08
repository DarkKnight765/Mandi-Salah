import { useRef, useState, type FormEvent } from 'react'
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
const DISTRICTS = [
  ['Lucknow', 'लखनऊ'], ['Barabanki', 'बाराबंकी'], ['Sitapur', 'सीतापुर'], ['Unnao', 'उन्नाव'],
  ['Hardoi', 'हरदोई'], ['Rae Bareli', 'रायबरेली'], ['Ayodhya', 'अयोध्या'], ['Sultanpur', 'सुल्तानपुर'],
  ['Kanpur Nagar', 'कानपुर नगर'], ['Lakhimpur Kheri', 'लखीमपुर खीरी'], ['Bahraich', 'बहराइच'],
  ['Gonda', 'गोंडा'], ['Agra', 'आगरा'], ['Farrukhabad', 'फ़र्रुख़ाबाद'], ['Kannauj', 'कन्नौज'],
]

function districtKey(name?: string | null) {
  const district = name?.trim()
  return DISTRICTS.find(([, hi]) => hi === district)?.[0] ?? district
}

const copy = {
  en: {
    questionMode: 'Ask a question', detailsMode: 'Enter crop details', entryMode: 'How to ask',
    hint: 'Include your crop, quantity, and village or district.',
    label: 'Your question', speak: 'Speak your question', listening: 'Listening… tap to stop',
    micDenied: 'The microphone is blocked. Allow it in the browser, or type your question.',
    micFailed: 'Could not hear that. Try again, or type your question.', try: 'Try one of these', locate: 'Use my location', located: 'Remove my location',
    locating: 'Finding you…', locateFail: 'Could not get your location. Type your village or district instead.',
    empty: 'Enter your question or pick an example below.', failed: 'Advice could not load. Try submitting your question again.',
    submit: 'Get advice', working: 'Working it out…', more: 'A little more to go on',
    crop: 'Crop', qty: 'How much', unit: 'Unit', where: 'District', pick: 'Choose…',
    units: { qtl: 'quintal', bag: 'bori (50 kg)', kg: 'kg' },
  },
  hi: {
    questionMode: 'सवाल पूछें', detailsMode: 'फ़सल का विवरण भरें', entryMode: 'पूछने का तरीका',
    hint: 'फ़सल, मात्रा और अपना गाँव या ज़िला बताएँ।',
    label: 'आपका सवाल', speak: 'बोलकर पूछें', listening: 'सुन रहे हैं… रोकने के लिए दबाएँ',
    micDenied: 'माइक की अनुमति नहीं है। ब्राउज़र में अनुमति दें, या सवाल लिखें।',
    micFailed: 'आवाज़ समझ नहीं आई। फिर से बोलें, या सवाल लिखें।', try: 'ऐसे पूछें', locate: 'मेरी जगह लें', located: 'मेरी जगह हटाएँ',
    locating: 'जगह ढूँढ रहे हैं…', locateFail: 'जगह नहीं मिल पाई। अपना गाँव या ज़िला लिखें।',
    empty: 'अपना सवाल लिखें या नीचे से उदाहरण चुनें।', failed: 'सलाह नहीं मिल पाई। अपना सवाल फिर से भेजें।',
    submit: 'सलाह लें', working: 'हिसाब लग रहा है…', more: 'थोड़ी और जानकारी चाहिए',
    crop: 'फ़सल', qty: 'कितना', unit: 'इकाई', where: 'ज़िला', pick: 'चुनें…',
    units: { qtl: 'क्विंटल', bag: 'बोरी (50 किलो)', kg: 'किलो' },
  },
}

const field = 'min-h-12 w-full border-[1.5px] border-ink bg-paper px-3 text-base'

export default function AdviceForm() {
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
  const [questionError, setQuestionError] = useState(false)
  const [guided, setGuided] = useState(false)
  const [details, setDetails] = useState<Partial<Slots>>({ unit: 'qtl' })
  const fields = guided ? details : extra
  const setFields = guided ? setDetails : setExtra
  const question = useRef<HTMLTextAreaElement>(null)
  const [spoken, setSpoken] = useState(false)
  const mic = useDictation((t) => { setText(t); setSpoken(true); setNeed(null); setExtra({}); setQuestionError(false) })

  function selectMode(next: boolean) {
    if (mic.state === 'listening') mic.toggle()
    setGuided(next)
    setQuestionError(false)
    setError('')
  }

  const locate = () => {
    if (!navigator.geolocation) return setLocState('fail')
    setLocState('busy')
    navigator.geolocation.getCurrentPosition(
      (p) => { setCoords({ lat: p.coords.latitude, lon: p.coords.longitude }); setLocState('idle') },
      () => setLocState('fail'), { timeout: 10000 })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!guided && !text.trim() && !need) {
      setQuestionError(true)
      question.current?.focus()
      return
    }
    setBusy(true); setError('')
    try {
      const request = guided
        ? { slots: { ...details, district: coords ? null : districtKey(details.district) }, lang, channel: 'web' }
        : { text: text.trim() || undefined, slots: need ? { ...extra, district: districtKey(extra.district) } : undefined, channel: spoken ? 'web_voice' : 'web' }
      const res = await ask({ ...request, ...(coords ?? {}) })
      if (res.status === 'need_more') {
        setNeed(res)
        if (res.missing.includes('quantity')) setExtra((x) => ({ unit: res.slots.unit || 'qtl', ...x }))
      } else navigate(answerHref(res), { state: res })
    } catch {
      setError(c.failed)
    } finally {
      setBusy(false)
    }
  }

  const missing = new Set(guided ? ['crop', 'quantity', 'location'] : need?.missing ?? [])
  return (
      <form onSubmit={submit} aria-busy={busy} className="advice-form surface flex flex-col gap-3 p-4 sm:p-6">
        <div role="group" aria-label={c.entryMode} className="entry-modes">
          <button type="button" disabled={busy} aria-pressed={!guided} onClick={() => selectMode(false)}>{c.questionMode}</button>
          <button type="button" disabled={busy} aria-pressed={guided} onClick={() => selectMode(true)}>{c.detailsMode}</button>
        </div>
        {!guided && <label className="flex flex-col gap-1.5">
          <span className="text-base font-bold">{c.label}</span>
          <span id="question-hint" className="text-sm font-medium text-muted">{c.hint}</span>
          <textarea ref={question} value={text} aria-invalid={questionError} aria-describedby={questionError ? 'question-hint question-error' : 'question-hint'}
                    onChange={(e) => { setText(e.target.value); setQuestionError(false); setNeed(null); setExtra({}); setSpoken(false) }} rows={2} lang={lang} disabled={busy}
                    placeholder={lang === 'hi' ? EXAMPLES[0] : 'My crop is potato. I have 40 quintals in Barabanki. Where should I sell?'}
                    className="w-full rounded-xl resize-y border-[1.5px] border-ink bg-paper px-3 py-2.5 text-lg leading-snug placeholder:text-muted" />
        </label>}
        {questionError && <p id="question-error" role="alert" className="form-message">{c.empty}</p>}
        {!guided && mic.supported && (
          <div className="-mt-2 flex flex-col gap-1.5">
            <button type="button" disabled={busy} onClick={() => mic.toggle(text.trim())} aria-pressed={mic.state === 'listening'}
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

        {(guided || need) && (
          <fieldset disabled={busy} className={guided ? "guided-fields" : "guided-fields missing-fields"}>
            <legend className={guided ? "sr-only" : "font-bold"}>{guided ? c.detailsMode : c.more}</legend>
            {missing.has('crop') && (
              <label className="flex flex-col gap-1"><span className="text-sm font-semibold">{c.crop}</span>
                <select required className={field} value={fields.crop ?? ''} onChange={(e) => setFields({ ...fields, crop: e.target.value })}>
                  <option value="" disabled>{c.pick}</option>
                  {allCrops().map((k) => <option key={k.key} value={k.key}>{k[lang]}</option>)}
                </select></label>
            )}
            {missing.has('quantity') && (
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <label className="flex flex-col gap-1"><span className="text-sm font-semibold">{c.qty}</span>
                  <input required type="number" inputMode="decimal" min="0.1" step="any" className={field}
                         value={fields.quantity ?? ''} onChange={(e) => setFields({ ...fields, quantity: e.target.value ? Number(e.target.value) : null })} /></label>
                <label className="flex flex-col gap-1"><span className="text-sm font-semibold">{c.unit}</span>
                  <select className={field} value={fields.unit ?? 'qtl'} onChange={(e) => setFields({ ...fields, unit: e.target.value })}>
                    {Object.entries(c.units).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select></label>
              </div>
            )}
            {missing.has('location') && !coords && (
              <label className="flex flex-col gap-1"><span className="text-sm font-semibold">{c.where}</span>
                <input required pattern={'.*\\S.*'} list="advice-districts" className={field} value={fields.district ?? ''}
                       placeholder={lang === 'hi' ? 'जैसे बाराबंकी' : 'e.g. Barabanki'}
                       onChange={(e) => setFields({ ...fields, district: e.target.value })} />
                <datalist id="advice-districts">
                  {DISTRICTS.map(([en, hi]) => <option key={en} value={lang === 'hi' ? hi : en} />)}
                </datalist></label>
            )}
          </fieldset>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy || locState === 'busy'}
                  className="action-filled text-lg">
            {busy ? c.working : c.submit}
          </button>
          <button type="button" onClick={() => coords ? setCoords(null) : locate()} disabled={busy || locState === 'busy'} aria-live="polite"
                  className="action-outline">
            {coords ? c.located : locState === 'busy' ? c.locating : c.locate}
          </button>
        </div>
        {coords && <p role="status" className="text-sm text-muted">
          {lang === 'hi' ? 'सलाह माँगने पर आपकी जगह सवाल के साथ भेजी जाएगी।' : 'Your location will be sent with your question when you get advice.'}
        </p>}
        {locState === 'fail' && <p role="alert" className="form-message">{c.locateFail}</p>}
        {error && <p role="alert" className="form-message">{error}</p>}
        {!guided && <details className="examples">
          <summary className="cursor-pointer py-2 font-semibold text-ink">{c.try}</summary>
          <ul className="mt-1.5 flex flex-col gap-1.5">
            {EXAMPLES.map((ex) => (
              <li key={ex}>
                <button type="button" lang="hi" onClick={() => { setText(ex); setSpoken(false); setNeed(null); setExtra({}); setQuestionError(false); question.current?.focus() }}
                        className="min-h-11 w-full border border-rule px-3 py-2 text-left text-[0.95rem] leading-snug hover:border-ink">
                  {ex}
                </button>
              </li>
            ))}
          </ul>
        </details>}
        <Link className="advice-privacy" to="/privacy" target="_blank" rel="noopener">{lang === 'hi' ? 'आपके सवाल की जानकारी कैसे रखी जाती है' : 'How your question is stored'}
          <span aria-hidden="true" className="ml-1">↗</span><span className="sr-only">{lang === 'hi' ? ' (नए टैब में खुलेगा)' : ' (opens in a new tab)'}</span>
        </Link>
      </form>
  )
}
