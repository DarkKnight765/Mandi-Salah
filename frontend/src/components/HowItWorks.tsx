import type { UiLang } from '../lib/i18n'

// what keeps the advice honest, what is new about it, and what a state rollout changes: every line is true of the
// code today (CLAUDE.md coding rules), nothing here is a plan dressed as a feature
const copy = {
  en: {
    safe: 'How the advice is kept honest',
    safeguards: [
      'The AI only reads the question, rewords a fixed answer, and for a follow-up picks which checked part of the answer fits. It never writes a number or a fact: a rewording that adds or changes a number is thrown away and the plain answer goes out, and a follow-up that no checked part answers gets “no answer” and the helpline.',
      'Prices, distances, costs, the outlook and MSP eligibility come from fixed rules in code. Every answer names the price’s source and date.',
      'The outlook is a range with odds, never one promised price. When the history is too thin, the answer says so.',
      'Assumed values (transport, mandi charges, storage rent) are marked as assumptions, each with its source and date.',
      'A price more than 40% out of line with nearby mandis is flagged for checking and never recommended.',
      'When the dialect isn’t clear, the answer comes in Hindi and says so. A voice note’s reply starts with what was heard, so a misheard quantity gets caught.',
      'No phone number is stored: a conversation is remembered for 30 minutes under a keyed hash. No purchase-centre staff names or numbers are kept; the official helpline is given instead.',
      'WhatsApp, Telegram, SMS and call messages are accepted only with a valid signature. Keys stay in the server’s settings, never in logs.',
      'Every answer is logged with the model that read the question, for audit. The backtest decides with only the prices known the day before, and a test checks that.',
    ],
    diff: 'What is different',
    different: [
      'Price portals and apps (Agmarknet, e-NAM, Kisan Suvidha) list prices. This works out what the farmer’s own load leaves him at each mandi after transport and charges, and says where to go.',
      'The next two weeks as a range with odds from each mandi’s own history, instead of a single forecast or none.',
      'The government purchase centre weighed against the mandi, with the centre’s name and distance.',
      'Voice and text in Hindi, Awadhi and Bhojpuri, on WhatsApp, Telegram, SMS and a call-back to a basic phone.',
      'The gain is measured on past prices and published on this page, losses included.',
    ],
    prod: 'From demo to a state service',
    prodLead: 'This build runs on free services. For a state rollout, each part has a known replacement:',
    part: 'Part', today: 'Today (demo)', state: 'For the state',
    rows: [
      ['Hosting', 'One free 512 MB server; prices ship as a daily snapshot', 'State data centre or NIC cloud, Postgres, several servers'],
      ['Prices', 'data.gov.in open feed, collected every evening', 'An official Agmarknet / UPAg data agreement, with arrivals'],
      ['Speech', 'Hindi recognition (browser, Twilio); Whisper for voice notes', 'Bhashini for Awadhi and Bhojpuri, measured on recorded farmer speech'],
      ['Calls and SMS', 'Twilio trial call-back; SMS from an Android gateway', 'An Indian IVR number or Kisan Call Centre link; DLT-registered SMS'],
      ['WhatsApp', 'Meta test number (5 phones)', 'A verified government business number'],
      ['Maps and roads', 'Public map tiles and road router', 'Self-hosted tiles and router'],
      ['Costs', 'Assumed transport and mandi charges', 'Collected district by district from mandi samitis and transporters'],
    ],
    rules: 'Rules to meet: the DPDP Act 2023 (no phone numbers are stored today; a rollout adds consent and a retention period) and TRAI’s DLT for SMS. CEDA’s price history is licensed for non-commercial use, so a state service would take its history from government sources.',
    cost: 'Running cost: the AI does two short jobs per question, about 1,500 tokens. On Claude Haiku 5.5 that is under US$1 per 1,000 questions. When no AI is reachable, the rules answer with the same numbers.',
  },
  hi: {
    safe: 'सलाह ईमानदार कैसे रहती है',
    safeguards: [
      'AI सिर्फ़ सवाल पढ़ता है, तय जवाब को आसान शब्दों में कहता है, और आगे के सवाल पर चुनता है कि जवाब का कौन-सा जाँचा हुआ हिस्सा उसका जवाब है। वह कोई अंक या तथ्य नहीं लिखता: अगर उसके शब्दों में कोई अंक जुड़ा या बदला, तो सीधा जवाब भेजा जाता है, और जिस सवाल का कोई जाँचा हुआ जवाब नहीं, उस पर यही बताया जाता है और हेल्पलाइन दी जाती है।',
      'भाव, दूरी, ख़र्च, आगे का अंदाज़ा और MSP की पात्रता कोड के तय नियमों से निकलती है। हर जवाब में भाव का स्रोत और तारीख़ होती है।',
      'आगे का भाव एक दायरे और संभावना में बताया जाता है, कभी एक पक्का भाव नहीं। पुराने आँकड़े कम हों तो जवाब साफ़ बताता है।',
      'अनुमानित ख़र्च (ढुलाई, मंडी ख़र्च, कोल्ड स्टोर किराया) पर "अनुमान" लिखा होता है, स्रोत और तारीख़ के साथ।',
      'आसपास की मंडियों से 40% से ज़्यादा अलग भाव पर जाँच का निशान लगता है, और वहाँ जाने की सलाह नहीं दी जाती।',
      'बोली साफ़ न हो तो जवाब हिंदी में आता है और यह बताया जाता है। वॉइस नोट के जवाब की शुरुआत में लिखा होता है कि क्या सुना गया, ताकि ग़लत सुनी मात्रा पकड़ में आए।',
      'कोई फ़ोन नंबर सहेजा नहीं जाता: बातचीत 30 मिनट तक एक गुप्त कोड (keyed hash) से याद रहती है। क्रय केंद्र के कर्मचारियों के नाम या नंबर नहीं रखे जाते; सरकारी हेल्पलाइन दी जाती है।',
      'WhatsApp, Telegram, SMS और कॉल के संदेश सिर्फ़ सही हस्ताक्षर (signature) के साथ माने जाते हैं। चाबियाँ सर्वर की सेटिंग में रहती हैं, लॉग में कभी नहीं।',
      'हर जवाब दर्ज होता है, सवाल पढ़ने वाले मॉडल के नाम के साथ, ताकि बाद में जाँचा जा सके। बैकटेस्ट सिर्फ़ एक दिन पहले तक के भाव से फ़ैसला करता है, और एक टेस्ट इसकी जाँच करता है।',
    ],
    diff: 'क्या अलग है',
    different: [
      'भाव के पोर्टल और ऐप (एगमार्कनेट, ई-नाम, किसान सुविधा) भाव दिखाते हैं। यह बताता है कि किसान के अपने माल पर हर मंडी में ढुलाई और ख़र्च के बाद कितना बचेगा, और कहाँ जाना ठीक है।',
      'अगले दो हफ़्ते का भाव हर मंडी के अपने पुराने आँकड़ों से, दायरे और संभावना के साथ; एक अकेला अंदाज़ा नहीं।',
      'सरकारी क्रय केंद्र और मंडी की तुलना, केंद्र के नाम और दूरी के साथ।',
      'हिंदी, अवधी और भोजपुरी में बोलकर या लिखकर, WhatsApp, Telegram, SMS पर, और साधारण फ़ोन पर वापसी कॉल से।',
      'फ़ायदा पुराने भावों पर मापा गया है और इसी पन्ने पर छपा है, नुक़सान समेत।',
    ],
    prod: 'डेमो से राज्य की सेवा तक',
    prodLead: 'यह डेमो मुफ़्त सेवाओं पर चलता है। राज्य भर में चलाने के लिए हर हिस्से का तय विकल्प है:',
    part: 'हिस्सा', today: 'आज (डेमो)', state: 'राज्य के लिए',
    rows: [
      ['सर्वर', 'एक मुफ़्त 512 MB सर्वर; भाव रोज़ के स्नैपशॉट में', 'राज्य डेटा सेंटर या NIC क्लाउड, Postgres, कई सर्वर'],
      ['भाव', 'data.gov.in का खुला फ़ीड, हर शाम इकट्ठा', 'एगमार्कनेट / UPAg से सरकारी समझौता, आवक के साथ'],
      ['आवाज़', 'हिंदी पहचान (ब्राउज़र, Twilio); वॉइस नोट के लिए Whisper', 'अवधी और भोजपुरी के लिए भाषिणी, किसानों की रिकॉर्ड की गई आवाज़ पर मापा हुआ'],
      ['कॉल और SMS', 'Twilio ट्रायल से वापसी कॉल; Android गेटवे से SMS', 'भारतीय IVR नंबर या किसान कॉल सेंटर से जोड़; DLT में दर्ज SMS'],
      ['WhatsApp', 'Meta का टेस्ट नंबर (5 फ़ोन)', 'सत्यापित सरकारी बिज़नेस नंबर'],
      ['नक़्शा और सड़क', 'सार्वजनिक नक़्शा टाइल और रास्ता सेवा', 'अपने सर्वर पर टाइल और रास्ता सेवा'],
      ['ख़र्च', 'ढुलाई और मंडी ख़र्च अनुमानित', 'ज़िलेवार मंडी समितियों और ट्रांसपोर्टरों से इकट्ठा'],
    ],
    rules: 'नियम: DPDP क़ानून 2023 (आज कोई फ़ोन नंबर नहीं सहेजा जाता; राज्य सेवा में सहमति और रखने की अवधि जुड़ेगी) और SMS के लिए TRAI का DLT। CEDA के पुराने भाव सिर्फ़ ग़ैर-व्यावसायिक उपयोग के लिए हैं, इसलिए राज्य सेवा पुराने भाव सरकारी स्रोतों से लेगी।',
    cost: 'चलाने का ख़र्च: AI हर सवाल पर दो छोटे काम करता है, लगभग 1,500 टोकन। Claude Haiku 5.5 पर यह 1,000 सवालों के लिए 1 अमेरिकी डॉलर से कम है। AI न मिले तो नियम वही अंकों वाला जवाब देते हैं।',
  },
}

