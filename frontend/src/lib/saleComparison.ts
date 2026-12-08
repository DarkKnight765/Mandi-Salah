import type { Option } from './api'

export type FareBasis = 'load' | 'trip'
export interface MarketQuote { price: string; fare: string; basis: FareBasis }
export const emptyQuote: MarketQuote = { price: '', fare: '', basis: 'load' }

export function amount(raw: string, allowZero = true): number | null {
  if (!raw.trim()) return null
  const n = Number(raw)
  return Number.isFinite(n) && (allowZero ? n >= 0 : n > 0) ? n : null
}

// Use the charge schedule captured with this decision. Old saved answers may lack its components.
function chargeSchedule(o: Option) {
  if (o.gross === undefined || o.gross <= 0 || o.commission === undefined || o.handling === undefined) return null
  const earned = 1 - o.commission / o.gross
  return earned > 0 ? { earned, handling: o.handling } : null
}

export function marketScenario(o: Option, qty: number, quote: MarketQuote) {
  const custom = quote.price !== ''
  const price = custom ? amount(quote.price, false) : o.modal_price
  const fare = quote.fare === '' ? o.transport : amount(quote.fare)
  if (price === null || fare === null) return null
  const transport = quote.fare !== '' && quote.basis === 'trip' ? fare * o.trips : fare
  const schedule = chargeSchedule(o)
  if (custom && !schedule) return null
  const charges = custom && schedule ? price * qty * (1 - schedule.earned) + schedule.handling
    : o.modal_price * qty - o.transport - o.net_total
  const net = custom ? price * qty - charges - transport : o.net_total + o.transport - transport
  return [price, transport, charges, net].every(Number.isFinite) ? { price, transport, charges, net } : null
}

export function breakEven(o: Option, qty: number, transport: number, otherNet: number) {
  const schedule = chargeSchedule(o)
  if (!schedule || qty <= 0) return null
  const exact = Math.max(0, (otherNet + transport + schedule.handling) / (qty * schedule.earned))
  // Only round the displayed threshold. A whole-rupee quote equal to the exact threshold ties.
  if (!Number.isSafeInteger(Math.ceil(exact))) return null
  const base = Math.round(exact * 1e8) / 1e8
  return { match: Math.ceil(base), beat: Math.floor(base) + 1 }
}

export interface PickupQuote {
  rate: string; quantity: string; deductions: string
  payLoading: boolean; loading: string; payTransport: boolean; transport: string
}

export function pickupScenario(quote: PickupQuote) {
  const price = amount(quote.rate, false)
  const qty = amount(quote.quantity, false)
  const deductions = amount(quote.deductions || '0')
  const loading = quote.payLoading ? amount(quote.loading) : 0
  const transport = quote.payTransport ? amount(quote.transport) : 0
  if (price === null || qty === null || deductions === null || loading === null || transport === null) return null
  const charges = deductions + loading
  const net = qty * price - charges - transport
  return Number.isFinite(net) ? { qty, price, charges, transport, net } : null
}
