// Read public questions only. Keep network access confined to "new".
const site = 'https://leetcode.com'

async function query(query, variables) {
  const res = await fetch(site + '/graphql/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Referer: site + '/' },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(10000)
  })
  if (!res.ok) throw Error('HTTP ' + res.status)
  const result = await res.json()
  if (result.errors?.length) throw Error(result.errors[0].message)
  return result.data
}

function plain(html) {
  const entities = { amp: '&', quot: '"', lt: '<', gt: '>', nbsp: ' ', apos: "'" }
  return html.replace(/<sup>/gi, '^').replace(/<sub>/gi, '_')
    .replace(/\t*<li>/gi, '- ').replace(/<(?:br\s*\/?|\/p|\/li|\/pre)>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&(#\d+|amp|quot|lt|gt|nbsp|apos);/g, (_, s) =>
      s.startsWith('#') ? String.fromCodePoint(Number(s.slice(1))) : entities[s])
    .replace(/\n{3,}/g, '\n\n').trim()
}

// Only pair examples when every input and output can be decoded.
export function examples(q) {
  try {
    const meta = JSON.parse(q.metaData)
    const count = meta.params.length
    const lines = q.exampleTestcases.trim().split(/\r?\n/).filter(s => s.trim())
    const outputs = [...plain(q.content).matchAll(/^\s*Output\s*:\s*([^\n]+)/gim)]
    if (!count || outputs.length * count !== lines.length) return []
    return outputs.map((output, i) => {
      const args = lines.slice(i * count, (i + 1) * count).map(s => JSON.parse(s))
      const want = JSON.parse(output[1])
      const result = { args, want }
      if (meta.return.type === 'void') result.inPlace = true
      if (q.titleSlug === 'two-sum') result.unordered = true
      return result
    })
  } catch {
    return []
  }
}

export async function fetchQuestion(key) {
  let slug = key
  if (/^\d+$/.test(key)) {
    const data = await query(`query problemsetQuestionList($filters: QuestionListFilterInput) {
      questionList(categorySlug: "", limit: 50, skip: 0, filters: $filters) {
        data { questionFrontendId titleSlug }
      }
    }`, { filters: { searchKeywords: String(Number(key)) } })
    slug = data.questionList.data.find(q => Number(q.questionFrontendId) === Number(key))?.titleSlug
    if (!slug) throw Error('No matching problem number. Try the problem URL.')
  }
  const { question: q } = await query(`query questionData($titleSlug: String!) {
    question(titleSlug: $titleSlug) {
      questionFrontendId titleSlug title content difficulty topicTags { name }
      codeSnippets { langSlug code } exampleTestcases metaData
    }
  }`, { titleSlug: slug })
  if (!q || !q.content) throw Error('Could not load the public problem description.')
  if (q.titleSlug !== slug || !/^[a-z0-9-]+$/.test(slug) || !/^[1-9]\d*$/.test(q.questionFrontendId)
      || (/^\d+$/.test(key) && Number(q.questionFrontendId) !== Number(key))) throw Error('LeetCode returned a different problem than requested.')
  const starter = {}
  for (const [lang, langSlug] of [['ts', 'typescript'], ['go', 'golang']]) {
    const code = q.codeSnippets?.find(item => item.langSlug === langSlug)?.code
    if (code?.includes('{')) starter[lang] = code.split('{')[0].trim().replace(/\s+/g, ' ')
  }
  const title = q.title
  const url = `${site}/problems/${slug}/`
  const body = plain(q.content).replaceAll('<', '&lt;')
  return {
    id: String(q.questionFrontendId), slug, title, url, starter, cases: examples(q),
    difficulty: q.difficulty, topics: q.topicTags?.map(tag => tag.name),
    readme: `# [${q.questionFrontendId}. ${title}](${url})\n\n${body}\n`
  }
}
