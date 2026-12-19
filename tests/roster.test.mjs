import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addCatch, catchChance, nextSlot, startingParty } from '../src/roster.ts'

test('two starters are immediately switchable; empty slots are skipped in either direction', () => {
  const party = startingParty()
  assert.deepEqual(party, ['pyro', 'aqua', null, null])
  assert.equal(nextSlot(party, 0, 1), 1)
  assert.equal(nextSlot(party, 0, -1), 1)
  assert.equal(nextSlot([null, null, null, null], 0, 1), 0)
})

test('catches fill empty slots first, then replace the chosen monster', () => {
  const party = startingParty()
  assert.deepEqual(addCatch(party, 'volt', 0), { slot: 2, replaced: null })
  assert.deepEqual(addCatch(party, 'leaf', 1), { slot: 3, replaced: null })
  assert.deepEqual(addCatch(party, 'cryo', 1), { slot: 1, replaced: 'aqua' })
  assert.deepEqual(party, ['pyro', 'cryo', 'volt', 'leaf'])
  assert.equal(addCatch(party, 'aqua', 4), null)
  assert.equal(addCatch(startingParty(), 'aqua', 2), null)
})

test('a full party is unchanged until an occupied replacement slot is chosen', () => {
  const party = startingParty()
  assert.deepEqual(addCatch(party, 'volt'), { slot: 2, replaced: null })
  assert.deepEqual(addCatch(party, 'leaf'), { slot: 3, replaced: null })
  assert.equal(addCatch(party, 'cryo'), null)
  assert.equal(addCatch(party, 'cryo', 1.5), null)
  assert.deepEqual(party, ['pyro', 'aqua', 'volt', 'leaf'])
  assert.deepEqual(addCatch(party, 'cryo', 3), { slot: 3, replaced: 'leaf' })
  assert.deepEqual(party, ['pyro', 'aqua', 'volt', 'cryo'])
})

test('weakened living monsters are easier to capture; invalid or fainted targets are not catchable', () => {
  assert.ok(catchChance(12, 100) > catchChance(50, 100))
  assert.ok(catchChance(50, 100) > catchChance(100, 100))
  assert.equal(catchChance(140, 100), catchChance(100, 100))
  assert.equal(catchChance(0, 100), 0)
  assert.equal(catchChance(10, 0), 0)
  assert.equal(catchChance(NaN, 100), 0)
})
