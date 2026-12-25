#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { selectProblem } from './tools/problems.mjs'
import { run } from './tools/test.mjs'

const usage = `lc new <题号|slug|链接> [ts|go]   从 leetcode.com 获取题目，已有题目直接选中
lc new <题号> <函数名> [ts|go]   离线建题，手动填写用例和签名
lc add [题号] [ts|go]            自动创建下一份解法
lc test                          测试当前解法，未选题时测试整个项目
lc test --all                    当前题的所有解法
lc test <题号> [ts|go] [编号]    测试指定题目、语言或解法
lc test all [ts|go]              测试整个项目
测试支持 --case 2 和 --watch。也可以用 node lc.mjs 代替 lc。`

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
