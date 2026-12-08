import { num } from '../lib/i18n'
import type { DashAnswer } from '../lib/api'
type Kind = NonNullable<DashAnswer['understood']['kind']>
export const copy = {
  en: {
    h: 'Ask the data', label: 'Your question', ask: 'Ask', asking: 'Looking…', speak: 'Speak', listening: 'Listening…',
    examples: ['Where did paddy sell below MSP in Sitapur in the last 10 days?', 'Which potato prices look wrong this week?',
               'How many mandis reported each day this week?'],
    kinds: { below_msp: 'Sales below MSP', low: 'Prices well below nearby mandis', check: 'Prices to check',
             prices: 'Latest price at each mandi', reporting: 'Mandis reporting each day' } as Record<Kind, string>,
    days: (n: number) => (n === 1 ? 'today' : `last ${n} days`), allCrops: 'all crops',
    understood: 'Understood as', by: (b: string) => (b === 'rules' ? 'picked by keyword rules' : `picked by AI (${b})`),
    honest: 'AI only chose the list and the period. The rows are the dashboard’s own data.',
    none: 'Nothing matches in this period.', notData: 'The mandi data can’t answer that. Try one of the examples.',
    allUp: 'Reporting is counted for all of Uttar Pradesh.', csv: 'Download CSV', rows: (n: number) => (n === 1 ? '1 row' : `${num(n)} rows`),
    mandi: 'Mandi', district: 'District', date: 'Date', variety: 'Variety', price: '₹/qtl', short: 'Below MSP',
    nearby: 'Nearby median', lowBy: 'Below nearby', ratio: '× usual', mandis: 'Mandis', notCollected: 'not collected', evening: 'due this evening',
  },
  hi: {
    h: 'आँकड़ों से पूछें', label: 'आपका सवाल', ask: 'पूछें', asking: 'देख रहे हैं…', speak: 'बोलें', listening: 'सुन रहे हैं…',
    examples: ['सीतापुर में पिछले 10 दिन धान MSP से नीचे कहाँ बिका?', 'इस हफ़्ते आलू के कौन से भाव ग़लत लगते हैं?',
               'इस हफ़्ते हर दिन कितनी मंडियों ने भाव भेजे?'],
    kinds: { below_msp: 'MSP से नीचे बिक्री', low: 'आसपास की मंडियों से बहुत कम भाव', check: 'जाँचने लायक भाव',
             prices: 'हर मंडी का ताज़ा भाव', reporting: 'हर दिन भाव भेजने वाली मंडियाँ' } as Record<Kind, string>,
    days: (n: number) => (n === 1 ? 'आज' : `पिछले ${n} दिन`), allCrops: 'सभी फ़सलें',
    understood: 'समझा गया', by: (b: string) => (b === 'rules' ? 'तय शब्दों से चुना' : `AI (${b}) ने चुना`),
    honest: 'AI ने सिर्फ़ सूची और अवधि चुनी। पंक्तियाँ डैशबोर्ड के अपने आँकड़े हैं।',
    none: 'इस अवधि में कुछ नहीं मिला।', notData: 'मंडी के आँकड़ों से इसका जवाब नहीं मिलता। कोई उदाहरण आज़माएँ।',
    allUp: 'भाव भेजने की गिनती पूरे उत्तर प्रदेश की है।', csv: 'CSV डाउनलोड', rows: (n: number) => (n === 1 ? '1 पंक्ति' : `${num(n)} पंक्तियाँ`),
    mandi: 'मंडी', district: 'ज़िला', date: 'तारीख़', variety: 'क़िस्म', price: '₹/क्विंटल', short: 'MSP से कम',
    nearby: 'आसपास का मध्य भाव', lowBy: 'आसपास से कम', ratio: '× सामान्य', mandis: 'मंडियाँ', notCollected: 'नहीं आया', evening: 'आज शाम आएँगे',
  },
}
