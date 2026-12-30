import '../components/api-table.js'
import { hasFeature } from '../features.js'
import { apiGroups, usedOperations } from '../util/api-model.js'
import { el } from '../util/el.js'
import * as openapiService from '../services/openapi.js'

/** The API page: every operation of the contract, which ones the server has, and which ones were called. */
export async function apiView() {
  const spec = await openapiService.getSpec().catch(() => null)
  if (!spec) {
    return el(
      'section',
      { class: 'stack' },
      el('h1', {}, 'API'),
      el(
        'p',
        { role: 'alert' },
        'The contract could not be read. Start the client with npm run dev, or read server/contract/openapi.yaml in the repository.'
      )
    )
  }
  // Only the mock and a TEST_MODE server can tell what was called; elsewhere the column is left out.
  const coverage = await openapiService.getCoverage().catch(() => null)
  const table = el('api-table')
  table.groups = apiGroups(spec, {
    supports: hasFeature,
    used: coverage ? usedOperations(coverage) : null,
  })
  return el(
    'section',
    { class: 'stack' },
    el('h1', {}, 'API'),
    el(
      'p',
      {},
      `${spec.info?.title ?? 'The API'}: what the client can ask the server. "Locked" means your server does not have the feature yet. `,
      coverage &&
        '"Used" means this client has called the operation since the server started; "Not yet" means it has not (calls from Swagger or curl do not count). ',
      el('a', { href: '/docs', target: '_blank', rel: 'noopener' }, 'Full reference (Swagger UI)')
    ),
    table
  )
}
