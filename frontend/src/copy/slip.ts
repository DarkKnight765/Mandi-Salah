import type { SlipCheck } from '../lib/api'
import { cropName, day, rupees, type UiLang } from '../lib/i18n'
export const NUMBERS = ['weight_qtl', 'rate_rs_per_qtl', 'gross_rs', 'commission_rs', 'labour_rs', 'weighing_rs', 'mandi_fee_rs',
  'other_rs', 'net_rs'] as const
export const TEXTS = ['crop_text', 'mandi_text', 'date_text'] as const
export type Key = (typeof NUMBERS)[number] | (typeof TEXTS)[number]

export const copy = {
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
    shareH: 'Help officials spot unfair charges', share: 'Share these charges with officials', sharing: 'Sharing…',
    shareWhat: 'Only the mandi, the crop, the date, each charge as a rate and which checks failed go into a count on the officials’ dashboard. Not the photo, your name, your phone, the weight or any amount.',
    shared: 'Shared. Officials see it in the count of charges by mandi.', sharedOff: 'The count is not switched on here, so nothing was shared.',
    dashboard: 'See the dashboard →',
    shareNoMandi: 'This slip can’t be counted: it needs a weight, a rate and a mandi we recognise. Correct the mandi name and check again.',
    shareFailed: 'It could not be shared just now. Please try again.',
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
    shareH: 'अनुचित कटौती पकड़ने में अधिकारियों की मदद करें', share: 'ये कटौतियाँ अधिकारियों को बताएँ', sharing: 'भेजा जा रहा है…',
    shareWhat: 'अधिकारियों के डैशबोर्ड की गिनती में सिर्फ़ मंडी, फ़सल, तारीख़, हर कटौती की दर और कौन-सी जाँच ग़लत निकली, जाते हैं। फ़ोटो, आपका नाम, फ़ोन, तौल या कोई रक़म नहीं।',
    shared: 'भेज दिया। अधिकारी इसे मंडी-वार कटौतियों की गिनती में देखेंगे।', sharedOff: 'यहाँ गिनती चालू नहीं है, इसलिए कुछ नहीं भेजा गया।',
    dashboard: 'डैशबोर्ड देखें →',
    shareNoMandi: 'यह पर्ची गिनी नहीं जा सकती: इसके लिए तौल, दर और ऐसी मंडी चाहिए जिसे हम पहचानते हों। मंडी का नाम सुधारें और फिर से जाँचें।',
    shareFailed: 'अभी भेजा नहीं जा सका। फिर कोशिश करें।',
  },
}

// one sentence per check, in the page's language; every figure comes from the server's sums
export function say(c: SlipCheck, lang: UiLang): string {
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
