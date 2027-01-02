import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { Group, Matrix4, PerspectiveCamera, Scene, Vector3 } from 'three'
import { createServer } from 'vite'
import { buildWalls, resolveCircleWalls, terrainHeight } from '../src/maps.ts'
import { captureMonster, startingCollection, strongestParty } from '../src/roster.ts'

let server, Game, makeArena, getEndlessZone, levels, loadProgress, recordProgress
before(async () => {
  server = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false, watch: null } })
  Game = (await server.ssrLoadModule('/src/game.ts')).Game
  ;({ makeArena } = await server.ssrLoadModule('/src/art.ts'))
  ;({ getEndlessZone, levels } = await server.ssrLoadModule('/src/encounters.ts'))
  ;({ loadProgress, recordProgress } = await server.ssrLoadModule('/src/progress.ts'))
})
after(async () => server?.close())

test('frame scheduling stops while paused, hidden or between levels', t => {
  const document = { hidden: false }
  const request = t.mock.fn(() => 42)
  const cancel = t.mock.fn()
  const globals = { document, requestAnimationFrame: request, cancelAnimationFrame: cancel }
  const original = Object.fromEntries(Object.keys(globals).map(key => [key, globalThis[key]]))
  Object.assign(globalThis, globals)
  t.after(() => {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete globalThis[key]
      else globalThis[key] = value
    }
  })
  const render = t.mock.fn()
  const game = Object.assign(Object.create(Game.prototype), { render, wallsKey: 'courtyard:42', frameCallback() {} })
  game.resume()
  game.resume()
  assert.equal(request.mock.callCount(), 1)
  game.pause()
  assert.deepEqual(cancel.mock.calls[0].arguments, [42])
  assert.equal(render.mock.callCount(), 1)
  document.hidden = true
  game.resume()
  assert.equal(request.mock.callCount(), 1)
  document.hidden = false
  game.levelComplete = true
  game.resume()
  assert.equal(request.mock.callCount(), 1)
  game.levelComplete = false
  game.resume()
  assert.equal(request.mock.callCount(), 2)
})

test('an Expedition zone cleared between frames reaches the HUD without simulating another tick', t => {
  const previousDocument = globalThis.document
  globalThis.document = { hidden: false }
  t.after(() => {
    if (previousDocument === undefined) delete globalThis.document
    else globalThis.document = previousDocument
  })
  const game = gameWith()
  game.mode = 'expedition'
  game.wave = game.zone.waves.length
  game.arena = { update() {} }
  game.updateHud = t.mock.fn()
  game.updateWild = t.mock.fn()
  game.render = t.mock.fn()
  game.move = t.mock.fn()
  game.frameId = 42
  game.last = 1000
  game.settleEncounter()
  assert.equal(game.levelComplete, true)
  assert.equal(game.running, true)

  game.frame(1016)
  assert.equal(game.updateHud.mock.callCount(), 1)
  assert.equal(game.render.mock.callCount(), 1)
  assert.equal(game.move.mock.callCount(), 0)
  assert.equal(game.time, 0)
  assert.equal(game.frameId, undefined)
})

test('arena batches cover and decorations, skips unchanged terrain and disposes resized cover batches', t => {
  const scene = new Scene()
  const arena = makeArena(scene)
  const first = levels[0]
  const walls = buildWalls(first.layout, first.arenaLimit)
  arena.setZone(first.palette, first.terrain, walls, first.arenaLimit)
  const ground = scene.children.find(child => child.geometry?.attributes.color)
  const { position, color } = ground.geometry.attributes
  const versions = [position.version, color.version]
  const batches = []
  scene.traverse(node => { if (node.isInstancedMesh) batches.push(node) })
  const cover = batches.filter(node => node.count === walls.length && node.geometry.type === 'BoxGeometry')
  assert.equal(cover.length, 2)
  assert.ok(cover.every(node => node.castShadow && node.receiveShadow))
  assert.ok(batches.some(node => node.count === 1380 && !node.castShadow && !node.receiveShadow))
  const matrix = new Matrix4()
  cover[0].getMatrixAt(0, matrix)
  assert.equal(matrix.elements[12], walls[0].x)
  const coverVersion = cover[0].instanceMatrix.version

  arena.setZone(first.palette, first.terrain, walls, first.arenaLimit)
  assert.deepEqual([position.version, color.version], versions)
  assert.equal(cover[0].instanceMatrix.version, coverVersion)
  arena.setZone({ ...first.palette, ground: '#123456' }, first.terrain, walls, first.arenaLimit)
  assert.deepEqual([position.version, color.version], [versions[0], versions[1] + 1])

  const dispose = t.mock.fn()
  for (const batch of cover) batch.addEventListener('dispose', dispose)
  const next = levels[1]
  arena.setZone(next.palette, next.terrain, [], next.arenaLimit)
  assert.equal(dispose.mock.callCount(), 2)
  assert.ok(position.version > versions[0])
  assert.ok(cover.every(node => !node.parent))

  const sun = scene.children.find(node => node.isDirectionalLight && node.castShadow)
  arena.setShadows(false)
  assert.equal(sun.castShadow, false)
  arena.setShadows(true)
  assert.equal(sun.castShadow, true)
})

function gameWith(...monsters) {
  const collection = startingCollection()
  const game = Object.assign(Object.create(Game.prototype), {
    collection, party: strongestParty(collection), gunType: 'pulse', active: 0, running: true, monsters, shots: [],
    time: 0, level: 1, levelComplete: false, result: null, wave: 1, inWave: 0, score: 0, caught: 0, hp: 100, firing: false, walls: [],
    dashStarted: -Infinity,
    cooldowns: [0, 0, 0, 0, 0], keys: new Set(), sound() {}, burst() {}, message() {}, tintGun() {}, removeWild() {},
  })
  return game
}

function addSpecies(game, species, levels = 1) {
  const result = captureMonster(game.collection, species, levels)
  game.party = result.party
  return result
}

