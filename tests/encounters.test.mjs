import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { after, before, test } from 'node:test'
import { roster, startingParty } from '../src/roster.ts'

let server, elementalMultiplier, fireInterval, getEndlessZone, levels, suitIntegrity, wildAttacks, wildMaxHp, waves
before(async () => {
  server = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false, watch: null } })
  ;({ elementalMultiplier, fireInterval, getEndlessZone, levels, suitIntegrity, wildAttacks, wildMaxHp } =
    await server.ssrLoadModule('/src/encounters.ts'))
  waves = levels.flatMap(level => level.waves)
})
after(async () => server?.close())

test('elemental ammo rewards counters, resists mirrors, and leaves unrelated elements neutral', () => {
  assert.equal(elementalMultiplier('aqua', 'pyro'), 1.5)
  assert.equal(elementalMultiplier('pyro', 'aqua'), .7)
  assert.equal(elementalMultiplier('pyro', 'pyro'), .7)
  assert.equal(elementalMultiplier('pyro', 'volt'), 1)
})

test('a small opening squad ramps into multi-boss expedition encounters covering all species', () => {
  assert.deepEqual(levels.map(level => level.waves.map(wave => wave.members.length)), [
    [4, 5], [4, 5], [4, 5], [5, 5], [5, 5], [5, 6], [5, 5], [6, 6], [6, 5], [6, 5],
  ])
  assert.deepEqual(new Set(waves.flatMap(wave => wave.members)), new Set(Object.keys(roster)))
  const bossWaves = waves.filter(wave => wave.apex)
  assert.equal(bossWaves.length, 5)
  assert.equal(new Set(bossWaves.map(wave => wave.apex)).size, 5)
  for (const wave of bossWaves) {
    assert.equal(wave.members.filter(species => species === wave.apex).length, 1)
  }
  const final = waves.at(-1)
  assert.equal(final.apex, 'solar')
  assert.ok(startingParty().some(member => member && elementalMultiplier(member.species, final.apex, true) > 1))
})

test('Apex Solarion has a larger health pool and takes a smaller bonus from its water weakness', () => {
  assert.equal(wildMaxHp('legendary', levels.length, true), 420)
  assert.equal(wildMaxHp('legendary', levels.length, false), 168)
  assert.equal(elementalMultiplier('aqua', 'solar', true), 1.25)
  assert.equal(elementalMultiplier('aqua', 'solar'), 1.5)
})

test('Endless Apex health grows faster than regular monster health', () => {
  assert.ok(wildMaxHp('legendary', 42, true) > wildMaxHp('legendary', 42, false))
  assert.ok(wildMaxHp('legendary', 45, true) > wildMaxHp('legendary', 42, true))
})

test('zones have distinct palettes and formations, and ramp enemy pace and player upgrades', () => {
  assert.equal(levels.length, 10)
  assert.equal(new Set(levels.map(level => level.palette.theme)).size, levels.length)
  assert.ok(levels.every(level => level.waves.length === 2))
  assert.equal(new Set(levels.map(level => level.palette.sky)).size, levels.length)
  assert.equal(new Set(levels.map(level => level.formation)).size, 3)
  for (let i = 1; i < levels.length; i++) {
    assert.ok(levels[i].pace > levels[i - 1].pace)
    assert.ok(wildMaxHp('common', i + 1, false) > wildMaxHp('common', i, false))
    assert.ok(suitIntegrity(i + 1) > suitIntegrity(i))
    assert.ok(fireInterval(i + 1) < fireInterval(i))
  }
})

test('expedition maps expand and endless cycles the same distinct terrains and layouts with bounded growth', () => {
  assert.ok(levels[0].arenaLimit > 33)
  assert.equal(new Set(levels.map(zone => zone.terrain)).size, levels.length)
  assert.equal(new Set(levels.map(zone => zone.layout)).size, levels.length)
  for (let i = 0; i < levels.length; i++) {
    const zone = levels[i]
    if (i > 0) assert.ok(zone.arenaLimit > levels[i - 1].arenaLimit)
    for (const stage of [i + 1, i + 1 + levels.length]) {
      const endless = getEndlessZone(stage)
      assert.equal(endless.terrain, zone.terrain)
      assert.equal(endless.layout, zone.layout)
    }
  }
  assert.ok(getEndlessZone(1).arenaLimit > 33)
  assert.ok(getEndlessZone(10).arenaLimit > getEndlessZone(1).arenaLimit)
  assert.equal(getEndlessZone(1_000).arenaLimit, getEndlessZone(10_000).arenaLimit)
  assert.equal(getEndlessZone(0).arenaLimit, getEndlessZone(1).arenaLimit)
})

test('every wild attack has a windup and recovery, with different melee ranges and ranged speeds', () => {
  assert.deepEqual(Object.keys(wildAttacks).sort(), Object.keys(roster).sort())
  for (const attack of Object.values(wildAttacks)) {
    assert.ok(attack.windup >= .7 && attack.recovery > attack.windup)
  }
  assert.ok(wildAttacks.leaf.range > wildAttacks.pyro.range)
  assert.ok(wildAttacks.volt.speed > wildAttacks.cryo.speed)
})

test('endless cycles the arena themes, grows waves and rarity, and picks exactly one periodic apex', () => {
  const opening = getEndlessZone(1)
  const later = getEndlessZone(levels.length + 1)
  assert.ok(opening.waves.every(wave => wave.members.length === 4))
  assert.deepEqual(Array.from({ length: levels.length }, (_, i) => getEndlessZone(i + 1).palette), levels.map(level => level.palette))
  assert.equal(later.palette, opening.palette)
  assert.ok(later.pace > opening.pace)
  assert.ok(later.waves[0].members.length > opening.waves[0].members.length)
  assert.ok(opening.waves.flatMap(wave => wave.members).every(id => roster[id].rarity === 'common'))
  assert.ok(later.waves.flatMap(wave => wave.members).some(id => roster[id].rarity === 'rare'))
  assert.ok(later.waves.flatMap(wave => wave.members).some(id => roster[id].rarity === 'legendary'))
  for (let level = 1; level <= 24; level++) {
    const zone = getEndlessZone(level)
    assert.deepEqual(getEndlessZone(level), zone)
    assert.equal(zone.waves.filter(wave => wave.apex).length, level % 3 === 0 ? 1 : 0)
    const final = zone.waves.at(-1)
    assert.equal(final.members.filter(id => id === final.apex).length, level % 3 === 0 ? 1 : 0)
  }
  assert.notEqual(getEndlessZone(3).waves.at(-1).apex, getEndlessZone(6).waves.at(-1).apex)
  assert.equal(getEndlessZone(18).waves.at(-1).apex, 'chrono')
})

test('endless falls back to the first arena for invalid levels and bounds late-stage waves and firing intervals', () => {
  for (const level of [0, -1, 1.5, NaN, Infinity]) assert.deepEqual(getEndlessZone(level), getEndlessZone(1))
  const late = getEndlessZone(10_000)
  assert.ok(late.waves.every(wave => wave.members.length === 9))
  assert.equal(late.pace, getEndlessZone(20_000).pace)
  assert.equal(fireInterval(1), 1)
  assert.equal(fireInterval(10), .64)
  assert.equal(fireInterval(10_000), .45)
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
