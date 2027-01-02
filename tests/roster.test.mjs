import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  autoCatchChance,
  autoCycleSeconds,
  autoCycleSlot,
  captureMonster,
  levelDamageMultiplier,
  monsterPower,
  nextSlot,
  partySize,
  roster,
  startingCollection,
  startingParty,
  strongestParty,
} from '../src/roster.ts'

const member = (species, level = 1) => ({ species, level })

test('two starters are immediately switchable across 5 slots; empty slots are skipped in either direction', () => {
  const party = startingParty()
  assert.equal(party.length, partySize)
  assert.deepEqual(party, [member('pyro'), member('aqua'), null, null, null])
  assert.equal(nextSlot(party, 0, 1), 1)
  assert.equal(nextSlot(party, 0, -1), 1)
  assert.equal(nextSlot([null, null, null, null, null], 0, 1), 0)
})

test('unlimited collection keeps every captured species and auto-equips the strongest 5', () => {
  const collection = startingCollection()
  captureMonster(collection, 'volt')
  captureMonster(collection, 'leaf')
  captureMonster(collection, 'cryo')
  assert.equal(collection.length, 5)
  const sixth = captureMonster(collection, 'solar')
  assert.equal(collection.length, 6)
  assert.equal(sixth.inActiveParty, true)
  assert.equal(sixth.slot, 0)
  assert.equal(sixth.displaced?.species, 'aqua')
  assert.ok(collection.some(entry => entry.species === 'aqua'), 'displaced monster stays in collection')
  assert.equal(sixth.party.filter(Boolean).length, 5)
  assert.equal(sixth.party[0].species, 'solar')
})

test('a weaker new catch goes straight to reserve without displacing the strongest 5', () => {
  const collection = [
    member('solar'), member('aether'), member('void'), member('plasma'), member('magma'),
  ]
  const caught = captureMonster(collection, 'aqua')
  assert.equal(collection.length, 6)
  assert.equal(caught.inActiveParty, false)
  assert.equal(caught.slot, null)
  assert.equal(caught.displaced, null)
  assert.equal(caught.party.some(entry => entry?.species === 'aqua'), false)
})

test('leveling up a reserve monster promotes it into the strongest 5 once its power surpasses the 5th slot', () => {
  const collection = startingCollection()
  for (const species of ['volt', 'leaf', 'cryo', 'plasma']) captureMonster(collection, species)
  assert.equal(strongestParty(collection).some(entry => entry?.species === 'aqua'), false)
  const promoted = captureMonster(collection, 'aqua', 4)
  assert.equal(promoted.leveledUp, true)
  assert.equal(promoted.level, 5)
  assert.equal(promoted.promoted, true)
  assert.equal(promoted.inActiveParty, true)
  assert.ok(promoted.slot !== null)
  assert.ok(monsterPower(member('aqua', 5)) > monsterPower(member('pyro', 1)))
})

test('base damage stays intact at level one and scales by 20% per additional level', () => {
  assert.equal(levelDamageMultiplier(1), 1)
  assert.equal(levelDamageMultiplier(2), 1.2)
  assert.equal(levelDamageMultiplier(3), 1.4)
})

test('automatic catches get less likely at each higher rarity', () => {
  for (const species of ['pyro', 'aqua', 'volt', 'leaf', 'cryo', 'venom', 'steel', 'crystal', 'coral']) assert.equal(autoCatchChance(species), .6)
  for (const species of ['plasma', 'umbra', 'magma', 'storm', 'sand']) assert.equal(autoCatchChance(species), .35)
  for (const species of ['solar', 'aether', 'void', 'chrono']) assert.equal(autoCatchChance(species), .22)
})

test('each of the 20 roster species can be caught and retained', () => {
  const collection = []
  const species = Object.keys(roster)
  assert.equal(species.length, 20)
  for (const id of species) captureMonster(collection, id)
  assert.deepEqual(new Set(collection.map(entry => entry.species)), new Set(species))
})

test('automatic cycling waits for the timer, skips vacancies and wraps only with multiple links', () => {
  const party = [member('pyro'), null, member('solar'), null, null]
  assert.equal(autoCycleSlot(party, 0, autoCycleSeconds - .01), 0)
  assert.equal(autoCycleSlot(party, 0, autoCycleSeconds), 2)
  assert.equal(autoCycleSlot(party, 2, autoCycleSeconds), 0)
  assert.equal(autoCycleSlot([null, null, member('solar'), null, null], 2, autoCycleSeconds), 2)
  assert.equal(autoCycleSlot([null, null, null, null, null], 0, autoCycleSeconds), 0)
})
