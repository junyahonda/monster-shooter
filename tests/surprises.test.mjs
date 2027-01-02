import assert from 'node:assert/strict'
import { test } from 'node:test'
import { captureMonster, startingCollection } from '../src/roster.ts'
import { comboMultiplier, defeatScore, emptyCombo, isShinySpawn, recordDefeat, rollWildsparkBoon, shinyCatchChance, shinyCatchLevels, surpriseShotModifiers } from '../src/surprises.ts'

test('a defeat extends the combo for 5.5 seconds; a defeat at expiry starts over', () => {
  const first = recordDefeat(emptyCombo, 2)
  assert.deepEqual(first, { combo: { streak: 1, expiresAt: 7.5, overdriveUntil: 0 }, triggered: false })
  const second = recordDefeat(first.combo, 7.49)
  assert.equal(second.combo.streak, 2)
  assert.equal(recordDefeat(second.combo, second.combo.expiresAt).combo.streak, 1)
  assert.deepEqual([0, 1, 2, 5, 11, 20].map(comboMultiplier), [1, 1, 1.25, 2, 3.5, 3.5])
})

test('Overdrive triggers and refreshes at every fifth consecutive defeat', () => {
  let combo = emptyCombo
  for (let i = 1; i <= 15; i++) {
    const next = recordDefeat(combo, i)
    assert.equal(next.triggered, i % 5 === 0)
    combo = next.combo
    assert.equal(combo.overdriveUntil, i < 5 ? 0 : i - i % 5 + 6)
  }
  assert.deepEqual(surpriseShotModifiers(false, false), { interval: 1, damage: 1 })
  assert.deepEqual(surpriseShotModifiers(true, false), { interval: .72, damage: 1.25 })
  assert.deepEqual(surpriseShotModifiers(false, true), { interval: .68, damage: 1 })
  assert.deepEqual(surpriseShotModifiers(true, true), { interval: .72 * .68, damage: 1.25 })
})

test('only non-apex monsters can be shiny, with better capture odds and double score', () => {
  assert.equal(isShinySpawn(false, .119), true)
  assert.equal(isShinySpawn(false, .12), false)
  assert.equal(isShinySpawn(true, 0), false)
  assert.equal(shinyCatchChance(.6, false), .6)
  assert.equal(shinyCatchChance(.6, true), .75)
  assert.equal(shinyCatchChance(.9, true), .95)
  assert.equal(defeatScore(false, false, 2), 125)
  assert.equal(defeatScore(false, true, 2), 250)
  assert.equal(defeatScore(true, true, 2), 375)
  assert.equal(defeatScore(true, false, 2), 188)
})

test('new shiny catches start at level 2 and duplicate shiny catches add two levels', () => {
  const collection = startingCollection()
  assert.equal(captureMonster(collection, 'leaf', shinyCatchLevels(true)).level, 2)
  assert.equal(captureMonster(collection, 'leaf', shinyCatchLevels(true)).level, 4)
  assert.equal(captureMonster(collection, 'leaf', shinyCatchLevels(false)).level, 5)
  captureMonster(collection, 'gale')
  captureMonster(collection, 'terra')
  const sixth = captureMonster(collection, 'cryo', shinyCatchLevels(true))
  assert.equal(sixth.level, 2)
  assert.equal(collection.length, 6)
})

test('each quarter of the Wildspark roll range selects a distinct boon', () => {
  assert.deepEqual(rollWildsparkBoon(0), { kind: 'repair', amount: 25 })
  assert.deepEqual(rollWildsparkBoon(.25), { kind: 'surge', cooldown: 0 })
  assert.deepEqual(rollWildsparkBoon(.5), { kind: 'rapid', duration: 5 })
  assert.deepEqual(rollWildsparkBoon(.75), { kind: 'shockwave', radius: 16, damage: 30, push: 4 })
  assert.equal(rollWildsparkBoon(.999).kind, 'shockwave')
})
