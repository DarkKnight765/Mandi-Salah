// "My Mandi": the farmer's own crop, load and place, and their past answers, kept on this phone (localStorage).
// Signed in with Google, the same details are also kept on our server (under a hash of the account ID; no name or
// email), so every phone where the farmer signs in shows them. Nothing else is sent except the question itself.
import { mergeWatches, type Watch } from './watch'
import { eraseMy, loadMy, saveMy, signInGoogle, type Advice, type AnswerLang, type Slots } from './api'

export interface Mine { slots: Partial<Slots>; lat?: number; lon?: number; place: string; lang: AnswerLang }
export interface Past { id: string; q?: string; at: string; crop: string; qty?: number; place: string; action: string; best?: string }
/** everything My Mandi keeps; mineAt is when the crop, load and place were last saved or removed, so the newest wins */
export interface Doc { mine: Mine | null; mineAt: number; past: Past[]; watches?: Watch[] }
export interface Account { token: string; name: string }

const MINE = 'my-mandi', PAST = 'my-mandi-history', AT = 'my-mandi-at', ACCOUNT = 'my-mandi-account'
const read = <T,>(key: string, empty: T): T => { try { return JSON.parse(localStorage.getItem(key) ?? '') as T } catch { return empty } }
const write = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* private mode */ } }
const drop = (key: string) => { try { localStorage.removeItem(key) } catch { /* private mode */ } }
const status = (e: unknown) => (e as { status?: number }).status

export const placeOf = (a: Advice) => a.slots.village || a.slots.district || a.facts.origin?.label || ''

export const getMine = () => read<Mine | null>(MINE, null)
export const pastAnswers = () => read<Past[]>(PAST, [])
export const getAccount = () => read<Account | null>(ACCOUNT, null)
const WATCHES = 'my-mandi-watches'
let memoryWatches: Watch[] = []
export const watchedCrops = () => mergeWatches(read<Watch[]>(WATCHES, memoryWatches))
function writeWatches(list: Watch[]) {
  memoryWatches = list
  write(WATCHES, list)
  window.dispatchEvent(new Event('mandi-watches-changed'))
}
export function updateWatch(watch: Watch) {
  writeWatches(mergeWatches(watchedCrops(), [{ ...watch, updated: Date.now() }]))
  push()
}
const doc = (): Doc => ({ mine: getMine(), mineAt: read<number>(AT, 0), past: pastAnswers(), watches: watchedCrops() })

// signed in: each change on this phone is copied to the server too (if one fails, the next change copies it)
function push() {
  const acc = getAccount()
  if (acc) saveMy(acc.token, doc()).catch((e) => { if (status(e) === 401) drop(ACCOUNT) })
}

export function forgetMine() { drop(MINE); write(AT, Date.now()); push() }

/** save an answer's question (crop, load, place, vehicle, variety, own transport cost) as My Mandi */
export function saveMine(a: Advice) {
  const { crop, variety, quantity, unit, village, district, vehicle, transport_x } = a.slots
  const o = a.facts.origin
  const pin = o && !(village || district) ? { lat: o.lat, lon: o.lon } : {}
  write(MINE, { slots: { crop, variety, quantity, unit, village, district, vehicle, transport_x }, ...pin,
                place: placeOf(a), lang: a.answer.lang } satisfies Mine)
  write(AT, Date.now())
  push()
}

const same = (x: Past, p: Past) => x.id === p.id || (x.at === p.at && x.crop === p.crop && x.qty === p.qty && x.place === p.place)

/** every answer opened on this phone, newest first (20 kept); the same question on the same day keeps only the latest */
export function remember(a: Advice) {
  const p: Past = { id: a.id, q: a.q, at: a.facts.today, crop: a.facts.crop, qty: a.facts.qty_qtl, place: placeOf(a),
                    action: a.facts.action, best: a.facts.best_mandi }
  const old = pastAnswers()
  const next = [p, ...old.filter((x) => !same(x, p))].slice(0, 20)
  if (JSON.stringify(next) === JSON.stringify(old)) return
  write(PAST, next)
  push()
}

/** two copies as one: the later-saved crop, load and place (a removal counts), and each past answer once, 20 newest */
export function merge(a: Doc, b: Doc): Doc {
  const past: Past[] = []
  const all = [...a.past, ...(Array.isArray(b.past) ? b.past : [])].filter((p) => typeof p?.at === 'string')
  for (const p of all.sort((x, y) => y.at.localeCompare(x.at)))
    if (past.length < 20 && !past.some((x) => same(x, p))) past.push(p)
  const watches = mergeWatches(a.watches, b.watches)
  return (b.mineAt ?? 0) > a.mineAt ? { mine: b.mine ?? null, mineAt: b.mineAt, past, watches } : { mine: a.mine, mineAt: a.mineAt, past, watches }
}

/** writes a copy to this phone; true if anything changed */
function setDoc(d: Doc) {
  const before = JSON.stringify(doc())
  if (d.mine) write(MINE, d.mine)
  else drop(MINE)
  write(AT, d.mineAt)
  write(PAST, d.past)
  if (JSON.stringify(watchedCrops()) !== JSON.stringify(d.watches ?? [])) writeWatches(d.watches ?? [])
  return JSON.stringify(doc()) !== before
}

/** sign in with Google's ID token: this phone's copy and the server's become one, kept on both */
export async function signIn(credential: string) {
  const r = await signInGoogle(credential)
  write(ACCOUNT, { token: r.token, name: r.name } satisfies Account)
  if (r.data) setDoc(merge(doc(), r.data as Doc))
  push()
}

/** signed in: take what other phones saved (copied back only when something changes here); true if anything changed */
export async function pull() {
  const acc = getAccount()
  if (!acc) return false
  try {
    const { data } = await loadMy(acc.token)
    return data ? setDoc(merge(doc(), data as Doc)) : false
  } catch (e) {
    if (status(e) === 401) drop(ACCOUNT)
    return false
  }
}

export const signOut = () => drop(ACCOUNT)

/** delete the server's copy and sign out; this phone keeps its own until removed here */
export async function eraseAccount() {
  const acc = getAccount()
  if (acc) await eraseMy(acc.token)
  drop(ACCOUNT)
}
