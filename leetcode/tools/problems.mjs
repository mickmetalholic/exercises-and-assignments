import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ensureNotionProblem, notionToken } from './notion.mjs'
import { fetchQuestion } from './leetcode.mjs'

export const root = fileURLToPath(new URL('../problems/', import.meta.url))
const languages = ['ts', 'go']
const statePath = join(root, '..', '.lc.json')
const readJSON = path => JSON.parse(readFileSync(path, 'utf8'))
const writeJSON = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n')
export const current = () => existsSync(statePath) ? readJSON(statePath) : {}
export const list = () => existsSync(root) ? readdirSync(root).filter(d => /^\d+-[a-z0-9-]+$/.test(d)).sort() : []

export function number(value) {
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(+value) || +value < 1) {
    throw Error('Problem, solution, and case numbers must be positive integers.')
  }
  return +value
}

export function language(lang) {
  if (!languages.includes(lang)) throw Error('Choose ts or go.')
  return lang
}

function parseKey(key) {
  const slug = key.match(/^https:\/\/leetcode\.(?:cn|com)\/problems\/([a-z0-9-]+)(?:\/.*)?$/)?.[1] ?? key
  if (/^\d+$/.test(slug)) return String(number(slug))
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw Error('Enter a problem number, slug, or LeetCode URL.')
  return slug
}

export function findProblem(key) {
  if (!key) throw Error('No problem selected. Specify a problem number with lc add 704 go or select one with lc new 704.')
  key = parseKey(key)
  return list().find(d => /^\d+$/.test(key) ? Number(d.split('-')[0]) === +key : d.replace(/^\d+-/, '') === key)
}

export function solutions(dir, lang) {
  const folder = join(root, dir, language(lang))
  if (!existsSync(folder)) return []
  const pattern = lang === 'ts' ? /^(\d{2,})\.ts$/ : /^(\d{2,})$/
  return readdirSync(folder).map(f => f.match(pattern)?.[1]).filter(Boolean).sort((a, b) => a - b)
}

function localQuestion(key, name) {
  const id = String(number(key))
  if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(name)) throw Error('Enter a valid function name.')
  const slug = name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replaceAll('_', '-').toLowerCase()
  return {
    id, title: name === 'solve' ? `LeetCode #${id}` : name,
    slug: name === 'solve' ? 'problem-' + id : slug,
    readme: `# ${id}. ${name}\n\nAdd the problem description here, fill in cases.json, and update the function signatures in starter.json.\n`,
    starter: { ts: `function ${name}(nums: number[], target: number): number`, go: `func ${name}(nums []int, target int) int` },
    cases: []
  }
}

function signature(starter, lang) {
  const header = starter[lang] ?? ''
  const re = lang === 'ts'
    ? /^function ([a-zA-Z_]\w*)\([\w\s,\[\]:|?<>]*\):[\w\s\[\]|<>]+$/
    : /^func ([a-zA-Z_]\w*)\([\w\s,\[\]*]*\)[\w\s\[\]*]*$/
  const name = header.match(re)?.[1]
  if (!name) throw Error(`Unrecognized ${lang} function signature. Check starter.json or use a manual template.`)
  return { name, header }
}

function addSolution(dir, lang, num, starter) {
  const { name, header } = signature(starter, lang)
  const folder = join(root, dir, lang)
  mkdirSync(folder, { recursive: true })
  if (lang === 'ts') {
    writeFileSync(join(folder, num + '.ts'), `export default ${header} {
  throw new Error('TODO')
}
`, { flag: 'wx' })
  } else {
    const path = join(folder, num)
    mkdirSync(path)
    writeFileSync(join(path, 'solution.go'), `package solution

${header} {
\tpanic("TODO")
}
`)
    writeFileSync(join(path, 'solution_test.go'), `package solution

import (
\t"testing"

\t"leetcode.local/practice/internal/testkit"
)

func TestCases(t *testing.T) {
\ttestkit.Run(t, ${name})
}
`)
  }
}

export async function selectProblem(action, key, lang, offline, name) {
  const state = current()
  key ??= state.id
  lang = language(lang ?? state.lang ?? 'ts')
  let dir = findProblem(key)
  if (!dir) {
    if (action === 'add') throw Error('Create the problem with lc new first.')
    const token = notionToken()
    const parsed = parseKey(key)
    let q
    if (offline || name) {
      q = localQuestion(parsed, name ?? 'solve')
    } else {
      try {
        q = await fetchQuestion(parsed)
      } catch (err) {
        throw Error(`Could not fetch the problem (${err.message}). To skip the LeetCode import, run lc new <id> <function>.`)
      }
    }
    dir = findProblem(q.id)
    if (!dir) {
      // Validate both templates before creating a Notion page or local files.
      for (const l of languages) signature(q.starter, l)
      const result = await ensureNotionProblem(q, token)
      console.log(`${result} for problem ${q.id}.`)
      dir = q.id.padStart(4, '0') + '-' + q.slug
      mkdirSync(root, { recursive: true })
      const path = join(root, dir)
      mkdirSync(path)
      writeFileSync(join(path, 'README.md'), q.readme)
      writeJSON(join(path, 'starter.json'), q.starter)
      writeJSON(join(path, 'cases.json'), q.cases)
      if (!q.cases.length) console.warn('Add test cases to cases.json before running the solution.')
      else console.log(`Imported ${q.cases.length} example${q.cases.length === 1 ? '' : 's'}. Review the expected outputs and comparison rules.`)
    }
  }
  if (action === 'new') {
    const missing = languages.filter(l => !solutions(dir, l).length)
    if (missing.length) {
      const starter = readJSON(join(root, dir, 'starter.json'))
      for (const l of missing) signature(starter, l)
      for (const l of missing) {
        addSolution(dir, l, '01', starter)
        console.log(`Created problems/${dir}/${l}/01${l === 'ts' ? '.ts' : '/solution.go'}`)
      }
    }
  }
  let num = solutions(dir, lang).at(-1)
  if (action === 'add') {
    num = String(Number(num ?? 0) + 1).padStart(2, '0')
    addSolution(dir, lang, num, readJSON(join(root, dir, 'starter.json')))
  }
  writeJSON(statePath, { id: dir.split('-')[0], lang, num })
  console.log(`Selected problems/${dir}/${lang}/${num}${lang === 'ts' ? '.ts' : '/solution.go'}`)
}
