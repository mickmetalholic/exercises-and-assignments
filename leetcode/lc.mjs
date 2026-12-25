#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { selectProblem } from './tools/problems.mjs'
import { run } from './tools/test.mjs'

const usage = `lc new <id|slug|url>             Open a problem with both TypeScript and Go templates
lc new <id> <function>           Skip LeetCode and use a custom function name
lc new <id> --offline            Skip LeetCode and use the default solve function
lc add [id] [ts|go]              Add one solution. Defaults to the current problem and language.
lc test                          Run the current solution or all problems if none is selected
lc test --all                    Run every solution for the current problem
lc test <id> [ts|go] [number]    Run a problem, a language, or a single solution
lc test all [ts|go]              Run every problem, optionally filtered by language

Try lc add 704 go, lc add go, or lc add. With no selection, supply the problem number.
New problems require NOTION_TOKEN and Notion access, including with --offline.
Use --case 2 to run the second case for a problem and --watch to rerun on save.
You can also run node lc.mjs in place of lc.`

try {
  const { positionals: args, values } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' }, case: { type: 'string' },
      all: { type: 'boolean' }, watch: { type: 'boolean', short: 'w' },
      offline: { type: 'boolean' }
    }
  })
  const action = ['new', 'add', 'test'].includes(args[0]) ? args.shift() : 'test'
  if (values.help) {
    console.log(usage)
  } else if (action === 'test') {
    if (args.length > 3 || values.offline || (values.all && args.length)) throw Error(usage)
    run(args, values)
  } else {
    if (values.case !== undefined || values.watch || values.all) throw Error(usage)
    const lang = ['ts', 'go'].includes(args.at(-1)) ? args.pop() : undefined
    if (action === 'add' && (args.length > 1 || values.offline)) throw Error(usage)
    if (action === 'new' && (!args.length || args.length > 2)) throw Error(usage)
    await selectProblem(action, args[0], lang, values.offline, args[1])
  }
} catch (err) {
  console.error(err.message)
  process.exitCode = 1
}
