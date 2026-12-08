import { useState } from 'react'
import type { Advice, Slots } from '../lib/api'
import { useUi, vehicleName } from '../lib/i18n'

export default function SaleInputs({ advice, busy, onApply }: { advice: Advice; busy: boolean; onApply: (fields: Partial<Slots>) => void }) {
  const { lang, crops, t } = useUi()
  const hi = lang === 'hi'
  const f = advice.facts, s = advice.slots
  const [crop, setCrop] = useState(f.crop)
  const [variety, setVariety] = useState(s.variety ?? '')
  const [quantity, setQuantity] = useState(String(f.qty_qtl ?? ''))
  const [unit, setUnit] = useState('qtl')
  const [district, setDistrict] = useState(s.district ?? '')
  const [village, setVillage] = useState(s.village ?? '')
  const [vehicle, setVehicle] = useState(s.vehicle ?? '')
  const originalPin = f.origin?.how === 'device' || f.origin?.how === 'whatsapp'
  const usablePin = originalPin && district.trim() === (s.district ?? '') && village.trim() === (s.village ?? '')
  const valid = Number(quantity) > 0 && Number.isFinite(Number(quantity)) && (village.trim() || district.trim() || usablePin)
  const opts = crops.find(c => c.key === crop)?.varieties ?? []
  return <details className="sale-inputs mt-3 rounded-xl border border-rule px-3 py-1">
    <summary>{hi ? 'फ़सल, जगह, मात्रा या गाड़ी बदलें' : 'Edit crop, starting place, load or vehicle'}</summary>
    <form onSubmit={e => {
      e.preventDefault()
      if (valid && !busy) onApply({ crop, variety: variety || null, quantity: Number(quantity), unit,
        ...(village.trim() !== (s.village ?? '') || district.trim() !== (s.district ?? '') ? { village: village.trim() || null, district: district.trim() || null } : {}),
        vehicle: vehicle || null })
    }}>
      <fieldset className="sale-pair" disabled={busy}>
        <label className="sale-field">{hi ? 'फ़सल' : 'Crop'}<select value={crop} onChange={e => { setCrop(e.target.value); setVariety('') }}>
          {!crops.some(c => c.key === crop) && <option value={crop}>{crop}</option>}
          {crops.map(c => <option key={c.key} value={c.key}>{c[lang]}</option>)}</select></label>
        {opts.length > 0 && <label className="sale-field">{t.yourVariety}<select value={variety} onChange={e => setVariety(e.target.value)}>
          <option value="">{t.anyVariety}</option>{opts.map(v => <option key={v.key} value={v.key}>{v[lang]}</option>)}</select></label>}
        <label className="sale-field">{hi ? 'मात्रा' : 'Quantity'}<input value={quantity} required min="0.01" step="any" inputMode="decimal" type="number" onChange={e => setQuantity(e.target.value)} /></label>
        <label className="sale-field">{hi ? 'इकाई' : 'Unit'}<select value={unit} onChange={e => setUnit(e.target.value)}>
          <option value="qtl">{t.quintals}</option><option value="kg">{hi ? 'किलो' : 'kg'}</option><option value="tonne">{hi ? 'टन' : 'tonnes'}</option><option value="bag">{hi ? 'बोरी (50 किलो)' : 'bags (50 kg)'}</option></select></label>
        <label className="sale-field">{hi ? 'गाँव' : 'Village'}<input value={village} onChange={e => setVillage(e.target.value)} /></label>
        <label className="sale-field">{hi ? 'ज़िला' : 'District'}<input value={district} onChange={e => setDistrict(e.target.value)} /></label>
        <label className="sale-field">{t.vehicle}<select value={vehicle} onChange={e => setVehicle(e.target.value)}>
          <option value="">{t.cheapest}</option>
          {Object.keys(f.fleet ?? {tractor_trolley:0, pickup:0, truck:0}).map(key => <option key={key} value={key}>{vehicleName(key, lang)}</option>)}</select></label>
      </fieldset>
      {usablePin && <p>{hi ? 'साझा की गई जगह से दूरी निकलेगी।' : 'Distances use your shared location pin.'}</p>}
      <button type="submit" disabled={busy || !valid} className="action-filled my-2">{busy ? t.recomputing : t.recompute}</button>
    </form>
  </details>
}
