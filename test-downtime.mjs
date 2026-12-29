import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { downtime, readReport } from './downtime.mjs'

const tick = n => new Date(n).toISOString()
const pair = (a, b) => [tick(a), tick(b)]
const sample = intervals => downtime({window: pair(0, 10), intervals})

test('offsets, unsorted input and two tied peaks', async () => {
  const report = await readReport(new URL('./incidents.json', import.meta.url))
  const at = minute => '2026-05-01T09:' + minute + ':00.000Z'
  const minute = 60000
  assert.deepEqual(report.outages, [[at('05'), at('25')], [at('35'), at('50')]])
  assert.deepEqual(report.peakRanges, [[at('15'), at('20')], [at('40'), at('45')]])
  assert.equal(report.downtimeMs, 35 * minute)
  assert.equal(report.uptimeMs, 25 * minute)
  assert.equal(report.longestUptimeMs, 10 * minute)
  assert.equal(report.peakConcurrency, 2)
  assert.deepEqual(report.millisecondsByConcurrency, [25, 25, 10].map(x => x * minute))
})

test('touching intervals, duplicate rows, clipping and zero overlap', () => {
  const touching = sample([pair(-3, 2), pair(2, 4), pair(10, 20)])
  assert.deepEqual(touching.outages, [pair(0, 4)])
  assert.deepEqual(touching.peakRanges, [pair(0, 4)])
  assert.equal(touching.peakConcurrency, 1)
  const doubled = sample([pair(2, 12), pair(2, 12)])
  assert.deepEqual(doubled.millisecondsByConcurrency, [2, 0, 8])
  assert.deepEqual(doubled.peakRanges, [pair(2, 10)])
  for (const input of [[], [pair(-10, 0), pair(10, 12)]]) {
    const empty = sample(input)
    assert.equal(empty.peakConcurrency, 0)
    assert.deepEqual(empty.peakRanges, [])
    assert.deepEqual(empty.outages, [])
    assert.deepEqual(empty.millisecondsByConcurrency, [10])
  }
})

test('validate timestamps, offsets and durations before int32 conversion', () => {
  const max = 2 ** 31 - 1
  assert.equal(downtime({window: pair(0, max), intervals: [pair(0, max)]}).downtimeMs, max)
  assert.equal(sample([pair(-max-1, -max)]).uptimeMs, 10)
  assert.throws(() => sample([pair(7, 1)]), /end after/)
  assert.throws(() => sample([pair(1, 1)]), /end after/)
  assert.throws(() => sample([pair(-max, 2)]), /int32 milliseconds/)
  assert.throws(() => sample([pair(-max-2, -max)]), /offset range/)
  assert.throws(() => sample([pair(max, max+1)]), /offset range/)
  assert.throws(() => downtime({window: pair(0, max+1), intervals: []}), /int32/)
  assert.throws(() => sample([['2026-01-01T00:00:00', tick(2)]]))
  assert.throws(() => sample(Array(10001).fill(pair(1, 2))), /10,000/)
})

test('reject oversized or malformed UTF-8 input', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'downtime-'))
  t.after(() => rm(dir, {recursive:true, force:true}))
  const file = join(dir, 'input.json')
  await writeFile(file, Buffer.alloc(1024 * 1024 + 1))
  await assert.rejects(readReport(file), /1 MiB/)
  await writeFile(file, Buffer.from([0xff]))
  await assert.rejects(readReport(file), TypeError)
})
