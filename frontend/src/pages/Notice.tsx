// A draft letter to the district officer about one flagged sale. Code filled every figure from the dashboard; the
// LLM may have polished the body (number-guarded and meaning-checked). The official edits it, then copies or prints it.
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { getNotice, type Notice as Draft } from '../lib/api'
import { useUi } from '../lib/i18n'

const copy = {
  en: {
    h1: 'Draft notice to the district officer',
    lead: 'Every figure comes from the dashboard. Read and edit the letter, then send it the usual way: nothing is sent from here.',
    by: (b: string) => (b === 'rules' ? 'Wording: fixed template.' : `Wording polished by AI (${b}); its figures were checked against the template's.`),
    label: 'Letter (you can edit it)', copy: 'Copy', copied: 'Copied', print: 'Print', loading: 'Drafting…',
    back: '← Back to mandi watch',
    noSale: 'Open a draft notice from a flagged sale on the mandi watch page.',
  },
  hi: {
    h1: 'ज़िला अधिकारी को नोटिस का मसौदा',
    lead: 'हर आँकड़ा डैशबोर्ड से है। पत्र पढ़ें, बदलें, फिर सामान्य तरीक़े से भेजें: यहाँ से कुछ नहीं भेजा जाता।',
    by: (b: string) => (b === 'rules' ? 'शब्द: तय नमूना।' : `शब्द AI (${b}) ने सुधारे; आँकड़े नमूने से मिलाकर जाँचे गए।`),
    label: 'पत्र (आप बदल सकते हैं)', copy: 'कॉपी करें', copied: 'कॉपी हो गया', print: 'प्रिंट करें', loading: 'मसौदा बन रहा है…',
    back: '← मंडी निगरानी पर लौटें',
    noSale: 'नोटिस का मसौदा मंडी निगरानी पेज पर किसी चिह्नित बिक्री से खोलें।',
  },
}

export default function Notice() {
  const { lang } = useUi()
  const c = copy[lang]
  const [params] = useSearchParams()
  const qs = params.toString()
  const [n, setN] = useState<Draft | null>(null)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let live = true
    setN(null)
    setError('')
    if (!params.get('market')) { setError(c.noSale); return }     // a bare /notice: nothing to draft
    getNotice(qs, lang).then((x) => { if (live) { setN(x); setText(x.text) } })
      .catch((e: Error) => live && setError(e.message))
    return () => { live = false }
  }, [qs, lang])

  const copyText = () => navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })

  return (
    <main className="mx-auto max-w-3xl px-4 pt-6 pb-12">
      <div className="print:hidden">
        <h1 className="font-display text-[2rem] leading-[1.05]">{c.h1}</h1>
        <p className="mt-2 max-w-[60ch] text-muted">{c.lead}</p>
        {error && <p role="alert" className="mt-4 text-panchang">{error}</p>}
        {!n && !error && <p className="mt-4 text-muted" aria-busy="true">{c.loading}</p>}
        {n && <>
          <label className="mt-5 flex flex-col gap-1">
            <span className="text-sm font-bold">{c.label}</span>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={22} lang={lang}
                      className="w-full resize-y border-[1.5px] border-ink bg-paper px-3 py-2.5 text-[1.02rem] leading-snug" />
          </label>
          <p className="mt-1.5 text-xs text-muted">{c.by(n.by)}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={copyText} className="min-h-12 bg-panchang px-5 font-bold text-white hover:bg-panchang-deep">
              {copied ? c.copied : c.copy}
            </button>
            <button type="button" onClick={() => window.print()} className="min-h-12 border-[1.5px] border-ink px-5 font-semibold hover:bg-paper-dim">
              {c.print}
            </button>
          </div>
        </>}
        <p className="mt-8"><Link to={`/dashboard${params.get('crop') && params.get('crop') !== 'paddy' ? `?crop=${params.get('crop')}` : ''}`}
                                  className="underline underline-offset-4">{c.back}</Link></p>
      </div>
      <div lang={lang} className="hidden text-[12pt] leading-relaxed whitespace-pre-wrap print:block">{text}</div>
    </main>
  )
}
