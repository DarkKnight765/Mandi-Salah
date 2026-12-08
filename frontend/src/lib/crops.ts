// The crop catalogue (backend data/crops.yaml, served at /api/crops), loaded independently of the first render.
// Adding a crop or a variety is a change to that file only.
export interface Variety { key: string; en: string; hi: string; in_feed: boolean }
export interface Crop { key: string; en: string; hi: string; varieties: Variety[] }

let list: Crop[] = []

export async function loadCrops(signal: AbortSignal): Promise<Crop[]> {
  const response = await fetch('/api/crops', { signal })
  if (!response.ok) throw new Error('Crop catalogue unavailable')
  const crops: Crop[] = await response.json()
  if (!Array.isArray(crops) || !crops.length) throw new Error('Empty crop catalogue')
  list = crops
  return crops
}

export const allCrops = () => list
export const findCrop = (key?: string | null) => list.find((c) => c.key === key)
export const BUTTONS = 5   // the first five crops get buttons in the crop switch; the rest sit in a menu
