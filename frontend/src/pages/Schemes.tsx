// Scheme questions answered with the government's own words: the AI (or keyword rules) only picks which quoted
// passage answers; the page shows it as written, with its publisher, date and link. Nothing fits: the helpline.
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import SchemeFinder from '../components/SchemeFinder'
import { askScheme, listSchemes, type SchemeAnswer, type SchemeSource } from '../lib/api'
import { day, useUi } from '../lib/i18n'
import { useDictation } from '../lib/speech'

const copy = {
  en: {
    h1: 'Ask about a government scheme', lead: 'MSP buying, payment, registration, help for potato, pulses and oilseeds. The answer is the government’s own words, quoted with its source.',
    label: 'Your question', ask: 'Ask', asking: 'Looking…', speak: 'Speak', listening: 'Listening…',
    examples: ['dhan ka paisa kab milega?', 'आलू 700 से कम बिका तो कोई मदद मिलेगी?', 'arhar ki sarkari kharid hoti hai kya?', 'gehun bechne ke liye registration kahan karein?'],
    official: 'Government release', news: 'News report of an announcement', read: 'Read the source',
    by: (b: string) => (b === 'rules' ? 'Passage picked by keyword rules.' : `Passage picked by AI (${b}); the words are the source’s own.`),
    none: (h: string) => `We have no official passage that answers this. Call the toll-free helpline ${h}.`,
    unsure: (h: string) => `Not sure it fits your case? Toll-free helpline ${h}.`, all: 'Every source we answer from', back: '← Ask about selling',
  },
  hi: {
    h1: 'सरकारी योजना के बारे में पूछें', lead: 'MSP ख़रीद, भुगतान, पंजीकरण, आलू, दलहन और तिलहन के लिए मदद। जवाब सरकार के अपने शब्द हैं, स्रोत के साथ।',
    label: 'आपका सवाल', ask: 'पूछें', asking: 'देख रहे हैं…', speak: 'बोलें', listening: 'सुन रहे हैं…',
    examples: ['धान का पैसा कब मिलेगा?', 'आलू 700 से कम बिका तो कोई मदद मिलेगी?', 'अरहर की सरकारी ख़रीद होती है क्या?', 'गेहूं बेचने के लिए पंजीकरण कहाँ करें?'],
    official: 'सरकारी विज्ञप्ति', news: 'घोषणा की समाचार रिपोर्ट', read: 'स्रोत पढ़ें',
    by: (b: string) => (b === 'rules' ? 'अंश तय शब्दों से चुना गया।' : `अंश AI (${b}) ने चुना; शब्द स्रोत के अपने हैं।`),
    none: (h: string) => `इसका जवाब देने वाला कोई सरकारी अंश हमारे पास नहीं है। टोल-फ़्री हेल्पलाइन ${h} पर फ़ोन करें।`,
    unsure: (h: string) => `पक्का नहीं कि यह आपके मामले पर लागू है? टोल-फ़्री हेल्पलाइन ${h}।`, all: 'जिन स्रोतों से हम जवाब देते हैं', back: '← बिक्री के बारे में पूछें',
  },
}

export default function Schemes() {
  const { lang } = useUi()
  const c = copy[lang]
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [a, setA] = useState<SchemeAnswer | null>(null)
  const [error, setError] = useState('')
  const [sources, setSources] = useState<SchemeSource[]>([])
  const mic = useDictation(setText)
  useEffect(() => { listSchemes().then(setSources).catch(() => {}) }, [])

  const ask = (q: string) => {
    if (q.trim().length < 2 || busy) return
    setBusy(true)
    setError('')
    askScheme(q.trim()).then(setA).catch((e: Error) => setError(e.message)).finally(() => setBusy(false))
  }
  const submit = (e: FormEvent) => { e.preventDefault(); ask(text) }
  const p = a?.passage

  return (
    <main className="mx-auto max-w-6xl px-4 pt-6 pb-12">
      <SchemeFinder />
      <details className="surface mt-6 p-4 sm:p-6">
        <summary className="font-bold">{c.h1}</summary>

      <p className="mt-2 max-w-[56ch] text-muted">{c.lead}</p>

      <form onSubmit={submit} className="mt-5 flex flex-wrap gap-2">
        <label className="min-w-0 grow basis-full sm:basis-64">
          <span className="sr-only">{c.label}</span>
          <input value={text} onChange={(e) => setText(e.target.value)} lang="hi" maxLength={300} placeholder={c.examples[0]}
                 className="min-h-12 w-full border-[1.5px] border-ink bg-paper px-3 text-[1.05rem] placeholder:text-muted" />
        </label>
        {mic.supported && (
          <button type="button" onClick={() => mic.toggle(text.trim())} aria-pressed={mic.state === 'listening'}
                  className={`min-h-12 shrink-0 border-[1.5px] border-ink px-4 font-semibold ${mic.state === 'listening' ? 'bg-ink text-white' : 'hover:bg-paper-dim'}`}>
            {mic.state === 'listening' ? c.listening : c.speak}
          </button>
        )}
        <button type="submit" disabled={busy} className="min-h-12 shrink-0 bg-panchang px-5 font-bold text-white hover:bg-panchang-deep disabled:cursor-wait disabled:opacity-60">
          {busy ? c.asking : c.ask}
        </button>
      </form>
      <div className="mt-2 flex flex-wrap gap-2">
        {c.examples.map((x) => (
          <button key={x} type="button" onClick={() => { setText(x); ask(x) }} disabled={busy} lang="hi"
                  className="min-h-10 border border-rule px-3 text-left text-sm hover:border-ink hover:bg-paper-dim">{x}</button>
        ))}
      </div>
      {error && <p role="alert" className="mt-3 text-panchang">{error}</p>}

      <div aria-live="polite">
        {a && !p && <p className="mt-5 border-l-4 border-marigold pl-3">{c.none(a.helpline)}</p>}
        {a && p && (
          <article className="mt-5 border-2 border-ink">
            <header className="border-b border-ink bg-paper-dim px-4 py-2">
              <h2 className="font-bold">{p.title[lang]}</h2>
              <p className="text-xs text-muted">{p.official ? c.official : c.news} · {p.publisher} · {day(p.date, lang, true)}</p>
            </header>
            <blockquote lang={p.lang} className="px-4 py-3 text-[1.05rem] leading-snug whitespace-pre-line">“{p.quote}”</blockquote>
            <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-rule px-4 py-2">
              <a href={p.url} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-4">{c.read}</a>
              <span className="text-xs text-muted">{c.by(a.by)}</span>
            </footer>
          </article>
        )}
        {a && p && <p className="mt-2 text-sm text-muted">{c.unsure(a.helpline)}</p>}
      </div>

      {sources.length > 0 && (
        <details className="mt-8 border-t-2 border-ink pt-2">
          <summary className="min-h-11 cursor-pointer py-2 font-bold">{c.all} ({sources.length})</summary>
          <ul className="text-sm">
            {sources.map((s) => (
              <li key={s.id} className="border-b border-rule py-2">
                <a href={s.url} target="_blank" rel="noreferrer" className="font-semibold">{s.title[lang]}</a>
                <span className="block text-xs text-muted">{s.official ? c.official : c.news} · {s.publisher} · {day(s.date, lang, true)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      </details>
      <p className="mt-8"><Link to="/ask" className="underline underline-offset-4">{c.back}</Link></p>
    </main>
  )
}
