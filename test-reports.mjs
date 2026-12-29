import assert from 'node:assert/strict'
import {test} from 'node:test'
import {mkdtemp, readFile, stat, writeFile, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {build, exportReports} from './reports.mjs'

test('CSV quoting, missing values, zeros and int32 overflow across rows', async () => {
  const files = await build('\uFEFFregion,amount\r\n"New York, NY",0\r\nEast,2147483647\r\nEast,1\r\nWest,\r\n')
  const report = JSON.parse(files['report.json'])
  assert.deepEqual(report.groups.map(r => [r.group, r.count, r.sum]), [
    ['New York, NY', 1, '0'], ['East', 2, '2147483648'], ['West', 0, '0']
  ])
  assert.equal(report.profile.zeros, 1)
  assert.equal(report.profile.missing, 1)
  for (const type of ['docx','xlsx']) {
    assert.equal(Buffer.from(files['report.'+type]).subarray(0,2).toString(), 'PK')
  }
  assert.ok(Buffer.from(files['report.pdf']).toString('latin1').startsWith('%PDF'))
})

test('bad data stays out of all three formats', async () => {
  for (const data of ['region,amount', 'id,cost\nA,3', 'region,amount,other\nA,0,X',
    'region,amount\nA,2147483648','region,amount\nA,1.5','region,amount\n=1+2,7',
    'region,amount\n"A\tB",3','region,amount\nWest,5,2','region,amount\n,5']) {
    await assert.rejects(build(data), undefined, data)
  }
  await assert.rejects(build('region,amount\n' + 'A,1\n'.repeat(10001)), /10,000/)
  await assert.rejects(build('region,amount\n' +
    Array.from({length:101}, (_, i) => 'Region'+i+',0').join('\n')), /100 distinct/)
})

test('malformed input creates no folder and a repeat run preserves existing files', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'bloodstride-reports-'))
  t.after(() => rm(dir, {recursive:true, force:true}))
  const target = join(dir, 'reports')
  const source = join(dir, 'sample.csv')
  for (const invalid of [Buffer.from([0xff]), 'x'.repeat(1048577), 'region,amount\nA,no']) {
    await writeFile(source, invalid)
    await assert.rejects(exportReports(source,target))
    await assert.rejects(stat(target), {code:'ENOENT'})
  }
  await writeFile(source, 'region,amount\nNorth,4')
  await exportReports(source, target)
  const original = await readFile(join(target,'report.json'))
  await writeFile(source, 'region,amount\nSouth,5')
  await assert.rejects(exportReports(source,target), {code:'EEXIST'})
  assert.deepEqual(await readFile(join(target,'report.json')), original)
})
