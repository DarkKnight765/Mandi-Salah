import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { checkSlip, type ComplaintPick, type SlipCheck, type SlipFields, type SlipSale } from '../lib/api'
import { addSale } from '../lib/mine'
import { cropName, day, rupees, useUi, type UiLang } from '../lib/i18n'

const NUMBERS = ['weight_qtl', 'rate_rs_per_qtl', 'gross_rs', 'commission_rs', 'labour_rs', 'weighing_rs', 'mandi_fee_rs',
  'other_rs', 'net_rs'] as const
const TEXTS = ['crop_text', 'mandi_text', 'date_text'] as const
type Key = (typeof NUMBERS)[number] | (typeof TEXTS)[number]

const copy = {
  en: {
    h1: 'Check your sale slip',
    lead: 'Sold already? Photograph the slip (parchi) the mandi gave you. AI copies the figures, you check them, and we do every sum and compare your rate with what the mandi reported that day.',
    privacy: 'The photo is not stored, and no name or phone number is read from it.',
    photo: 'Take or choose a photo', reading: 'Reading the slip…', type: 'Type the figures instead',
    again: 'Check again', checking: 'Checking…', figures: 'Figures on the slip',
    readBy: (m: string) => `Read by AI (${m}). Compare each figure with your slip and correct it before relying on the checks.`,
    typed: 'Figures as typed.', checks: 'What the sums say',
    usual: 'Usual rates are our estimates (commission, labour, weighing) until local quotes are in.',
    labels: { weight_qtl: 'Weight (quintals)', rate_rs_per_qtl: 'Rate (₹ a quintal)', gross_rs: 'Total (₹)',
      commission_rs: 'Commission (₹)', labour_rs: 'Labour (₹)', weighing_rs: 'Weighing (₹)', mandi_fee_rs: 'Mandi fee (₹)',
      other_rs: 'Other deductions (₹)', net_rs: 'Amount paid (₹)', crop_text: 'Crop', mandi_text: 'Mandi', date_text: 'Date' },
    failed: 'The slip could not be read just now. Type the figures instead.',
    wrong: 'Something on this slip went against you. You can complain about it.', who: 'Find who handles it',
    keep: 'Save this sale to My Mandi', kept: 'Saved to My Mandi.', open: 'Open My Mandi →',
  },
  hi: {
    h1: 'अपनी बिक्री पर्ची जाँचें',
    lead: 'बेच चुके हैं? मंडी से मिली पर्ची की फ़ोटो लें। AI आँकड़े उतारता है, आप उन्हें जाँचते हैं, और हम हर जोड़-घटाव करके आपकी दर उस दिन मंडी के भाव से मिलाते हैं।',
    privacy: 'फ़ोटो रखी नहीं जाती, और उससे कोई नाम या फ़ोन नंबर नहीं पढ़ा जाता।',
    photo: 'फ़ोटो लें या चुनें', reading: 'पर्ची पढ़ी जा रही है…', type: 'आँकड़े ख़ुद लिखें',
    again: 'फिर से जाँचें', checking: 'जाँच हो रही है…', figures: 'पर्ची के आँकड़े',
    readBy: (m: string) => `AI (${m}) ने पढ़ा। जाँच पर भरोसा करने से पहले हर आँकड़ा अपनी पर्ची से मिलाएँ और ग़लत हो तो सुधारें।`,
    typed: 'आपके लिखे आँकड़े।', checks: 'हिसाब क्या कहता है',
    usual: 'आम दरें (आढ़त, पल्लेदारी, तौलाई) हमारा अनुमान हैं, जब तक स्थानीय दरें नहीं मिलतीं।',
    labels: { weight_qtl: 'तौल (क्विंटल)', rate_rs_per_qtl: 'दर (₹ प्रति क्विंटल)', gross_rs: 'कुल (₹)',
      commission_rs: 'आढ़त / कमीशन (₹)', labour_rs: 'पल्लेदारी (₹)', weighing_rs: 'तौलाई (₹)', mandi_fee_rs: 'मंडी शुल्क (₹)',
      other_rs: 'दूसरी कटौती (₹)', net_rs: 'शुद्ध भुगतान (₹)', crop_text: 'फ़सल', mandi_text: 'मंडी', date_text: 'तारीख़' },
    failed: 'अभी पर्ची नहीं पढ़ी जा सकी। आँकड़े ख़ुद लिखें।',
    wrong: 'इस पर्ची में कुछ आपके ख़िलाफ़ गया है। आप इसकी शिकायत कर सकते हैं।', who: 'कौन सुनेगा, देखें',
    keep: 'यह बिक्री मेरी मंडी में सहेजें', kept: 'मेरी मंडी में सहेज दी गई।', open: 'मेरी मंडी खोलें →',
  },
}

