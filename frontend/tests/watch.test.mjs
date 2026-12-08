import assert from 'node:assert/strict'
import test from 'node:test'
import { changesSince, mergeWatches, watchScope } from '../src/lib/watch.ts'

const watch = { crop:'potato', variety:'', district:'Barabanki', updated:1, alert:'price', delivery:'digest',
  target:{ market:'Mandi A', variety:'Desi', grade:'FAQ', minPrice:1501 } }
const result = (date, price, status='over') => ({ today:'2026-12-08', report:{market:'Mandi A', variety:'Desi', grade:'FAQ', date, modal_price:price}, procurement:{status} })
const baseline = { scope:watchScope(watch), digest:result('2026-12-02',1400) }

test('only a new, recent comparable report triggers a trader price alert', () => {
  assert.deepEqual(changesSince(watch,result('2026-12-08',1501),baseline), ['report','price'])
  assert.deepEqual(changesSince(watch,result('2026-12-08',1500),baseline), ['report'])
  assert.deepEqual(changesSince(watch,result('2026-12-05',1600),baseline), ['report'])
  assert.deepEqual(changesSince(watch,result('2026-12-02',1600),baseline), [])
  assert.deepEqual(changesSince({...watch,district:'Lucknow'},result('2026-12-08',2000),baseline), [])
})
test('a price the engine marks as a likely entry slip never sets off a price alert', () => {
  const slip = result('2026-12-08',18000); slip.report.unusual = true
  assert.deepEqual(changesSince(watch,slip,baseline), ['report'])
})
test('buying-open alert follows an observed change, with no initial or duplicate alert', () => {
  const d=result('2026-12-02',1400,'open')
  assert.deepEqual(changesSince(watch,d), [])
  assert.deepEqual(changesSince(watch,d,baseline), ['buying'])
  assert.deepEqual(changesSince(watch,d,{...baseline,digest:d}), [])
})
test('device sync retains the newest per-crop preference and removals', () => {
  const gone={...watch,removed:true,updated:5}
  const wheat={...watch,crop:'wheat'}
  assert.deepEqual(mergeWatches([gone],[watch,wheat]), [gone,wheat])
})
