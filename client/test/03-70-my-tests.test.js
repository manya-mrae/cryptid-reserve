import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { growthText, plural } from '../src/util/format.js'
import { fakeFetch } from './dom.js'
import * as speciesService from '../src/services/species.js'
import { speciesInfo } from '../src/components/species-info.js'

const nacken = {
  id: 'nacken',
  name: 'Näcken',
  description: 'A shy water spirit.',
  temper: 'shy',
  food: 'fish',
  likes: 'rain',
  habitatTypes: ['lake', 'bog'],
  incompatibleWith: ['lindorm'],
}

describe('[03-70] plural', () => {
  it('uses the singular for one', () => {
    assert.equal(plural(1, 'creature'), '1 creature')
  })

  it('uses the plural for zero and for many', () => {
    assert.equal(plural(0, 'creature'), '0 creatures')
    assert.equal(plural(2, 'creature'), '2 creatures')
  })
})

describe('[03-70] growthText', () => {
  it('tells strength and age', () => {
    assert.equal(growthText({ strength: 6, ageDays: 3 }), 'Strength 6 of 100, 3 days old')
  })

  it('says "1 day" for one day', () => {
    assert.match(growthText({ strength: 6, ageDays: 1 }), /1 day old/)
  })

  it('starts at zero when nothing is given', () => {
    assert.equal(growthText({}), 'Strength 0 of 100, 0 days old')
  })
})

describe('[03-70] species service', () => {
  it('gets the list from GET /species', async () => {
    const calls = fakeFetch({ 'GET /species': [nacken] })
    const list = await speciesService.list()

    assert.equal(list[0].id, 'nacken')
    assert.equal(calls[0].key, 'GET /species')
  })
})

describe('[03-70] speciesInfo', () => {
  it('shows the name and who the species does not get along with', () => {
    const panel = speciesInfo(nacken, { lindorm: { name: 'Lindormen' } })

    assert.equal(panel.querySelector('h3').textContent, 'Näcken')
    assert.match(panel.textContent, /Lindormen/)
  })

  it('says "Nobody" when it gets along with everyone', () => {
    const panel = speciesInfo({ ...nacken, incompatibleWith: [] }, {})

    assert.match(panel.textContent, /Nobody/)
  })
})
