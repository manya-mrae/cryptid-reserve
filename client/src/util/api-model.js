// Turns an OpenAPI document into rows for the API page. Pure functions: no DOM, no server.

const METHODS = ['get', 'post', 'put', 'patch', 'delete']

/** Follow a local reference such as '#/components/schemas/Creature'. Anything else is returned as it is. */
export function resolve(spec, node) {
  let current = node
  for (let hops = 0; current?.$ref && hops < 10; hops++) {
    current = current.$ref
      .replace(/^#\//, '')
      .split('/')
      .reduce((part, key) => part?.[key], spec)
  }
  return current
}

/** A sample value for a schema: its `example` when it has one, otherwise a plain value of the right shape. */
export function exampleOf(spec, schema, depth = 0) {
  const s = resolve(spec, schema)
  if (!s || depth > 6) {
    return null
  }
  if (s.example !== undefined) {
    return s.example
  }
  if (s.enum) {
    return s.enum[0]
  }
  if (s.allOf) {
    return Object.assign({}, ...s.allOf.map((part) => exampleOf(spec, part, depth + 1)))
  }
  const alternative = s.oneOf?.[0] ?? s.anyOf?.[0]
  if (alternative) {
    return exampleOf(spec, alternative, depth + 1)
  }
  if (s.type === 'array') {
    return [exampleOf(spec, s.items, depth + 1)]
  }
  if (s.type === 'object' || s.properties) {
    return Object.fromEntries(
      Object.entries(s.properties ?? {}).map(([key, value]) => [
        key,
        exampleOf(spec, value, depth + 1),
      ])
    )
  }
  if (s.type === 'integer' || s.type === 'number') {
    return s.minimum ?? 0
  }
  if (s.type === 'boolean') {
    return true
  }
  return s.format === 'date-time' ? '2026-10-10T12:00:00Z' : 'string'
}

/** The sample body of a content block: a written `example` first, then one made from the schema. */
function bodyExample(spec, content) {
  const json = content?.['application/json']
  if (!json) {
    return undefined
  }
  if (json.example !== undefined) {
    return json.example
  }
  const first = Object.values(json.examples ?? {})[0]
  return first ? resolve(spec, first).value : exampleOf(spec, json.schema)
}

/** Error codes the description names in code style, such as `invalid_name`. */
export const errorCodesIn = (text = '') => [
  ...new Set([...text.matchAll(/`([a-z]+(?:_[a-z]+)+)`/g)].map((match) => match[1])),
]

function rowOf(spec, path, pathItem, method, { supports, used }) {
  const operation = pathItem[method]
  const feature = operation['x-feature'] ?? pathItem['x-feature'] ?? null
  const id = `${method.toUpperCase()} ${path}`
  return {
    id,
    method: method.toUpperCase(),
    path,
    summary: operation.summary ?? '',
    description: operation.description ?? '',
    feature,
    locked: feature !== null && !supports(feature),
    used: used ? used.has(id) : null,
    request: bodyExample(spec, operation.requestBody?.content),
    responses: Object.entries(operation.responses ?? {}).map(([status, response]) => {
      const resolved = resolve(spec, response)
      return {
        status,
        description: resolved?.description ?? '',
        example: bodyExample(spec, resolved?.content),
      }
    }),
    errorCodes: errorCodesIn(operation.description),
  }
}

/**
 * The operations of the contract grouped by tag, in the order the contract lists the tags.
 * `supports(feature)` says whether the server has a feature; `used` is a Set of "GET /creatures" for the
 * operations that were called, or null when the server cannot tell (the column is then left out).
 */
export function apiGroups(spec, { supports = () => true, used = null } = {}) {
  const groups = new Map((spec.tags ?? []).map((tag) => [tag.name, { tag: tag.name, rows: [] }]))
  for (const [path, pathItem] of Object.entries(spec.paths ?? {})) {
    for (const method of METHODS.filter((name) => pathItem[name])) {
      const tag = pathItem[method].tags?.[0] ?? 'other'
      if (!groups.has(tag)) {
        groups.set(tag, { tag, rows: [] })
      }
      groups.get(tag).rows.push(rowOf(spec, path, pathItem, method, { supports, used }))
    }
  }
  return [...groups.values()].filter((group) => group.rows.length > 0)
}

/** The Set that apiGroups wants, from the answer of GET /__coverage. */
export const usedOperations = (coverage) =>
  new Set(coverage.operations.map(({ method, path }) => `${method} ${path}`))

/** Rows whose method, path, summary or feature contain every word of the filter text. */
export function filterRows(rows, text) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean)
  return rows.filter((row) => {
    const haystack = `${row.method} ${row.path} ${row.summary} ${row.feature ?? ''}`.toLowerCase()
    return words.every((word) => haystack.includes(word))
  })
}