// one sentence per check, in the page's language; every figure comes from the server's sums
function say(c: SlipCheck, lang: UiLang): string {
  const hi = lang === 'hi'
  const more = (d: number) => (hi ? (d < 0 ? 'कम' : 'ज़्यादा') : d < 0 ? 'less' : 'more')
  const r = (n?: number) => rupees(n ?? 0)
  const mandi = hi ? c.mandi_hi : c.mandi?.replace(/\s*APMC$/, '')
  switch (c.key) {
    case 'missing': return hi ? 'जोड़-घटाव के लिए तौल और दर चाहिए: इन्हें लिखें।' : 'Weight and rate are needed for the sums: please type them.'
    case 'gross': return c.ok
      ? (hi ? `तौल × दर = ${r(c.calc)}, पर्ची के कुल जितना।` : `Weight × rate = ${r(c.calc)}, the same as the slip's total.`)
      : (hi ? `तौल × दर = ${r(c.calc)}, पर पर्ची में कुल ${r(c.printed)} लिखा है (${r(Math.abs(c.diff ?? 0))} ${more(c.diff ?? 0)})।`
        : `Weight × rate = ${r(c.calc)}, but the slip's total says ${r(c.printed)} (${r(Math.abs(c.diff ?? 0))} ${more(c.diff ?? 0)}).`)
    case 'net': return c.ok
      ? (hi ? `कुल − कटौती (${r(c.deductions)}) = ${r(c.calc)}, भुगतान जितना।` : `Total − deductions (${r(c.deductions)}) = ${r(c.calc)}, the same as the amount paid.`)
      : (hi ? `कुल − कटौती (${r(c.deductions)}) = ${r(c.calc)}, पर भुगतान ${r(c.printed)} है: हिसाब से ${r(Math.abs(c.diff ?? 0))} ${more(c.diff ?? 0)}। आढ़ती से फ़र्क़ पूछें।`
        : `Total − deductions (${r(c.deductions)}) = ${r(c.calc)}, but the slip pays ${r(c.printed)}: ${r(Math.abs(c.diff ?? 0))} ${more(c.diff ?? 0)} than the sums give. Ask the commission agent about the difference.`)
    case 'commission': return hi
      ? `आढ़त बिक्री का ${c.pct}% है; हम लगभग ${c.usual_pct}% मानते हैं।${c.ok ? '' : ' मंडी समिति से दर पूछें।'}`
      : `Commission is ${c.pct}% of the sale; we assume about ${c.usual_pct}%.${c.ok ? '' : ' Ask the mandi committee what the rate is.'}`
    case 'labour': return hi
      ? `पल्लेदारी ${r(c.per_qtl)} प्रति क्विंटल है (हम लगभग ${r(c.usual_per_qtl)} मानते हैं)।${c.ok ? '' : ' पूछें कि इसमें क्या-क्या है।'}`
      : `Loading labour is ${r(c.per_qtl)} a quintal (we assume about ${r(c.usual_per_qtl)}).${c.ok ? '' : ' Ask what it covers.'}`
    case 'weighing': return hi
      ? `तौलाई ${r(c.per_qtl)} प्रति क्विंटल है (हम लगभग ${r(c.usual_per_qtl)} मानते हैं)।${c.ok ? '' : ' पूछें कि यह दर क्यों है।'}`
      : `Weighing is ${r(c.per_qtl)} a quintal (we assume about ${r(c.usual_per_qtl)}).${c.ok ? '' : ' Ask why it is this much.'}`
    case 'mandi_fee': return hi
      ? `${r(c.amount)} मंडी शुल्क काटा गया। मंडी समिति से पूछें कि यहाँ यह बेचने वाला देता है या ख़रीदार।`
      : `A mandi fee of ${r(c.amount)} was deducted. Ask the mandi committee whether the seller or the buyer pays it here.`
    case 'market': {
      const crop = cropName(c.crop ?? '', lang)
      const when = day(c.date ?? '', lang)
      return c.ok
        ? (hi ? `${when} को ${mandi} में ${crop} का भाव ${r(c.price)} प्रति क्विंटल था; आपकी दर ${r(c.rate)} उसके बराबर है।`
          : `${mandi} reported ${crop.toLowerCase()} at ${r(c.price)} a quintal on ${when}; your rate of ${r(c.rate)} is in line with it.`)
        : (hi ? `${when} को ${mandi} में ${crop} का भाव ${r(c.price)} प्रति क्विंटल था; आपकी दर ${r(c.rate)} उससे ${r(c.gap)} कम है। गुणवत्ता और नमी से भाव बदलता है: कारण पूछें।`
          : `${mandi} reported ${crop.toLowerCase()} at ${r(c.price)} a quintal on ${when}; your rate of ${r(c.rate)} is ${r(c.gap)} lower. Quality and moisture change the price: ask why.`)
    }
    case 'msp': return hi
      ? `आपकी दर MSP (${r(c.msp)}) से कम है और सरकारी ख़रीद चालू है: ख़रीद केंद्र MSP देता है। हेल्पलाइन ${c.helpline}।`
      : `Your rate is below MSP (${r(c.msp)}) while government buying is open: a purchase centre pays MSP. Helpline ${c.helpline}.`
    default: return ''
  }
}