function wild(species, hp) { return { species, hp, x: 0, z: 0, group: new Group(), slow: 0, root: 0, burn: 0, shock: 0, venom: 0 } }

test('dash uses swept movement, blocks damage briefly, and respects its cooldown', t => {
  const game = gameWith()
  game.camera = new PerspectiveCamera()
  game.yaw = game.pitch = game.lift = game.jumpSpeed = game.walkBob = 0
  game.feedback = t.mock.fn()
  game.sound = t.mock.fn()
  game.walls = [{ x: 0, z: -3, w: 8, d: 1, h: 4 }]
  game.dash()
  game.time = .2
  game.hurt(10)
  assert.equal(game.hp, 100)
  for (const time of [.05, .1, .15, .2, .25]) {
    game.time = time
    game.move(.05)
  }
  assert.ok(game.camera.position.z > -1.9 && game.camera.position.z < -1.89)
  assert.ok(game.camera.fov > 63)
  game.hurt(10)
  assert.equal(game.hp, 90)
  game.dash()
  assert.equal(game.sound.mock.callCount(), 1)
  game.time = 2.2
  game.move(.05)
  assert.equal(game.camera.fov, 63)
  game.dash()
  assert.equal(game.sound.mock.callCount(), 2)
})

test('the radar reports full maze bounds, player orientation, and dynamic markers', () => {
  const game = gameWith()
  game.level = 5
  game.camera = new PerspectiveCamera()
  game.camera.position.set(1, 2, 3)
  game.yaw = .5
  assert.deepEqual(game.radarSnapshot(), {
    limit: game.zone.arenaLimit, walls: [], player: { x: 1, z: 3, yaw: .5 }, monsters: [], spark: null,
  })
  game.walls = buildWalls(game.zone.layout, game.zone.arenaLimit)
  assert.ok(game.walls.length)
  game.monsters = [
    { x: 2, z: -3, shiny: false, apex: false },
    { x: 4, z: -3, shiny: true, apex: false },
    { x: 6, z: -3, shiny: false, apex: true },
  ]
  game.spark = new Group()
  game.spark.position.set(7, 1, -8)
  const snapshot = game.radarSnapshot()
  assert.equal(snapshot.walls, game.walls)
  assert.deepEqual(snapshot.monsters, game.monsters)
  assert.deepEqual(snapshot.spark, { x: 7, z: -8 })
})

test('a direct shot against the upper region deals 1.5 times the corresponding body hit', t => {
  const target = Object.assign(wild('leaf', 100), { z: -3 })
  const game = gameWith(target)
  game.vec = new Vector3()
  game.damage = t.mock.fn()
  for (const height of [1.02, 1.45]) {
    const mesh = new Group()
    mesh.position.y = height
    game.shots.push({ mesh, kind: 'ammo', species: 'pyro', hit: new Set(), velocity: new Vector3(0, 0, -80),
      life: 1, damage: 10, levelMultiplier: 1 })
    game.updateShots(.05)
  }
  const [body, head] = game.damage.mock.calls.map(call => call.arguments)
  assert.equal(body[3], false)
  assert.equal(head[3], true)
  assert.equal(head[1], body[1] * 1.5)
})

test('Vaporize consumes a prior burn, damages and pushes exposed targets, and skips targets behind walls', t => {
  const primary = Object.assign(wild('leaf', 100), { z: -4, burn: 1 })
  const exposed = Object.assign(wild('leaf', 100), { x: -2, z: -4 })
  const covered = Object.assign(wild('leaf', 100), { x: 3, z: -4 })
  const game = gameWith(primary, exposed, covered)
  game.vec = new Vector3()
  game.damage = t.mock.fn()
  game.sound = t.mock.fn()
  game.walls = [{ x: 1.8, z: -4, w: 1, d: 2, h: 4 }]
  const fire = () => {
    const mesh = new Group()
    mesh.position.y = 1.02
    game.shots.push({ mesh, kind: 'ammo', species: 'aqua', hit: new Set(), velocity: new Vector3(0, 0, -90),
      life: 1, damage: 10, levelMultiplier: 1 })
    game.updateShots(.05)
  }
  fire()
  assert.deepEqual(game.damage.mock.calls.map(call => call.arguments[0]), [primary, primary, exposed])
  assert.equal(primary.burn, 0)
  assert.ok(exposed.x < -2)
  assert.equal(covered.x, 3)
  assert.match(game.reactionNotice.text, /VAPORIZE/)
  assert.equal(game.sound.mock.callCount(), 1)
  fire()
  assert.equal(game.sound.mock.callCount(), 1)
})

test('a fifth defeat boosts score and arms Overdrive for the next shot', t => {
  t.mock.method(Math, 'random', () => 1)
  const targets = Array.from({ length: 6 }, () => wild('pyro', 1))
  const game = gameWith(...targets)
  game.sound = t.mock.fn()
  for (const target of targets.slice(0, 5)) {
    game.damage(target, 1)
    game.time++
  }
  assert.equal(game.score, 750)
  assert.equal(game.streak, 5)
  assert.equal(game.overdrive, true)
  assert.ok(game.sound.mock.calls.some(call => call.arguments[0] === 'overdrive'))
  game.camera = new PerspectiveCamera()
  game.vec = new Vector3()
  game.gun = { muzzle: new Group() }
  game.flash = { material: { color: { set() {} } } }
  game.yaw = game.pitch = game.nextFire = 0
  game.projectile = t.mock.fn()
  game.fire()
  assert.equal(game.nextFire, 5 + .19 * .72)
  assert.equal(game.projectile.mock.calls[0].arguments[7], 13 * 1.25)
  game.time = 10
  assert.equal(game.streak, 0)
  assert.equal(game.overdrive, false)
})

