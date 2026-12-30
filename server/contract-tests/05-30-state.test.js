import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { adopt, advance, loggedIn, reset, setWeather } from './lib.js'

// The worked examples of contract/SIMULATION.md. The clock is frozen in test mode and moved by /__time.
const hungerOf = async (client, id) => (await client.get(`/creatures/${id}`)).body

describe('[05-30] hunger and mood', () => {
  beforeEach(() => reset())

  it('[05-30] warmth met (clear 15 C): lindorm grows 3 per hour', async () => {
    await setWeather('clear', 15)
    const client = await loggedIn()
    const { id } = await adopt(client, 'lindorm', 1)
    assert.equal((await hungerOf(client, id)).hunger, 50)
    await advance(20)
    assert.equal((await hungerOf(client, id)).hunger, 51)
    await advance(70)
    assert.equal((await hungerOf(client, id)).hunger, 54)
    await advance(310)
    const late = await hungerOf(client, id)
    assert.equal(late.hunger, 70)
    assert.equal(late.mood, 'restless')
  })

  it('[05-30] warmth not met (rain 10 C): lindorm grows 5 per hour, capped at 100', async () => {
    await setWeather('rain', 10)
    const client = await loggedIn()
    const { id } = await adopt(client, 'lindorm', 1)
    await advance(60)
    assert.equal((await hungerOf(client, id)).hunger, 55)
    await advance(30)
    assert.equal((await hungerOf(client, id)).hunger, 57)
    await advance(1200)
    assert.equal((await hungerOf(client, id)).hunger, 100)
  })

  it('[05-30] a nacken likes rain and grows 3 per hour in rain', async () => {
    await setWeather('rain', 10)
    const client = await loggedIn()
    const { id } = await adopt(client, 'nacken', 2)
    await advance(60)
    assert.equal((await hungerOf(client, id)).hunger, 53)
  })

  it('[05-30] each preference: mist, warmth at exactly 15, cold at exactly 0', async () => {
    const cases = [
      ['skogsra', 'mist', 8, 'mist', 3],
      ['skogsra', 'mist', 8, 'clear', 5],
      ['lindorm', 'warmth', 15, 'clear', 3],
      ['lindorm', 'warmth', 14.9, 'clear', 5],
      ['backahast', 'cold', 0, 'snow', 3],
      ['backahast', 'cold', 0.1, 'snow', 5],
    ]
    for (const [species, , temp, condition, perHour] of cases) {
      await reset()
      await setWeather(condition, temp)
      const client = await loggedIn()
      const habitat = species === 'backahast' ? 2 : species === 'lindorm' ? 1 : 3
      const { id } = await adopt(client, species, habitat)
      await advance(60)
      const { hunger } = await hungerOf(client, id)
      assert.equal(hunger, 50 + perHour, `${species} ${condition} ${temp}`)
    }
  })

  it('[05-30] only whole minutes count and the partial minute is kept (no drift on frequent reads)', async () => {
    await setWeather('rain', 10)
    const client = await loggedIn()
    const { id } = await adopt(client, 'lindorm', 1)
    // 12 reads one minute apart at rate 5 add 60 sixtieths = exactly 1.
    for (let i = 0; i < 12; i++) {
      await advance(1)
      await hungerOf(client, id)
    }
    assert.equal((await hungerOf(client, id)).hunger, 51)
  })

  it('[05-30] the weather at the time of reading applies to the whole span since the last read', async () => {
    await setWeather('clear', 15)
    const client = await loggedIn()
    const { id } = await adopt(client, 'lindorm', 1)
    await advance(60) // not read: no update stored yet
    await setWeather('rain', 10) // rate is now 5 for the whole hour
    assert.equal((await hungerOf(client, id)).hunger, 55)
  })

  it('[05-30] moving the clock does not touch creatures adopted later', async () => {
    await setWeather('clear', 15)
    const client = await loggedIn()
    await advance(600)
    const { id } = await adopt(client, 'lindorm', 1)
    assert.equal((await hungerOf(client, id)).hunger, 50)
  })

  it('[05-30] POST /__time with advanceMinutes below 1 is 422 bad_time', async () => {
    const res = await (await loggedIn()).post('/__time', { advanceMinutes: 0 })
    assert.equal(res.status, 422)
  })

  it('[05-30] strength with rain (rate 5) stops after 240 minutes', async () => {
    await setWeather('rain', 10)
    const client = await loggedIn()
    const { id } = await adopt(client, 'lindorm', 1)
    await advance(1000)
    assert.equal((await hungerOf(client, id)).strength, 4)
  })

  it('[05-30] ageDays counts whole 24 hour days since the adoption', async () => {
    await setWeather('clear', 15)
    const client = await loggedIn()
    await advance(600)
    const { id } = await adopt(client, 'lindorm', 1)
    assert.equal((await hungerOf(client, id)).ageDays, 0)
    await advance(1439)
    assert.equal((await hungerOf(client, id)).ageDays, 0)
    await advance(1)
    assert.equal((await hungerOf(client, id)).ageDays, 1)
    await advance(2880)
    assert.equal((await hungerOf(client, id)).ageDays, 3)
  })
})