// a phone photo is 3-8 MB; 1600 px on the long side keeps the print legible at a few hundred KB
async function shrink(file: File): Promise<string> {
  const img = await createImageBitmap(file)
  const k = Math.min(1, 1600 / Math.max(img.width, img.height))
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) })
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.85)
}

export default function Slip() {
  const { lang } = useUi()
  const c = copy[lang]
  const [fields, setFields] = useState<Record<Key, string> | null>(null)
  const [checks, setChecks] = useState<SlipCheck[]>([])
  const [readBy, setReadBy] = useState<string | null>(null)
  const [busy, setBusy] = useState<'' | 'reading' | 'checking'>('')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState('')
  const [complaint, setComplaint] = useState<ComplaintPick | null>(null)
  const [sale, setSale] = useState<SlipSale | null>(null)
  const [kept, setKept] = useState(false)

  const show = (f: SlipFields, list: SlipCheck[], pick: ComplaintPick | null = null, s: SlipSale | null = null) => {
    setComplaint(pick)
    setSale(s)
    setKept(false)
    setFields(Object.fromEntries([...NUMBERS, ...TEXTS].map((k) => [k, f[k] == null ? '' : String(f[k])])) as Record<Key, string>)
    setChecks(list)
  }
  const blank = () => { setError(''); setReadBy(null); show({}, []) }

  const pick = async (file?: File) => {
    if (!file) return
    setError(''); setBusy('reading'); setChecks([])
    try {
      const image = await shrink(file)
      setPreview(image)
      const r = await checkSlip({ image })
      setReadBy(r.read_by); show(r.fields, r.checks, r.complaint, r.sale)
    } catch {
      setError(c.failed); blank()
    } finally { setBusy('') }
  }

  const recheck = async (e: FormEvent) => {
    e.preventDefault()
    if (!fields) return
    setBusy('checking'); setError('')
    const f: SlipFields = {}
    for (const k of NUMBERS) f[k] = fields[k].trim() === '' ? null : Number(fields[k].replace(/,/g, ''))
    for (const k of TEXTS) f[k] = fields[k].trim() || null
    try { const r = await checkSlip({ fields: f }); show(r.fields, r.checks, r.complaint, r.sale) } catch (x) { setError((x as Error).message) } finally { setBusy('') }
  }

  const field = 'min-h-11 w-full border-[1.5px] border-ink bg-paper px-2 font-semibold'
  return (
    <main className="mx-auto max-w-2xl px-4 pt-6 pb-12">
      <h1 className="font-display text-[2.125rem] leading-[1.05] text-balance">{c.h1}</h1>
      <p className="mt-2 max-w-[56ch] text-muted">{c.lead}</p>

      <div className="mt-6 flex flex-wrap items-center gap-3 border-t-2 border-ink pt-4">
        <label className={`inline-flex min-h-12 cursor-pointer items-center bg-panchang px-6 text-lg font-bold text-white hover:bg-panchang-deep ${busy ? 'pointer-events-none opacity-70' : ''}`}>
          {busy === 'reading' ? c.reading : c.photo}
          <input type="file" accept="image/*" className="sr-only" disabled={!!busy}
                 onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <button type="button" onClick={blank} disabled={!!busy}
                className="min-h-12 border-[1.5px] border-ink px-4 font-semibold hover:bg-paper-dim">{c.type}</button>
      </div>
      <p className="mt-2 text-xs text-muted">{c.privacy}</p>
      {error && <p role="alert" className="mt-3 border-2 border-panchang px-3 py-2 text-sm">{error}</p>}

      {fields && (
        <form onSubmit={recheck} aria-busy={!!busy} className="mt-6 border-t-2 border-ink pt-3">
          <div className="flex items-start gap-4">
            <h2 className="flex-1 text-[0.95rem] font-bold">{c.figures}</h2>
            {preview && readBy && <img src={preview} alt="" className="h-20 w-auto border border-rule" />}
          </div>
          <p className="mb-3 text-xs text-muted">{readBy ? c.readBy(readBy) : c.typed}</p>
          <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3">
            {[...NUMBERS, ...TEXTS].map((k) => (
              <label key={k} className="flex flex-col gap-0.5 text-sm">
                <span className="text-xs text-muted">{c.labels[k]}</span>
                <input value={fields[k]} onChange={(e) => setFields({ ...fields, [k]: e.target.value })} className={field}
                       inputMode={(NUMBERS as readonly string[]).includes(k) ? 'decimal' : 'text'} />
              </label>
            ))}
          </div>
          <button type="submit" disabled={!!busy}
                  className="mt-3 min-h-11 bg-ink px-4 font-semibold text-white hover:bg-ink/90 disabled:cursor-wait disabled:opacity-60">
            {busy === 'checking' ? c.checking : c.again}
          </button>
        </form>
      )}

      {checks.length > 0 && (
        <section aria-labelledby="checks-h" className="mt-6 border-t-2 border-ink pt-3">
          <h2 id="checks-h" className="text-[0.95rem] font-bold">{c.checks}</h2>
          <ul className="mt-2 flex flex-col gap-2">
            {checks.map((x) => (
              <li key={x.key} className={`flex gap-2.5 border-l-4 py-1 pl-3 leading-snug ${x.ok === false ? 'border-panchang' : x.ok ? 'border-ink' : 'border-marigold'}`}>
                <span aria-hidden="true" className={`font-bold ${x.ok === false ? 'text-panchang' : ''}`}>{x.ok === false ? '!' : x.ok ? '✓' : 'i'}</span>
                <span lang={lang}>{say(x, lang)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">{c.usual}</p>
          {complaint && (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-2 border-panchang px-3 py-2">
              <p className="min-w-0 flex-1 basis-60 font-semibold">{c.wrong}</p>
              <Link to="/complaint" state={{ pick: complaint }}
                    className="inline-flex min-h-11 items-center bg-panchang px-4 font-bold text-white no-underline hover:bg-panchang-deep">{c.who}</Link>
            </div>
          )}
          {sale?.crop && (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              {kept ? <p role="status" className="font-semibold">{c.kept} <Link to="/my" className="underline underline-offset-4">{c.open}</Link></p>
                : <button type="button" className="min-h-11 border-[1.5px] border-ink px-4 font-semibold hover:bg-paper-dim"
                          onClick={() => {
                            addSale({ at: sale.date ?? new Date().toLocaleDateString('en-CA'), crop: sale.crop!, qty: sale.qty, rate: sale.rate,
                                      mandi: sale.mandi ?? '', ...(sale.paid ? { paid: sale.paid } : {}) })
                            setKept(true)
                          }}>{c.keep}</button>}
            </div>
          )}
        </section>
      )}

      <p className="mt-10 border-t border-rule pt-3 text-xs text-muted">
        <Link to="/" className="font-semibold underline underline-offset-4">{lang === 'hi' ? '← सलाह पूछें' : '← Ask for advice'}</Link>
      </p>
    </main>
  )
}
