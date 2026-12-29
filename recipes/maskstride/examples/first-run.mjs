import assert from 'node:assert/strict'
import { run } from '../tools/objects.mjs'

const header = Buffer.from('P5\n5 2\n255\n')
const pixels = Buffer.from([200, 200, 0, 240, 240, 200, 200, 0, 240, 240])
const image = Buffer.concat([header, pixels])
const report = run(image, 127)
assert.equal(report.components, 2)
assert.equal(report.count, 8)
assert.equal(run(image, 220).count, 4)
console.log(report.components + ' objects, ' + report.count + ' pixels')
