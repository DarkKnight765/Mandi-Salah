// The crop catalogue (backend data/crops.yaml, served at /api/crops), loaded once before the app renders.
// Adding a crop or a variety is a change to that file only.
export interface Variety { key: string; en: string; hi: string; in_feed: boolean }
export interface Crop { key: string; en: string; hi: string; varieties: Variety[] }

let list: Crop[] = []

export const loadCrops = () =>
  fetch('/api/crops').then((r) => (r.ok ? r.json() : [])).then((c: Crop[]) => { list = c }).catch(() => {})

export const allCrops = () => list
export const findCrop = (key?: string | null) => list.find((c) => c.key === key)
export const BUTTONS = 5   // the first five crops get buttons in the crop switch; the rest sit in a menu
