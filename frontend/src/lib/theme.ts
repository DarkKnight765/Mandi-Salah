// The look: night or day on the road, and which crop's field lines the road's verges. Kept on this phone only.
// "Match my crop" follows the crop of the page in view (an answer, a mandi, My Mandi, the dashboard).
import { useEffect, useSyncExternalStore } from 'react'

export type Mode = 'night' | 'day'
export type Field = 'plain' | 'paddy' | 'wheat' | 'mustard' | 'potato'
export type FieldChoice = Field | 'auto'

export const FIELDS: [FieldChoice, string, string][] = [
  ['auto', 'Match my crop', 'मेरी फ़सल जैसा'], ['paddy', 'Paddy', 'धान'], ['wheat', 'Wheat', 'गेहूँ'],
  ['mustard', 'Mustard', 'सरसों'], ['potato', 'Potato', 'आलू'], ['plain', 'Plain road', 'सादी सड़क'],
]

// each crop in the catalogue borrows the field it looks most like from the road; pulses and cotton keep the plain road
const FAMILY: Record<string, Field> = {
  paddy: 'paddy', basmati: 'paddy',
  wheat: 'wheat', barley: 'wheat', maize: 'wheat', bajra: 'wheat', jowar: 'wheat',
  mustard: 'mustard', sesame: 'mustard', groundnut: 'mustard', soybean: 'mustard',
  potato: 'potato', onion: 'potato', garlic: 'potato', ginger: 'potato', tomato: 'potato', green_chilli: 'potato',
}
export const fieldOf = (crop?: string | null): Field => (crop && FAMILY[crop]) || 'plain'

// what the browser paints before the page arrives, and the phone's status bar (the ground of each look)
export const GROUND: Record<Mode, Record<Field, string>> = {
  night: { plain: '#101214', paddy: '#0e1412', wheat: '#14120e', mustard: '#131410', potato: '#141110' },
  day: { plain: '#eeede6', paddy: '#e8eee5', wheat: '#f1ece0', mustard: '#f0efdc', potato: '#efe9e3' },
}

const read = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private mode: this visit only */ } }

let state = {
  mode: (read('ui-mode') === 'day' ? 'day' : 'night') as Mode,
  choice: ((FIELDS.some(([k]) => k === read('ui-field')) ? read('ui-field') : 'plain') as FieldChoice),
  crop: null as string | null,
}
const subs = new Set<() => void>()

function apply() {
  const field = state.choice === 'auto' ? fieldOf(state.crop) : state.choice
  const root = document.documentElement
  root.dataset.mode = state.mode
  root.dataset.field = field
  root.style.background = GROUND[state.mode][field]
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', GROUND[state.mode][field])
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', state.mode === 'day' ? 'light' : 'dark')
}
function set(next: Partial<typeof state>) {
  state = { ...state, ...next }
  apply()
  subs.forEach((f) => f())
}

export const setMode = (mode: Mode) => { write('ui-mode', mode); set({ mode }) }
export const setField = (choice: FieldChoice) => { write('ui-field', choice); set({ choice }) }

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
const snapshot = () => state

/** the look in use: mode, the chosen field, and the field drawn (the crop's own when "Match my crop") */
export function useTheme() {
  const s = useSyncExternalStore(subscribe, snapshot)
  return { mode: s.mode, choice: s.choice, field: s.choice === 'auto' ? fieldOf(s.crop) : s.choice }
}

/** a page that is about one crop tells "Match my crop" which; leaving the page clears it */
export function useSceneCrop(crop?: string | null) {
  useEffect(() => {
    if (!crop) return
    set({ crop })
    return () => { if (state.crop === crop) set({ crop: null }) }
  }, [crop])
}

apply()
