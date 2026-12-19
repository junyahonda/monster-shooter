import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addCatch, autoCatchChance, autoCycleSeconds, autoCycleSlot, levelDamageMultiplier, nextSlot, startingParty } from '../src/roster.ts'

const member = (species, level = 1) => ({ species, level })
const joined = (slot, replaced = null) => ({ slot, replaced, level: 1, leveledUp: false })

test('two starters are immediately switchable; empty slots are skipped in either direction', () => {
  const party = startingParty()
  assert.deepEqual(party, [member('pyro'), member('aqua'), null, null])
  assert.equal(nextSlot(party, 0, 1), 1)
  assert.equal(nextSlot(party, 0, -1), 1)
  assert.equal(nextSlot([null, null, null, null], 0, 1), 0)
})

test('catches fill empty slots first, then replace the chosen monster', () => {
  const party = startingParty()
  assert.deepEqual(addCatch(party, 'volt', 0), joined(2))
  assert.deepEqual(addCatch(party, 'leaf', 1), joined(3))
  assert.deepEqual(addCatch(party, 'cryo', 1), joined(1, member('aqua')))
  assert.deepEqual(party, ['pyro', 'cryo', 'volt', 'leaf'].map(species => member(species)))
  assert.equal(addCatch(party, 'aqua', 4), null)
  assert.equal(addCatch(startingParty(), 'volt', 2), null)
})

test('a full party is unchanged until an occupied replacement slot is chosen', () => {
  const party = startingParty()
  assert.deepEqual(addCatch(party, 'volt'), joined(2))
  assert.deepEqual(addCatch(party, 'leaf'), joined(3))
  assert.equal(addCatch(party, 'cryo'), null)
  assert.equal(addCatch(party, 'cryo', 1.5), null)
  assert.deepEqual(party, ['pyro', 'aqua', 'volt', 'leaf'].map(species => member(species)))
  assert.deepEqual(addCatch(party, 'cryo', 3), joined(3, member('leaf')))
  assert.deepEqual(party, ['pyro', 'aqua', 'volt', 'cryo'].map(species => member(species)))
})

test('a duplicate levels up the same slot with or without vacancies', () => {
  const party = startingParty()
  assert.deepEqual(addCatch(party, 'pyro'), { slot: 0, replaced: null, level: 2, leveledUp: true })
  assert.deepEqual(party, [member('pyro', 2), member('aqua'), null, null])
  addCatch(party, 'plasma')
  addCatch(party, 'solar')
  assert.deepEqual(addCatch(party, 'pyro'), { slot: 0, replaced: null, level: 3, leveledUp: true })
  assert.deepEqual(party, [member('pyro', 3), member('aqua'), member('plasma'), member('solar')])
  assert.equal(startingParty()[0].level, 1)
})

test('base damage stays intact at level one and scales by 20% per additional level', () => {
  assert.equal(levelDamageMultiplier(1), 1)
  assert.equal(levelDamageMultiplier(2), 1.2)
  assert.equal(levelDamageMultiplier(3), 1.4)
})

test('automatic catches get less likely at each higher rarity', () => {
  for (const species of ['pyro', 'aqua', 'volt', 'leaf', 'cryo']) assert.equal(autoCatchChance(species), .6)
  assert.equal(autoCatchChance('plasma'), .35)
  assert.equal(autoCatchChance('solar'), .22)
})

test('automatic cycling waits for the timer, skips vacancies and wraps only with multiple links', () => {
  const party = [member('pyro'), null, member('solar'), null]
  assert.equal(autoCycleSlot(party, 0, autoCycleSeconds - .01), 0)
  assert.equal(autoCycleSlot(party, 0, autoCycleSeconds), 2)
  assert.equal(autoCycleSlot(party, 2, autoCycleSeconds), 0)
  assert.equal(autoCycleSlot([null, null, member('solar'), null], 2, autoCycleSeconds), 2)
  assert.equal(autoCycleSlot([null, null, null, null], 0, autoCycleSeconds), 0)
})
