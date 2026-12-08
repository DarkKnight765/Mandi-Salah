// A draft letter to the district officer about one flagged sale. Code filled every figure from the dashboard; the
// LLM may have polished the body (number-guarded and meaning-checked). The official edits it, then copies or prints it.
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Icon, Loading, Note, Page, Title } from '../components/ui'
import { copy } from '../copy/notice'
import { getNotice, type Notice as Draft } from '../lib/api'
import { useUi } from '../lib/i18n'

export default function Notice() {
  const { lang } = useUi()
  const c = copy[lang]
  const [params] = useSearchParams()
  const qs = params.toString()
  const [n, setN] = useState<Draft | null>(null)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  const bare = !params.get('market')     // a bare /notice: nothing to draft
  useEffect(() => {
    if (bare) return
    let live = true
    getNotice(qs, lang).then((x) => { if (live) { setN(x); setText(x.text); setError('') } })
      .catch((e: Error) => live && setError(e.message))
    return () => { live = false }
  }, [qs, lang, bare])
  const problem = bare ? c.noSale : error

  const copyText = () => navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
  const crop = params.get('crop')

  return (
    <Page busy={!n && !problem} className="print:max-w-none print:p-0">
      <div className="print:hidden">
        <Title sub={c.lead}>{c.h1}</Title>
        {problem && <Note kind="stop" role="alert">{problem}</Note>}
        {!n && !problem && <Loading>{c.loading}</Loading>}
        {n && (
          <section className="panel p-4 sm:p-5">
            <label className="block">
              <span className="label">{c.label}</span>
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={22} lang={lang}
                        className="field bg-asphalt text-[1.0625rem] leading-relaxed" />
            </label>
            <p className="cap mt-2">{c.by(n.by)}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={copyText} className="btn btn-primary px-5">
                {copied ? <Icon name="check" className="size-4" /> : null}{copied ? c.copied : c.copy}
              </button>
              <button type="button" onClick={() => window.print()} className="btn btn-line px-5">{c.print}</button>
            </div>
            <p role="status" className="sr-only">{copied ? c.copied : ''}</p>
          </section>
        )}
        <p className="mt-10 border-t border-lane pt-4">
          <Link to={`/dashboard${crop && crop !== 'paddy' ? `?crop=${crop}` : ''}`} className="link">{c.back}</Link>
        </p>
      </div>
      <div lang={lang} className="hidden text-[12pt] leading-relaxed whitespace-pre-wrap text-black print:block">{text}</div>
    </Page>
  )
}