test('a shiny can be caught at higher odds and joins the strongest 5 without dropping any monster', t => {
  t.mock.method(Math, 'random', () => .4)
  const target = Object.assign(wild('plasma', 20), { shiny: true })
  const game = gameWith(target)
  addSpecies(game, 'leaf')
  addSpecies(game, 'cryo')
  addSpecies(game, 'volt')
  game.damage(target, 20)
  assert.equal(game.caught, 1)
  assert.equal(game.score, 300)
  assert.equal(game.collection.length, 6)
  assert.equal(game.reserveCount, 1)
  assert.deepEqual(game.party[0], { species: 'plasma', level: 2 })
  assert.match(game.catchNotice.text, /★ Shiny Novaray Lv\.2/)
})

test('Wildspark spawns once on schedule and is collected by walking, clamping repair', t => {
  t.mock.method(Math, 'random', () => .1)
  const game = gameWith()
  game.camera = new PerspectiveCamera()
  game.scene = new Scene()
  game.vec = new Vector3()
  game.spawn = t.mock.fn()
  game.yaw = 0
  game.hp = 90
  game.spawnWave()
  game.time = 2.49
  game.updateSpark()
  assert.equal(game.spark, undefined)
  game.time = 2.5
  game.updateSpark()
  const orb = game.spark
  game.camera.position.copy(orb.position)
  game.camera.position.y += .64
  game.updateSpark()
  assert.equal(game.hp, 100)
  assert.equal(orb.parent, null)
  game.time = 6
  game.updateSpark()
  assert.equal(game.spark, undefined)
})

test('only ammo can shoot a Wildspark, and a piercing shot continues after pickup', t => {
  t.mock.method(Math, 'random', () => .5)
  const game = gameWith()
  game.camera = new PerspectiveCamera()
  game.camera.position.z = 8
  game.scene = new Scene()
  game.vec = new Vector3()
  game.spark = new Group()
  game.spark.position.y = 2
  game.scene.add(game.spark)
  const shot = kind => {
    const mesh = new Group()
    mesh.position.set(0, 2, 2)
    return { kind, species: kind === 'ammo' ? 'cryo' : undefined, mesh, life: 1, velocity: new Vector3(0, 0, -80), hit: new Set() }
  }
  game.shots = [shot('enemy')]
  game.updateShots(.05)
  assert.ok(game.spark)
  const pickupShot = shot('ammo')
  game.shots = [pickupShot]
  game.updateShots(.05)
  assert.equal(game.spark, undefined)
  assert.equal(game.rapidUntil, 5)
  assert.ok(game.shots.includes(pickupShot))
})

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

