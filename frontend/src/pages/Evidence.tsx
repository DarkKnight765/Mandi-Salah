import { useEffect, useState } from 'react'
import HowItWorks from '../components/HowItWorks'
import { getEvidence, type BacktestStats, type Evidence as Data, type LangTally, type MlCompare } from '../lib/api'
import { cropName, day, mandiName, num, useUi, type UiLang } from '../lib/i18n'

// gains print in panchang red (the story), losses in muted ink (context): design tokens, square bars (Square Cell Rule)
const signed = (n: number) => (n > 0 ? `+${num(n)}` : n < 0 ? `−${num(-n)}` : '0')
const signedRs = (n: number) => (n > 0 ? `+₹${num(n)}` : n < 0 ? `−₹${num(-n)}` : '₹0')

const copy = {
  en: {
    h1: 'Does the advice pay?',
    lead: 'We replay the engine on past dates using only the prices known the day before, then compare what the farmer actually takes home with selling at the nearest mandi that same day.',
    won: (s: BacktestStats) => <>When the advice differed from the nearest mandi (<b>{num(s.advice_differed)} of {num(s.decisions)}</b> decisions) the farmer took home <b>{signedRs(s.median_gain_when_differed ?? s.mean_gain_when_differed ?? 0)} a quintal</b> more in the typical case (median; average {signedRs(s.mean_gain_when_differed ?? 0)}) and came out ahead <b>{Math.round(100 * (s.share_differed_and_won ?? 0))}%</b> of the time.</>,
    notYet: (s: BacktestStats) => <>On this history the advice did <b>not</b> reliably beat the nearest mandi. When it differed (<b>{num(s.advice_differed)} of {num(s.decisions)}</b> decisions) it averaged <b>{signedRs(s.mean_gain_when_differed ?? 0)} a quintal</b> and came out ahead only <b>{Math.round(100 * (s.share_differed_and_won ?? 0))}%</b> of the time. We show this as it is.</>,
    chart: 'Gain per quintal versus the nearest mandi, each time the advice differed',
    gained: 'took home more', lost: 'took home less', decisions: 'decisions', table: 'Show the counts as a table',
    range: 'Gain, ₹ a quintal', count: 'Decisions',
    byAction: 'By kind of advice', action: { move: 'Go to another mandi', hold: 'Wait at home', store: 'Cold-store' } as Record<string, string>,
    kind: 'Advice', period: 'Period', n: 'Times given', winRate: 'Came out ahead', avg: 'Average gain',
    byPlace: 'By crop and district', byEra: 'By data period', place: 'Crop · district', all: 'All decisions', differed: 'Differed',
    recent: 'Latest decisions replayed', date: 'Decided', sold: 'Sold at', nearest: 'Nearest', gain: '₹/qtl',
    method: 'How this was measured', caveats: 'What this does not show', loading: 'Loading the backtest…',
    missing: 'The backtest has not been run yet.',
    stress: 'If transport costs more than we assumed',
    stressLead: (base: number, km: number) => `Transport is our biggest assumption (tractor-trolley: ₹${num(base)} a trip + ₹${num(km)} a km). The same decisions, valued as if every trip cost more, including the trip to the nearest mandi:`,
    cost: 'Transport cost', assumedCost: 'As assumed', times: (k: number) => `${k}×`,
    typical: 'Typical gain', overall: 'Average, all decisions',
    stressSays: (k: number, won: number, med: number) => `Even at ${k}× the cost, the advice came out ahead ${won}% of the time it differed, by ${signedRs(med)} a quintal in the typical case.`,
    ml: {
      title: 'Does machine learning beat our method?',
      scope: 'This compares the price outlook only; most of the advice’s gain comes from choosing the mandi, which no forecast changes.',
      names: { ours: 'Our method', naive: 'All seasons', ml: 'Machine learning' },
      best: (h: number, names: string) => `Lowest ${h}-day quantile loss — ${names}.`,
      coverage: (h: number, ml: string, target: string, ours: string, narrow: boolean) =>
        `At ${h} days, ${narrow ? 'the machine-learning bands were too narrow. The price fell inside them' : 'the price fell inside the machine-learning bands'} ${ml} of the time, against a target of ${target}. Our method covered ${ours}.`,
      keepSeasonal: 'The app keeps the seasonal method until the machine-learning bands are calibrated.',
      mlWins: 'Machine learning had lower loss than our method across the interval.',
      oursWins: 'Our method had lower loss than machine learning across the interval.',
      inconclusive: 'The interval includes zero, so either method could have lower loss.',
      noInterval: 'No interval computed.',
      interval: (level: string, low: string, high: string) =>
        `${level} interval for the difference in loss (ML minus our method), resampling whole weeks: ${low} to ${high}.`,
      horizon: (h: number) => `${h}-day price outlook`,
      headers: ['Method', 'Cases', 'Band coverage', 'Quantile loss', 'Median P50 error'],
      target: (value: string) => `target ${value}`,
      lossUnits: 'Quantile loss is in log units × 100. Lower is better.',
      waiting: (h: number) => `Waiting ${h} days`,
      waitingLead: (share: string) => `Wait when the forecast gives at least a ${share} chance of coming out ahead after costs. Gains are in ₹ per quintal, using assumed costs. Selling now at the same mandi counts as zero.`,
      waitsPaid: (ml: string, ours: string) => `Waiting paid off in ${ml} of machine-learning calls and ${ours} of seasonal calls.`,
      overconfident: 'Both methods overestimated the chance that waiting would pay.',
      waitHeaders: ['Method', 'Cases', 'Waits', 'Mean, all cases', 'Mean if waited', 'Waits that paid'],
      method: 'How the outlooks were compared',
      paired: (months: number) => `All methods used the same weekly cases. The model was refitted every ${months} months on outcomes known by then. Nearby weeks can share parts of their forecast periods.`,
      limits: 'We use daily crop medians and treat each price as known on its trading date. The waiting comparison applies one rule to every method. Live advice also requires a minimum median gain.',
      source: (value: string) => value,
    },
    understood: 'Is the farmer understood?',
    understoodLead: (n: number) => `${n} questions per language, written for this check in Roman and Devanagari script, from districts across UP. “Fully right” means the crop, the quantity, the place and the language were all read correctly. The numbers in the answer never come from the AI.`,
    language: 'Language', withAi: 'With the AI (live)', rulesOnly: 'Rules only (backup)',
    langNames: { hi: 'Hindi', awadhi: 'Awadhi', bhojpuri: 'Bhojpuri', en: 'English' } as Record<string, string>,
    firstRun: (ai: string, rules: string) => `First run, before any fixes: with the AI ${ai}; rules only ${rules} (of 12 each). The misses (Roman number words like “pachis”, spellings like “aalu”, districts the AI misheard) were then fixed, so the figures above are no longer held out.`,
    notSpeech: 'These are typed questions, not recorded speech, and the test sentences were written by us, not by native speakers. Speech accuracy will be measured on the team’s recordings.',
    fellBack: (n: number) => `${n} questions were answered by the rules because the free AI limit was reached.`,
    followups: 'Are follow-up questions understood?',
    followupsLead: (n: number) => `${n} follow-ups per language after one paddy answer, written for this check. A question about the answer must pick the checked part that answers it, or none when no part does (the reply then says so and gives the helpline). A change of one thing (load, crop, place, vehicle) must come out as that change, so the advice is worked out again. The AI only picks; every reply is the answer’s own checked text.`,
    fuFirstRun: (ai: string, rules: string) => `First run, on questions written before it: with the AI ${ai}; rules only ${rules} (of 20 each). Later runs follow fixes and are no longer held out.`,
    fuHeldOut: 'First run: nothing was changed after seeing these questions.',
  },
  hi: {
    h1: 'क्या सलाह से फ़ायदा होता है?',
    lead: 'हम पुरानी तारीख़ों पर सलाह फिर से चलाते हैं, सिर्फ़ एक दिन पहले तक के भाव से, और फिर किसान के असल हाथ में आए पैसे की तुलना उसी दिन सबसे पास की मंडी में बेचने से करते हैं।',
    won: (s: BacktestStats) => <>जब सलाह सबसे पास की मंडी से अलग थी (<b>{num(s.decisions)} में से {num(s.advice_differed)}</b> बार), आम तौर पर <b>{signedRs(s.median_gain_when_differed ?? s.mean_gain_when_differed ?? 0)} प्रति क्विंटल</b> ज़्यादा मिला (मध्य; औसत {signedRs(s.mean_gain_when_differed ?? 0)}) और <b>{Math.round(100 * (s.share_differed_and_won ?? 0))}%</b> बार फ़ायदा हुआ।</>,
    notYet: (s: BacktestStats) => <>इन पुराने भावों पर सलाह सबसे पास की मंडी से भरोसे लायक बेहतर <b>नहीं</b> रही। जब अलग थी (<b>{num(s.decisions)} में से {num(s.advice_differed)}</b> बार), औसत <b>{signedRs(s.mean_gain_when_differed ?? 0)} प्रति क्विंटल</b> रहा और सिर्फ़ <b>{Math.round(100 * (s.share_differed_and_won ?? 0))}%</b> बार फ़ायदा हुआ। हम इसे जैसा है वैसा दिखाते हैं।</>,
    chart: 'सलाह अलग होने पर, सबसे पास की मंडी के मुक़ाबले प्रति क्विंटल फ़र्क',
    gained: 'ज़्यादा मिला', lost: 'कम मिला', decisions: 'फ़ैसले', table: 'गिनती तालिका में देखें',
    range: 'फ़र्क, ₹ प्रति क्विंटल', count: 'फ़ैसले',
    byAction: 'सलाह के हिसाब से', action: { move: 'दूसरी मंडी', hold: 'घर पर रुकें', store: 'कोल्ड स्टोर' } as Record<string, string>,
    kind: 'सलाह', period: 'अवधि', n: 'कितनी बार', winRate: 'फ़ायदा हुआ', avg: 'औसत फ़र्क',
    byPlace: 'फ़सल और ज़िले के हिसाब से', byEra: 'आँकड़ों की अवधि के हिसाब से', place: 'फ़सल · ज़िला', all: 'सभी फ़ैसले', differed: 'अलग सलाह',
    recent: 'हाल के दोहराए गए फ़ैसले', date: 'फ़ैसला', sold: 'कहाँ बेचा', nearest: 'सबसे पास', gain: '₹/क्विं.',
    method: 'कैसे मापा', caveats: 'यह क्या नहीं दिखाता', loading: 'बैकटेस्ट आ रहा है…',
    missing: 'बैकटेस्ट अभी नहीं चला।',
    stress: 'अगर ढुलाई हमारे अनुमान से महँगी हो',
    stressLead: (base: number, km: number) => `ढुलाई का ख़र्च हमारा सबसे बड़ा अनुमान है (ट्रैक्टर-ट्रॉली: ₹${num(base)} प्रति फेरा + ₹${num(km)} प्रति किमी)। वही फ़ैसले, अगर हर फेरा महँगा होता, पास की मंडी का फेरा भी:`,
    cost: 'ढुलाई ख़र्च', assumedCost: 'अनुमान जितना', times: (k: number) => `${k} गुना`,
    typical: 'आम फ़ायदा', overall: 'औसत, सभी फ़ैसले',
    stressSays: (k: number, won: number, med: number) => `${k} गुना ख़र्च पर भी, अलग सलाह ${won}% बार फ़ायदेमंद रही, आम तौर पर ${signedRs(med)} प्रति क्विंटल।`,
    ml: {
      title: 'क्या मशीन लर्निंग हमारे तरीके से बेहतर है?',
      scope: 'यह तुलना केवल भाव के अनुमान की है। सलाह का अधिकतर लाभ सही मंडी चुनने से आता है। भाव का अनुमान उस चुनाव को नहीं बदलता।',
      names: { ours: 'हमारा तरीका', naive: 'सभी मौसम', ml: 'मशीन लर्निंग' },
      best: (h: number, names: string) => `${h} दिन के अनुमान में सबसे कम क्वांटाइल त्रुटि — ${names}।`,
      coverage: (h: number, ml: string, target: string, ours: string, narrow: boolean) =>
        `${h} दिन के लिए मशीन लर्निंग की अनुमानित सीमा ${narrow ? 'ज़रूरत से संकरी थी। भाव उसके भीतर' : 'में भाव'} ${ml} बार रहा, जबकि लक्ष्य ${target} था। हमारे तरीके में भाव ${ours} बार सीमा के भीतर रहा।`,
      keepSeasonal: 'जब तक मशीन लर्निंग की अनुमानित सीमाएँ लक्ष्य के अनुसार ठीक नहीं की जातीं, ऐप मौसमी तरीका ही इस्तेमाल करेगा।',
      mlWins: 'पूरी सीमा में मशीन लर्निंग की त्रुटि हमारे तरीके से कम रही।',
      oursWins: 'पूरी सीमा में हमारे तरीके की त्रुटि मशीन लर्निंग से कम रही।',
      inconclusive: 'सीमा में शून्य है, इसलिए दोनों में से किसी की भी त्रुटि कम हो सकती है।',
      noInterval: 'फ़र्क की सीमा नहीं निकाली गई।',
      interval: (level: string, low: string, high: string) =>
        `पूरे हफ़्तों को फिर से चुनकर निकाली गई त्रुटि के फ़र्क की ${level} सीमा (मशीन लर्निंग में से हमारा तरीका घटाने पर) ${low} से ${high} है।`,
      horizon: (h: number) => `${h} दिन का भाव अनुमान`,
      headers: ['तरीका', 'मामले', 'सीमा में भाव', 'क्वांटाइल त्रुटि', 'मध्य P50 त्रुटि'],
      target: (value: string) => `लक्ष्य ${value}`,
      lossUnits: 'क्वांटाइल त्रुटि लॉग इकाई × 100 में है। कम त्रुटि बेहतर है।',
      waiting: (h: number) => `${h} दिन रुकने का असर`,
      waitingLead: (share: string) => `रुकने का नियम तब लागू होता है जब ख़र्च के बाद लाभ की अनुमानित संभावना कम से कम ${share} हो। औसत लाभ ₹ प्रति क्विंटल में है और ख़र्च अनुमानित हैं। उसी मंडी में तुरंत बेचने पर लाभ का फ़र्क शून्य माना गया है।`,
      waitsPaid: (ml: string, ours: string) => `मशीन लर्निंग ने जब रुकने की सलाह दी, तब ${ml} बार लाभ हुआ। मौसमी तरीके के लिए यह आँकड़ा ${ours} था।`,
      overconfident: 'दोनों तरीकों ने रुकने से लाभ की संभावना ज़्यादा आँकी।',
      waitHeaders: ['तरीका', 'मामले', 'रुके', 'औसत, सभी', 'औसत, रुके', 'रुकने से लाभ'],
      method: 'अनुमानों की तुलना कैसे की',
      paired: (months: number) => `हर तरीके को एक ही साप्ताहिक मामलों पर परखा। मॉडल को हर ${months} महीने में तब तक के नतीजों पर फिर से प्रशिक्षित किया। पास के हफ़्तों की अनुमान अवधि कुछ दिनों में एक-दूसरे से मिलती है।`,
      limits: 'हर दिन फ़सल का मध्य भाव लिया और माना कि वह उसी दिन उपलब्ध था। रुकने की तुलना में हर तरीके पर एक ही नियम लगाया। ऐप की सलाह में मध्य लाभ भी एक तय रकम से कम नहीं होना चाहिए।',
      source: () => 'स्रोत — सीईडीए कृषि बाज़ार डेटा, अशोका विश्वविद्यालय, और data.gov.in (एगमार्कनेट)।',
    },
    understood: 'क्या किसान की बात समझ आती है?',
    understoodLead: (n: number) => `हर भाषा में ${n} सवाल, इसी जाँच के लिए रोमन और देवनागरी में लिखे, उत्तर प्रदेश के अलग-अलग ज़िलों से। "पूरा सही" का मतलब फ़सल, मात्रा, जगह और भाषा, चारों सही पढ़े गए। जवाब के अंक कभी AI से नहीं आते।`,
    language: 'भाषा', withAi: 'AI के साथ (लाइव)', rulesOnly: 'सिर्फ़ नियम (बैकअप)',
    langNames: { hi: 'हिंदी', awadhi: 'अवधी', bhojpuri: 'भोजपुरी', en: 'अंग्रेज़ी' } as Record<string, string>,
    firstRun: (ai: string, rules: string) => `पहली बार, सुधार से पहले: AI के साथ ${ai}; सिर्फ़ नियम ${rules} (12-12 में से)। छूटी बातें (रोमन में गिनती जैसे "pachis", "aalu" जैसी वर्तनी, AI के ग़लत सुने ज़िले) फिर ठीक की गईं, इसलिए ऊपर के अंक अब अनदेखे सवालों पर नहीं हैं।`,
    notSpeech: 'ये लिखे हुए सवाल हैं, रिकॉर्ड की गई आवाज़ नहीं, और जाँच के वाक्य हमने लिखे हैं, मूल बोलने वालों ने नहीं। आवाज़ की सटीकता टीम की रिकॉर्डिंग पर मापी जाएगी।',
    fellBack: (n: number) => `${n} सवालों का जवाब नियमों ने दिया, क्योंकि AI की मुफ़्त सीमा पूरी हो गई थी।`,
    followups: 'क्या आगे के सवाल समझ आते हैं?',
    followupsLead: (n: number) => `धान के एक जवाब के बाद हर भाषा में ${n} सवाल, इसी जाँच के लिए लिखे। जवाब के बारे में सवाल पर वही जाँचा हुआ हिस्सा चुनना है जो उसका जवाब दे, या कोई नहीं जब कोई हिस्सा जवाब न दे (तब जवाब यही कहता है और हेल्पलाइन देता है)। एक चीज़ बदलने (माल, फ़सल, जगह, गाड़ी) पर वही बदलाव पकड़ना है, ताकि सलाह दोबारा निकले। AI सिर्फ़ चुनता है; हर जवाब इसी जवाब का जाँचा हुआ हिस्सा है।`,
    fuFirstRun: (ai: string, rules: string) => `पहली बार, पहले से लिखे सवालों पर: AI के साथ ${ai}; सिर्फ़ नियम ${rules} (20-20 में से)। बाद के अंक सुधार के बाद के हैं।`,
    fuHeldOut: 'पहली बार: इन सवालों को देखने के बाद कुछ नहीं बदला गया।',
  },
}

