// The OpenAPI contract as the mock serves it: the YAML as written and the same thing as JSON.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'

export const contractDir =
  process.env.CONTRACT_DIR ?? fileURLToPath(new URL('../contract', import.meta.url))

/** Read and parse the contract. Returns `{ yaml, json, paths }`, or null when the files are not there. */
export function loadContract(file = 'openapi.yaml') {
  try {
    const yaml = readFileSync(`${contractDir}/${file}`, 'utf8')
    const json = parse(yaml)
    return { yaml, json, paths: Object.keys(json.paths ?? {}) }
  } catch {
    return null
  }
}
