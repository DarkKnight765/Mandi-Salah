// A follow-up under the answer. Change one thing (crop, load, place, vehicle) and the engine works the advice out
// again (a new answer page); ask about this answer and the reply is one of its own checked parts, which the AI only
// picks (backend: language/followup.py).
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { answerHref, followup, type Advice, type FollowReply } from '../lib/api'
import { useUi } from '../lib/i18n'
import { useDictation } from '../lib/speech'
import DetailSection from './DetailSection'
import { Icon, Note } from './ui'

export function MicButton({ mic, text, label, listening, className = '' }: {
  mic: ReturnType<typeof useDictation>; text: string; label: string; listening: string; className?: string
}) {
  if (!mic.supported) return null
  const on = mic.state === 'listening'
  return (
    <button type="button" onClick={() => mic.toggle(text.trim())} aria-pressed={on} aria-label={on ? listening : label}
            className={`btn btn-line min-w-11 !px-3 ${on ? '!border-reflect !bg-reflect !text-asphalt' : ''} ${className}`}>
      <Icon name="mic" className={`size-5 ${on ? 'motion-safe:animate-pulse' : ''}`} />
    </button>
  )
}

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
    <DetailSection id="fu-h" title={t.fuTitle}>
      <p className="cap mt-1 max-w-[62ch]">{t.fuHint}</p>

      {thread.map(({ asked, reply }, i) => (
        <div key={i} className="mt-3">
          <p className="text-sm italic text-muted">“{asked}”</p>
          <p lang={reply.lang === 'en' ? 'en' : 'hi'} className="mt-1.5 rounded-lg border-[1.5px] border-edge bg-asphalt-2 px-3.5 py-2.5 leading-relaxed">
            {reply.text}
          </p>
          <p className="cap mt-1">{reply.by === 'llm' ? t.fuPickedAi(reply.model.split('/').pop() ?? reply.model) : t.fuPickedRules}</p>
        </div>
      ))}

      <form onSubmit={submit} className="mt-3 flex flex-wrap gap-2">
        <label className="min-w-0 flex-1 basis-56">
          <span className="sr-only">{t.fuTitle}</span>
          <input value={text} onChange={(e) => setText(e.target.value)} lang="hi" maxLength={300} disabled={busy}
                 placeholder={t.fuPlaceholder} className="field" />
        </label>
        <MicButton mic={mic} text={text} label={t.fuSpeak} listening={t.fuListening} />
        <button type="submit" disabled={busy || !text.trim()} aria-busy={busy} className="btn btn-white">
          {busy ? t.fuAsking : t.fuAsk}
        </button>
      </form>
      {(mic.state === 'denied' || mic.state === 'failed') && <Note kind="stop" role="alert" className="mt-2">{t.fuMicOff}</Note>}
      {error && <Note kind="stop" role="alert" className="mt-2">{error}</Note>}

      {examples.length > 0 && (
        <ul className="mt-2.5 flex flex-wrap gap-2" aria-label={t.fuTry}>
          {examples.map((ex) => (
            <li key={ex}>
              <button type="button" disabled={busy} onClick={() => send(ex)} className="btn btn-line btn-sm !font-semibold">{ex}</button>
            </li>
          ))}
        </ul>
      )}
    </DetailSection>
  )
}
