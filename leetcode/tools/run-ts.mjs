import { readCases } from './cases.mjs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { inspect, isDeepStrictEqual } from 'node:util'

const { default: solve } = await import(pathToFileURL(resolve('ts', process.argv[2] + '.ts')))
if (typeof solve !== 'function') throw Error('Export your solution function using export default.')
const cases = readCases('.')
const index = Number(process.argv[3])

function matches(got, want, unordered) {
  if (!unordered) return isDeepStrictEqual(got, want)
  if (!Array.isArray(got) || !Array.isArray(want)) throw Error('Both values must be arrays for unordered comparison.')
  if (got.length !== want.length) return false
  // Count duplicates and preserve the order inside nested arrays.
  const key = item => JSON.stringify(item, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
      : v)
  const ordered = items => items.map(item => [key(item), item]).sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0)
  return isDeepStrictEqual(ordered(got), ordered(want))
}

for (const [i, c] of cases.entries()) {
  if (index && i + 1 !== index) continue
  const input = JSON.stringify(c?.args)
  try {
    if (!Array.isArray(c?.args) || !Object.hasOwn(c, 'want')) throw Error('Each test case must include args and want.')
    if (c.args.length !== solve.length) throw Error(`Argument count mismatch: expected ${solve.length}, got ${c.args.length}.`)
    for (const field of ['inPlace', 'unordered']) {
      if (field in c && typeof c[field] !== 'boolean') throw Error(`${field} must be a boolean.`)
    }
    const output = await solve(...c.args)
    if (c.inPlace && (output !== undefined || !c.args.length)) {
      throw Error('inPlace requires a function with at least one argument and no return value.')
    }
    const got = c.inPlace ? c.args[0] : output
    if (!matches(got, c.want, c.unordered)) {
      throw Error(`want: ${JSON.stringify(c.want)}\n got: ${inspect(got, { depth: null })}`)
    }
  } catch (err) {
    console.error(`#${i + 1} args: ${input}\n${err.message}`)
    process.exitCode = 1
  }
}
