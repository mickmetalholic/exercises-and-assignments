import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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
  function run(args, status = 0) {
    const result = spawnSync(process.execPath, ['lc.mjs', ...args.split(' ')], { cwd, encoding: 'utf8' })
    const log = result.stdout + result.stderr
    assert.equal(result.status, status, log)
    return log
  }
  return { dir: join(cwd, 'problems/0704-search'), run }
}

test('new preserves solutions, add numbers them per language, and test runs the latest by default', t => {
  const { dir, run } = sandbox(t)
  run('new 704 search ts')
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
  for (const num of ['01', '02']) {
    run('add go')
    writeFileSync(join(dir, 'go', num, 'solution.go'), go)
  }
  assert.match(run('test'), /go · 02/)
  assert.equal(run('test --all --case 2').match(/✓/g).length, 4)
  run('test 704 go 01 --case 3', 1)
  run('test 704 --case 0', 1)
  run('test 704 go 03', 1)
  run('add ../other', 1)
})

test('both runners compare unordered arrays with duplicates and report input, expected, and actual values', t => {
  const { dir, run } = sandbox(t)
  run('new 704 search ts')
  run('add go')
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
