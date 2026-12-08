import { Link } from 'react-router'
import { useUi } from '../lib/i18n'

const services = [
  { to: '/slip', en: ['Check a sale slip', 'Check the rate and deductions on your receipt.'], hi: ['बिक्री पर्ची जाँचें', 'अपनी पर्ची पर भाव और कटौती जाँचें।'] },
  { to: '/complaint', en: ['Get help with a complaint', 'Find who handles late payments or short weighing.'], hi: ['शिकायत में मदद लें', 'जानें देर से भुगतान या कम तौल की शिकायत कहाँ करें।'] },
  { to: '/schemes', en: ['Find schemes for my farm', 'Check support for your crop, district and sale date.'], hi: ['मेरे खेत की योजनाएँ खोजें', 'फ़सल, ज़िले और बिक्री की तारीख़ से मदद खोजें।'] },
] as const

export default function FarmerServices() {
  const { lang } = useUi()
  return (
    <section className="farmer-services" aria-labelledby="services-title">
      <h2 id="services-title">{lang === 'hi' ? 'बिक्री और सरकारी मदद' : 'Sale receipts and support'}</h2>
      <div className="service-links">{services.map((item) => (
        <Link key={item.to} to={item.to}>
          <strong>{item[lang][0]} <span aria-hidden="true">→</span></strong>
          <span>{item[lang][1]}</span>
        </Link>
      ))}</div>
    </section>
  )
}
