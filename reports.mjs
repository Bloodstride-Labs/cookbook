import {open, mkdir, writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {load as csv} from './recipes/csvstride/node.mjs'
import {run as analyze} from './recipes/bloodframe/tools/analyze.mjs'
import {load as xlsx} from './recipes/sheetstride/node.mjs'
import {load as docx} from './recipes/docstride/node.mjs'
import {load as pdf} from './recipes/pagestride/node.mjs'

const maxBytes = 1024 * 1024

export async function build(source) {
  if (Buffer.byteLength(source) > maxBytes) throw Error('CSV exceeds 1 MiB')
  const [reader, sheet, document, pages] = await Promise.all([csv(), xlsx(), docx(), pdf()])
  const rows = reader.records(source.replace(/^\uFEFF/, ''))
  if (!rows.length || rows.length > 10000) throw Error('Expected 1 to 10,000 data rows')
  const names = new Set()
  for (const [index, row] of rows.entries()) {
    if (Object.keys(row).length !== 2 || !Object.hasOwn(row, 'amount') ||
        !Object.hasOwn(row, 'region')) throw Error('Expected columns region and amount')
    // The three writers have different text rules. Use their common safe subset.
    if (!/^[A-Za-z][A-Za-z0-9 ,_-]{0,23}$/.test(row.region) || row.region !== row.region.trim()) {
      throw Error('Invalid region on data row ' + (index + 1))
    }
    names.add(row.region)
    if (names.size > 100) throw Error('At most 100 distinct regions')
  }
  const report = analyze(rows)
  const table = [['Region', 'Recorded', 'Missing', 'Sum']]
  for (const [i, group] of report.groups.entries()) {
    const {missing} = report.quality[i]
    table.push([group.group, group.count, missing, group.count ? group.sum : 'N/A'])
  }
  const tabular = table.map(row => row.join('\t')).join('\n')
  const lines = table.map(row => row.map((v, i) =>
    String(v).padEnd([26, 11, 10, 16][i])).join('').trimEnd())
  return {
    'report.json': JSON.stringify(report, null, 2) + '\n',
    'report.xlsx': sheet.write(tabular),
    'report.docx': document.write('# Regional totals\n' + tabular),
    'report.pdf': pages.write('# Regional totals\n' + lines.join('\n'))
  }
}

async function readInput(file) {
  const handle = await open(file, 'r')
  try {
    const stat = await handle.stat()
    if (!stat.isFile() || stat.size > maxBytes) throw Error('Expected a regular CSV up to 1 MiB')
    const bytes = Buffer.alloc(maxBytes + 1)
    let length = 0
    while (length < bytes.length) {
      const {bytesRead} = await handle.read(bytes, length, bytes.length - length, null)
      if (!bytesRead) break
      length += bytesRead
    }
    if (length > maxBytes) throw Error('CSV exceeds 1 MiB')
    return new TextDecoder('utf-8', {fatal:true}).decode(bytes.subarray(0, length))
  } finally {
    await handle.close()
  }
}

export async function exportReports(file, destination) {
  const result = await build(await readInput(file))
  // Finish validation and rendering before touching the destination.
  await mkdir(destination)
  for (const [name, bytes] of Object.entries(result)) {
    await writeFile(join(destination, name), bytes, {flag:'wx'})
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 4) throw Error('Usage: node reports.mjs INPUT.csv NEW_FOLDER')
    await exportReports(process.argv[2], process.argv[3])
    console.log('Wrote report.json, report.xlsx, report.docx and report.pdf')
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
