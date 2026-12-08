import { useEffect, useRef, useState } from 'react'
import { copy } from '../copy/home'
import type { UiLang } from '../lib/i18n'
import { Loading, Note } from './ui'

type Gsi = { accounts: { id: { initialize(o: object): void; renderButton(el: HTMLElement, o: object): void } } }
let gsi: Promise<Gsi> | null = null
const loadGsi = () => gsi ??= new Promise<Gsi>((ok, fail) => {
  const s = Object.assign(document.createElement('script'), { src: 'https://accounts.google.com/gsi/client', async: true })
  s.onload = () => ok((window as unknown as { google: Gsi }).google)
  s.onerror = () => { gsi = null; s.remove(); fail(new Error('gsi')) }
  document.head.append(s)
})

export default function GoogleButton({ clientId, lang, onToken, failedText }: { clientId: string; lang: UiLang; onToken: (credential: string) => void; failedText: string }) {
  const box = useRef<HTMLDivElement>(null)
  const cb = useRef(onToken)
  useEffect(() => { cb.current = onToken })
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let live = true
    loadGsi().then((g) => {
      if (!live || !box.current) return
      g.accounts.id.initialize({ client_id: clientId, callback: (r: { credential: string }) => { if (live) cb.current(r.credential) } })
      box.current.replaceChildren()
      g.accounts.id.renderButton(box.current, { theme: 'filled_black', size: 'large', text: 'signin_with', locale: lang, width: 260 })
      setStatus('ready')
    }).catch(() => live && setStatus('failed'))
    return () => { live = false }
  }, [clientId, lang, attempt])
  return <div className="mt-3">
    {status === 'loading' && <Loading>{copy[lang].loading}</Loading>}
    {status === 'failed' && <>
      <Note kind="stop" role="alert">{failedText}</Note>
      <button type="button" className="btn btn-line mt-3" onClick={() => { setStatus('loading'); setAttempt(attempt + 1) }}>
        {copy[lang].retry}
      </button>
    </>}
    <div ref={box} hidden={status === 'failed'} />
  </div>
}