test('Apex Solarion keeps its telegraph and recovers faster than regular Solarion', t => {
  const target = Object.assign(wild('solar', 420), { apex: true, aggro: true, attack: 0, windup: 0, phase: 0, aim: new Vector3() })
  const game = gameWith(target)
  game.camera = new PerspectiveCamera()
  game.camera.position.set(9, 2.04, 0)
  game.nextWindup = 0
  game.projectile = t.mock.fn()
  game.updateWildAttack(target, 9, 0, 9, .05)
  assert.equal(target.windup, 1.3)
  assert.equal(game.projectile.mock.callCount(), 0)
  game.updateWildAttack(target, 9, 0, 9, target.windup)
  assert.equal(game.projectile.mock.callCount(), 3)
  assert.equal(target.attack, 1.9)

  target.apex = false
  target.windup = 1.12
  game.updateWildAttack(target, 9, 0, 9, target.windup)
  assert.equal(target.attack, 2.7)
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

test('catching beyond 5 species never pauses or releases, auto-equipping the strongest 5 and keeping reserves', t => {
  t.mock.method(Math, 'random', () => .1)
  const first = wild('plasma', 20), second = wild('solar', 20), third = wild('gale', 20)
  const game = gameWith(first, second, third)
  addSpecies(game, 'leaf')
  addSpecies(game, 'cryo')
  addSpecies(game, 'volt')
  game.damage(first, 20)
  game.damage(second, 20)
  game.damage(third, 20)
  assert.equal(game.playing, true)
  assert.equal(game.collection.length, 8)
  assert.equal(game.reserveCount, 3)
  assert.equal(game.party[0].species, 'solar')
  assert.equal(game.party[1].species, 'plasma')
  assert.ok(game.collection.some(member => member.species === 'aqua'))
  assert.ok(game.collection.some(member => member.species === 'gale'))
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
  addSpecies(game, 'pyro')
  game.fire()
  game.ability()
  assert.equal(projectile.mock.calls[0].arguments[7], 13 * 1.2)
  assert.equal(damage.mock.calls[0].arguments[1], 35 * 1.2)
  assert.equal(target.burnDamage, 5.5 * 1.2)
})

function stubBreatherFrame(t, game) {
  const previousDocument = globalThis.document
  globalThis.document = { hidden: false }
  t.after(() => {
    if (previousDocument === undefined) delete globalThis.document
    else globalThis.document = previousDocument
  })
  Object.assign(game, {
    arena: { update() {}, setZone: t.mock.fn() }, bursts: [], damageNumbers: [],
    last: 1000, lastSwitch: 0, move() {}, updateSpark() {}, fire() {}, updateShots() {},
    updateWild() {}, updateHud: t.mock.fn(), render() {}, requestFrame() {}, spawnWave: t.mock.fn(),
  })
}

test('both modes wait eight seconds after the last monster before spawning the next wave', t => {
  const game = gameWith()
  stubBreatherFrame(t, game)
  t.mock.method(Math, 'random', () => .99)
  for (const mode of ['expedition', 'endless']) {
    const first = wild('leaf', 20), last = wild('pyro', 20)
    Object.assign(game, { mode, monsters: [first, last], wave: 1, inWave: 0, time: 10, last: 1000, hp: 70 })
    game.spawnWave.mock.resetCalls()
    game.damage(first, 20)
    assert.equal(game.breakSeconds, 0)
    assert.equal(game.spawnWave.mock.callCount(), 0)
    game.damage(last, 20)
    assert.equal(game.monsters.length, 0)
    assert.equal(game.inWave, 2)
    assert.equal(game.hp, 92)
    assert.equal(game.breakSeconds, 8)

    game.time = 17.96875
    game.frame(1016)
    assert.equal(game.breakSeconds, 1)
    assert.equal(game.wave, 1)
    assert.equal(game.spawnWave.mock.callCount(), 0)
    game.frame(1032)
    assert.equal(game.breakSeconds, 0)
    assert.equal(game.wave, 2)
    assert.equal(game.inWave, 0)
    assert.equal(game.spawnWave.mock.callCount(), 1)
  }
})

test('a wave-ending Overdrive and combo keep their remaining time until the next wave spawns', t => {
  t.mock.method(Math, 'random', () => .99)
  const monsters = levels[3].waves[0].members.map(species => wild(species, 20))
  const game = gameWith(...monsters)
  game.level = 4
  stubBreatherFrame(t, game)
  assert.equal(game.overdrive, false)
  assert.equal(game.streak, 0)

  for (const monster of monsters) game.damage(monster, 20)
  assert.equal(game.breakSeconds, 8)
  assert.equal(game.overdrive, true)
  assert.equal(game.streak, 5)
  assert.equal(game.scoreMultiplier, 2)

  for (let now = 1031.25; now < 9000; now += 31.25) game.frame(now)
  assert.equal(game.spawnWave.mock.callCount(), 0)
  assert.equal(game.streakProgress, 1)
  game.frame(9000)
  assert.equal(game.breakSeconds, 0)
  assert.equal(game.spawnWave.mock.callCount(), 1)
  assert.equal(game.overdrive, true)
  assert.equal(game.streak, 5)
  assert.equal(game.scoreMultiplier, 2)
  assert.equal(game.streakProgress, 1)

  for (let now = 9031.25; now <= 14_500; now += 31.25) game.frame(now)
  assert.equal(game.streak, 0)
  assert.equal(game.overdrive, true)
  for (let now = 14_531.25; now <= 15_000; now += 31.25) game.frame(now)
  assert.equal(game.overdrive, false)
  assert.equal(game.streakProgress, 0)
})

test('clearing a zone immediately settles and advances with the same collection and score', t => {
  t.mock.method(Math, 'random', () => 0)
  const target = wild('volt', 20)
  const game = gameWith(target)
  game.wave = levels[0].waves.length
  game.hp = 64
  addSpecies(game, 'leaf')
  addSpecies(game, 'cryo')
  game.camera = new PerspectiveCamera()
  game.arena = { setZone: t.mock.fn() }
  game.spawnWave = t.mock.fn()
  game.bursts = game.damageNumbers = []
  game.shots.push({ kind: 'enemy', life: 1, mesh: new Group() })
  game.damage(target, 20)
  assert.equal(game.levelComplete, true)
  assert.equal(game.breakSeconds, 0)
  assert.equal(game.playing, false)
  assert.equal(game.shots[0].life, 0)
  assert.equal(game.advanceLevel(), true)
  assert.deepEqual([game.level, game.wave, game.score, game.caught, game.hp, game.maxHp], [2, 1, 150, 1, 99, 108])
  assert.ok(game.party.some(member => member?.species === 'volt'))
  assert.equal(game.shots.length, 0)
  assert.equal(game.arena.setZone.mock.calls[0].arguments[0].sky, levels[1].palette.sky)
  assert.deepEqual(game.arena.setZone.mock.calls[0].arguments.slice(1), [
    levels[1].terrain, buildWalls(levels[1].layout, levels[1].arenaLimit), levels[1].arenaLimit,
  ])
  assert.equal(game.spawnWave.mock.callCount(), 1)
  assert.equal(game.advanceLevel(), false)
})

test('only finishing the last zone wins after defeating the final Apex boss', t => {
  t.mock.method(Math, 'random', () => 0)
  const apex = Object.assign(wild('solar', 20), { apex: true })
  const game = gameWith(apex)
  game.level = levels.length
  game.wave = levels.at(-1).waves.length
  addSpecies(game, 'leaf')
  addSpecies(game, 'cryo')
  game.feedback = t.mock.fn()
  game.damage(apex, 20)
  assert.equal(game.result, 'won')
  assert.equal(game.running, false)
  assert.equal(game.collection.some(member => member.species === 'solar'), true)
  assert.equal(game.advanceLevel(), false)
})

test('endless waits eight seconds at the end of a zone before continuing with the same crew, score, and controls', t => {
  const game = gameWith()
  stubBreatherFrame(t, game)
  game.mode = 'endless'
  game.level = levels.length
  game.wave = game.zone.waves.length
  game.camera = new PerspectiveCamera()
  game.score = 1200
  game.keys.add('KeyW')
  game.firing = true
  addSpecies(game, 'umbra')
  game.settleEncounter()
  assert.equal(game.result, null)
  assert.equal(game.breakSeconds, 8)
  assert.equal(game.advanceLevel(), false)
  game.time = 7.96875
  game.frame(1016)
  assert.equal(game.breakSeconds, 1)
  assert.equal(game.levelComplete, false)
  assert.equal(game.spawnWave.mock.callCount(), 0)
  game.frame(1032)
  assert.equal(game.levelComplete, true)
  assert.equal(game.breakSeconds, 0)
  assert.equal(game.updateHud.mock.callCount(), 2)
  assert.equal(game.advanceLevel(), true)
  assert.equal(game.level, levels.length + 1)
  assert.deepEqual(game.zone, getEndlessZone(game.level))
  assert.deepEqual(game.arena.setZone.mock.calls[0].arguments, [
    levels[0].palette, game.zone.terrain, buildWalls(game.zone.layout, game.zone.arenaLimit), game.zone.arenaLimit,
  ])
  assert.equal(game.party[0].species, 'umbra')
  assert.equal(game.score, 1200)
  assert.ok(game.firing && game.keys.has('KeyW'))
})

test('best score, furthest level, and victory persist through lower-scoring runs', () => {
  const data = new Map()
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) }
  const fresh = loadProgress(storage)
  assert.deepEqual(fresh, { bestScore: 0, furthestLevel: 0, completed: false, endlessBestScore: 0, endlessBestLevel: 0 })
  const best = recordProgress(storage, fresh, 3000, 5, false)
  const victory = recordProgress(storage, best, 2500, levels.length, true)
  assert.equal(recordProgress(storage, victory, 100, 1, false), victory)
  assert.deepEqual(loadProgress(storage), { bestScore: 3000, furthestLevel: levels.length, completed: true, endlessBestScore: 0, endlessBestLevel: 0 })
  storage.setItem = () => { throw new Error('storage blocked') }
  assert.equal(recordProgress(storage, victory, 5000, 1, false).bestScore, 5000)
})

