// A farmer's complaint, routed: the AI (or keyword rules) only picks the problem and where it happened; the offices
// and numbers come from a sourced list. Nothing is forwarded; officials see only a count (problem, district, day).
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { sendComplaint, type ComplaintPick, type ComplaintReply } from '../lib/api'
import { day, useUi } from '../lib/i18n'
import { useDictation } from '../lib/speech'

const copy = {
  en: {
    h1: 'Report a problem', lead: 'Payment not received, weighed short, purchase centre closed, an extra fee taken? Say what happened and we tell you who handles it.',
    label: 'What happened?', send: 'Find who handles it', sending: 'Looking…', speak: 'Speak', listening: 'Listening…',
    examples: ['सीतापुर क्रय केंद्र पर 10 दिन से धान का पैसा नहीं आया', 'barabanki mandi me vyapari ne kam tola', 'kray kendra band mila, hardoi', 'आढ़ती ने कमीशन के नाम पर ज़्यादा पैसा काटा'],
    order: 'Contact them in this order', keep: 'Keep ready', call: 'Call', open: 'Open', source: 'Source',
    assumed: 'our assumption: no complaint line of its own was found',
    by: (b: string) => (b === 'rules' ? 'Problem picked by keyword rules.' : b === 'slip' ? 'Problem picked by code from your sale slip’s checks; the offices and numbers come from our checked list.' : `Problem picked by AI (${b}); the offices and numbers come from our checked list.`),
    fromSlip: 'From your sale slip:',
    counted: 'We don’t forward complaints. Only a count (the kind of problem, the district and the day) reaches officials, never your words.',
    notCounted: 'We don’t forward complaints, and nothing about this one was kept.', back: '← Ask about selling',
  },
  hi: {
    h1: 'शिकायत बताएँ', lead: 'भुगतान नहीं मिला, कम तौला, क्रय केंद्र बंद, ज़्यादा पैसा काटा? बताइए क्या हुआ, हम बताएँगे कौन सुनता है।',
    label: 'क्या हुआ?', send: 'कौन सुनेगा, बताइए', sending: 'देख रहे हैं…', speak: 'बोलें', listening: 'सुन रहे हैं…',
    examples: ['सीतापुर क्रय केंद्र पर 10 दिन से धान का पैसा नहीं आया', 'बाराबंकी मंडी में व्यापारी ने कम तौला', 'हरदोई में क्रय केंद्र बंद मिला', 'आढ़ती ने कमीशन के नाम पर ज़्यादा पैसा काटा'],
    order: 'इसी क्रम में संपर्क करें', keep: 'साथ रखें', call: 'फ़ोन करें', open: 'खोलें', source: 'स्रोत',
    assumed: 'हमारा अनुमान: इसकी अपनी शिकायत लाइन नहीं मिली',
    by: (b: string) => (b === 'rules' ? 'समस्या तय शब्दों से पहचानी गई।' : b === 'slip' ? 'समस्या आपकी बिक्री पर्ची की जाँच से कोड ने चुनी; दफ़्तर और नंबर हमारी जाँची सूची से हैं।' : `समस्या AI (${b}) ने पहचानी; दफ़्तर और नंबर हमारी जाँची सूची से हैं।`),
    fromSlip: 'आपकी बिक्री पर्ची से:',
    counted: 'हम शिकायत आगे नहीं भेजते। अधिकारियों तक सिर्फ़ गिनती (समस्या का प्रकार, ज़िला और दिन) पहुँचती है, आपके शब्द कभी नहीं।',
    notCounted: 'हम शिकायत आगे नहीं भेजते, और इस शिकायत का कुछ भी नहीं रखा गया।', back: '← बिक्री के बारे में पूछें',
  },
}

