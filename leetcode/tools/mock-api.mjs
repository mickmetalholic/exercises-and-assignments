// Preloaded only in isolated CLI tests.
import { appendFileSync } from 'node:fs'

globalThis.fetch = async (url, request) => {
  const body = JSON.parse(request.body)
  appendFileSync('requests.jsonl', JSON.stringify({ url, body }) + '\n')
  if (url === 'https://leetcode.com/graphql/') {
    if (request.headers.Authorization) throw Error('Unexpected credentials')
    if (body.variables.filters) {
      return Response.json({ data: { questionList: { data: [{ questionFrontendId: '704', titleSlug: 'binary-search' }] } } })
    }
    return Response.json({ data: { question: {
      questionFrontendId: '704', title: 'Binary Search', titleSlug: 'binary-search',
      difficulty: 'Easy', topicTags: [{ name: 'Binary Search' }, { name: 'Unknown' }],
      content: '<pre>Output: 0</pre>', exampleTestcases: '[9]\n9',
      metaData: '{"params":[{},{}],"return":{"type":"integer"}}',
      codeSnippets: [
        { langSlug: 'typescript', code: 'function search(a: number[], x: number): number {}' },
        { langSlug: 'golang', code: process.env.MOCK_NO_GO ? '' : 'func search(a []int, x int) int {}' }
      ]
    } } })
  }
  if (request.headers.Authorization !== 'Bearer test-only') throw Error('Unexpected Notion token')
  const api = 'https://api.notion.com/v1/'
  if (url === api + 'search') return Response.json({
    results: [
      { id: 'wrong-source' },
      { id: process.env.MOCK_WRONG_SOURCE ? 'other-source' : 'test-source', properties: { Tag: { multi_select: { options: [{ name: 'Binary Search', id: 'bs' }] } } } }
    ]
  })
  if (url === api + 'data_sources/test-source/query') {
    return Response.json({ results: process.env.MOCK_EXISTS ? [{ id: 'existing' }] : [] })
  }
  if (url === api + 'pages') {
    if (process.env.MOCK_DENIED) return new Response('test-only', { status: 403 })
    return Response.json({ id: 'created' })
  }
  throw Error('Unexpected request')
}
