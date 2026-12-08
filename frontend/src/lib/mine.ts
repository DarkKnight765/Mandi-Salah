// "My Mandi": the farmer's own crop, load and place, and their past answers, kept on this phone only (localStorage).
// Nothing here is sent anywhere except as the question itself. Google sign-in, later, will copy it across phones.
import type { Advice, AnswerLang, Slots } from './api'

export interface Mine { slots: Partial<Slots>; lat?: number; lon?: number; place: string; lang: AnswerLang }
export interface Past { id: string; q?: string; at: string; crop: string; qty?: number; place: string; action: string; best?: string }

const MINE = 'my-mandi', PAST = 'my-mandi-history'
const read = <T,>(key: string, empty: T): T => { try { return JSON.parse(localStorage.getItem(key) ?? '') as T } catch { return empty } }
const write = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* private mode */ } }

export const placeOf = (a: Advice) => a.slots.village || a.slots.district || a.facts.origin?.label || ''

export const getMine = () => read<Mine | null>(MINE, null)
export const forgetMine = () => { try { localStorage.removeItem(MINE) } catch { /* private mode */ } }

/** save an answer's question (crop, load, place, vehicle, variety, own transport cost) as My Mandi */
export function saveMine(a: Advice) {
  const { crop, variety, quantity, unit, village, district, vehicle, transport_x } = a.slots
  const o = a.facts.origin
  const pin = o && !(village || district) ? { lat: o.lat, lon: o.lon } : {}
  write(MINE, { slots: { crop, variety, quantity, unit, village, district, vehicle, transport_x }, ...pin,
                place: placeOf(a), lang: a.answer.lang } satisfies Mine)
}

export const pastAnswers = () => read<Past[]>(PAST, [])

/** every answer opened on this phone, newest first (20 kept); the same question on the same day keeps only the latest */
export function remember(a: Advice) {
  const p: Past = { id: a.id, q: a.q, at: a.facts.today, crop: a.facts.crop, qty: a.facts.qty_qtl, place: placeOf(a),
                    action: a.facts.action, best: a.facts.best_mandi }
  const same = (x: Past) => x.id === p.id || (x.at === p.at && x.crop === p.crop && x.qty === p.qty && x.place === p.place)
  write(PAST, [p, ...pastAnswers().filter((x) => !same(x))].slice(0, 20))
}
