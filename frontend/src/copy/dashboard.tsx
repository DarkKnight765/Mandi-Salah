import type { Dashboard as Data } from '../lib/api'
import { day, num, rupees } from '../lib/i18n'
export const pct = (a: number, b: number) => Math.round((100 * a) / Math.max(1, b))
export type Msp = Data['msp']

export const copy = {
  en: {
    h1: 'Mandi watch, Uttar Pradesh',
    lead: (d: Data) => `Agmarknet prices via data.gov.in for the last ${d.days} days, latest ${d.latest_price_date ? day(d.latest_price_date, 'en', true) : '—'}.`,
    open: (s: Msp, c: string) => <>
      <b>{num(s.below ?? 0)} of {num(s.sales)}</b> {c} sales ({pct(s.below ?? 0, s.sales)}%) in <b>{s.mandis_below} mandis</b> cleared
      below the {rupees(s.msp ?? 0)} MSP while government buying was open. The typical shortfall was <b>{rupees(s.median_gap ?? 0)} a quintal</b>.
    </>,
    closed: (s: Msp, c: string) => <>
      Government buying of {c} is not open now. This week’s median price was <b>{rupees(s.median_price ?? 0)}</b> against
      the {s.season} MSP of {rupees(s.msp ?? 0)}; {num(s.below ?? 0)} of {num(s.sales)} sales were under it.
    </>,
    noMsp: (s: Msp, c: string) => <>
      {c[0].toUpperCase() + c.slice(1)} has no MSP, so its prices are judged against nearby mandis. This week’s median price
      was <b>{rupees(s.median_price ?? 0)}</b> across {num(s.sales)} sales.
    </>,
    lowLine: (n: number, mandis: number) => n
      ? <><b>{n} sales in {mandis} mandis</b> were 20–40% below nearby mandis the same day, for the same variety and grade.</>
      : <>No mandi paid 20–40% below its neighbours this week.</>,
    caveat: 'A low price signals possible distress, not proof: quality, moisture and FAQ norms also move the price.',
    closedNote: 'Not listed as distress: with no government buying open, the farmer had no MSP sale to choose.',
    reporting: (c: string) => `Mandis reporting ${c} each day`, notCollected: 'not collected', notYet: 'pulled at 6:30 pm', of: (n: number) => `of ${n}`,
    map: (c: string) => `Where ${c} sold low this week`, mapRegion: (c: string) => `Map of mandis that reported ${c} this week`,
    mapBelow: (g: number) => `Sold ${rupees(g)} a quintal below MSP`, mapLow: (g: number) => `${rupees(g)} a quintal below nearby mandis`,
    mapCheck: 'A price far out of line with nearby mandis', mapReported: 'Reported prices this week',
    mapPrice: (p: number, d: string) => `${rupees(p)} a quintal on ${day(d, 'en')}`, mapOpen: 'Click to open: prices and a selling plan', mapTap: 'Open prices and a selling plan →',
    legendLow: (msp: boolean) => msp ? 'below MSP while buying is open, or 20–40% below nearby mandis (bigger = further below)'
      : '20–40% below nearby mandis (bigger = further below)',
    legendCheck: 'price to check', legendReported: 'other mandis that reported', mapLoading: 'Loading the map…',
    mapFailed: 'The map could not load on this connection. The tables below list the same mandis.',
    arrivals: 'Arrival season (from history)', arrivalsLead: 'No free live source publishes arrival volumes, so this shows when surges usually come, from 2019–2025 history.',
    noArrivals: (c: string) => `Arrival history is downloaded for potato and paddy only, not yet for ${c}.`,
    notCollectedNote: 'Days marked "not collected" are days our daily pull did not run, not days the mandis were silent.',
    below: 'Sold below MSP while government buying is open', mandi: 'Mandi', district: 'District', date: 'Date',
    price: 'Price', short: 'Below MSP', until: 'Buying until', showAll: (n: number) => `Show all ${n}`,
    low: 'Low-price hotspots', lowLead: '20–40% below the median of at least 3 mandis within 100 km that day, same variety and grade.',
    lowBy: 'Below nearby',
    unusual: 'Prices to check', unusualLead: 'More than 40% away from the median of at least 3 mandis within 100 km that day, same variety and grade; for crops with an MSP, also any price over twice or under half the UP median for the week (marked UP). Usually a data-entry slip.',
    upWide: 'UP',
    nearby: 'Nearby median', times: 'Times nearby', none: 'Nothing to show for these days.',
    csv: 'Download CSV', variety: 'Variety', peers: 'Mandis compared', pctCol: '% below',
    brief: 'This week in brief', briefLoading: 'Writing the brief…',
    notice: 'Notice', noticeFor: (x: string) => `Draft a notice about ${x}`,
    briefBy: (by: string) => by === 'rules' ? 'Figures from the tables below, in fixed sentences.'
      : `Figures computed from the tables below; wording by AI (${by}), checked that every figure and fact is unchanged.`,
    loading: 'Loading the last week of prices…',
  },
  hi: {
    h1: 'मंडी निगरानी, उत्तर प्रदेश',
    lead: (d: Data) => `पिछले ${d.days} दिन के एगमार्कनेट भाव (data.gov.in), ताज़ा ${d.latest_price_date ? day(d.latest_price_date, 'hi', true) : '—'}।`,
    open: (s: Msp, c: string) => <>
      सरकारी ख़रीद चालू रहते हुए {c} की <b>{num(s.sales)} में से {num(s.below ?? 0)}</b> बिक्री ({pct(s.below ?? 0, s.sales)}%),
      <b> {s.mandis_below} मंडियों</b> में, {rupees(s.msp ?? 0)} के MSP से नीचे हुई। आम तौर पर <b>{rupees(s.median_gap ?? 0)} प्रति क्विंटल</b> कम मिला।
    </>,
    closed: (s: Msp, c: string) => <>
      {c} की सरकारी ख़रीद अभी चालू नहीं है। इस हफ़्ते का मध्य भाव <b>{rupees(s.median_price ?? 0)}</b> रहा, जबकि {s.season} का
      MSP {rupees(s.msp ?? 0)} है; {num(s.sales)} में से {num(s.below ?? 0)} बिक्री इससे नीचे हुई।
    </>,
    noMsp: (s: Msp, c: string) => <>
      {c} का कोई MSP नहीं है, इसलिए भाव आस-पास की मंडियों से मिलाए जाते हैं। इस हफ़्ते {num(s.sales)} बिक्री का मध्य भाव
      <b> {rupees(s.median_price ?? 0)}</b> रहा।
    </>,
    lowLine: (n: number, mandis: number) => n
      ? <><b>{mandis} मंडियों में {n} बिक्री</b> उसी दिन आस-पास की मंडियों से 20–40% कम भाव पर हुई (वही किस्म और ग्रेड)।</>
      : <>इस हफ़्ते किसी मंडी ने आस-पास से 20–40% कम भाव नहीं दिया।</>,
    caveat: 'कम भाव मजबूरी का संकेत है, सबूत नहीं: गुणवत्ता, नमी और FAQ मानक भी भाव बदलते हैं।',
    closedNote: 'इसे मजबूरी में नहीं गिना: सरकारी ख़रीद बंद थी, तो किसान के पास MSP पर बेचने का रास्ता नहीं था।',
    reporting: (c: string) => `हर दिन ${c} के भाव भेजने वाली मंडियाँ`, notCollected: 'जमा नहीं', notYet: 'शाम 6:30 बजे आएगा', of: (n: number) => `${n} में से`,
    map: (c: string) => `इस हफ़्ते ${c} कहाँ सस्ता बिका`, mapRegion: (c: string) => `इस हफ़्ते ${c} के भाव भेजने वाली मंडियों का नक्शा`,
    mapBelow: (g: number) => `MSP से ${rupees(g)} प्रति क्विंटल नीचे बिका`, mapLow: (g: number) => `आस-पास की मंडियों से ${rupees(g)} प्रति क्विंटल कम`,
    mapCheck: 'भाव आस-पास की मंडियों से बहुत अलग', mapReported: 'इस हफ़्ते भाव भेजे',
    mapPrice: (p: number, d: string) => `${day(d, 'hi')} को ${rupees(p)} प्रति क्विंटल`, mapOpen: 'खोलने के लिए क्लिक करें: भाव और बेचने की योजना', mapTap: 'भाव और बेचने की योजना खोलें →',
    legendLow: (msp: boolean) => msp ? 'ख़रीद चालू रहते MSP से नीचे, या आस-पास से 20–40% कम (बड़ा = ज़्यादा कम)'
      : 'आस-पास की मंडियों से 20–40% कम (बड़ा = ज़्यादा कम)',
    legendCheck: 'जाँचने लायक भाव', legendReported: 'भाव भेजने वाली बाकी मंडियाँ', mapLoading: 'नक्शा आ रहा है…',
    mapFailed: 'इस नेटवर्क पर नक्शा नहीं खुल पाया। नीचे की तालिकाओं में यही मंडियाँ हैं।',
    arrivals: 'आवक का मौसम (पुराने आँकड़ों से)', arrivalsLead: 'आवक की मात्रा कोई मुफ़्त लाइव स्रोत नहीं देता, इसलिए यह 2019–2025 के आँकड़ों से बताता है कि आवक आम तौर पर कब बढ़ती है।',
    noArrivals: (c: string) => `आवक के पुराने आँकड़े अभी सिर्फ़ आलू और धान के हैं, ${c} के नहीं।`,
    notCollectedNote: '"जमा नहीं" वाले दिन हमारा रोज़ का संग्रह नहीं चला था; मंडियाँ चुप नहीं थीं।',
    below: 'सरकारी ख़रीद चालू रहते MSP से नीचे बिक्री', mandi: 'मंडी', district: 'ज़िला', date: 'तारीख़',
    price: 'भाव', short: 'MSP से कम', until: 'ख़रीद कब तक', showAll: (n: number) => `सभी ${n} दिखाएँ`,
    low: 'कम भाव वाली मंडियाँ', lowLead: 'उस दिन 100 किमी के भीतर कम से कम 3 मंडियों के मध्य भाव से 20–40% कम, वही किस्म और ग्रेड।',
    lowBy: 'आस-पास से कम',
    unusual: 'जाँचने लायक भाव', unusualLead: 'उस दिन 100 किमी के भीतर कम से कम 3 मंडियों के मध्य भाव से 40% से ज़्यादा अलग, वही किस्म और ग्रेड; MSP वाली फ़सलों में हफ़्ते के UP मध्य भाव के दोगुने से ज़्यादा या आधे से कम भी (UP लिखा)। अक्सर लिखने की गलती।',
    upWide: 'UP',
    nearby: 'आस-पास का मध्य', times: 'कितने गुना', none: 'इन दिनों में कुछ नहीं।',
    csv: 'CSV डाउनलोड करें', variety: 'किस्म', peers: 'कितनी मंडियों से तुलना', pctCol: '% कम',
    brief: 'इस हफ़्ते का सार', briefLoading: 'सार लिखा जा रहा है…',
    notice: 'नोटिस', noticeFor: (x: string) => `${x} के बारे में नोटिस का मसौदा`,
    briefBy: (by: string) => by === 'rules' ? 'आँकड़े नीचे की तालिकाओं से, तय वाक्यों में।'
      : `आँकड़े नीचे की तालिकाओं से गिने गए; भाषा AI (${by}) की, जाँचा गया कि हर आँकड़ा और तथ्य वही है।`,
    loading: 'पिछले हफ़्ते के भाव आ रहे हैं…',
  },
}
