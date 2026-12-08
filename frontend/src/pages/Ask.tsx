import { Link } from 'react-router'
import FarmerServices from '../components/FarmerServices'
import AdviceForm from '../components/AdviceForm'
import { allCrops } from '../lib/crops'
import { useUi } from '../lib/i18n'

const copy = {
  en: {
    h1: 'Sell today, wait, or go to another mandi?',
    lead: 'Ask in Hindi, Awadhi or Bhojpuri. Say the crop, how much you have, and where you are.',
    data: 'Market prices come from Agmarknet via data.gov.in. Transport and mandi charges are estimates until field quotes arrive.',
  },
  hi: {
    h1: 'आज बेचें, रुकें, या दूसरी मंडी?',
    lead: 'हिंदी, अवधी या भोजपुरी में पूछें। फ़सल, कितना माल है और आप कहाँ हैं, बताएँ।',
    data: 'मंडी भाव एगमार्कनेट (data.gov.in) से आते हैं। भाड़ा और मंडी ख़र्च अभी अनुमानित हैं।',
  },
}

export default function Ask() {
  const { lang } = useUi()
  const c = copy[lang]
  return (
    <main className="ask-page mx-auto max-w-6xl px-4 pt-8 pb-12 sm:pt-14">
      <div className="ask-intro">
      <h1 className="text-3xl font-bold leading-tight text-balance sm:text-5xl">{c.h1}</h1>
      <p className="mt-2 max-w-[56ch] text-lg text-muted">{c.lead}</p>

      <div className="crop-shortcuts">
        <p>{lang === 'hi' ? 'फ़सल के मंडी भाव देखें' : 'Explore mandi prices by crop'}</p>
        <div>{allCrops().slice(0, 5).map((crop) => (
          <Link key={crop.key} to={'/dashboard?crop=' + encodeURIComponent(crop.key)}>{crop[lang]} <span aria-hidden="true">↗</span></Link>
        ))}</div>
      </div>
      </div>
      <AdviceForm />

      <FarmerServices />
      <p className="mt-6 border-t border-rule pt-3 text-base text-muted">{c.data}</p>
    </main>
  )
}