function Histogram({ gains, lang }: { gains: number[]; lang: UiLang }) {
  const c = copy[lang]
  // the axis spans the 2nd to 98th percentile; the rare extremes beyond it are counted in the two end bins
  const sorted = [...gains].sort((a, b) => a - b)
  const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]
  const lo = Math.min(0, q(0.02)), hi = Math.max(0, q(0.98))
  const step = [5, 10, 20, 25, 50, 100, 200].find((s) => (hi - lo) / s <= 16) ?? 500
  const start = Math.floor(lo / step) * step
  const end = Math.max(Math.ceil(hi / step) * step, start + step)
  const bins: { from: number; to: number; n: number }[] = []
  for (let x = start; x < end; x += step) bins.push({ from: x, to: x + step, n: 0 })
  for (const g of gains) bins[Math.max(0, Math.min(bins.length - 1, Math.floor((g - start) / step)))].n++
  const below = gains.filter((g) => g < start).length, above = gains.filter((g) => g >= end).length
  const top = Math.max(...bins.map((b) => b.n), 1)
  const mag = 10 ** Math.floor(Math.log10(top))
  const yMax = [1, 2, 5, 10].map((k) => k * mag).find((v) => v >= top) ?? top
  const ticks = [0, yMax / 2, yMax]

  const W = 640, H = 240, L = 40, R = 8, T = 12, B = 34
  const slot = (W - L - R) / bins.length
  const bw = Math.min(24, slot - 2)
  const y = (n: number) => T + (H - T - B) * (1 - n / yMax)
  const xOf = (v: number) => L + ((v - start) / step) * slot
  const labelEvery = Math.ceil(bins.length / 8)
  const lostN = gains.filter((g) => g < 0).length

  return (
    <figure className="m-0">
      <figcaption className="pb-2 text-[0.95rem] font-bold">{c.chart}</figcaption>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 pb-2 text-sm">
        <li className="flex items-center gap-1.5"><i aria-hidden="true" className="inline-block size-3 bg-panchang" />
          {c.gained}: <b>{num(gains.length - lostN)}</b> {c.decisions}</li>
        <li className="flex items-center gap-1.5"><i aria-hidden="true" className="inline-block size-3 bg-muted" />
          {c.lost}: <b>{num(lostN)}</b> {c.decisions}</li>
      </ul>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img"
           aria-label={`${c.chart}: ${gains.length - lostN} ${c.gained}, ${lostN} ${c.lost}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="stroke-rule" strokeWidth={1} />
            <text x={L - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} className="fill-muted">{num(t)}</text>
          </g>
        ))}
        {bins.map((b, i) => {
          const h = (H - T - B) * (b.n / yMax)
          const x = L + i * slot + (slot - bw) / 2
          const edge = i === 0 && below ? `${signed(b.to)} ₹ or less` : i === bins.length - 1 && above ? `${signed(b.from)} ₹ or more` : null
          const label = `${edge ?? `${signed(b.from)} to ${signed(b.to)} ₹`}: ${b.n} ${c.decisions}`
          return (
            <g key={b.from}>
              {b.n > 0 && (
                <rect x={x} y={H - B - h} width={bw} height={h} className={b.from >= 0 ? 'fill-panchang' : 'fill-muted'} />
              )}
              <rect x={L + i * slot} y={T} width={slot} height={H - T - B} fill="transparent" tabIndex={0}
                    aria-label={label} className="outline-none focus-visible:fill-ink/10 focus-visible:stroke-ink focus-visible:stroke-2 hover:fill-ink/5">
                <title>{label}</title>
              </rect>
            </g>
          )
        })}
        <line x1={L} x2={W - R} y1={H - B} y2={H - B} className="stroke-ink" strokeWidth={1} />
        <line x1={xOf(0)} x2={xOf(0)} y1={T - 4} y2={H - B + 4} className="stroke-ink" strokeWidth={1.5} />
        {bins.map((b, i) => (i % labelEvery === 0 || b.from === 0) && (
          <text key={b.from} x={L + i * slot} y={H - B + 16} textAnchor="middle" fontSize={11}
                fontWeight={b.from === 0 ? 700 : 400} className={b.from === 0 ? 'fill-ink' : 'fill-muted'}>{signed(b.from)}</text>
        ))}
        <text x={W - R} y={H - 4} textAnchor="end" fontSize={11} className="fill-muted">{c.range}</text>
      </svg>
      <details className="group mt-2 text-sm">
        <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden">
          <svg aria-hidden="true" viewBox="0 0 12 12" className="size-3 shrink-0 transition-transform group-open:rotate-90">
            <path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
          </svg>
          {c.table}
        </summary>
        <table className="mt-2 border-collapse">
          <thead><tr className="border-b-2 border-ink text-xs text-muted"><th className="pr-6 text-left">{c.range}</th><th className="text-right">{c.count}</th></tr></thead>
          <tbody>{bins.map((b, i) => b.n > 0 && (
            <tr key={b.from} className="border-b border-rule"><td className="py-1 pr-6">
              {i === 0 && below ? `≤ ${signed(b.to)}` : i === bins.length - 1 && above ? `≥ ${signed(b.from)}` : `${signed(b.from)} … ${signed(b.to)}`}
            </td><td className="py-1 text-right">{num(b.n)}</td></tr>
          ))}</tbody>
        </table>
      </details>
    </figure>
  )
}

const pct = (x: number | null | undefined) => (x == null ? '—' : `${Math.round(100 * x)}%`)
const outOf = (t: LangTally | undefined) => (t ? `${t.all} / ${t.n}` : '—')

function MlOutlook({ report, lang }: { report: MlCompare; lang: UiLang }) {
  const c = copy[lang].ml
  const { verdict } = report
  const interval = report.intervals.find((row) => row.horizon === verdict.horizon && row.crop === 'all')?.interval
  const locale = lang === 'hi' ? 'hi-IN' : 'en-IN'
  const loss = new Intl.NumberFormat(locale, { maximumFractionDigits: 3 })
  const money = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  const percentage = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })
  const metric = (value: number | null, formatter: Intl.NumberFormat) => (value == null ? '—' : formatter.format(value))
  const intervalBound = (value: number) => (value !== 0 && Math.abs(value) < 0.001 ? value.toExponential(1) : loss.format(value))
  const winningNames = verdict.lowest_pinball.map((method) => c.names[method]).join(' / ')
  const overall = report.scores.filter((row) => row.crop === 'all')
  const waiting = report.waiting.filter((row) => row.crop === 'all')
  const mlWins = waiting.find((row) => row.method === 'ml')?.share_waits_won
  const seasonalWins = waiting.find((row) => row.method === 'ours')?.share_waits_won
  const th = 'px-1 pb-1.5 align-bottom text-xs font-bold text-muted'
  const cell = 'px-1 py-2 text-right whitespace-nowrap'
  const rowHead = 'py-2 pr-1 text-left font-semibold'

  return (
    <section className="min-w-0 border-t-2 border-ink pt-2 lg:col-span-2">
      <h2 className="pb-2 text-[0.95rem] font-bold">{c.title}</h2>
      {winningNames && <p className="max-w-[66ch] font-semibold">{c.best(verdict.horizon, winningNames)}</p>}
      {report.horizons.map((horizon) => {
        const rows = overall.filter((row) => row.horizon === horizon)
        const ml = rows.find((row) => row.method === 'ml')?.coverage
        const ours = rows.find((row) => row.method === 'ours')?.coverage
        if (ml == null || ours == null) return null
        return <p key={horizon} className="mt-1 max-w-[66ch] text-sm">
          {c.coverage(horizon, percentage.format(ml), percentage.format(report.coverage_target),
            percentage.format(ours), ml < report.coverage_target - 0.03)}
        </p>
      })}
      <p className="mt-1 max-w-[66ch] text-sm">{c.keepSeasonal}</p>
      <p className="mt-1 max-w-[66ch] text-sm">{c.scope}</p>
      <p className="mt-1 text-sm text-muted">
        {report.crops.map((crop) => cropName(crop, lang)).join(', ')} · {day(report.period[0], lang, true)} – {day(report.period[1], lang, true)}
      </p>
      <div className="mt-4 grid gap-4 lg:grid-cols-2 lg:gap-8">
        {report.horizons.map((horizon) => (
          <table key={horizon} className="w-full border-collapse text-sm tabular-nums sm:text-[0.95rem]">
            <caption className="pb-1 text-left font-bold">{c.horizon(horizon)}</caption>
            <thead><tr className="border-b-2 border-ink">
              {c.headers.map((header, i) => (
                <th key={header} scope="col" className={`${th} ${i ? 'text-right' : 'pl-0 text-left'}`}>
                  {header}
                  {i === 2 && <span className="block font-normal">{c.target(pct(report.coverage_target))}</span>}
                </th>
              ))}
            </tr></thead>
            <tbody>{overall.filter((row) => row.horizon === horizon).map((row) => (
              <tr key={row.method} className="border-b border-rule">
                <th scope="row" className={rowHead}>{c.names[row.method]}</th>
                <td className={cell}>{num(row.n)}</td>
                <td className={cell}>{metric(row.coverage, percentage)}</td>
                <td className={cell}>{metric(row.pinball, loss)}</td>
                <td className={cell}>{metric(row.p50_error_pct == null ? null : row.p50_error_pct / 100, percentage)}</td>
              </tr>
            ))}</tbody>
          </table>
        ))}
      </div>
      <p className="mt-2 max-w-[66ch] text-sm text-muted">{c.lossUnits}</p>
      <p className="mt-1 max-w-[66ch] text-sm">
        {interval
          ? <>{verdict.ml_beats_ours ? c.mlWins : verdict.ours_beats_ml ? c.oursWins : c.inconclusive} {c.interval(pct(report.interval_level), intervalBound(interval[0]), intervalBound(interval[1]))}</>
          : c.noInterval}
      </p>
      <div className="mt-5">
        <h3 id="ml-waiting" className="font-bold">{c.waiting(report.hold_horizon_days)}</h3>
        <p className="mt-1 max-w-[66ch] text-sm text-muted">
          {c.waitingLead(percentage.format(report.min_hold_win_share))}
          {mlWins != null && seasonalWins != null && <>
            {' '}{c.waitsPaid(percentage.format(mlWins), percentage.format(seasonalWins))}
            {mlWins < report.min_hold_win_share && seasonalWins < report.min_hold_win_share && <> {c.overconfident}</>}
          </>}
        </p>
        <table aria-labelledby="ml-waiting" className="mt-2 w-full border-collapse text-sm tabular-nums sm:text-[0.95rem]">
          <thead><tr className="border-b-2 border-ink">
            {c.waitHeaders.map((header, i) => (
              <th key={header} scope="col" className={`${th} ${i ? 'text-right' : 'pl-0 text-left'}`}>{header}</th>
            ))}
          </tr></thead>
          <tbody>{waiting.map((row) => (
            <tr key={row.method} className="border-b border-rule">
              <th scope="row" className={rowHead}>{c.names[row.method]}</th>
              <td className={cell}>{num(row.n)}</td>
              <td className={cell}>{num(row.waits)}</td>
              <td className={cell}>{metric(row.mean_gain_rs_per_qtl, money)}</td>
              <td className={cell}>{metric(row.mean_gain_when_waited, money)}</td>
              <td className={cell}>{metric(row.share_waits_won, percentage)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="mt-2 text-sm text-muted">{c.source(report.data)}</p>
      <details className="mt-1 max-w-[66ch] text-sm">
        <summary className="cursor-pointer font-semibold">{c.method}</summary>
        <ul className="my-1 list-disc space-y-1 pl-5 text-muted">
          {Object.entries(report.methods).map(([method, description]) => <li key={method}>{description[lang]}</li>)}
          <li>{c.paired(report.retrain.months)}</li>
          <li>{c.limits}</li>
        </ul>
      </details>
    </section>
  )
}

function StatRow({ label, s }: { label: string; s: BacktestStats }) {
  return (
    <tr className="border-b border-rule">
      <th scope="row" className="py-2 pr-3 text-left font-semibold">{label}</th>
      <td className="py-2 text-right">{num(s.advice_differed)} <span className="text-xs text-muted">/ {num(s.decisions)}</span></td>
      <td className="py-2 text-right">{s.share_differed_and_won === null ? '—' : `${Math.round(100 * s.share_differed_and_won)}%`}</td>
      <td className="py-2 text-right font-semibold">{s.mean_gain_when_differed === null ? '—' : signed(s.mean_gain_when_differed)}</td>
    </tr>
  )
}

export default function Evidence() {
  const { lang } = useUi()
  const c = copy[lang]
  const [d, setD] = useState<Data | null>(null)
  const [error, setError] = useState('')
  useEffect(() => { getEvidence().then(setD).catch((e: Error) => setError(e.message)) }, [])

  if (error) return <main className="mx-auto max-w-5xl px-4 py-10"><p>{c.missing}</p><p className="text-sm text-muted">{error}</p></main>
  if (!d || !d.summary) return <main className="mx-auto max-w-5xl px-4 py-10 text-muted" aria-busy="true">{c.loading}</main>

  const s = d.summary.overall
  const paid = (s.mean_gain_when_differed ?? 0) > 0 && (s.share_differed_and_won ?? 0) > 0.5
  const th = 'pb-1.5 text-xs font-bold text-muted'
  const statHead = (first: string) => (
    <thead><tr className="border-b-2 border-ink">
      <th scope="col" className={`${th} text-left`}>{first}</th>
      <th scope="col" className={`${th} text-right`}>{c.differed}</th>
      <th scope="col" className={`${th} text-right`}>{c.winRate}</th>
      <th scope="col" className={`${th} text-right`}>{c.avg}</th>
    </tr></thead>
  )

  return (
    <main className="mx-auto max-w-5xl px-4 pt-6 pb-12">
      <h1 className="font-display text-[2.125rem] leading-[1.05] lg:text-[2.75rem]">{c.h1}</h1>
      <p className="mt-2 max-w-[66ch] text-muted">{c.lead}</p>

      <section className="mt-5 border-t-2 border-ink pt-3">
        <p className="max-w-[62ch] text-[1.2rem] leading-snug [&_b]:font-bold">{paid ? c.won(s) : c.notYet(s)}</p>
        <p className="mt-1 text-sm text-muted">
          {Object.keys(d.summary.by_crop).map((k) => cropName(k, lang)).join(', ')} · {Object.keys(d.summary.by_district).join(', ')} · {day(d.period[0], lang, true)} – {day(d.period[1], lang, true)} · {d.load.qty_qtl} {lang === 'hi' ? 'क्विंटल' : 'quintals'}
        </p>
      </section>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="border-t-2 border-ink pt-2">
          {d.all_gains_when_differed?.length ? <Histogram gains={d.all_gains_when_differed} lang={lang} /> : null}
        </section>
        <section className="flex flex-col gap-6">
          {d.summary.by_era && (
            <div className="border-t-2 border-ink pt-2">
              <h2 className="pb-2 text-[0.95rem] font-bold">{c.byEra}</h2>
              <table className="w-full border-collapse text-[0.95rem]">
                {statHead(c.period)}
                <tbody>
                  {Object.entries(d.summary.by_era).map(([k, v]) => <StatRow key={k} label={k} s={v} />)}
                </tbody>
              </table>
            </div>
          )}
          <div className="border-t-2 border-ink pt-2">
            <h2 className="pb-2 text-[0.95rem] font-bold">{c.byAction}</h2>
            <table className="w-full border-collapse text-[0.95rem]">
              {statHead(c.kind)}
              <tbody>
                {Object.entries(d.summary.by_action).filter(([a]) => a !== 'sell_here').map(([a, v]) => (
                  <StatRow key={a} label={c.action[a] ?? a} s={v} />
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t-2 border-ink pt-2">
            <h2 className="pb-2 text-[0.95rem] font-bold">{c.byPlace}</h2>
            <table className="w-full border-collapse text-[0.95rem]">
              {statHead(c.place)}
              <tbody>
                {Object.entries(d.summary.by_crop).map(([k, v]) => <StatRow key={k} label={cropName(k, lang)} s={v} />)}
                {Object.entries(d.summary.by_district).map(([k, v]) => <StatRow key={k} label={k} s={v} />)}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        {d.transport_stress && (() => {
          const ts = d.transport_stress, worst = ts.results[ts.results.length - 1]
          const rows: [string, BacktestStats][] = [[c.assumedCost, s], ...ts.results.map((r) => [c.times(r.transport_cost_x), r] as [string, BacktestStats])]
          return (
            <section className={`border-t-2 border-ink pt-2 ${d.ml_compare ? 'lg:col-span-2' : ''}`}>
              <h2 className="pb-2 text-[0.95rem] font-bold">{c.stress}</h2>
              <p className="pb-2 text-sm text-muted">{c.stressLead(ts.assumed_vehicle.base_trip_rs, ts.assumed_vehicle.per_km_rs)}</p>
              <table className="w-full border-collapse text-[0.95rem]">
                <thead><tr className="border-b-2 border-ink">
                  <th scope="col" className={`${th} text-left`}>{c.cost}</th>
                  <th scope="col" className={`${th} text-right`}>{c.winRate}</th>
                  <th scope="col" className={`${th} text-right`}>{c.typical}</th>
                  <th scope="col" className={`${th} text-right`}>{c.overall}</th>
                </tr></thead>
                <tbody>{rows.map(([label, r]) => (
                  <tr key={label} className="border-b border-rule">
                    <th scope="row" className="py-2 pr-3 text-left font-semibold">{label}</th>
                    <td className="py-2 text-right">{pct(r.share_differed_and_won)}</td>
                    <td className="py-2 text-right font-semibold">{r.median_gain_when_differed == null ? '—' : signed(r.median_gain_when_differed)}</td>
                    <td className="py-2 text-right">{r.mean_gain_per_qtl == null ? '—' : signed(r.mean_gain_per_qtl)}</td>
                  </tr>
                ))}</tbody>
              </table>
              <p className="mt-2 text-sm">{c.stressSays(worst.transport_cost_x, Math.round(100 * (worst.share_differed_and_won ?? 0)), worst.median_gain_when_differed ?? 0)}</p>
            </section>
          )
        })()}
        {d.ml_compare && <MlOutlook report={d.ml_compare} lang={lang} />}
        {d.language_eval && (() => {
          const le = d.language_eval, langs = ['hi', 'awadhi', 'bhojpuri'].filter((l) => le.by_language[l])
          const first = le.first_run?.by_language
          const fellBack = langs.reduce((n, l) => n + (le.by_language[l].llm_fell_back ?? 0), 0)
          return (
            <section className="border-t-2 border-ink pt-2">
              <h2 className="pb-2 text-[0.95rem] font-bold">{c.understood}</h2>
              <p className="pb-2 text-sm text-muted">{c.understoodLead(le.by_language[langs[0]]?.rules.n ?? 0)}</p>
              <table className="w-full border-collapse text-[0.95rem]">
                <thead><tr className="border-b-2 border-ink">
                  <th scope="col" className={`${th} text-left`}>{c.language}</th>
                  <th scope="col" className={`${th} text-right`}>{c.withAi}</th>
                  <th scope="col" className={`${th} text-right`}>{c.rulesOnly}</th>
                </tr></thead>
                <tbody>{langs.map((l) => (
                  <tr key={l} className="border-b border-rule">
                    <th scope="row" className="py-2 pr-3 text-left font-semibold">{c.langNames[l]}</th>
                    <td className="py-2 text-right font-semibold">{outOf(le.by_language[l].llm)}</td>
                    <td className="py-2 text-right">{outOf(le.by_language[l].rules)}</td>
                  </tr>
                ))}</tbody>
              </table>
              <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm text-muted">
                {first && <li>{c.firstRun(langs.map((l) => first[l]?.llm?.all ?? '—').join(', '), langs.map((l) => first[l]?.rules.all ?? '—').join(', '))}</li>}
                {fellBack > 0 && <li>{c.fellBack(fellBack)}</li>}
                <li>{c.notSpeech}</li>
              </ul>
            </section>
          )
        })()}
        {d.followup_eval && (() => {
          const fe = d.followup_eval, langs = ['hi', 'awadhi', 'bhojpuri', 'en'].filter((l) => fe.by_language[l])
          const first = fe.first_run?.by_language
          const fellBack = langs.reduce((n, l) => n + (fe.by_language[l].llm_fell_back ?? 0), 0)
          const of = (k: number | undefined, n: number) => (k == null ? '—' : `${k} / ${n}`)
          return (
            <section className="border-t-2 border-ink pt-2">
              <h2 className="pb-2 text-[0.95rem] font-bold">{c.followups}</h2>
              <p className="pb-2 text-sm text-muted">{c.followupsLead(fe.by_language[langs[0]]?.n ?? 0)}</p>
              <table className="w-full border-collapse text-[0.95rem]">
                <thead><tr className="border-b-2 border-ink">
                  <th scope="col" className={`${th} text-left`}>{c.language}</th>
                  <th scope="col" className={`${th} text-right`}>{c.withAi}</th>
                  <th scope="col" className={`${th} text-right`}>{c.rulesOnly}</th>
                </tr></thead>
                <tbody>{langs.map((l) => (
                  <tr key={l} className="border-b border-rule">
                    <th scope="row" className="py-2 pr-3 text-left font-semibold">{c.langNames[l]}</th>
                    <td className="py-2 text-right font-semibold">{of(fe.by_language[l].llm, fe.by_language[l].n)}</td>
                    <td className="py-2 text-right">{of(fe.by_language[l].rules, fe.by_language[l].n)}</td>
                  </tr>
                ))}</tbody>
              </table>
              <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm text-muted">
                <li>{first ? c.fuFirstRun(langs.map((l) => first[l]?.llm ?? '—').join(', '), langs.map((l) => first[l]?.rules ?? '—').join(', ')) : c.fuHeldOut}</li>
                {fellBack > 0 && <li>{c.fellBack(fellBack)}</li>}
                <li>{c.notSpeech}</li>
              </ul>
            </section>
          )
        })()}
      </div>

      <section className="mt-8 border-t-2 border-ink pt-2">
        <h2 className="pb-2 text-[0.95rem] font-bold">{c.recent}</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] border-collapse text-[0.95rem]">
            <thead><tr className="border-b-2 border-ink">
              {[c.date, c.kind, c.sold, c.nearest, c.gain].map((h, i) => (
                <th key={h} scope="col" className={`${th} ${i === 4 ? 'text-right' : 'text-left'}`}>{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {d.decisions.slice(-15).reverse().map((r) => (
                <tr key={`${r.date}-${r.district}-${r.crop}`} className="border-b border-rule">
                  <td className="py-2 pr-3">{day(r.date, lang, true)} <span className="text-xs text-muted">{cropName(r.crop, lang)} · {r.district}</span></td>
                  <td className="py-2 pr-3">{r.action === 'sell_here' ? (lang === 'hi' ? 'पास की मंडी' : 'Nearest') : c.action[r.action] ?? r.action}</td>
                  <td className="py-2 pr-3">{mandiName(r.sold_at, 'en', {})} <span className="text-xs text-muted">{day(r.sold_on, lang)}</span></td>
                  <td className="py-2 pr-3 text-muted">{mandiName(r.nearest, 'en', {})}</td>
                  <td className={`py-2 text-right font-semibold ${r.gain_per_qtl < 0 ? 'text-muted' : ''}`}>{signed(r.gain_per_qtl)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section className="border-t-2 border-ink pt-2 text-sm">
          <h2 className="pb-2 text-[0.95rem] font-bold">{c.method}</h2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-muted">
            <li>{lang === 'hi' ? 'तुलना' : 'Baseline'}: {d.baseline}.</li>
            <li>{d.data}.</li>
            <li>{d.assumptions}</li>
            <li>{lang === 'hi' ? `हर ${d.step_days} दिन पर एक फ़ैसला, ${d.load.qty_qtl} क्विंटल, ट्रैक्टर-ट्रॉली।` : `One decision every ${d.step_days} days per crop and district, ${d.load.qty_qtl} quintals by tractor-trolley.`}</li>
          </ul>
        </section>
        <section className="border-t-2 border-ink pt-2 text-sm">
          <h2 className="pb-2 text-[0.95rem] font-bold">{c.caveats}</h2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-muted">{d.caveats.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
      </div>

      <HowItWorks lang={lang} />

      <footer className="mt-8 border-t border-rule pt-3 text-xs text-muted">
        Data: CEDA Agri Market Data, Ashoka University · {lang === 'hi' ? 'तैयार' : 'Generated'} {day(d.generated_at.slice(0, 10), lang, true)}
      </footer>
    </main>
  )
}
