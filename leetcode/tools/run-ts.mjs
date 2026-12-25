import { readCases } from './cases.mjs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { inspect, isDeepStrictEqual } from 'node:util'

const { default: solve } = await import(pathToFileURL(resolve('ts', process.argv[2] + '.ts')))
if (typeof solve !== 'function') throw Error('请用 export default 导出解题函数')
const cases = readCases('.')
const index = Number(process.argv[3])

function matches(got, want, unordered) {
  if (!unordered) return isDeepStrictEqual(got, want)
  if (!Array.isArray(got) || !Array.isArray(want)) throw Error('unordered 需要数组')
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
    if (!Array.isArray(c?.args) || !Object.hasOwn(c, 'want')) throw Error('每条用例需要 args 和 want')
    if (c.args.length !== solve.length) throw Error(`函数需要 ${solve.length} 个参数，收到 ${c.args.length} 个`)
    for (const field of ['inPlace', 'unordered']) {
      if (field in c && typeof c[field] !== 'boolean') throw Error(`${field} 需要布尔值`)
    }
    const output = await solve(...c.args)
    if (c.inPlace && (output !== undefined || !c.args.length)) {
      throw Error('inPlace 需要无返回值且至少有一个参数的函数')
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