test('terrain sets player altitude while walls stop movement and swept monster knockback', () => {
  const target = Object.assign(wild('leaf', 100), { z: 1 })
  const game = gameWith(target)
  game.camera = new PerspectiveCamera()
  game.yaw = game.pitch = game.lift = game.jumpSpeed = game.walkBob = 0
  game.walls = [{ x: 0, z: -2, w: 8, d: 2, h: 4 }]
  game.keys.add('KeyW')
  for (let i = 0; i < 40; i++) game.move(.05)
  assert.ok(game.camera.position.z > -.4 && game.camera.position.z < -.39)
  game.displace(target, 0, 3, 6)
  assert.ok(target.z > -.25 && target.z < -.24)

  game.level = 5
  game.camera.position.set(47, 0, 26)
  game.yaw = -Math.PI / 2
  for (let i = 0; i < 40; i++) game.move(.05)
  const { x, y, z } = game.camera.position
  assert.ok(x > 42 && x <= game.zone.arenaLimit)
  assert.equal(y, terrainHeight(game.zone.terrain, x, z) + 2.04)
})

test('a blocked wild chases around cover rather than winding up through it', () => {
  const target = Object.assign(wild('leaf', 100), { aggro: true, attack: 0, windup: 0, phase: 0, maxHp: 100, aim: new Vector3() })
  const game = gameWith(target)
  game.camera = new PerspectiveCamera()
  game.camera.position.set(0, 2.04, -5)
  game.nextWindup = 0
  game.walls = [{ x: 0, z: -2.5, w: 4, d: 2, h: 4 }]
  game.updateWildAttack(target, 0, -5, 5, .05)
  assert.equal(target.windup, 0)
  assert.ok(Math.abs(target.x) > 0)
  assert.ok(target.route.waypoint)
  target.attack = 100
  for (let i = 0; i < 120 && target.z > -3.5; i++) {
    const dx = -target.x, dz = -5 - target.z
    game.updateWildAttack(target, dx, dz, Math.hypot(dx, dz), .05)
    assert.equal(resolveCircleWalls(target.x, target.z, .75, game.walls, game.zone.arenaLimit).hit, false)
  }
  assert.ok(target.z <= -3.5)
})

test('wild routes reuse a recent direct path and refresh on expiry or player relocation', () => {
  const target = Object.assign(wild('leaf', 100), { aggro: true, attack: 20, windup: 0, phase: 0, maxHp: 100 })
  const game = gameWith(target)
  game.camera = new PerspectiveCamera()
  const step = (time, x) => {
    game.time = time
    game.camera.position.set(x, 2.04, -8)
    const dx = x - target.x, dz = -8 - target.z
    game.updateWildAttack(target, dx, dz, Math.hypot(dx, dz), .05)
    return target.route
  }
  const route = step(0, 0)
  assert.equal(route.waypoint, null)
  assert.equal(step(.1, .5), route)
  const relocated = step(.2, 2)
  assert.notEqual(relocated, route)
  assert.notEqual(step(.5, 2), relocated)
})

test('both sides hit maze cover before reaching targets behind it, even with piercing ammo', t => {
  const target = Object.assign(wild('leaf', 100), { z: -3.5 })
  const game = gameWith(target)
  game.camera = new PerspectiveCamera()
  game.camera.position.set(0, 1.66, 0)
  game.walls = [{ x: 0, z: -2, w: 6, d: 2, h: 4 }]
  game.vec = new Vector3()
  game.burst = t.mock.fn()
  game.damage = t.mock.fn()
  game.hurt = t.mock.fn()
  const shot = (kind, z, velocity, y = 1.02) => {
    const mesh = new Group()
    mesh.position.set(0, y, z)
    return { mesh, kind, species: kind === 'ammo' ? 'cryo' : undefined, hit: new Set(), velocity: new Vector3(0, 0, velocity), life: 1 }
  }
  game.shots = [shot('ammo', 0, -100), shot('enemy', -5, 100), shot('ammo', 0, -100, 4.1)]
  game.updateShots(.05)
  assert.equal(game.shots.length, 1)
  assert.equal(game.shots[0].mesh.position.y, 4.1)
  assert.deepEqual(game.burst.mock.calls.map(call => call.arguments[0].z), [-1, -3])
  assert.equal(game.damage.mock.callCount(), 0)
  assert.equal(game.hurt.mock.callCount(), 0)
})

test('homing ammo ignores a nearer covered target and steers only toward a visible one', () => {
  const covered = Object.assign(wild('leaf', 100), { x: 1, z: -2 })
  const visible = Object.assign(wild('leaf', 100), { x: -1.5, z: -3.5 })
  const game = gameWith(covered)
  game.vec = new Vector3()
  game.walls = [{ x: .85, z: -1.3, w: 1, d: .7, h: 4 }]
  const fire = () => {
    const mesh = new Group()
    mesh.position.y = 1.02
    const velocity = new Vector3(0, 0, -20)
    game.shots = [{ mesh, kind: 'ammo', species: 'leaf', hit: new Set(), velocity, life: 1 }]
    game.updateShots(.05)
    return velocity
  }

  assert.deepEqual(fire().toArray(), [0, 0, -20])
  game.monsters.push(visible)
  assert.ok(fire().x < 0)
})

