import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { examples, fetchQuestion } from './leetcode.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))

function sandbox(t) {
  const cwd = mkdtempSync(join(root, '.tmp-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  for (const file of ['lc.mjs', 'package.json', 'go.mod', 'tools', 'internal']) {
    cpSync(join(root, file), join(cwd, file), { recursive: true })
  }
  // Point this isolated CLI at a synthetic data source. Block all real network calls.
  const modulePath = join(cwd, 'tools/notion.mjs')
  renameSync(modulePath, join(cwd, 'tools/notion-api.mjs'))
  writeFileSync(modulePath, `
    import { hash } from 'node:crypto'
    import { ensureNotionProblem as sync } from './notion-api.mjs'
    export { notionToken } from './notion-api.mjs'
    export const ensureNotionProblem = (q, token) => sync(q, token, hash('sha256', 'testsource'))
  `)
  function run(args, status = 0, options = {}) {
    const env = { ...process.env, NOTION_TOKEN: 'test-only', ...options }
    const result = spawnSync(process.execPath, ['--import', './tools/mock-api.mjs', 'lc.mjs', ...args.split(' ')], {
      cwd, env, encoding: 'utf8'
    })
    const log = result.stdout + result.stderr
    assert.equal(result.status, status, log)
    return log
  }
  const requests = () => {
    const log = join(cwd, 'requests.jsonl')
    return existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').map(line => JSON.parse(line)) : []
  }
  return { cwd, dir: join(cwd, 'problems/0704-search'), run, requests }
}

test('new preserves solutions, add numbers them per language, and test runs the latest by default', t => {
  const { dir, run } = sandbox(t)
  run('new 704 search')
  run('test', 1)
  const ts = 'export default function search(nums: number[], x: number) { return nums.indexOf(x) }\n'
  const go = 'package solution\nfunc search(nums []int, x int) int { for i,v := range nums { if v==x {return i} }; return -1 }\n'
  writeFileSync(join(dir, 'ts/01.ts'), ts)
  writeFileSync(join(dir, 'cases.json'), '[{"args":[[3,5],5],"want":1}]')
  writeFileSync(join(dir, 'cases.local.json'), '[{"args":[[3,5],7],"want":-1}]')
  run('new 704 ts')
  run('test --case 2')
  run('add')
  assert.match(run('test', 1), /ts · 02/)
  run('test 704 ts 01')
  assert.equal(readFileSync(join(dir, 'ts/01.ts'), 'utf8'), ts)
  writeFileSync(join(dir, 'ts/02.ts'), ts)
  writeFileSync(join(dir, 'go/01/solution.go'), go)
  run('add go')
  writeFileSync(join(dir, 'go/02/solution.go'), go)
  assert.match(run('test'), /go · 02/)
  assert.equal(run('test --all --case 2').match(/✓/g).length, 4)
  run('test 704 go 01 --case 3', 1)
  run('test 704 --case 0', 1)
  run('test 704 go 03', 1)
  run('add ../other', 1)
})

test('both runners compare unordered arrays with duplicates and report input, expected, and actual values', t => {
  const { dir, run } = sandbox(t)
  run('new 704 search')
  writeFileSync(join(dir, 'ts/01.ts'), 'export default function search(a: number[]) { return a }\n')
  writeFileSync(join(dir, 'go/01/solution.go'), 'package solution\nfunc search(a []int) []int { return a }\n')
  writeFileSync(join(dir, 'cases.json'), JSON.stringify([
    { args: [[1, 2, 2]], want: [2, 1, 2], unordered: true },
    { args: [[1, 2, 2]], want: [1, 1, 2], unordered: true }
  ]))
  run('test 704 --case 1')
  for (const lang of ['ts', 'go']) {
    const log = run(`test 704 ${lang}`, 1)
    for (const field of ['args:', 'want:', 'got:']) assert.ok(log.includes(field), log)
  }
})

test('import by LeetCode problem number, parse both example formats, and skip mismatched examples', async t => {
  const question = {
    questionFrontendId: '99', titleSlug: 'double-it', title: 'Double It',
    exampleTestcases: '2\n3', metaData: '{"params":[{}],"return":{"type":"integer"}}',
    content: '<pre>Input: 2\n<strong>Output:</strong> 4</pre><div><p>Input: 3</p><p>Output: 6</p></div>',
    codeSnippets: [{ langSlug: 'golang', code: 'func twice(a int) int {\n}' }]
  }
  const mock = t.mock.method(globalThis, 'fetch', async (url, req) => {
    assert.equal(url, 'https://leetcode.com/graphql/')
    const { variables } = JSON.parse(req.body)
    if (variables.filters) {
      return Response.json({ data: { questionList: { data: [{ questionFrontendId: '199' }, question] } } })
    }
    assert.equal(variables.titleSlug, question.titleSlug)
    return Response.json({ data: { question } })
  })
  const result = await fetchQuestion('99')
  assert.equal(mock.mock.callCount(), 2)
  assert.deepEqual(result.cases, [{ args: [2], want: 4 }, { args: [3], want: 6 }])
  assert.equal(result.starter.go, 'func twice(a int) int')
  assert.deepEqual(examples({ ...question, exampleTestcases: '2' }), [])
})

test('a missing or blank token stops every creation path before any network or local changes', t => {
  const { cwd, run, requests } = sandbox(t)
  for (const args of ['new 704', 'new 704 search', 'new 704 --offline']) {
    assert.match(run(args, 1, { NOTION_TOKEN: '  ' }), /Set NOTION_TOKEN/)
  }
  assert.deepEqual(requests(), [])
  assert.equal(existsSync(join(cwd, 'problems')), false)
  assert.equal(existsSync(join(cwd, '.lc.json')), false)
})

test('import creates a single Notion page and leaves existing problems usable without a token', t => {
  const { run, requests } = sandbox(t)
  assert.match(run('new binary-search'), /Created Notion entry/)
  run('new 704 ts', 0, { NOTION_TOKEN: '' })
  run('add', 0, { NOTION_TOKEN: '' })
  const calls = requests()
  assert.equal(calls.length, 4)
  assert.deepEqual(calls[2].body.filter, { property: 'No.', number: { equals: 704 } })
  const page = calls[3].body
  assert.equal(page.parent.data_source_id, 'test-source')
  assert.equal(page.template.type, 'default')
  assert.equal(page.properties.Name.title[0].text.content, 'Binary Search')
  assert.equal(page.properties['No.'].number, 704)
  assert.equal(page.properties.URL.url, 'https://leetcode.com/problems/binary-search/')
  assert.equal(page.properties.Difficulty.select.name, 'Easy')
  assert.deepEqual(page.properties.Tag.multi_select, [{ id: 'bs' }])
  assert.equal(page.properties.Status, undefined)
})

test('a failed insert leaves no local problem and a retry reuses a matching page', t => {
  const { cwd, dir, run, requests } = sandbox(t)
  const error = run('new 704 search ts', 1, { MOCK_DENIED: '1' })
  assert.match(error, /grant read and insert access/)
  assert.doesNotMatch(error, /test-only/)
  assert.equal(existsSync(dir), false)
  assert.equal(existsSync(join(cwd, '.lc.json')), false)
  assert.match(run('new 704 search ts', 0, { MOCK_EXISTS: '1' }), /Found existing Notion entry/)
  assert.equal(requests().filter(call => call.url.endsWith('/pages')).length, 1)
  assert.ok(existsSync(join(dir, 'ts/01.ts')))
})

test('a different data source with the same name cannot receive the entry', t => {
  const { cwd, run, requests } = sandbox(t)
  const log = run('new 704 ts --offline', 1, { MOCK_WRONG_SOURCE: '1' })
  assert.match(log, /Could not find Leetcode Problems/)
  assert.deepEqual(requests().map(call => call.url), ['https://api.notion.com/v1/search'])
  assert.equal(existsSync(join(cwd, 'problems')), false)
})

test('new creates both templates once and restores a missing language without replacing work', t => {
  const { cwd, run, requests } = sandbox(t)
  const dir = join(cwd, 'problems/0704-binary-search')
  const output = run('new 704')
  assert.match(output, /ts\/01\.ts/)
  assert.match(output, /go\/01\/solution\.go/)
  assert.match(readFileSync(join(dir, 'go/01/solution_test.go'), 'utf8'), /testkit.Run\(t, search\)/)
  assert.match(readFileSync(join(dir, 'go/01/solution.go'), 'utf8'), /func search\(a \[\]int, x int\) int/)
  assert.equal(requests().filter(call => call.url.endsWith('/pages')).length, 1)
  const before = requests()
  const ts = 'export default function search(a: number[], x: number) { return a.indexOf(x) }'
  writeFileSync(join(dir, 'ts/01.ts'), ts)
  run('test 704 ts')
  rmSync(join(dir, 'go'), { recursive: true })
  run('new 704', 0, { NOTION_TOKEN: '' })
  run('new 704 go')
  assert.equal(readFileSync(join(dir, 'ts/01.ts'), 'utf8'), ts)
  assert.ok(existsSync(join(dir, 'go/01/solution.go')))
  assert.ok(!existsSync(join(dir, 'go/02')))
  assert.ok(!existsSync(join(dir, 'ts/02.ts')))
  assert.deepEqual(requests(), before)
})

test('add accepts a problem number without a prior selection and remembers it', t => {
  const { cwd, dir, run, requests } = sandbox(t)
  run('new 704 search')
  run('new 35 --offline')
  assert.ok(existsSync(join(cwd, 'problems/0035-problem-35/go/01/solution.go')))
  rmSync(join(cwd, '.lc.json'))
  const before = requests()
  assert.match(run('add go', 1), /Specify a problem number/)
  run('add 704 go')
  assert.ok(existsSync(join(dir, 'go/02/solution.go')))
  run('add')
  assert.ok(existsSync(join(dir, 'go/03/solution.go')))
  run('add ts')
  assert.ok(existsSync(join(dir, 'ts/02.ts')))
  run('add 35')
  assert.ok(existsSync(join(cwd, 'problems/0035-problem-35/ts/02.ts')))
  assert.deepEqual(requests(), before)
})

test('an incomplete import stops before Notion or local creation', t => {
  const { cwd, run, requests } = sandbox(t)
  assert.match(run('new 704', 1, { MOCK_NO_GO: '1' }), /go function signature/)
  assert.ok(requests().every(call => call.url === 'https://leetcode.com/graphql/'))
  assert.equal(existsSync(join(cwd, 'problems')), false)
})
