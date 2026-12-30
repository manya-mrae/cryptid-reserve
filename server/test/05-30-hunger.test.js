import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  advance,
  ageDaysOf,
  caredMinutes,
  likesMet,
  rateFor,
  strengthOf,
} from '../src/simulation/hunger.js'

const at = (minutes, seconds = 0) => new Date(Date.UTC(2026, 9, 10, 12, minutes, seconds))
const weather = (condition, temperatureC) => ({ condition, temperatureC, windMs: 2 })

describe('[05-30] hunger', () => {
  it('likesMet: rain and mist follow the condition', () => {
    assert.equal(likesMet('rain', weather('rain', 10)), true)
    assert.equal(likesMet('rain', weather('mist', 10)), false)
    assert.equal(likesMet('mist', weather('mist', 10)), true)
    assert.equal(likesMet('mist', weather('clear', 10)), false)
  })

  it('likesMet: warmth from 15 C, cold at 0 C and below', () => {
    assert.equal(likesMet('warmth', weather('clear', 15)), true)
    assert.equal(likesMet('warmth', weather('clear', 14.9)), false)
    assert.equal(likesMet('cold', weather('clear', 0)), true)
    assert.equal(likesMet('cold', weather('clear', 0.1)), false)
    assert.equal(likesMet('cold', weather('snow', -5)), true)
  })

  it('likesMet: an unknown preference is never met', () => {
    assert.equal(likesMet('sunshine', weather('clear', 20)), false)
  })

  it('rateFor: 3 per hour when the preference is met, 5 otherwise', () => {
    assert.equal(rateFor({ likes: 'warmth' }, weather('clear', 15)), 3)
    assert.equal(rateFor({ likes: 'warmth' }, weather('rain', 10)), 5)
  })

  it('advance: whole minutes add the rate, and updatedAt moves by those minutes only', () => {
    const next = advance({ hunger60: 3000, updatedAt: at(0), careMinutes: 0 }, at(90, 30), 3)
    assert.equal(next.hunger60, 3270)
    assert.deepEqual(next.updatedAt, at(90))
  })

  it('advance: less than a minute changes nothing', () => {
    const creature = { hunger60: 3000, updatedAt: at(0), careMinutes: 0 }
    const next = advance(creature, at(0, 59), 3)
    assert.equal(next.hunger60, 3000)
    assert.deepEqual(next.updatedAt, at(0))
  })

  it('advance: hunger stops at 100', () => {
    const next = advance({ hunger60: 5900, updatedAt: at(0), careMinutes: 0 }, at(60), 5)
    assert.equal(next.hunger60, 6000)
  })
})

describe('[05-30] strength and age', () => {
  it('counts the minutes that start below 70', () => {
    assert.equal(caredMinutes(3000, 600, 3), 400)
    assert.equal(caredMinutes(3000, 100, 3), 100)
    assert.equal(caredMinutes(4200, 100, 3), 0)
    assert.equal(caredMinutes(4199, 100, 5), 1)
  })

  it('advance adds the cared minutes and keeps them when hunger is high', () => {
    const first = advance({ hunger60: 3000, updatedAt: at(0), careMinutes: 0 }, at(600), 3)
    assert.equal(first.careMinutes, 400)
    const second = advance(first, at(1200), 3)
    assert.equal(second.careMinutes, 400)
  })

  it('strength is care hours rounded down, at most 100', () => {
    assert.equal(strengthOf(0), 0)
    assert.equal(strengthOf(119), 1)
    assert.equal(strengthOf(400), 6)
    assert.equal(strengthOf(60 * 500), 100)
    assert.equal(strengthOf(undefined), 0)
  })

  it('ageDays is whole days', () => {
    assert.equal(ageDaysOf(at(0), at(1439)), 0)
    assert.equal(ageDaysOf(at(0), at(1440)), 1)
  })
})