test('Volt and Storm chain lightning skips covered monsters and arcs to visible ones only', t => {
  for (const species of ['volt', 'storm']) {
    const primary = Object.assign(wild('leaf', 100), { z: -3 })
    const covered = Object.assign(wild('leaf', 100), { x: 2, z: -3 })
    const visible = Object.assign(wild('leaf', 100), { x: -2, z: -3 })
    const game = gameWith(primary, covered)
    game.vec = new Vector3()
    game.bursts = []
    game.damage = t.mock.fn()
    game.projectileArc = t.mock.fn(() => new Group())
    game.walls = [{ x: 1, z: -3, w: 1, d: 2, h: 4 }]
    const fire = () => {
      const mesh = new Group()
      mesh.position.y = 1.02
      game.shots = [{ mesh, kind: 'ammo', species, hit: new Set(), velocity: new Vector3(0, 0, -80), life: 1,
        damage: 10, levelMultiplier: 1 }]
      game.updateShots(.05)
    }

    fire()
    assert.deepEqual(game.damage.mock.calls.map(call => call.arguments[0]), [primary])
    assert.equal(game.projectileArc.mock.callCount(), 0)
    game.damage.mock.resetCalls()
    game.monsters.push(visible)
    fire()
    assert.deepEqual(game.damage.mock.calls.map(call => call.arguments[0]), [primary, visible])
    assert.equal(game.projectileArc.mock.callCount(), 1)
    assert.equal(game.projectileArc.mock.calls[0].arguments[1].x, visible.x)
  }
})

test('chain lightning reaches an exposed monster when the impact point lies on a wall face', t => {
  const primary = Object.assign(wild('leaf', 100), { x: .75, z: -3.2 })
  const visible = Object.assign(wild('leaf', 100), { x: 2, z: -3.2 })
  const game = gameWith(primary, visible)
  game.vec = new Vector3()
  game.bursts = []
  game.damage = t.mock.fn()
  game.projectileArc = t.mock.fn(() => new Group())
  game.walls = [{ x: 0, z: -4, w: 1, d: 2, h: 4 }]
  const mesh = new Group()
  mesh.position.y = 1.02
  game.shots = [{ mesh, kind: 'ammo', species: 'volt', hit: new Set(), velocity: new Vector3(0, 0, -80), life: 1,
    damage: 10, levelMultiplier: 1 }]

  game.updateShots(.05)
  assert.equal(mesh.position.z, -3)
  assert.deepEqual(game.damage.mock.calls.map(call => call.arguments[0]), [primary, visible])
  assert.equal(game.projectileArc.mock.callCount(), 1)
  assert.equal(game.projectileArc.mock.calls[0].arguments[0].z, -3)
})

test('wave members including the Apex and Wildspark are displaced from covered spawn positions', t => {
  const game = gameWith()
  game.level = 3
  game.wave = 2
  game.camera = new PerspectiveCamera()
  game.scene = new Scene()
  game.vec = new Vector3()
  game.yaw = 0
  game.walls = [{ x: 0, z: -11, w: 22, d: 4, h: 4 }, { x: 0, z: -7, w: 6, d: 2, h: 3 }]
  game.spawn = t.mock.fn()
  game.spawnWave()
  assert.equal(game.spawn.mock.callCount(), game.waveSize)
  assert.equal(game.spawn.mock.calls.filter(call => call.arguments[4]).length, 1)
  for (const { arguments: [, x, z, , apex] } of game.spawn.mock.calls) {
    assert.equal(resolveCircleWalls(x, z, apex ? 1.12 : .75, game.walls, game.zone.arenaLimit).hit, false)
  }
  game.time = 2.5
  game.updateSpark()
  const { x, z } = game.spark.position
  assert.equal(resolveCircleWalls(x, z, .85, game.walls, game.zone.arenaLimit).hit, false)
})

test('a stale tab merges better records saved by another tab before writing', () => {
  const data = new Map()
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) }
  const stale = recordProgress(storage, loadProgress(storage), 500, 2, false)
  recordProgress(storage, stale, 3000, levels.length, true)
  const victory = { bestScore: 3000, furthestLevel: levels.length, completed: true, endlessBestScore: 0, endlessBestLevel: 0 }
  assert.deepEqual(recordProgress(storage, stale, 1000, 3, false), victory)
  assert.deepEqual(loadProgress(storage), victory)
  const merged = { ...victory, bestScore: 4000 }
  assert.deepEqual(recordProgress(storage, stale, 4000, 4, false), merged)
  assert.deepEqual(loadProgress(storage), merged)
})

test('endless records migrate old saves, merge across tabs, and never overwrite expedition records', () => {
  const key = 'monster-shooter:progress'
  const endlessKey = 'monster-shooter:endless-progress'
  const data = new Map([[key, '{"bestScore":3000,"furthestLevel":6,"completed":true}']])
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) }
  const legacy = { bestScore: 3000, furthestLevel: 6, completed: true, endlessBestScore: 0, endlessBestLevel: 0 }
  assert.deepEqual(loadProgress(storage), legacy)
  const first = recordProgress(storage, legacy, 5000, 18, false, 'endless')
  assert.deepEqual(first, { ...legacy, endlessBestScore: 5000, endlessBestLevel: 18 })
  assert.equal(recordProgress(storage, first, 4000, 15, false, 'endless'), first)
  recordProgress(storage, legacy, 4500, 21, false, 'endless')
  const next = recordProgress(storage, legacy, 3500, 9, false)
  assert.deepEqual(loadProgress(storage), { ...next, bestScore: 3500, furthestLevel: 9, endlessBestScore: 5000, endlessBestLevel: 21 })
  data.clear()
  data.set(key, '{"endlessBestScore":-1,"endlessBestLevel":"21"}')
  assert.deepEqual(loadProgress(storage), loadProgress(undefined))
  data.set(key, '{')
  assert.deepEqual(loadProgress(storage), loadProgress(undefined))
  storage.setItem = () => { throw new Error('storage blocked') }
  assert.equal(recordProgress(storage, legacy, 5000, 18, false, 'endless').endlessBestLevel, 18)
})

