import { hash } from 'node:crypto'

// Match the intended data source even if another database has the same title.
// Keep the private Notion ID and the access token out of the public repository.
const sourceFingerprint = 'afce6bfb5b7f981e31f005a71c50c026e10859f91ed8a7cca444797f8ffa4b2e'

export function notionToken() {
  const token = process.env.NOTION_TOKEN?.trim()
  if (!token) throw Error('Set NOTION_TOKEN in your shell before creating a problem. See the Notion setup in README.md.')
  return token
}

async function post(token, path, body) {
  let res
  try {
    res = await fetch('https://api.notion.com/v1/' + path, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + token,
        'Notion-Version': '2026-03-11',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(12000)
    })
  } catch {
    throw Error('Could not reach Notion. Check your connection and retry lc new.')
  }
  if (res.status === 401) throw Error('Notion rejected NOTION_TOKEN. Check the token and try again.')
  if ([403, 404].includes(res.status)) throw Error('Connect the integration to Leetcode Problems and grant read and insert access.')
  if (!res.ok) throw Error(`Notion returned HTTP ${res.status}. Retry lc new later.`)
  return res.json()
}

async function findSource(token, fingerprint) {
  let cursor
  do {
    const page = await post(token, 'search', {
      query: 'Leetcode Problems', filter: { property: 'object', value: 'data_source' },
      start_cursor: cursor
    })
    const match = page.results.find(source =>
      hash('sha256', source.id.replaceAll('-', '').toLowerCase()) === fingerprint)
    if (match) return match
    cursor = page.next_cursor
  } while (cursor)
  throw Error('Could not find Leetcode Problems. Share the database with the integration and retry lc new.')
}

function propertiesFor(q, source) {
  const properties = {
    'No.': { number: Number(q.id) },
    Name: { title: [{ type: 'text', text: { content: q.title } }] }
  }
  if (q.url) properties.URL = { url: q.url }
  if (q.difficulty) properties.Difficulty = { select: { name: q.difficulty } }
  // Reuse existing tags without adding options to the database.
  const aliases = new Map([['Hash Table', 'HashTable'], ['Heap (Priority Queue)', 'Heap']])
  const topics = new Set(q.topics?.map(name => aliases.get(name) ?? name))
  const tags = source.properties?.Tag?.multi_select?.options?.filter(o => topics.has(o.name)) ?? []
  if (tags.length) properties.Tag = { multi_select: tags.map(({ id }) => ({ id })) }
  return properties
}

export async function ensureNotionProblem(q, token, fingerprint = sourceFingerprint) {
  const source = await findSource(token, fingerprint)
  const { results } = await post(token, `data_sources/${source.id}/query`, {
    filter: { property: 'No.', number: { equals: Number(q.id) } },
    page_size: 1
  })
  if (results.length) return 'Found existing Notion entry'
  const page = await post(token, 'pages', {
    parent: { type: 'data_source_id', data_source_id: source.id },
    properties: propertiesFor(q, source),
    template: { type: 'default' }
  })
  if (!page.id) throw Error('Notion did not confirm creation. Retry lc new to check for an existing entry.')
  return 'Created Notion entry'
}
