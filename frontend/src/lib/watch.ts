import type { Msp } from './api'

/** Stored per crop. Removals have timestamps so another phone cannot revive an old favourite. */
export interface Watch {
  crop: string; district: string; variety: string; updated: number; removed?: boolean
  alert: 'off' | 'report' | 'buying' | 'price'
  delivery: 'digest' | 'browser'
  snoozeUntil?: number
  target?: { market: string; variety: string; grade: string; minPrice: number }
}

export interface Report {
  date: string; market: string; district: string; commodity: string
  variety: string; grade: string; modal_price: number
  /** the engine's entry-slip test (UP's latest prices for the same class) says check this price */
  unusual?: boolean
  /** the mandi's Hindi name, as the rest of the app writes it */
  name_hi?: string
}
export interface Digest {
  crop: string; district: string; today: string; report: Report | null; market_count: number
  previous: { date: string; price: number } | null
  procurement: Pick<Msp, 'status' | 'has_msp' | 'buying' | 'window' | 'msp_rs_per_qtl' | 'season' | 'source_url'> & { checked_on: string }
}
export type Change = 'report' | 'rules' | 'buying' | 'price'
export interface WatchSnapshot {
  scope: string; digest: Digest; changes: Change[]; seenAt: number
}

export function watchScope(w: Watch) {
  return JSON.stringify([w.crop, w.district, w.variety, w.alert === 'price' ? w.target : null])
}

export function mergeWatches(a: Watch[] = [], b: Watch[] = []) {
  const byCrop = new Map<string, Watch>()
  for (const w of [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]) {
    if (!w || typeof w.crop !== 'string' || !Number.isFinite(w.updated)) continue
    if ((byCrop.get(w.crop)?.updated ?? -1) < w.updated) byCrop.set(w.crop, w)
  }
  return [...byCrop.values()].sort((x, y) => x.crop.localeCompare(y.crop))
}

export async function getDigests(list: Watch[], signal: AbortSignal): Promise<Digest[]> {
  const body = list.map(w => ({
    crop: w.crop, district: w.district, variety: w.variety,
    ...(w.alert === 'price' && w.target ? { market: w.target.market, feed_variety: w.target.variety, grade: w.target.grade } : {}),
  }))
  const r = await fetch('/api/crop-updates', { method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!r.ok) throw new Error('Crop updates unavailable')
  return r.json()
}

/** The first successful visit sets the baseline. An older observation or changed filter cannot create an alert. */
export function changesSince(w: Watch, d: Digest, saved?: WatchSnapshot): Change[] {
  if (!saved || saved.scope !== watchScope(w)) return []
  const old = saved.digest
  const changes: Change[] = []
  const ageDays = d.report ? (Date.parse(d.today) - Date.parse(d.report.date)) / 86_400_000 : Infinity
  if (d.report && (!old.report || d.report.date > old.report.date)) {
    changes.push('report')
    if (w.alert === 'price' && ageDays >= 0 && ageDays <= 1 && w.target && d.report.market === w.target.market &&
        d.report.variety === w.target.variety && d.report.grade === w.target.grade &&
        d.report.modal_price >= w.target.minPrice && !d.report.unusual) changes.push('price')
  }
  if (old.procurement.status !== 'open' && d.procurement.status === 'open') changes.push('buying')
  else if (['status','season','msp_rs_per_qtl','window','source_url'].some(k =>
    JSON.stringify(old.procurement[k as keyof Digest['procurement']]) !== JSON.stringify(d.procurement[k as keyof Digest['procurement']]))) changes.push('rules')
  return changes
}

export const updateLabels = {
  report: ['New mandi report', 'मंडी की नई रिपोर्ट'],
  rules: ['Procurement details changed', 'सरकारी ख़रीद की जानकारी बदली'],
  buying: ['Government buying opened', 'सरकारी ख़रीद शुरू हुई'],
  price: ['Your watched price was reached', 'आपका तय भाव मिल गया'],
} as const

export function readSnapshots(): Record<string, WatchSnapshot> {
  try { return JSON.parse(localStorage.getItem('mandi-watch-digest') || '{}') || {} } catch { return {} }
}
export function writeSnapshots(value: Record<string, WatchSnapshot>) {
  try { localStorage.setItem('mandi-watch-digest', JSON.stringify(value)) } catch { /* still usable in memory */ }
}