test('a legacy tab overwriting expedition progress cannot erase migrated or new endless records', () => {
  const expeditionKey = 'monster-shooter:progress'
  const endlessKey = 'monster-shooter:endless-progress'
  const data = new Map([[expeditionKey, '{"bestScore":3000,"furthestLevel":6,"completed":true,"endlessBestScore":5000,"endlessBestLevel":18}']])
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) }
  const migrated = loadProgress(storage)
  assert.deepEqual(JSON.parse(data.get(endlessKey)), { endlessBestScore: 5000, endlessBestLevel: 18 })
  data.set(expeditionKey, '{"bestScore":3500,"furthestLevel":7,"completed":true}')
  assert.deepEqual(loadProgress(storage), { ...migrated, bestScore: 3500, furthestLevel: 7 })
  recordProgress(storage, migrated, 6000, 21, false, 'endless')
  assert.deepEqual(JSON.parse(data.get(expeditionKey)), { bestScore: 3500, furthestLevel: 7, completed: true })
  const updated = recordProgress(storage, migrated, 3700, 8, false)
  assert.deepEqual(JSON.parse(data.get(expeditionKey)), { bestScore: 3700, furthestLevel: 8, completed: true })
  assert.deepEqual(JSON.parse(data.get(endlessKey)), { endlessBestScore: 6000, endlessBestLevel: 21 })
  assert.deepEqual(loadProgress(storage), updated)
})

test('the new abilities damage nearby targets and apply their distinct effects', t => {
  for (const species of ['terra', 'gale', 'umbra', 'aether', 'venom', 'steel', 'magma', 'storm', 'void', 'crystal', 'coral', 'sand', 'chrono']) {
    const nearby = Object.assign(wild('volt', 100), { x: 4, root: 0, burn: 0, slow: 0 })
    const far = Object.assign(wild('volt', 100), { x: 30, root: 0, burn: 0, slow: 0 })
    const game = gameWith(nearby, far)
    game.camera = new PerspectiveCamera()
    game.hp = 70
    game.damage = t.mock.fn()
    const added = addSpecies(game, species)
    game.slot(added.slot)
    game.ability()
    game.ability()
    assert.equal(game.damage.mock.callCount(), 1)
    assert.equal(game.damage.mock.calls[0].arguments[0], nearby)
    assert.ok(game.damage.mock.calls[0].arguments[1] > 0)
    if (species === 'terra' || species === 'aether' || species === 'storm') assert.ok(nearby.root > 0)
    if (species === 'gale' || species === 'steel') assert.ok(nearby.x > 6)
    if (species === 'umbra') assert.ok(nearby.x < 4 && game.hp > 70)
    if (species === 'aether' || species === 'venom' || species === 'magma') assert.ok(nearby.burn > 0)
    if (species === 'void') assert.ok(nearby.x < 4 && nearby.slow > 0)
    if (species === 'crystal') assert.equal(nearby.root, 2.6)
    if (species === 'coral') assert.ok(nearby.x > 8 && nearby.slow === 3)
    if (species === 'sand') assert.equal(nearby.slow, 4)
    if (species === 'chrono') assert.ok(nearby.root === 3 && nearby.slow === 6)
  }
})

test('prism needles fire in pairs and bubble bursts fire in a wider triple spread', t => {
  for (const [species, count] of [['crystal', 2], ['coral', 3]]) {
    const game = gameWith()
    game.camera = new PerspectiveCamera()
    game.gun = { muzzle: new Group() }
    game.flash = { material: { color: { set() {} } } }
    game.yaw = game.pitch = game.nextFire = 0
    const projectile = t.mock.method(game, 'projectile', () => {})
    game.slot(addSpecies(game, species).slot)
    game.fire()
    assert.equal(projectile.mock.callCount(), count)
    const horizontalSpeeds = projectile.mock.calls.map(({ arguments: args }) => args[2].x)
    assert.equal(new Set(horizontalSpeeds).size, count)
    assert.ok(Math.min(...horizontalSpeeds) < 0 && Math.max(...horizontalSpeeds) > 0)
  }
})

test('boulder rounds splash, shadow bolts repair, and prism bolts hit through a second target', t => {
  for (const species of ['terra', 'umbra', 'aether']) {
    const target = Object.assign(wild('volt', 100), { slow: 0 })
    const behind = Object.assign(wild('volt', 100), { x: 2, slow: 0 })
    const game = gameWith(target, behind)
    game.vec = new Vector3()
    game.hp = 90
    game.damage = t.mock.fn()
    const mesh = new Group()
    mesh.position.set(-1, 1.02, 0)
    const shot = { mesh, kind: 'ammo', species, velocity: new Vector3(36, 0, 0), levelMultiplier: 1, damage: 22, hit: new Set(), life: 1 }
    game.shots.push(shot)
    game.updateShots(.1)
    assert.equal(game.damage.mock.calls[0].arguments[0], target)
    if (species === 'terra') {
      assert.ok(target.x > 0)
      assert.equal(game.damage.mock.calls[1].arguments[0], behind)
      assert.ok(game.damage.mock.calls[1].arguments[1] < game.damage.mock.calls[0].arguments[1])
    }
    if (species === 'umbra') assert.ok(target.slow > 0 && game.hp === 92 && game.damage.mock.callCount() === 1)
    if (species === 'aether') assert.ok(shot.hit.has(behind) && game.shots.includes(shot))
  }
})

test('bubble bursts slow, dune spikes splash, and chrono lances pierce and slow', t => {
  for (const species of ['coral', 'sand', 'chrono']) {
    const target = wild('volt', 100)
    const behind = Object.assign(wild('volt', 100), { x: 2 })
    const game = gameWith(target, behind)
    game.vec = new Vector3()
    game.damage = t.mock.fn()
    const mesh = new Group()
    mesh.position.set(-1, 1.02, 0)
    const shot = { mesh, kind: 'ammo', species, velocity: new Vector3(36, 0, 0), levelMultiplier: 1, damage: 22, hit: new Set(), life: 1 }
    game.shots.push(shot)
    game.updateShots(.1)
    assert.equal(game.damage.mock.calls[0].arguments[0], target)
    if (species === 'coral') {
      assert.equal(target.slow, 1.8)
      assert.equal(game.damage.mock.callCount(), 1)
    }
    if (species === 'sand') {
      assert.equal(game.damage.mock.calls[1].arguments[0], behind)
      assert.ok(game.damage.mock.calls[1].arguments[1] < game.damage.mock.calls[0].arguments[1])
      assert.equal(shot.hit.has(behind), false)
    }
    if (species === 'chrono') {
      assert.ok(shot.hit.has(behind) && game.shots.includes(shot))
      assert.equal(target.slow, 2.6)
      assert.equal(behind.slow, 2.6)
    }
  }
})

