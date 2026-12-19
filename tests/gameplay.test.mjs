import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { Group, PerspectiveCamera, Scene, Vector3 } from 'three'
import { createServer } from 'vite'
import { addCatch, startingParty } from '../src/roster.ts'

let server, Game
before(async () => {
  server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null } })
  Game = (await server.ssrLoadModule('/src/game.ts')).Game
})
after(async () => server?.close())

function gameWith(...monsters) {
  const game = Object.assign(Object.create(Game.prototype), {
    party: startingParty(), active: 0, running: true, pendingCatches: [], monsters, shots: [],
    time: 0, wave: 1, inWave: 0, score: 0, caught: 0, hp: 100, firing: false,
    cooldowns: [0, 0, 0, 0], keys: new Set(), sound() {}, burst() {}, message() {}, tintGun() {}, removeWild() {},
  })
  return game
}

function wild(species, hp) { return { species, hp, x: 0, z: 0, group: new Group() } }

test('a Novaray volley hits at its usual range, but strafing dodges it', () => {
  function engage(strafe) {
    const target = Object.assign(wild('plasma', 94), { aggro: true, attack: 0, windup: 0, phase: 0, aim: new Vector3() })
    const game = gameWith(target)
    game.camera = new PerspectiveCamera()
    game.camera.position.set(9, 2.04, 0)
    game.vec = new Vector3()
    game.scene = new Scene()
    game.shotMaterials = new Map()
    game.nextWindup = 0
    game.feedback = () => {}
    game.updateWildAttack(target, 9, 0, 9, .05)
    game.updateWildAttack(target, 9, 0, 9, target.windup)
    assert.equal(game.shots.length, 2)
    for (let frame = 0; frame < 20; frame++) {
      if (strafe) game.camera.position.z += 6.4 * .05
      game.updateShots(.05)
    }
    return game.hp
  }
  assert.ok(engage(false) < 100, 'at least one bolt hits a stationary player nine units away')
  assert.equal(engage(true), 100)
})

test('only a defeat rolls once for capture, and a duplicate levels the linked monster', t => {
  const target = wild('pyro', 20)
  const game = gameWith(target)
  const roll = t.mock.method(Math, 'random', () => .59)
  game.damage(target, 10)
  assert.equal(roll.mock.callCount(), 0)
  game.damage(target, 10)
  game.damage(target, 10)
  assert.equal(roll.mock.callCount(), 1)
  assert.equal(game.party[0].level, 2)
  assert.equal(game.pendingCatch, null)
  assert.equal(game.caught, 1)
  assert.match(game.catchNotice.text, /leveled up to Lv\.2/)
  assert.equal(game.inWave, 1)
})

test('a failed roll still clears the monster and awards defeat points', t => {
  t.mock.method(Math, 'random', () => .35)
  const target = wild('plasma', 20)
  const game = gameWith(target)
  game.damage(target, 20)
  assert.equal(game.caught, 0)
  assert.equal(game.score, 100)
  assert.equal(game.inWave, 1)
  assert.equal(game.monsters.length, 0)
  assert.match(game.catchNotice.text, /escaped capture/)
})

test('a new catch with a full party waits for a valid replacement or release', t => {
  t.mock.method(Math, 'random', () => .1)
  const first = wild('plasma', 20), second = wild('solar', 20)
  const game = gameWith(first, second)
  addCatch(game.party, 'leaf')
  addCatch(game.party, 'cryo')
  game.damage(first, 20)
  game.damage(second, 20)
  assert.equal(game.playing, false)
  assert.equal(game.pendingCatch, 'plasma')
  assert.equal(game.resolveCatch(9), undefined)
  assert.equal(game.pendingCatch, 'plasma')
  assert.equal(game.resolveCatch(3), true)
  assert.deepEqual(game.party[3], { species: 'plasma', level: 1 })
  assert.equal(game.pendingCatch, 'solar')
  assert.equal(game.resolveCatch(), true)
  assert.equal(game.playing, true)
  assert.equal(game.party.some(member => member.species === 'solar'), false)
})

test('the firing slot level scales both launched ammo and ability damage', t => {
  const target = wild('leaf', 64)
  const game = gameWith(target)
  game.camera = new PerspectiveCamera()
  game.vec = new Vector3()
  game.gun = { muzzle: new Group() }
  game.flash = { material: { color: { set() {} } } }
  game.yaw = game.pitch = game.nextFire = 0
  const projectile = t.mock.method(game, 'projectile', () => {})
  const damage = t.mock.method(game, 'damage', () => {})
  addCatch(game.party, 'pyro')
  game.fire()
  game.ability()
  assert.equal(projectile.mock.calls[0].arguments[7], 13 * 1.2)
  assert.equal(damage.mock.calls[0].arguments[1], 35 * 1.2)
  assert.equal(target.burnDamage, 5.5 * 1.2)
})

test('a Pyrokit round and Flame Nova cannot shorten or weaken an active Solar Flare', () => {
  const target = wild('leaf', 100)
  const game = gameWith(target)
  game.camera = new PerspectiveCamera()
  game.vec = new Vector3()
  game.damage = () => {}
  addCatch(game.party, 'solar')
  game.slot(2)
  game.ability()
  assert.deepEqual([target.burn, target.burnDamage], [4, 9])

  const mesh = new Group()
  mesh.position.set(-1, 1.02, 0)
  game.shots.push({ mesh, kind: 'ammo', species: 'pyro', velocity: new Vector3(36, 0, 0),
    levelMultiplier: 1, damage: 13, hit: new Set(), life: 1 })
  game.updateShots(.05)
  assert.equal(game.shots.length, 0)
  assert.deepEqual([target.burn, target.burnDamage], [4, 9])

  game.slot(0)
  game.ability()
  assert.deepEqual([target.burn, target.burnDamage], [4, 9])
  target.burn = 0
  game.cooldowns[0] = 0
  game.ability()
  assert.deepEqual([target.burn, target.burnDamage], [3, 5.5])
})
