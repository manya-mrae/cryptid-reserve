import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import { moodOf, reportedHunger } from '../src/simulation/hunger.js'
import { startApp } from './app.js'
import { createWeatherService } from '../src/weather/service.js'
import { ctxFor, location, serve, withDouble } from './smhi-double.js'

describe('[05-35] moodOf', () => {
  it('is content below 40', () => {
    assert.equal(moodOf(0), 'content')
    assert.equal(moodOf(39), 'content')
  })

  it('is calm from 40 to 69', () => {
    assert.equal(moodOf(40), 'calm')
    assert.equal(moodOf(69), 'calm')
  })

  it('is restless from 70', () => {
    assert.equal(moodOf(70), 'restless')
    assert.equal(moodOf(100), 'restless')
  })
})

describe('[05-35] reportedHunger', () => {
  it('rounds down to whole points', () => {
    assert.equal(reportedHunger(3000), 50)
    assert.equal(reportedHunger(3059), 50)
    assert.equal(reportedHunger(3060), 51)
  })
})

describe('[05-35] POST /creatures', () => {
  let app

  before(async () => {
    app = await startApp()
  })

  beforeEach(() => app.reset())
  after(() => app.stop())

  it('needs a login', async () => {
    const res = await app.api('POST', '/creatures', {
      name: 'Alva',
      speciesId: 'nacken',
      habitatId: 2,
    })

    assert.equal(res.status, 401)
  })

  it('adopts a creature into a habitat that suits it', async () => {
    await app.login()

    const res = await app.api('POST', '/creatures', {
      name: 'Alva',
      speciesId: 'nacken',
      habitatId: 2,
    })

    assert.equal(res.status, 201)
    assert.equal(res.body.name, 'Alva')
    assert.equal(res.body.hunger, 50)
  })

  it('refuses a habitat of the wrong type', async () => {
    await app.login()

    const res = await app.api('POST', '/creatures', {
      name: 'Alva',
      speciesId: 'nacken',
      habitatId: 3,
    })

    assert.equal(res.status, 422)
    assert.equal(res.body.error.code, 'wrong_habitat')
  })
})

describe('[05-35] feed', () => {
  let app

  before(async () => {
    app = await startApp()
  })

  beforeEach(async () => {
    await app.reset()
    await app.login()
  })

  after(() => app.stop())

  it('lowers the hunger by 30', async () => {
    const { body } = await app.api('POST', '/creatures', {
      name: 'Alva',
      speciesId: 'nacken',
      habitatId: 2,
    })

    const res = await app.api('POST', `/creatures/${body.id}/feed`)

    assert.equal(res.status, 200)
    assert.equal(res.body.hunger, 20)
  })

  it('refuses a creature that is not hungry', async () => {
    const { body } = await app.api('POST', '/creatures', {
      name: 'Alva',
      speciesId: 'nacken',
      habitatId: 2,
    })

    await app.api('POST', `/creatures/${body.id}/feed`)
    await app.api('POST', `/creatures/${body.id}/feed`)

    const res = await app.api('POST', `/creatures/${body.id}/feed`)

    assert.equal(res.status, 422)
    assert.equal(res.body.error.code, 'not_hungry')
  })

  it('needs a login', async () => {
    const { body } = await app.api('POST', '/creatures', {
      name: 'Alva',
      speciesId: 'nacken',
      habitatId: 2,
    })

    await app.logout()

    const res = await app.api('POST', `/creatures/${body.id}/feed`)

    assert.equal(res.status, 401)
  })
})

describe('[05-35] rename and release', () => {
  let app

  before(async () => {
    app = await startApp()
  })

  beforeEach(async () => {
    await app.reset()
    await app.login()
  })

  after(() => app.stop())

  it('renames a creature', async () => {
    const { body } = await app.api('POST', '/creatures', {
      name: 'Alva',
      speciesId: 'nacken',
      habitatId: 2,
    })

    const res = await app.api('PATCH', `/creatures/${body.id}`, {
      name: 'Greta',
    })

    assert.equal(res.status, 200)
    assert.equal(res.body.name, 'Greta')
    assert.equal((await app.api('GET', `/creatures/${body.id}`)).body.name, 'Greta')
  })

  it('releases a creature', async () => {
    const { body } = await app.api('POST', '/creatures', {
      name: 'Alva',
      speciesId: 'nacken',
      habitatId: 2,
    })

    const res = await app.api('DELETE', `/creatures/${body.id}`)

    assert.equal(res.status, 204)
    assert.equal((await app.api('GET', `/creatures/${body.id}`)).status, 404)
  })

  it('refuses a name that is too short', async () => {
    const { body } = await app.api('POST', '/creatures', {
      name: 'Alva',
      speciesId: 'nacken',
      habitatId: 2,
    })

    const res = await app.api('PATCH', `/creatures/${body.id}`, {
      name: 'A',
    })

    assert.equal(res.status, 422)
    assert.equal(res.body.error.code, 'invalid_name')
  })
})

describe('[05-35] weather cache', () => {
  it('asks SMHI again when the forecast is ten minutes old', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.now() })

    await withDouble(
      (req, res) => serve(res),
      async (url, hits) => {
        const getWeather = createWeatherService(ctxFor(url))

        await getWeather(location)

        t.mock.timers.tick(9 * 60_000)
        await getWeather(location)
        assert.equal(hits.length, 1)

        t.mock.timers.tick(60_000)
        await getWeather(location)
        assert.equal(hits.length, 2)
      }
    )
  })
})