test('Aquafin and Cryogem shots slow enemies without shortening Time Dilation', () => {
  for (const [species, duration] of [['aqua', 2.2], ['cryo', 1.1]]) {
    const slowed = wild('volt', 100)
    const fresh = Object.assign(wild('volt', 100), { x: 20 })
    const game = gameWith(slowed, fresh)
    game.camera = new PerspectiveCamera()
    game.vec = new Vector3()
    game.damage = () => {}
    game.slot(addSpecies(game, 'chrono').slot)
    game.ability()
    assert.equal(slowed.slow, 6)
    assert.equal(fresh.slow, 0)
    for (const target of [slowed, fresh]) {
      const mesh = new Group()
      mesh.position.set(target.x - 1, 1.02, 0)
      game.shots.push({ mesh, kind: 'ammo', species, velocity: new Vector3(36, 0, 0),
        levelMultiplier: 1, damage: 10, hit: new Set(), life: 1 })
    }
    game.updateShots(.1)
    assert.equal(slowed.slow, 6)
    assert.equal(fresh.slow, duration)
  }
})

test('a Pyrokit round and Flame Nova cannot shorten or weaken an active Solar Flare', () => {
  const target = wild('leaf', 100)
  const game = gameWith(target)
  game.camera = new PerspectiveCamera()
  game.vec = new Vector3()
  game.damage = () => {}
  const solar = addSpecies(game, 'solar')
  game.slot(solar.slot)
  game.ability()
  assert.deepEqual([target.burn, target.burnDamage], [4, 9])

  const mesh = new Group()
  mesh.position.set(-1, 1.02, 0)
  game.shots.push({ mesh, kind: 'ammo', species: 'pyro', velocity: new Vector3(36, 0, 0),
    levelMultiplier: 1, damage: 13, hit: new Set(), life: 1 })
  game.updateShots(.05)
  assert.equal(game.shots.length, 0)
  assert.deepEqual([target.burn, target.burnDamage], [4, 9])

  const pyroSlot = game.party.findIndex(member => member?.species === 'pyro')
  game.slot(pyroSlot)
  game.ability()
  assert.deepEqual([target.burn, target.burnDamage], [4, 9])
  target.burn = 0
  game.cooldowns[pyroSlot] = 0
  game.ability()
  assert.deepEqual([target.burn, target.burnDamage], [3, 5.5])
})

test('a blocked muzzle falls back to the clear crosshair without changing an unobstructed launch', t => {
  const game = gameWith()
  game.camera = new PerspectiveCamera()
  game.camera.position.set(0, 2, 0)
  game.gun = { muzzle: new Group() }
  game.gun.muzzle.position.set(1, 2, -2)
  game.flash = { material: { color: { set() {} } } }
  game.yaw = game.pitch = game.nextFire = 0
  game.walls = [{ x: .7, z: -1, w: .5, d: 1.2, h: 4 }]
  game.projectile = t.mock.fn()

  game.fire()
  const [, origin, velocity] = game.projectile.mock.calls[0].arguments
  assert.deepEqual(origin, game.camera.position)
  assert.notEqual(origin, game.camera.position)
  assert.deepEqual(velocity.toArray(), [0, 0, -36])

  game.time = 1
  game.walls = []
  game.fire()
  const [, openOrigin, openVelocity] = game.projectile.mock.calls[1].arguments
  assert.deepEqual(openOrigin, game.gun.muzzle.position)
  assert.ok(openVelocity.x < 0)
})

test('switching gun types changes projectile fan, piercing, and launcher splash behavior', t => {
  const target = Object.assign(wild('volt', 100), { slow: 0 })
  const nearby = Object.assign(wild('volt', 100), { x: 2.5, slow: 0 })
  const game = gameWith(target, nearby)
  game.camera = new PerspectiveCamera()
  game.vec = new Vector3()
  game.gun = { muzzle: new Group(), setType: t.mock.fn() }
  game.flash = { material: { color: { set() {} } } }
  game.yaw = game.pitch = game.nextFire = 0
  const projectile = t.mock.method(game, 'projectile', () => {})

  game.setGun('scatter')
  game.fire()
  assert.equal(projectile.mock.callCount(), 3)
  assert.equal(game.gun.setType.mock.calls[0].arguments[0], 'scatter')

  projectile.mock.resetCalls()
  game.time = 5
  const cryo = addSpecies(game, 'cryo')
  game.slot(cryo.slot)
  game.fire()
  assert.equal(projectile.mock.callCount(), 3)
  assert.equal(projectile.mock.calls[0].arguments[9], true)

  projectile.mock.resetCalls()
  game.time = 10
  game.setGun('rail')
  game.fire()
  assert.equal(projectile.mock.callCount(), 1)
  assert.equal(projectile.mock.calls[0].arguments[9], true)

  game.damage = t.mock.fn()
  const mesh = new Group()
  mesh.position.set(-1, 1.02, 0)
  game.shots.push({
    mesh, kind: 'ammo', species: 'pyro', velocity: new Vector3(36, 0, 0),
    levelMultiplier: 1, damage: 26, hit: new Set(), life: 1, splashRadius: 5.5, splashFactor: .55,
  })
  game.updateShots(.1)
  assert.equal(game.damage.mock.callCount(), 2)
  assert.equal(game.damage.mock.calls[1].arguments[0], nearby)
})
