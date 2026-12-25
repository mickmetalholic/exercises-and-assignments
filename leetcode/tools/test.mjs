import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, watch } from 'node:fs'
import { join } from 'node:path'
import { readCases } from './cases.mjs'
import { current, findProblem, language, list, number, root, solutions } from './problems.mjs'

function runOne(dir, lang, num, index, count) {
  const path = join(root, dir)
  const ts = lang === 'ts'
  const cwd = ts ? path : join(path, 'go', num)
  const file = ts ? join(path, 'ts', num + '.ts') : join(cwd, 'solution.go')
  const comment = readFileSync(file, 'utf8').match(/^\/\/\s*([^\n]+)/)?.[1]
  const label = [dir, lang, num, comment, index ? '#' + index : count + (count === 1 ? ' case' : ' cases')].filter(Boolean).join(' · ')
  if (!ts && !existsSync(join(cwd, 'solution_test.go'))) throw Error(label + ' is missing solution_test.go')
  const args = ts
    ? [process.execPath, join(root, '../tools/run-ts.mjs'), num, String(index)]
    : ['go', 'test', '-count=1', '-timeout=10s', '-run', index ? `^TestCases$/^${index}$` : '^TestCases$', '.']
  const env = { ...process.env }
  delete env.NOTION_TOKEN
  const { error, status, stdout, stderr } = spawnSync(args[0], args.slice(1), {
    cwd, env, encoding: 'utf8', timeout: ts ? 10000 : 120000, killSignal: 'SIGKILL'
  })
  const ok = !error && status === 0 && (ts || !/no tests to run|no test files/.test(stdout))
  console.log(`${ok ? '✓' : '✗'} ${label}`)
  if (stderr) process.stderr.write(stderr)
  if (stdout && (!ok || ts)) process.stdout.write(stdout)
  if (error?.code === 'ETIMEDOUT') console.error('The test timed out. Check for infinite loops or recursion.')
  else if (error) console.error(error.message)
  return ok
}

function test(args, opts) {
  const state = current()
  const active = !args.length && !opts.all && state.id
  const [key = state.id ?? 'all', lang = active ? state.lang : undefined, num = active ? state.num : undefined] = args
  if (lang) language(lang)
  if (num) number(num)
  const index = opts.case === undefined ? 0 : number(opts.case)
  if (key === 'all' && (index || num)) throw Error('Select a single problem before filtering by case or solution number.')
  const dirs = key === 'all' ? list() : [findProblem(key)]
  let ran = 0
  for (const dir of dirs) {
    if (!dir) throw Error('Unknown problem: ' + key)
    try {
      const jobs = (lang ? [lang] : ['ts', 'go']).flatMap(l => solutions(dir, l)
        .filter(n => !num || +num === +n).map(n => [l, n]))
      if (!jobs.length) continue
      const cases = readCases(join(root, dir))
      if (!cases.length) throw Error('Add at least one test case to cases.json.')
      if (index > cases.length) throw Error(`Case ${index} is out of range. Choose a case from 1 to ${cases.length}.`)
      for (const [l, n] of jobs) {
        ran++
        if (!runOne(dir, l, n, index, cases.length)) process.exitCode = 1
      }
    } catch (err) {
      console.error(`✗ ${dir} · ${err.message}`)
      process.exitCode = 1
    }
  }
  if (!ran && !process.exitCode) throw Error('No matching solutions found.')
}

export function run(args, opts) {
  test(args, opts)
  if (!opts.watch) return
  console.log('Watching solutions and test cases. Press Ctrl+C to stop.')
  let timer
  watch(root, { recursive: true }, (_, file) => {
    if (!file || !/(\.go|\.ts|cases(\.local)?\.json)$/.test(file)) return
    clearTimeout(timer)
    timer = setTimeout(() => {
      process.exitCode = 0
      try { test(args, opts) } catch (err) { console.error(err.message) }
    }, 150)
  })
}
