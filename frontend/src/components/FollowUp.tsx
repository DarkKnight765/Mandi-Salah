// A follow-up under the answer. Change one thing (crop, load, place, vehicle) and the engine works the advice out
// again (a new answer page); ask about this answer and the reply is one of its own checked parts, which the AI only
// picks (backend: language/followup.py).
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { answerHref, followup, type Advice, type FollowReply } from '../lib/api'
import { useUi } from '../lib/i18n'
import { useDictation } from '../lib/speech'

export default function FollowUp({ data }: { data: Advice }) {
  const { t } = useUi()
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [thread, setThread] = useState<{ asked: string; reply: FollowReply }[]>([])
  const mic = useDictation(setText)
  const f = data.facts

  const send = (asked: string) => {
    asked = asked.trim()
    if (!asked || busy) return
    setBusy(true); setError('')
    followup({ id: data.id, q: data.q, text: asked, lang: data.answer.lang })
      .then((r) => {
        if (r.kind === 'answer') return navigate(answerHref(r))
        setThread((th) => [...th, { asked, reply: r }])
        setText('')
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setBusy(false))
  }
  const submit = (e: FormEvent) => { e.preventDefault(); send(text) }

  const qty = data.slots.unit === 'qtl' && data.slots.quantity ? Math.round(data.slots.quantity * 2) : null
  const examples = [
    ...(f.best_mandi ? [t.fuWhy] : []),
    ...(qty ? [t.fuMore(qty)] : []),
    ...(f.msp?.buying === 'centres' ? [t.fuDocs, t.fuMoisture] : f.calendar ? [t.fuOutlook] : []),
  ]

  return (
    <section aria-labelledby="fu-h" className="mt-4 border-t-2 border-ink pt-3">
      <h2 id="fu-h" className="font-semibold">{t.fuTitle}</h2>
      <p className="mt-0.5 max-w-[60ch] text-sm text-muted">{t.fuHint}</p>

      {thread.map(({ asked, reply }, i) => (
        <div key={i} className="mt-3">
          <p className="text-sm text-muted italic">“{asked}”</p>
          <p lang={reply.lang === 'en' ? 'en' : 'hi'} className="mt-1 border-l-4 border-ink bg-paper-dim px-3 py-2 leading-snug">
            {reply.text}
          </p>
          <p className="mt-1 text-xs text-muted">
            {reply.by === 'llm' ? t.fuPickedAi(reply.model.split('/').pop() ?? reply.model) : t.fuPickedRules}
          </p>
        </div>
      ))}

      <form onSubmit={submit} className="mt-3 flex flex-wrap gap-2">
        <label className="min-w-0 flex-1 basis-56">
          <span className="sr-only">{t.fuTitle}</span>
          <input value={text} onChange={(e) => setText(e.target.value)} lang="hi" maxLength={300} disabled={busy}
                 placeholder={t.fuPlaceholder}
                 className="min-h-11 w-full border-[1.5px] border-ink bg-paper px-3 placeholder:text-muted disabled:cursor-wait" />
        </label>
        {mic.supported && (
          <button type="button" onClick={() => mic.toggle(text.trim())} aria-pressed={mic.state === 'listening'}
                  aria-label={mic.state === 'listening' ? t.fuListening : t.fuSpeak}
                  className={`flex min-h-11 min-w-11 items-center justify-center border-[1.5px] border-ink ${
                    mic.state === 'listening' ? 'bg-ink text-white' : 'hover:bg-paper-dim'}`}>
            <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 shrink-0">
              <rect x="5.5" y="1.5" width="5" height="8" fill="none" stroke="currentColor" strokeWidth="1.75" />
              <path d="M3 7.5v1a5 5 0 0 0 10 0v-1M8 13.5v1.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
            </svg>
          </button>
        )}
        <button type="submit" disabled={busy || !text.trim()} aria-busy={busy}
                className="min-h-11 bg-ink px-4 font-semibold text-white disabled:opacity-60">
          {busy ? t.fuAsking : t.fuAsk}
        </button>
      </form>
      {(mic.state === 'denied' || mic.state === 'failed') && <p role="alert" className="mt-1 text-sm text-panchang">{t.fuMicOff}</p>}
      {error && <p role="alert" className="mt-1 text-sm text-panchang">{error}</p>}

      {examples.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={t.fuTry}>
          {examples.map((ex) => (
            <li key={ex}>
              <button type="button" disabled={busy} onClick={() => send(ex)}
                      className="min-h-10 border border-rule px-2.5 text-sm hover:border-ink disabled:cursor-wait">{ex}</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
