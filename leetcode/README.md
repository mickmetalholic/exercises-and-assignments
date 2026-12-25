# LeetCode · TypeScript / Go

按题练习，解法自动编号。每道题的 TS 和 Go 解法共用同一组用例。旧练习保存在 [archive](../archive/)。

## 先跑一题

使用 Node.js 24+。运行 Go 解法还需 Go 1.20+。从仓库根目录执行，无需安装第三方依赖。

```sh
cd leetcode
node lc.mjs test 1 ts    # 两数之和，分别跑枚举和哈希表
node lc.mjs test 283 go  # 移动零，检查修改后的数组
```

下文的 `lc` 也可以写成 `node lc.mjs`。要直接使用短命令，在这个目录执行一次 `npm link`，或者在当前 Bash / Zsh 会话执行 `alias lc='node lc.mjs'`。

## 从第一份解法到第二份

```sh
lc new 704 ts           # 从 leetcode.com 获取 Binary Search
# 编辑 problems/0704-binary-search/ts/01.ts，替换 TODO
lc test                 # 跑刚才选中的解法
lc add                  # 自动创建并选中 ts/02.ts，使用空白函数模板
lc test --watch         # 保存代码或用例时自动重跑，Ctrl+C 退出
lc add go               # 创建并选中 go/01/solution.go
lc test --all           # 当前题所有语言的所有解法
```

`new` 也接受 `lc new binary-search go` 或 `lc new https://leetcode.com/problems/binary-search/ ts`。重复执行会选中该语言编号最大的现有解法，保留题目、用例和代码。该语言还没有解法时自动创建第一份。

`new` 和 `add` 记住当前题号、语言和编号，状态只存在被 Git 忽略的 `.lc.json` 中。首次默认 TS，此后沿用上一次的语言。指定题号运行测试不会切换当前解法。

| 命令 | 范围 |
| --- | --- |
| `lc test` | 当前解法，尚未选题时运行整个项目 |
| `lc test 1` | 第 1 题全部解法 |
| `lc test 1 ts` | 第 1 题全部 TS 解法 |
| `lc test 1 go 02 --case 2` | 第 1 题 Go 解法 02 的第 2 条用例 |
| `lc test all` 或 `lc test all go` | 全部题目，可限定语言 |
| `lc add 1 go` | 给第 1 题再加一个 Go 解法 |

想标注思路时，在解法第一行写 `// 双指针`，测试报告会显示这行注释。

## 用例和文件

每道题的 README 保存题目链接和说明，`starter.json` 保存函数签名。TS 函数使用 `export default`。Go 每个编号使用独立目录，函数名可以相同。为每个 Go 解法生成的 `solution_test.go` 负责调用公共测试工具，改函数名时同步修改测试入口。

编辑 `cases.json` 或在同目录新建 `cases.local.json`，两者都是 JSON 数组。后者的用例接在前者后面，序号从 1 开始。以二分查找的补充用例为例：

```json
[
  { "args": [[5], 5], "want": 0 },
  { "args": [[5], 2], "want": -1 }
]
```

- `args` 按函数的参数顺序排列，`want` 是期望结果。默认严格比较。失败时打印输入、预期和实际结果并返回非零状态。
- [两数之和](problems/0001-two-sum/cases.json) 使用 `"unordered": true`，忽略最外层数组的顺序并保留重复次数。
- [移动零](problems/0283-move-zeroes/cases.json) 使用 `"inPlace": true`，检查无返回值函数的第一个参数。

## 导入范围和离线模式

仅在创建新题时请求国际站 GraphQL，按题号查找 slug，再读取英文题面、TS 和 Go 签名、示例输入。按参数数量分组输入，从题面提取公开示例的 Output。无法配对或解析时会提示手填。复杂 HTML、图片和数学排版请参考原题链接。

网络不可用时，用 `lc new 704 search ts` 离线创建指定函数名的模板，或用 `lc new 704 ts --offline` 创建默认 solve 模板。请按题意调整解法、`starter.json` 和用例。已有题目可完全离线练习。

当前支持能用 JSON 表示的固定参数函数题，覆盖单返回值和原地修改首参。链表、树、设计题、多个合法答案或浮点误差需要额外适配。请核对自动导入的用例和比较规则。线上隐藏测试需在 LeetCode 提交验证。

## 项目检查

```sh
npm run check           # 离线运行 CLI 回归测试和所有解法
go test -count=1 ./...  # 单独运行 Go 子测试
go vet ./...
```

TS 由 Node 直接擦除类型并执行。可另用 TypeScript 5.9 的 `tsc --noEmit` 检查类型。每份解法的测试限时 10 秒，Go 编译另计。新建后尚未完成的 TODO 或空用例会让全量检查失败。
