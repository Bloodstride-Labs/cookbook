import assert from 'node:assert/strict'
import { run } from '../tools/analyze.mjs'

const orders = [
  {region: 'East', amount: '45'}, {region: 'West', amount: ''},
  {region: 'East', amount: '-5'}, {region: 'West', amount: '0'}
]
const { groups, profile } = run(orders)
assert.deepEqual(groups.map(row => [row.group, row.sum, row.count]),
  [['East', '40', 2], ['West', '0', 1]])
assert.equal(profile.zeros, 1)
assert.equal(profile.missing, 1)
console.log(groups.map(row => row.group + ' ' + row.sum).join(', ') + ', missing ' + profile.missing)
