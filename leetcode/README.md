# LeetCode practice in TypeScript and Go

Keep multiple solutions to each problem and run them against the same test cases. The CLI numbers each attempt automatically, so you can start coding before you decide how to name your approach.

[Browse earlier exercises](../archive/)

## Run the examples

Use Node.js 24 or later. Go solutions also require Go 1.20 or later. Start at the repository root. There are no third-party dependencies to install.

```sh
cd leetcode
node lc.mjs test 1 ts    # Two Sum with brute force and a hash map
node lc.mjs test 283 go  # Move Zeroes with an in-place array update
```

The examples below use `lc` as shorthand for `node lc.mjs`. Run `npm link` once from the `leetcode` directory to install the command, or use `alias lc='node lc.mjs'` for the current Bash or Zsh session in that directory.

## Notion setup

Creating a problem requires a Notion integration with **Read content** and **Insert content** access to the **Leetcode Problems** database. Connect the integration to that database and set `NOTION_TOKEN` in the shell that runs `lc`. This is the same environment variable used by CthuTool. The CLI reads it directly from the environment and does not use a credential cache.

In Bash, enter the token at a hidden prompt so it stays out of shell history.

```sh
read -rs -p 'Notion token: ' NOTION_TOKEN
echo
export NOTION_TOKEN
```

If the variable is missing or blank, `lc new` stops before contacting either service or writing files. Reopening an existing problem, adding a solution, and testing work without a token.

For each new problem, the CLI searches for the configured data source and verifies its ID against a fingerprint. It checks `No.` before inserting a page. If the problem is already in Notion, its page, notes, and status stay intact. Otherwise, the CLI uses the default page template and fills in the number, English title, international URL, difficulty, and matching existing tags when available.

If a Notion request fails, resolve the error and repeat the same command. The CLI checks for an existing entry before each insert and waits for confirmation before creating local files. Run one import at a time for the same problem.

## Create a problem

```sh
lc new 704          # Import Binary Search and create both starter files
lc test 704 ts      # Test TypeScript after editing ts/01.ts
lc test 704 go      # Test Go after editing go/01/solution.go
lc test --all       # Run every attempt for the current problem
```

One command creates `ts/01.ts`, `go/01/solution.go`, and the Go test entry point. The solutions share one set of cases and one Notion entry. You can also use `lc new binary-search` or `lc new https://leetcode.com/problems/binary-search/`.

Reopening a problem preserves your code and adds a starter for any missing language using `starter.json`. The CLI selects the latest attempt in your last language, starting with TypeScript. Older commands such as `lc new 704 go` still work. The language only changes the selection.

## Add another attempt

Use `add` for **one** new solution. TypeScript and Go have independent counters. For example, after `lc new 704`, the following commands create three more attempts.

```sh
lc add 704 go       # Create go/02/solution.go for problem 704
lc add ts           # Create ts/02.ts for the current problem
lc add              # Reuse the current problem and language to create ts/03.ts
lc test --watch     # Rerun the selected attempt on save. Press Ctrl+C to stop.
```

If you have no current problem, include the number in `lc add`. You can always specify a number to switch problems. The problem must already exist locally.

Both `new` and `add` save the selected problem, language, and solution number in `.lc.json`, which Git ignores. Running a specific test leaves your selection unchanged.

## Choose what to test

| Command | What it runs |
| --- | --- |
| `lc test` | The selected solution, or all problems if you have no selection |
| `lc test --all` | All solutions for the current problem |
| `lc test 1` | Every solution to Two Sum |
| `lc test 1 ts` | Every TypeScript solution to Two Sum |
| `lc test 1 go 02 --case 2` | The second case for Go solution 02 of Two Sum |
| `lc test all` | All solutions across the project |
| `lc test all go` | Every Go solution across the project |

To label an approach later, add a comment such as `// Two pointers` on the first line of the solution. The test report displays it next to the solution number.

## Add test cases

Each problem has a README with the problem link and description, a `starter.json` file with function signatures, and a shared `cases.json` file. To keep extra cases separate, create `cases.local.json` in the same folder. The runner appends these cases after the shared ones and numbers them starting at 1 across both files.

For example, these cases check whether Binary Search handles a single-element array.

```json
[
  { "args": [[5], 5], "want": 0 },
  { "args": [[5], 2], "want": -1 }
]
```

- `args` lists the arguments in call order. `want` holds the expected result. By default, the runner compares values exactly. On failure, it prints the input, expected value, and actual value, then exits with a nonzero status.
- [Two Sum](problems/0001-two-sum/cases.json) uses `"unordered": true` to ignore the order of the outer array while preserving duplicate counts and the order of nested arrays.
- [Move Zeroes](problems/0283-move-zeroes/cases.json) uses `"inPlace": true` to check the first argument after a function returns without a value.

Export TypeScript solutions with `export default`. Each Go attempt has its own directory so that solutions can share a function name. If you rename a Go function, update the reference in its generated `solution_test.go` too.

## Imports and manual templates

When you import a new problem, the CLI queries the GraphQL endpoint at leetcode.com. It resolves the problem number to a slug, fetches the English description and both function signatures, groups example inputs by argument count, and reads the expected outputs from the description.

Review the imported examples and comparison rules. If the runner cannot parse or pair the examples, it prompts you to fill in `cases.json`. Follow the original problem link for diagrams, formulas, and complex formatting. Submit on LeetCode to run the hidden tests.

Existing problems work offline. To skip the LeetCode request, run `lc new 704 search` for a function named `search` or `lc new 704 --offline` for the default `solve` template. **Both forms still require Notion access for a new problem.** Manual templates supply only the number and a placeholder title for the Notion entry. Adjust both function signatures in the solution files and in `starter.json`, then add your test cases.

The runner supports fixed-arity functions with JSON inputs and either a single return value or an in-place update to the first argument. Linked lists, trees, design problems, multiple valid answers, and floating-point tolerances may require custom adapters or checks.

## Check the project

```sh
npm run check           # Run CLI regression tests and all solutions offline
go test -count=1 ./...  # Run Go tests only
go vet ./...
```

Node.js strips TypeScript annotations at runtime. To check types separately, run `tsc --noEmit` with TypeScript 5.9. Each solution has a 10-second test timeout, excluding Go compilation. Unfinished templates and empty test suites fail the full project check.
