import test from 'node:test'
import assert from 'node:assert/strict'
import { marketScenario, emptyQuote, pickupScenario, breakEven } from '../src/lib/saleComparison.ts'

const row = { modal_price: 500, trips: 2, gross: 20500, commission: 410, handling: 410, transport: 2000, net_total: 17680 }
const trader = { rate: '450', quantity: '41', deductions: '', payLoading: false, loading: '', payTransport: false, transport: '' }

test('saved estimate is retained exactly without an entered price or fare', () => {
  assert.equal(marketScenario(row, 41, emptyQuote).net, row.net_total)
})

test('41 quintals in a 40-quintal trolley use the two trips recorded by the engine', () => {
  const quote = { price: '550', fare: '1500', basis: 'trip' }
  assert.equal(marketScenario(row, 41, quote).net, 550 * 41 * .98 - 410 - 3000)
  assert.equal(marketScenario(row, 41, { ...quote, basis: 'load' }).transport, 1500)
})

test('integer break-even matches at one threshold and strictly exceeds at the next', () => {
  assert.deepEqual(breakEven(row, 41, 2000, row.net_total), { match: 500, beat: 501 })
  assert.deepEqual(breakEven(row, 41, 2000, row.net_total + .01), { match: 501, beat: 501 })
})

test('lower private pickup price beats the mandi after avoiding two transport trips', () => {
  const net = pickupScenario(trader).net
  assert.ok(net > row.net_total)
  const threshold = breakEven(row, 41, 2000, net)
  assert.ok(marketScenario(row, 41, { ...emptyQuote, price: String(threshold.beat) }).net > net)
  assert.ok(marketScenario(row, 41, { ...emptyQuote, price: String(threshold.match - 1) }).net < net)
})

test('buyer-paid costs are ignored, farmer-paid costs must be entered', () => {
  assert.equal(pickupScenario({ ...trader, loading: '999' }).net, 18450)
  assert.equal(pickupScenario({ ...trader, payLoading: true }), null)
  assert.equal(pickupScenario({ ...trader, payLoading: true, loading: '100', deductions: '50' }).net, 18300)
})

test('older advice without a recorded charge breakdown allows changing fare only', () => {
  const old = { ...row, gross: undefined, handling: undefined, commission: undefined }
  assert.equal(marketScenario(old, 41, { ...emptyQuote, fare: '0' }).net, row.net_total + row.transport)
  assert.equal(marketScenario(old, 41, { ...emptyQuote, price: '550' }), null)
  assert.equal(breakEven(old, 41, 2000, 20000), null)
})

test('negative, infinite and missing inputs do not produce apparently valid take-home', () => {
  assert.equal(pickupScenario({ ...trader, rate: '' }), null)
  assert.equal(marketScenario(row, 41, { ...emptyQuote, fare: '-1' }), null)
  assert.equal(pickupScenario({ ...trader, quantity: 'Infinity' }), null)
})
