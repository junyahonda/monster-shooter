import assert from 'node:assert/strict'
import test from 'node:test'
import { elementalMultiplier, waves, wildAttacks, wildMaxHp } from '../src/encounters.ts'
import { roster, startingParty } from '../src/roster.ts'

test('elemental ammo rewards counters, resists mirrors, and leaves unrelated elements neutral', () => {
  assert.equal(elementalMultiplier('aqua', 'pyro'), 1.5)
  assert.equal(elementalMultiplier('pyro', 'aqua'), .7)
  assert.equal(elementalMultiplier('pyro', 'pyro'), .7)
  assert.equal(elementalMultiplier('pyro', 'volt'), 1)
})

test('a small opening squad ramps into a mixed final encounter with one counterable apex', () => {
  assert.deepEqual(waves.map(wave => wave.members.length), [3, 4, 5, 3])
  assert.deepEqual(new Set(waves.flatMap(wave => wave.members)), new Set(Object.keys(roster)))
  const final = waves.at(-1)
  assert.ok(waves.slice(0, -1).every(wave => !wave.apex))
  assert.equal(final.members.filter(species => species === final.apex).length, 1)
  assert.ok(startingParty().some(member => member && elementalMultiplier(member.species, final.apex) > 1))
})

test('every wild attack has a windup and recovery, with different melee ranges and ranged speeds', () => {
  for (const attack of Object.values(wildAttacks)) {
    assert.ok(attack.windup >= .7 && attack.recovery > attack.windup)
  }
  assert.ok(wildAttacks.leaf.range > wildAttacks.pyro.range)
  assert.ok(wildAttacks.volt.speed > wildAttacks.cryo.speed)
})

test('rare and legendary monsters have stronger player ammo and ranged attacks, and appear before the apex', () => {
  const strongestCommon = Math.max(...Object.values(roster).filter(def => def.rarity === 'common').map(def => def.damage))
  assert.equal(roster.plasma.rarity, 'rare')
  assert.equal(roster.solar.rarity, 'legendary')
  assert.ok(roster.plasma.damage > strongestCommon && roster.solar.damage > roster.plasma.damage)
  assert.ok(wildAttacks.plasma.damage > wildAttacks.cryo.damage && wildAttacks.solar.damage > wildAttacks.plasma.damage)
  assert.ok(wildMaxHp(roster.plasma.rarity, 3, false) > wildMaxHp(roster.cryo.rarity, 3, false))
  assert.ok(wildMaxHp(roster.solar.rarity, 3, false) > wildMaxHp(roster.plasma.rarity, 3, false))
  assert.ok(wildMaxHp(roster.solar.rarity, 4, true) > wildMaxHp(roster.solar.rarity, 4, false))
  for (const species of ['plasma', 'solar']) {
    assert.ok(waves.slice(0, -1).some(wave => wave.members.includes(species)))
  }
  assert.equal(elementalMultiplier('volt', 'plasma'), 1.5)
  assert.equal(elementalMultiplier('plasma', 'volt'), .7)
  assert.equal(elementalMultiplier('solar', 'plasma'), 1.5)
})
