import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { validateAdoption } from '../src/validate.js'

describe('[02-50] validate', () => {
  it('reports each missing field', () => {
    assert.deepEqual(
      Object.keys(validateAdoption({ name: '', speciesId: '', habitatId: null })).sort(),
      ['habitatId', 'name', 'speciesId']
    )
    assert.deepEqual(validateAdoption({ name: 'Alva', speciesId: 'nacken', habitatId: 2 }), {})
  })
})
