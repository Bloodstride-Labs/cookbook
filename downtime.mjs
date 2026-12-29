import { createReadStream } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { load as loadTimes } from './recipes/timestride/node.mjs'
import { load as loadSpans } from './recipes/spanstride/node.mjs'

const [times, spans] = await Promise.all([loadTimes(), loadSpans()])
const maxTick = 2 ** 31 - 1

function parsePair(pair, label) {
  if (!Array.isArray(pair) || pair.length !== 2) {
    throw new TypeError(label + ' must contain two timestamps')
  }
  const [start, end] = pair.map(value => times.parse(value).epochMs)
  if (end <= start) throw new RangeError(label + ' must end after it starts')
  if (end - start > maxTick) throw new RangeError(label + ' exceeds int32 milliseconds')
  return [start, end]
}

export function downtime(input) {
  const [origin, end] = parsePair(input?.window, 'Window')
  if (!Array.isArray(input.intervals) || input.intervals.length > 10000) {
    throw new RangeError('Supply up to 10,000 incident intervals')
  }
  const length = end - origin
  const intervals = []
  for (const [i, pair] of input.intervals.entries()) {
    const [a, b] = parsePair(pair, 'Incident ' + (i + 1))
    // Check both offsets before narrowing, including out-of-window incidents.
    if (a - origin < -(2 ** 31) || b - origin > maxTick) {
      throw new RangeError('Incident ' + (i + 1) + ' exceeds the int32 offset range')
    }
    if (b > origin && a < end) {
      intervals.push([Math.max(a - origin, 0), Math.min(b - origin, length)])
    }
  }
  intervals.sort((a, b) => a[0] - b[0])
  const pairs = Int32Array.from(intervals.flat())
  const { covered, uncovered, longestGap, peak, peakRanges, durations } =
    spans.depth(pairs, 0, length)
  const utc = tick => times.format(origin + tick)
  function ranges(values) {
    const result = []
    for (let i = 0; i < values.length; i += 2) {
      result.push([utc(values[i]), utc(values[i + 1])])
    }
    return result
  }
  return {
    window: [utc(0), utc(length)],
    downtimeMs: covered,
    uptimeMs: uncovered,
    longestUptimeMs: longestGap,
    outages: ranges(spans.merge(pairs).ranges),
    peakConcurrency: peak,
    peakRanges: ranges(peakRanges),
    millisecondsByConcurrency: [...durations]
  }
}

export async function readReport(path) {
  const chunks = []
  let bytes = 0
  for await (const chunk of createReadStream(path)) {
    bytes += chunk.length
    if (bytes > 1024 * 1024) throw new RangeError('Input exceeds 1 MiB')
    chunks.push(chunk)
  }
  const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))
  return downtime(JSON.parse(text))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 3) throw new Error('Usage: node downtime.mjs incidents.json')
    console.log(JSON.stringify(await readReport(process.argv[2]), null, 2))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