export default function Complaint() {
  const { lang } = useUi()
  const c = copy[lang]
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [r, setR] = useState<ComplaintReply | null>(null)
  const [error, setError] = useState('')
  const mic = useDictation(setText)

  const [sent, setSent] = useState('')
  const send = (q: string) => {
    if (q.trim().length < 3 || busy || (r && q.trim() === sent)) return     // counted once, not per press
    setSent(q.trim())
    setBusy(true)
    setError('')
    sendComplaint(q.trim(), lang).then(setR).catch((e: Error) => setError(e.message)).finally(() => setBusy(false))
  }
  const submit = (e: FormEvent) => { e.preventDefault(); send(text) }

  // opened from a failed slip check: the problem was picked by code; asked once, then the page forgets it (a reload
  // must not count it again)
  const location = useLocation()
  const navigate = useNavigate()
  const asked = useRef(false)
  useEffect(() => {
    const pick = (location.state as { pick?: ComplaintPick } | null)?.pick
    if (!pick || asked.current) return
    asked.current = true
    navigate(location.pathname, { replace: true, state: null })
    setBusy(true)
    sendComplaint('', lang, pick).then(setR).catch((e: Error) => setError(e.message)).finally(() => setBusy(false))
  }, [location, navigate, lang])

  return (
    <main className="mx-auto max-w-2xl px-4 pt-6 pb-12">
      <h1 className="font-display text-[2.125rem] leading-[1.05]">{c.h1}</h1>
      <p className="mt-2 max-w-[56ch] text-muted">{c.lead}</p>

      <form onSubmit={submit} className="mt-5 grid gap-2">
        <label className="flex flex-col gap-1 text-sm font-semibold">{c.label}
          <textarea value={text} onChange={(e) => setText(e.target.value)} lang="hi" maxLength={500} rows={3} placeholder={c.examples[0]}
                    className="w-full border-[1.5px] border-ink bg-paper px-3 py-2 text-[1.05rem] font-normal placeholder:text-muted" />
        </label>
        <div className="flex flex-wrap gap-2">
          {mic.supported && (
            <button type="button" onClick={() => mic.toggle(text.trim())} aria-pressed={mic.state === 'listening'}
                    className={`min-h-12 shrink-0 border-[1.5px] border-ink px-4 font-semibold ${mic.state === 'listening' ? 'bg-ink text-white' : 'hover:bg-paper-dim'}`}>
              {mic.state === 'listening' ? c.listening : c.speak}
            </button>
          )}
          <button type="submit" disabled={busy} className="min-h-12 grow bg-panchang px-5 font-bold text-white hover:bg-panchang-deep disabled:cursor-wait disabled:opacity-60 sm:grow-0">
            {busy ? c.sending : c.send}
          </button>
        </div>
      </form>
      <div className="mt-2 flex flex-wrap gap-2">
        {c.examples.map((x) => (
          <button key={x} type="button" onClick={() => { setText(x); send(x) }} disabled={busy} lang="hi"
                  className="min-h-10 border border-rule px-3 text-left text-sm hover:border-ink hover:bg-paper-dim">{x}</button>
        ))}
      </div>
      {error && <p role="alert" className="mt-3 text-panchang">{error}</p>}

      <div aria-live="polite">
        {r && (
          <article className="mt-5 border-2 border-ink">
            <header className="border-b border-ink bg-paper-dim px-4 py-2">
              <h2 className="text-[1.15rem] font-bold">{r.by === 'slip' && <span className="block text-xs font-semibold text-muted">{c.fromSlip}</span>}{r.label}</h2>
              {(r.where || r.district_label) && <p className="text-sm text-muted">{[r.where, r.district_label].filter(Boolean).join(' · ')}</p>}
            </header>
            <div className="px-4 py-3">
              <h3 className="text-xs font-bold tracking-wide text-muted uppercase">{c.order}</h3>
              <ol className="mt-1">
                {r.contacts.map((x, i) => (
                  <li key={x.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-rule py-2 last:border-b-0">
                    <span className="min-w-0"><b className="mr-1">{i + 1}.</b>{x.name}
                      <span className="block text-xs text-muted">
                        {c.source}: {x.source_url
                          ? <a href={x.source_url} target="_blank" rel="noreferrer" title={x.source} className="underline underline-offset-2">{new URL(x.source_url).hostname.replace(/^www\./, '')}</a>
                          : x.source} · {day(x.date, lang, true)}
                        {x.assumption && <> · {c.assumed}</>}
                      </span>
                    </span>
                    <span className="flex shrink-0 gap-2">
                      {x.phone && <a href={`tel:${x.phone.replaceAll('-', '')}`} className="inline-flex min-h-10 items-center border-[1.5px] border-ink px-3 font-bold no-underline hover:bg-paper-dim">{c.call} {x.phone}</a>}
                      {x.id === 'cm' && x.url && <a href={x.url} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center border-[1.5px] border-ink px-3 font-semibold no-underline hover:bg-paper-dim">{c.open} Jansunwai</a>}
                    </span>
                  </li>
                ))}
              </ol>
              <p className="mt-3"><b>{c.keep}:</b> {r.keep}</p>
            </div>
            <footer className="border-t border-rule px-4 py-2 text-xs text-muted">{c.by(r.by)}</footer>
          </article>
        )}
        {r && <p className="mt-2 text-sm text-muted">{r.counted ? c.counted : c.notCounted}</p>}
      </div>
      <p className="mt-8"><Link to="/" className="underline underline-offset-4">{c.back}</Link></p>
    </main>
  )
}