const h2 = 'pb-2 text-[0.95rem] font-bold'

export default function HowItWorks({ lang }: { lang: UiLang }) {
  const c = copy[lang]
  const th = 'pb-1.5 pr-3 text-left text-xs font-bold text-muted'
  return (
    <>
      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section className="border-t-2 border-ink pt-2 text-sm">
          <h2 className={h2}>{c.safe}</h2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5">{c.safeguards.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
        <section className="border-t-2 border-ink pt-2 text-sm">
          <h2 className={h2}>{c.diff}</h2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5">{c.different.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
      </div>
      <section className="mt-8 border-t-2 border-ink pt-2 text-sm">
        <h2 className={h2}>{c.prod}</h2>
        <p className="max-w-[66ch] text-muted">{c.prodLead}</p>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[36rem] border-collapse">
            <thead><tr className="border-b-2 border-ink">
              <th scope="col" className={th}>{c.part}</th><th scope="col" className={th}>{c.today}</th><th scope="col" className={th}>{c.state}</th>
            </tr></thead>
            <tbody>{c.rows.map(([part, now, then]) => (
              <tr key={part} className="border-b border-rule align-top">
                <th scope="row" className="py-2 pr-3 text-left font-semibold">{part}</th>
                <td className="py-2 pr-3 text-muted">{now}</td>
                <td className="py-2">{then}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <p className="mt-3 max-w-[80ch] text-muted">{c.rules}</p>
        <p className="mt-1.5 max-w-[80ch] text-muted">{c.cost}</p>
      </section>
    </>
  )
}
