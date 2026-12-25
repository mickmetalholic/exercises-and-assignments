import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export function readCases(dir) {
  return ['cases.json', 'cases.local.json'].flatMap(file => {
    const path = join(dir, file)
    if (file === 'cases.local.json' && !existsSync(path)) return []
    const cases = JSON.parse(readFileSync(path, 'utf8'))
    if (!Array.isArray(cases)) throw Error(file + ' 需要 JSON 数组')
    return cases
  })
}
