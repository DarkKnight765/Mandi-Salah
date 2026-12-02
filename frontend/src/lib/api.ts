// Shapes returned by the FastAPI backend (backend/app/main.py). Every number on screen comes from these.

export type AnswerLang = 'hi' | 'awadhi' | 'bhojpuri' | 'en'
export type Action = 'move' | 'sell_here' | 'hold' | 'store' | 'no_price' | 'no_location' | 'msp_only'

export interface Option {
  market: string
  date: string
  district: string
  modal_price: number
  road_km: number
  distance_how: 'road' | 'estimate'
  vehicle: string
  trips: number
  net_per_qtl: number
  net_total: number
  transport_per_qtl: number
  charges_per_qtl: number
  unusual_price: boolean
  varieties: string[]
  source: string
}

export interface CalendarDay { date: string; p10: number; p50: number; p90: number; samples: number }

export interface Calendar {
  market: string
  anchor_price: number
  anchor_date: string
  recent: { date: string; price: number }[]
  days: CalendarDay[]
  sell_window: string[]
}

export interface Msp {
  known: boolean
  has_msp: boolean
  msp_rs_per_qtl?: number
  procurement_open?: boolean
  window?: { region?: string; start?: string; end?: string } | null
  note?: string
  source?: string
  source_url?: string
}

export interface Facts {
  action: Action
  crop: string
  today: string
  qty_qtl?: number
  origin?: { label: string; how: string } | null
  window_days?: number
  best_mandi?: string
  compare_mandi?: string
  gain_per_qtl?: number
  gain_total?: number
  msp: Msp
  source?: string
  price_date?: string
  assumed?: boolean
  vehicle_assumed?: boolean
  distance_estimated?: boolean
  price_check?: boolean
  options?: Option[]
  hold_days?: number
  p10?: number
  p50?: number
  p90?: number
  hold_cost?: number
  hold_wins?: number
  outlook_samples?: number
  outlook_pooled?: boolean
  calendar?: Calendar | null
}

export interface Slots {
  language: AnswerLang
  intent: string
  crop: string | null
  variety: string | null
  quantity: number | null
  unit: string | null
  village: string | null
  district: string | null
  vehicle: string | null
  parser: 'claude' | 'rules'
}

export interface Advice {
  status?: 'ok'
  id: string
  query?: string | null
  slots: Slots
  facts: Facts
  answer: { lang: AnswerLang; text: string; part_texts?: string[]; wording_reviewed: boolean; rephrased_by_llm: boolean }
  names_hi: Record<string, string>
}

export interface NeedMore { status: 'need_more'; missing: ('crop' | 'quantity' | 'location')[]; slots: Slots }

export interface AskBody {
  text?: string
  slots?: Partial<Slots>
  lat?: number
  lon?: number
  lang?: AnswerLang
  channel?: string
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...init })
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}))
    throw new Error(typeof detail?.detail === 'string' ? detail.detail : `Server answered ${res.status}`)
  }
  return res.json() as Promise<T>
}

export const ask = (body: AskBody) =>
  call<Advice | NeedMore>('/api/ask', { method: 'POST', body: JSON.stringify(body) })

export const getAnswer = (id: string, lang?: AnswerLang) =>
  call<Advice>(`/api/answer/${encodeURIComponent(id)}${lang ? `?lang=${lang}` : ''}`)

export const health = () => call<{ ok: boolean; latest_price_date: string | null }>('/api/health')

export interface Dashboard {
  today: string
  since: string
  days: number
  latest_price_date: string | null
  source: string
  below_msp: { crop: string; market: string; district: string; date: string; variety: string; modal_price: number;
    msp: number; gap: number; pct_below: number; buying_until: string }[]
  msp_summary: Record<string, { sales: number; below: number; mandis_below: number; median_gap: number }>
  unusual: { commodity: string; market: string; district: string; date: string; modal_price: number;
    nearby_median: number; peers: number; ratio: number }[]
  reporting: { date: string; collected: boolean; mandis: number; rows: number; crops: Record<string, number> }[]
  names_hi: Record<string, string>
}

export const getDashboard = (days = 7) => call<Dashboard>(`/api/dashboard?days=${days}`)

export interface BacktestStats {
  decisions: number
  mean_gain_per_qtl: number | null
  median_gain_per_qtl: number | null
  advice_differed: number
  mean_gain_when_differed: number | null
  median_gain_when_differed?: number | null
  share_differed_and_won: number | null
  share_differed_and_lost: number | null
  mean_gain_per_load: number | null
}

export interface Evidence {
  generated_at: string
  period: [string, string]
  step_days: number
  crops: string[]
  districts: string[]
  load: { qty_qtl: number; vehicle: string }
  baseline: string
  data: string
  assumptions: string
  caveats: string[]
  summary: { overall: BacktestStats; by_era?: Record<string, BacktestStats>; by_crop: Record<string, BacktestStats>; by_action: Record<string, BacktestStats>;
    by_district: Record<string, BacktestStats> } | null
  decisions: { crop: string; district: string; date: string; action: string; sold_at: string; sold_on: string;
    nearest: string; gain_per_qtl: number; hold_wins: number | null }[]
  all_gains_when_differed?: number[]
}

export const getEvidence = () => call<Evidence>('/api/evidence')
