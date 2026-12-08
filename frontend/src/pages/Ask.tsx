// The question: one overhead sign, one box to type or speak into, and three exits to the other tools.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Icon, Note, Page, Plate, Sign } from '../components/ui'
import { copy, EXAMPLES } from '../copy/ask'
import { answerHref, ask, type NeedMore, type Slots } from '../lib/api'
import { allCrops } from '../lib/crops'
import { useUi } from '../lib/i18n'
import { useDictation } from '../lib/speech'

export default function Ask() {
  const { lang } = useUi()
  const c = copy[lang]
  const navigate = useNavigate()
  const [guided, setGuided] = useState(false)
  // the crop-details form asks for the district before any answer, so it loads UP's 75 districts itself
  const [districts, setDistricts] = useState<{ en: string; hi: string }[]>([])
  useEffect(() => {
    if (!guided || districts.length) return
    const ctl = new AbortController()
    fetch('/api/schemes/districts', { signal: ctl.signal }).then((r) => (r.ok ? r.json() : [])).then(setDistricts).catch(() => {})
    return () => ctl.abort()
  }, [guided, districts.length])
  const [text, setText] = useState('')
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null)
  const [locState, setLocState] = useState<'idle' | 'busy' | 'fail'>('idle')
  const [need, setNeed] = useState<NeedMore | null>(null)
  const [extra, setExtra] = useState<Partial<Slots>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [spoken, setSpoken] = useState(false)
  const districtSelect = useRef<HTMLSelectElement>(null)
  const updateQuestion = (value: string, voice: boolean) => {
    setText(value)
    setSpoken(voice)
    setNeed(null)
  }
  const mic = useDictation((t) => updateQuestion(t, true))
  const listening = mic.state === 'listening'
  useEffect(() => {
    if (need?.missing.length === 1 && need.missing[0] === 'location') districtSelect.current?.focus()
  }, [need])

  const locate = () => {
    if (!navigator.geolocation) return setLocState('fail')
    setLocState('busy')
    navigator.geolocation.getCurrentPosition(
      (p) => { setCoords({ lat: p.coords.latitude, lon: p.coords.longitude }); setLocState('idle') },
      () => setLocState('fail'), { timeout: 10000 })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!guided && !text.trim() && !need) return
    setBusy(true); setError('')
    try {
      const res = await ask({ text: guided ? undefined : text.trim() || undefined, slots: need || guided ? { ...extra } : undefined,
        ...(guided ? { lang } : {}),
        ...(coords ?? {}), channel: !guided && spoken ? 'web_voice' : 'web' })
      if (res.status === 'need_more') {
        setNeed(res)
        setExtra({ ...res.slots, unit: res.slots.unit ?? 'qtl' })
      } else navigate(answerHref(res), { state: res })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const missing = new Set(guided ? ['crop', 'quantity', 'location'] : need?.missing ?? [])
  const exits: [string, string, 'green' | 'blue', 'camera' | 'rupee' | 'phone'][] = [
    ['/slip', c.slip, 'green', 'camera'], ['/schemes', c.schemes, 'blue', 'rupee'], ['/complaint', c.complaint, 'blue', 'phone'],
  ]
  return (
    <Page>
      <Sign arrive="ask" aria-labelledby="ask-h" className="!px-6 !py-6 sm:!px-8 sm:!py-7">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h1 id="ask-h" className="text-[2rem] font-extrabold leading-[1.08] tracking-[-0.015em] sm:text-[2.75rem]">{c.h1}</h1>
            <p className="mt-3 max-w-[48ch] text-[1.0625rem] leading-snug text-reflect">{c.lead}</p>
          </div>
          <Icon name="arrow" turn={45} className="mt-1 hidden size-14 text-reflect sm:block" />
        </div>
      </Sign>

      <form onSubmit={submit} aria-busy={busy} className="mt-5 flex flex-col gap-4 panel p-4 sm:p-5">
        {!guided && <label className="block">
          <span className="label">{c.label}</span>
          <textarea value={text} rows={3} lang="hi" placeholder={EXAMPLES[0]}
                    readOnly={busy} onChange={(e) => updateQuestion(e.target.value, false)}
                    className="field text-[1.125rem]" />
        </label>}
        <button type="button" className="link self-start" aria-pressed={guided} disabled={busy}
                onClick={() => { setGuided(!guided); setNeed(null); setError(''); setExtra({ unit: 'qtl' }) }}>
          {guided ? (lang === 'hi' ? 'सवाल लिखें' : 'Type a question') : (lang === 'hi' ? 'फ़सल का विवरण भरें' : 'Enter crop details')}
        </button>
        <div className="flex flex-wrap gap-2.5">
          {!guided && mic.supported && (
            <button type="button" onClick={() => mic.toggle(text.trim())} aria-pressed={listening}
                    className={`btn btn-line ${listening ? '!border-reflect !bg-reflect !text-asphalt' : ''}`}>
              <Icon name="mic" className={`size-5 ${listening ? 'motion-safe:animate-pulse' : ''}`} />
              {listening ? c.listening : c.speak}
            </button>
          )}
          <button type="button" onClick={locate} disabled={locState === 'busy'} aria-live="polite" className="btn btn-line">
            <Icon name={coords ? 'check' : 'pin'} className="size-5" />
            {coords ? c.located : locState === 'busy' ? c.locating : c.locate}
          </button>
        </div>
        {(mic.state === 'denied' || mic.state === 'failed') && (
          <Note kind="caution" role="alert">{mic.state === 'denied' ? c.micDenied : c.micFailed}</Note>
        )}
        {locState === 'fail' && <Note kind="caution" role="alert">{c.locateFail}</Note>}

        {!guided && <div>
          <p className="label">{c.try}</p>
          <ul className="flex flex-col gap-1.5">
            {EXAMPLES.map((ex) => (
              <li key={ex}>
                <button type="button" lang="hi" disabled={busy} onClick={() => updateQuestion(ex, false)}
                        className="flex min-h-11 w-full items-start gap-2.5 rounded-[6px] border border-lane px-3 py-2 text-left text-[0.95rem] leading-snug transition-colors hover:border-edge hover:bg-asphalt-3">
                  <Icon name="chevron" className="mt-[5px] size-3.5 text-muted" />{ex}
                </button>
              </li>
            ))}
          </ul>
        </div>}

        {(guided || need?.missing.some((field) => field !== 'location' || !coords)) && (
          <fieldset className="flex flex-col gap-3 rounded-[8px] border-2 border-caution bg-beacon/[0.07] p-3.5 pt-2">
            <legend className="flex items-center gap-1.5 px-1 font-bold text-caution">{guided ? (lang === 'hi' ? 'आपकी फ़सल और जगह' : 'Your crop and starting place') : <><Icon name="warn" className="size-4" />{c.more}</>}</legend>
            {missing.has('crop') && (
              <label className="block"><span className="label">{c.crop}</span>
                <select required className="field" value={extra.crop ?? ''} onChange={(e) => setExtra({ ...extra, crop: e.target.value })}>
                  <option value="" disabled>{c.pick}</option>
                  {allCrops().map((k) => <option key={k.key} value={k.key}>{k[lang]}</option>)}
                </select></label>
            )}
            {missing.has('quantity') && (
              <div className="grid grid-cols-[1fr_auto] gap-2.5">
                <label className="block"><span className="label">{c.qty}</span>
                  <input required type="number" inputMode="decimal" min="0.1" step="any" className="field font-bold"
                         value={extra.quantity ?? ''} onChange={(e) => setExtra({ ...extra, quantity: Number(e.target.value) })} /></label>
                <label className="block"><span className="label">{c.unit}</span>
                  <select className="field" value={extra.unit ?? 'qtl'} onChange={(e) => setExtra({ ...extra, unit: e.target.value })}>
                    {Object.entries(c.units).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select></label>
              </div>
            )}
            {missing.has('location') && !coords && (
              <div>
                {need && <p id="district-prompt" role="alert" className="mb-2">{need.slots.district ? c.districtUnavailable : c.chooseDistrict}</p>}
                <label htmlFor="ask-district" className="label">{c.where}</label>
                <select id="ask-district" ref={districtSelect} required aria-describedby={need ? 'district-prompt' : undefined} className="field"
                        value={extra.district ?? ''} onChange={(e) => setExtra({ ...extra, district: e.target.value })}>
                  <option value="" disabled>{c.pick}</option>
                  {[...(need?.districts ?? districts)].sort((a, b) => a[lang].localeCompare(b[lang], lang)).map((d) => (
                    <option key={d.en} value={d.en}>{d[lang]}</option>
                  ))}
                </select>
              </div>
            )}
          </fieldset>
        )}

        <button type="submit" disabled={busy} className="btn btn-primary min-h-13 text-[1.125rem] sm:self-start sm:px-8">
          {busy ? c.working : c.submit}<Icon name="arrow" turn={90} className="size-5" />
        </button>
        {error && <Note kind="stop" role="alert">{error}</Note>}
      </form>

      <nav aria-label={lang === 'hi' ? 'और काम' : 'More tools'} className="mt-8 flex flex-col gap-2.5">
        {exits.map(([to, label, tone, icon]) => (
          <Link key={to} to={to}
                className={`sign ${tone === 'blue' ? 'sign-blue' : ''} flex min-h-14 items-center gap-3.5 !py-3.5 no-underline transition-[filter,translate] duration-150 hover:-translate-y-0.5 hover:brightness-110 motion-reduce:hover:translate-y-0`}>
            <Icon name={icon} className="size-6 text-reflect" />
            <span className="min-w-0 flex-1 font-semibold leading-snug">{label}</span>
            <Icon name="arrow" turn={45} className="size-6" />
          </Link>
        ))}
      </nav>

      <p className="mt-10 flex flex-wrap items-center gap-1.5 border-t border-lane pt-4 text-[0.8125rem] text-muted">
        {c.data} <Plate assumed>{lang === 'hi' ? 'भाड़ा: अनुमानित' : 'transport: assumed'}</Plate>
      </p>
    </Page>
  )
}
