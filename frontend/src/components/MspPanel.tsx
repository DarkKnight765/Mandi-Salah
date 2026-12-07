import type { Facts } from '../lib/api'
import { cropName, day, mandiName, num, rupees, type UiLang } from '../lib/i18n'

/** MSP and government buying, for the farmer's district today: the MSP, whether and how the government buys the crop,
 *  the purchase centre against the mandi after transport (while buying is open), and how to sell there. */
export default function MspPanel({ f, lang, namesHi }: { f: Facts; lang: UiLang; namesHi: Record<string, string> }) {
  const s = f.msp
  const hi = lang === 'hi'
  const crop = cropName(f.crop, lang)
  const schemes = Object.values(s?.scheme_info ?? {})
  if (s?.known && !s.has_msp && schemes.length) {
    return (
      <section aria-labelledby="msp-h" className="border-t-2 border-ink pt-2 text-[0.92rem] leading-snug">
        <h2 id="msp-h" className="pb-1 text-[0.95rem] font-bold">{hi ? 'MSP और सरकारी मदद' : 'MSP and government help'}</h2>
        <p>{hi ? `${crop} पर MSP नहीं है।` : `${crop} has no MSP.`}</p>
        {schemes.map((x) => (
          <div key={x.name.en} className="mt-2">
            <h3 className="text-sm font-bold">{hi ? x.name.hi : x.name.en}</h3>
            <p className="mt-0.5">{hi ? x.reported.hi : x.reported.en}</p>
            <p className="mt-0.5">{hi ? <>पात्रता और आवेदन: {x.office.hi}।</> : <>Who qualifies and how to apply: {x.office.en}.</>}</p>
            <p className="mt-1 text-xs text-muted">
              {hi ? 'स्रोत' : 'Source'}: <a href={x.source_url} target="_blank" rel="noreferrer" className="font-semibold">{x.source}</a>
              {x.verify && <> · <span className="font-semibold text-assumed">{hi ? 'ख़बरों से; सरकारी आदेश अभी नहीं देखा' : 'from news reports; the government order not yet seen'}</span></>}
            </p>
          </div>
        ))}
      </section>
    )
  }
  if (!s?.known || !s.has_msp || !s.msp_rs_per_qtl) return null
  const c = f.msp_centre
  const m = (x: string) => mandiName(x, lang, namesHi)
  const b = (x: string) => <b className="font-semibold">{x}</b>
  const link = (url: string, label: string) => <a href={url} target="_blank" rel="noreferrer" className="font-semibold">{label}</a>
  const w = s.window

  const status = (() => {
    if (s.buying === 'centres') {
      if (s.status === 'open' && w?.end) return hi ? <>आपके ज़िले में सरकारी ख़रीद {b(`${day(w.end, lang, true)} तक चालू`)}{w.region && ` (${w.region})`}।</>
        : <>Government buying is {b(`open in your district until ${day(w.end, lang, true)}`)}{w.region && ` (${w.region})`}.</>
      if (s.status === 'upcoming' && w?.start) return hi ? <>सरकारी ख़रीद {b(`${day(w.start, lang, true)} से`)} शुरू होगी।</>
        : <>Government buying {b(`starts on ${day(w.start, lang, true)}`)}.</>
      if (s.status === 'over') return hi ? <>इस मौसम की सरकारी ख़रीद बंद हो चुकी है।</> : <>This season's government buying has closed.</>
      if (s.status === 'by_district') return hi ? <>सरकारी ख़रीद की तारीख़ें {b('ज़िले के हिसाब से')} अलग हैं; अपना गाँव या ज़िला बताकर दोबारा पूछें।</>
        : <>Government buying dates {b('differ by district')}; ask again with your village or district.</>
      if (s.status === 'not_here') return hi ? <>इस मौसम की सरकारी ख़रीद {b('चुने हुए ज़िलों में ही')} है, और आपका ज़िला उनमें नहीं है।</>
        : <>This season the government buys it {b('only in listed districts')}, and yours is not one of them.</>
      return s.usual ? (hi ? <>{s.season} की ख़रीद की तारीख़ें अभी घोषित नहीं हुईं; आम तौर पर {b(s.usual.hi)}।</>
        : <>Purchase dates for {s.season} aren't announced yet; usually {b(s.usual.en)}.</>)
        : (hi ? <>सरकारी ख़रीद की तारीख़ें हमारे पास नहीं हैं।</> : <>We don't have the government's purchase dates.</>)
    }
    if (s.buying === 'none') return hi ? <>पर UP में इसकी सरकारी ख़रीद की कोई व्यवस्था हमें नहीं मिली।</>
      : <>But we found no government buying of it in UP.</>
    if (s.buying === 'cci') return hi ? <>भाव MSP तक गिरे तो भारतीय कपास निगम (CCI) MSP पर ख़रीदता है।</>
      : <>The Cotton Corporation of India buys at MSP when prices fall to it.</>
    const pss = hi ? <>सरकार यह फ़सल PM-AASHA योजना में NAFED या NCCF से तभी ख़रीदती है जब राज्य माँगे, आम तौर पर जब भाव MSP से नीचे हों।</>
      : <>The government buys this crop under PM-AASHA (through NAFED or NCCF) only when the state asks, usually when prices fall below MSP.</>
    return s.usual ? <>{pss}{' '}{hi ? <>पिछले मौसम में UP में ख़रीद {b(s.usual.hi)} हुई, सिर्फ़ फ़ार्मर रजिस्ट्री वाले किसानों से; इस बार की तारीख़ें अभी घोषित नहीं हुईं।</>
      : <>Last season UP bought it {b(s.usual.en)}, only from farmers in the Farmer Registry; this year's dates aren't announced yet.</>}</> : pss
  })()

  return (
    <section aria-labelledby="msp-h" className="border-t-2 border-ink pt-2 text-[0.92rem] leading-snug">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 pb-1">
        <h2 id="msp-h" className="text-[0.95rem] font-bold">{hi ? 'MSP और सरकारी ख़रीद' : 'MSP and government buying'}</h2>
        <p className="text-sm text-muted">{s.season}</p>
      </div>
      <p>{hi ? <>{crop} का MSP {b(`${rupees(s.msp_rs_per_qtl)} प्रति क्विंटल`)}।</> : <>The MSP for {crop.toLowerCase()} is {b(`${rupees(s.msp_rs_per_qtl)} a quintal`)}.</>}{' '}{status}</p>

      {c && (
        <table className="mt-2 w-full border-y border-rule text-sm tabular-nums">
          <caption className="sr-only">{hi ? 'सरकारी केंद्र बनाम मंडी, प्रति क्विंटल' : 'Government centre against the mandi, per quintal'}</caption>
          <tbody>
            <tr className="border-b border-rule">
              <th scope="row" className="py-1.5 pr-2 text-left font-normal">
                {c.centre ? <>{hi ? 'नज़दीकी क्रय केंद्र: ' : 'Nearest purchase centre: '}<span lang="hi">{c.centre.name}</span></> : (hi ? 'सरकारी क्रय केंद्र' : 'Government purchase centre')}
                {c.centre && <span className="block text-xs text-muted" lang="hi">{[c.centre.place, c.centre.block, c.centre.agency].filter(Boolean).join(' · ')}</span>}
                <span className="block text-xs text-muted">
                  MSP {rupees(c.msp)}{c.allowance ? ` + ${rupees(c.allowance)}` : ''} − {hi ? 'भाड़ा' : 'transport'} {rupees(c.transport_per_qtl)}
                  {' '}(~{num(c.km)} km{c.centre ? (hi ? ', सीधी दूरी से ' : ', from the straight line, ') : (hi ? ' नज़दीकी मंडी तक, ' : ' to the nearest mandi, ')}
                  <span className="font-semibold text-assumed">{hi ? 'अनुमानित' : 'estimated'}</span>)
                </span>
              </th>
              <td className="py-1.5 text-right font-semibold">{rupees(c.net_per_qtl)}</td>
            </tr>
            <tr>
              <th scope="row" className="py-1.5 pr-2 text-left font-normal">
                {hi ? `${m(c.mandi)} मंडी` : `${m(c.mandi)} mandi`}
                <span className="block text-xs text-muted">{hi ? 'भाव' : 'price'} {rupees(c.mandi_price)}, {hi ? 'भाड़ा और मंडी ख़र्च काटकर' : 'after transport and charges'}</span>
              </th>
              <td className="py-1.5 text-right font-semibold">{rupees(c.mandi_net_per_qtl)}</td>
            </tr>
          </tbody>
        </table>
      )}
      {c && (
        <p className="mt-1.5">
          {c.gain_per_qtl > 0
            ? (hi ? <>केंद्र पर {b(`${rupees(c.gain_per_qtl)} प्रति क्विंटल ज़्यादा`)}: आपके {num(f.qty_qtl ?? 0)} क्विंटल पर लगभग {b(rupees(c.gain_total))}।</>
              : <>The centre pays {b(`${rupees(c.gain_per_qtl)} more a quintal`)}: about {b(rupees(c.gain_total))} on your {num(f.qty_qtl ?? 0)} quintals.</>)
            : (hi ? <>मंडी में {b(`${rupees(-c.gain_per_qtl)} प्रति क्विंटल ज़्यादा`)} मिल रहा है, इसलिए अभी मंडी बेहतर है।</>
              : <>The mandi pays {b(`${rupees(-c.gain_per_qtl)} more a quintal`)}, so the mandi is better right now.</>)}
        </p>
      )}
      {!c && f.centre_near && f.origin && (
        <p className="mt-1.5">
          {hi ? 'नज़दीकी क्रय केंद्र: ' : 'Nearest purchase centre: '}<b className="font-semibold" lang="hi">{f.centre_near.name}</b>
          <span lang="hi">, {f.centre_near.place || f.centre_near.block}</span>, ~{num(f.centre_near.km)} km
          {' '}(<span className="font-semibold text-assumed">{hi ? 'अनुमानित' : 'estimated'}</span>) ·{' '}
          {link('https://www.google.com/maps/dir/?' + new URLSearchParams({ api: '1', travelmode: 'driving',
            origin: `${f.origin.lat},${f.origin.lon}`, destination: `${f.centre_near.lat},${f.centre_near.lon}` }),
            hi ? 'रास्ता देखें' : 'directions')}
        </p>
      )}
      {!c && f.msp_gap ? (
        <p className="mt-1.5">{hi ? <>आस-पास मंडी का भाव MSP से {b(`${rupees(f.msp_gap)} प्रति क्विंटल कम`)} है।</>
          : <>The mandi price near you is {b(`${rupees(f.msp_gap)} a quintal below MSP`)}.</>}</p>
      ) : null}

      {s.buying === 'centres' && s.centres && (s.status === 'open' || f.action === 'sell_msp') && (
        <>
          <h3 className="mt-3 text-sm font-bold">{hi ? 'सरकारी केंद्र पर कैसे बेचें' : 'How to sell at a government centre'}</h3>
          <ol className="mt-1 list-decimal space-y-1 pl-5">
            {s.centres.farmer_id && <li>{hi ? `${s.centres.farmer_id.hi}।` : `${s.centres.farmer_id.en}.`}</li>}
            <li>{hi ? <>फ़ार्मर आईडी नहीं है तो {link(s.centres.register_url ?? s.centres.portal_url, s.centres.portal)} पर पंजीकरण कराएँ{s.centres.needs && <>: {s.centres.needs.hi}</>}।</>
              : <>No Farmer ID? Register on {link(s.centres.register_url ?? s.centres.portal_url, s.centres.portal)}{s.centres.needs && <>: {s.centres.needs.en}</>}.</>}</li>
            {s.quality?.moisture_max_pct && (
              <li>{hi ? <>{crop} सूखा और साफ़ लाएँ: नमी {b(`${s.quality.moisture_max_pct}% तक`)}{s.quality.more && <>, {s.quality.more.hi}</>}।</>
                : <>Bring it dry and clean: moisture {b(`up to ${s.quality.moisture_max_pct}%`)}{s.quality.more && <>, {s.quality.more.en}</>}.</>}</li>
            )}
            <li>{hi ? <>भुगतान {b(`${s.centres.payment_hours} घंटे में`)} आधार से जुड़े बैंक खाते में{s.allowance_rs_per_qtl ? <>; उतराई-सफ़ाई के {b(`${rupees(s.allowance_rs_per_qtl)} प्रति क्विंटल`)} अलग से</> : null}।</>
              : <>Payment {b(`within ${s.centres.payment_hours} hours`)} to your Aadhaar-linked bank account{s.allowance_rs_per_qtl ? <>, plus {b(`${rupees(s.allowance_rs_per_qtl)} a quintal`)} for unloading and cleaning</> : null}.</>}</li>
            <li>{hi ? <>{c?.centre || f.centre_near ? 'और केंद्र और मदद' : 'नज़दीकी क्रय केंद्र'}: टोल-फ़्री {link(`tel:${s.centres.helpline.replace(/\D/g, '')}`, s.centres.helpline)}{s.centres.finder_url && <> या {link(s.centres.finder_url, 'केंद्रों की सूची')}</>}।</>
              : <>{c?.centre || f.centre_near ? 'Other centres and help' : 'Nearest purchase centre'}: toll-free {link(`tel:${s.centres.helpline.replace(/\D/g, '')}`, s.centres.helpline)}{s.centres.finder_url && <> or {link(s.centres.finder_url, 'the list of centres')}</>}.</>}</li>
          </ol>
        </>
      )}
      {s.pulses_full && s.pss && (
        <p className="mt-2">{hi ? <>अरहर, उड़द और मसूर: पंजीकृत किसानों से NAFED और NCCF पूरी उपज MSP पर ख़रीदते हैं। पंजीकरण: {link(s.pss.portal_url, s.pss.portal)}।</>
          : <>Tur, urad and masur: NAFED and NCCF buy all of a registered farmer's crop at MSP. Register on {link(s.pss.portal_url, s.pss.portal)}.</>}</p>
      )}
      <p className="mt-2 text-xs text-muted">
        {hi ? 'स्रोत' : 'Sources'}: {link(s.source_url ?? '#', 'MSP')}
        {w?.source_url && <> · {link(w.source_url, hi ? 'ख़रीद की तारीख़ें' : 'purchase dates')}</>}
        {s.centres?.source_url && s.buying === 'centres' && <> · {link(s.centres.source_url, hi ? 'पंजीकरण और भुगतान' : 'registration and payment')}</>}
        {s.verify && <> · {hi ? 'एक और आधिकारिक स्रोत से जाँच बाकी' : 'awaiting a second official source'}</>}
      </p>
    </section>
  )
}
