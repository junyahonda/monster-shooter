import * as T from 'three'
import { ammoHitRadiusSquared, piercingLaunch, targetDepth } from './aim'
import { makeArena, makeCreature, makeGun } from './art'
import { criticalMultiplier, dashDirection, dashStatus, dashStep, isCriticalHit } from './combat'
import { elementalMultiplier, fireInterval, getEndlessZone, levelRepair, levels, suitIntegrity, wildAttacks, wildMaxHp } from './encounters'
import type { GameMode } from './encounters'
import type { ArenaHandle } from './art'
import { guns, gunSpread, nextGun } from './guns'
import type { GunType } from './guns'
import { buildWalls, findClearSpot, hitsWall, moveCircleWalls, pathBlocked, steerAroundWalls, terrainHeight } from './maps'
import type { WallBox } from './maps'
import type { GraphicsQuality } from './settings'
import { elementalReaction } from './reactions'
import { autoCatchChance, autoCycleSeconds, autoCycleSlot, captureMonster, levelDamageMultiplier, nextSlot, partySize, rarityLabel, roster, startingCollection, strongestParty } from './roster'
import type { Sound } from './audio'
import type { Rarity, Species } from './roster'
import { comboMultiplier, comboWindow, defeatScore, emptyCombo, isShinySpawn, overdriveDuration, recordDefeat, rollWildsparkBoon, shinyCatchChance, shinyCatchLevels, surpriseShotModifiers } from './surprises'

const worldUp = new T.Vector3(0, 1, 0)
const waveBreather = 8
const shotGeometry = new T.IcosahedronGeometry(1, 1)
const dropGeometry = new T.SphereGeometry(1, 10, 7)
const leafGeometry = new T.SphereGeometry(1, 6, 4)
const shardGeometry = new T.OctahedronGeometry(1)
const shotAxis = new T.Vector3(0, 0, 1)
const shotDirection = new T.Vector3()
const shotSegment = new T.Line3()
const shotPoint = new T.Vector3()
const shotTarget = new T.Vector3()
const ringGeometry = new T.TorusGeometry(1, .045, 5, 26)
const ammo = {
  pyro: { geometry: shotGeometry, shape: [.12, .12, .34], tail: 1.55, kick: .70, speed: 36, spread: [0] },
  aqua: { geometry: dropGeometry, shape: [.105, .105, .18], tail: .65, kick: 1, speed: 36, spread: [-.08, 0, .08] },
  volt: { geometry: shardGeometry, shape: [.075, .075, .62], tail: 1.25, kick: .76, speed: 55, spread: [0] },
  leaf: { geometry: leafGeometry, shape: [.18, .065, .26], tail: .85, kick: .60, speed: 36, spread: [0] },
  cryo: { geometry: shardGeometry, shape: [.145, .145, .43], tail: .75, kick: 1.16, speed: 36, spread: [0] },
  plasma: { geometry: dropGeometry, shape: [.16, .085, .32], tail: 1.2, kick: 1.08, speed: 45, spread: [-.035, .035] },
  solar: { geometry: shotGeometry, shape: [.135, .135, .85], tail: 1.8, kick: 1.3, speed: 52, spread: [0] },
  terra: { geometry: shotGeometry, shape: [.27, .25, .29], tail: .5, kick: 1.48, speed: 30, spread: [0] },
  gale: { geometry: shardGeometry, shape: [.31, .065, .30], tail: .8, kick: .48, speed: 59, spread: [0] },
  umbra: { geometry: dropGeometry, shape: [.16, .16, .25], tail: 1.1, kick: .82, speed: 38, spread: [0] },
  aether: { geometry: shardGeometry, shape: [.15, .15, .68], tail: 1.5, kick: 1.22, speed: 54, spread: [0] },
  venom: { geometry: dropGeometry, shape: [.16, .14, .22], tail: .9, kick: .75, speed: 34, spread: [0] },
  steel: { geometry: shardGeometry, shape: [.14, .14, .44], tail: .8, kick: 1.05, speed: 50, spread: [0] },
  magma: { geometry: shotGeometry, shape: [.24, .22, .28], tail: 1.3, kick: 1.4, speed: 32, spread: [0] },
  storm: { geometry: shardGeometry, shape: [.12, .12, .56], tail: 1.35, kick: .85, speed: 56, spread: [-.045, .045] },
  void: { geometry: dropGeometry, shape: [.20, .20, .32], tail: 1.5, kick: 1.25, speed: 40, spread: [0] },
  crystal: { geometry: shardGeometry, shape: [.09, .09, .48], tail: .92, kick: .76, speed: 48, spread: [-.048, .048] },
  coral: { geometry: dropGeometry, shape: [.18, .18, .21], tail: .55, kick: .64, speed: 33, spread: [-.075, 0, .075] },
  sand: { geometry: shardGeometry, shape: [.21, .15, .37], tail: .64, kick: 1.11, speed: 43, spread: [0] },
  chrono: { geometry: shardGeometry, shape: [.11, .11, .78], tail: 1.66, kick: 1.14, speed: 57, spread: [0] },
} as const
const abilities = {
  pyro: { radius: 10, damage: 35 },
  aqua: { radius: 10, damage: 14 },
  volt: { radius: 13, damage: 30 },
  leaf: { radius: 10, damage: 17 },
  cryo: { radius: 12, damage: 24 },
  plasma: { radius: 12, damage: 40 },
  solar: { radius: 14, damage: 55 },
  terra: { radius: 9, damage: 34 },
  gale: { radius: 12, damage: 24 },
  umbra: { radius: 11, damage: 32 },
  aether: { radius: 15, damage: 46 },
  venom: { radius: 11, damage: 24 },
  steel: { radius: 10, damage: 26 },
  magma: { radius: 12, damage: 44 },
  storm: { radius: 14, damage: 38 },
  void: { radius: 15, damage: 56 },
  crystal: { radius: 9, damage: 46 },
  coral: { radius: 10, damage: 32 },
  sand: { radius: 12, damage: 44 },
  chrono: { radius: 14, damage: 49 },
} as const
const isPiercing = (species: Species) => species === 'cryo' || species === 'solar' || species === 'aether' || species === 'chrono'

function applyBurn(monster: Wild, duration: number, damagePerSecond: number, venom = false) {
  if (venom) monster.venom = Math.max(monster.venom, duration)
  if (monster.burn > 0 && damagePerSecond < monster.burnDamage) return
  monster.burn = damagePerSecond === monster.burnDamage ? Math.max(monster.burn, duration) : duration
  monster.burnDamage = damagePerSecond
  monster.burnIsVenom = venom
}

const ammoLife = 1.3
const playerRadius = .6
const baseFov = 63
const wildRadius = (apex: boolean) => apex ? 1.12 : .75
const warningMaterial = new T.MeshBasicMaterial({ color: '#ffb047', transparent: true, depthWrite: false, toneMapped: false })
const shinyMaterial = new T.MeshBasicMaterial({ color: '#ffd66a', toneMapped: false })
const sparkCoreMaterial = new T.MeshBasicMaterial({ color: '#c9fffa', toneMapped: false })
const sparkRingMaterial = new T.MeshBasicMaterial({ color: '#56eddb', toneMapped: false })
const sparkRadius = .85

type Wild = ReturnType<typeof makeCreature> & {
  species: Species; hp: number; maxHp: number; tag: HTMLDivElement
  x: number; z: number; phase: number; attack: number; slow: number; root: number
  burn: number; burnDamage: number; burnIsVenom: boolean; shock: number; venom: number; hurt: number; aggro: boolean; apex: boolean
  shiny: boolean; aura?: T.Mesh
  warning: T.Mesh; windup: number; aim: T.Vector3
  yaw: number; stride: number; lunge: number
  route?: { until: number; goalX: number; goalZ: number; far: boolean; waypoint: { x: number; z: number } | null }
}
type Shot = {
  mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>; velocity: T.Vector3; life: number; kind: 'ammo' | 'enemy'
  species?: Species; hit: Set<Wild>; damage: number; levelMultiplier: number
  piercing?: boolean; splashRadius?: number; splashFactor?: number
}
type Burst = { mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>; age: number; duration: number; size: number }
type DamageNumber = { node: HTMLDivElement; target: Wild; element: Species; critical: boolean; amount: number; position: T.Vector3; age: number; offset: number }

export class Game {
  readonly camera = new T.PerspectiveCamera(baseFov, 1, .05, 325)
  readonly renderer: T.WebGLRenderer
  readonly scene = new T.Scene()
  readonly gun = makeGun()
  readonly keys = new Set<string>()
  collection = startingCollection()
  party = strongestParty(this.collection)
  cooldowns = Array.from({ length: partySize }, () => 0)
  active = 0
  gunType: GunType = 'pulse'
  hp = 100
  score = 0
  caught = 0
  level = 1
  mode: GameMode = 'expedition'
  levelComplete = false
  wave = 1
  inWave = 0
  running = false
  catchNotice: { text: string; tone: 'success' | 'miss'; rarity: Rarity; until: number; slot?: number } | null = null
  reactionNotice: { text: string; color: string; until: number } | null = null
  result: 'won' | 'lost' | null = null
  firing = false
  yaw = 0
  pitch = -.05
  time = 0
  private combo = emptyCombo
  private rapidUntil = 0
  private sparkAt = 0
  private spark?: T.Group
  private lastSwitch = 0
  private nextFire = 0
  private recoil = 0
  private flashTime = 0
  private readonly flash = new T.Mesh(shardGeometry, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }))
  private readonly flashCore = new T.Mesh(shardGeometry, new T.MeshBasicMaterial({ color: '#fff7da', transparent: true, depthWrite: false, toneMapped: false }))
  private switchAnim = 0
  private walkBob = 0
  private lift = 0
  private jumpSpeed = 0
  private dashStarted = -Infinity
  private dashVector = { x: 0, z: 0 }
  private last = 0
  private frameId?: number
  private readonly frameCallback = (now: number) => this.frame(now)
  private inFrame = false
  private needsRender = false
  private arena: ArenaHandle
  private walls: readonly WallBox[] = []
  private wallsKey?: string
  private monsters: Wild[] = []
  private shots: Shot[] = []
  private bursts: Burst[] = []
  private damageNumbers: DamageNumber[] = []
  private nextWave = 0
  private nextWindup = 0
  private endlessZone?: { level: number; zone: ReturnType<typeof getEndlessZone> }
  private readonly vec = new T.Vector3()
  private readonly shotMaterials = new Map<string, T.MeshBasicMaterial>()

  constructor(
    mount: HTMLElement, private readonly tags: HTMLElement,
    private readonly updateHud: () => void, private readonly message: (value: string) => void,
    private readonly feedback: (kind: 'hit' | 'crit' | 'defeat' | 'hurt' | 'end') => void,
    private readonly sound: (...sound: Sound) => void,
    private quality: GraphicsQuality,
  ) {
    this.renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })
    this.renderer.shadowMap.type = T.PCFShadowMap
    this.renderer.toneMapping = T.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.18
    mount.append(this.renderer.domElement)
    this.scene.add(this.camera)
    this.camera.rotation.order = 'YXZ'
    this.camera.add(this.gun.group)
    this.flash.position.z = -.19
    this.flashCore.scale.set(.44, .44, 1.12)
    this.flashCore.renderOrder = 1
    this.flash.add(this.flashCore)
    this.gun.muzzle.add(this.flash)
    this.arena = makeArena(this.scene)
    this.applyQuality()
    this.resize()
    window.addEventListener('resize', () => this.resize())
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.cancelFrame()
      else if (this.playing) this.requestFrame()
      else if (this.needsRender) this.render()
    })
  }

  resume() {
    this.running = true
    this.requestFrame()
  }

  pause() {
    this.running = false
    this.cancelFrame()
    if (!this.inFrame && this.wallsKey) this.render()
  }

  private requestFrame() {
    if (this.playing && !document.hidden && this.frameId === undefined) this.frameId = requestAnimationFrame(this.frameCallback)
  }

  private cancelFrame() {
    if (this.frameId !== undefined) cancelAnimationFrame(this.frameId)
    this.frameId = undefined
    this.last = 0
  }

  setQuality(quality: GraphicsQuality) {
    if (quality === this.quality) return
    this.quality = quality
    this.applyQuality()
    this.resize()
  }

  private applyQuality() {
    const shadows = this.quality === 'high'
    this.renderer.shadowMap.enabled = shadows
    this.arena.setShadows(shadows)
  }

  get species() { return this.party[this.active]?.species ?? 'pyro' }
  get playing() { return this.running && !this.levelComplete }
  get reserveCount() { return Math.max(0, this.collection.length - this.party.filter(Boolean).length) }
  get cycleProgress() { return Math.min(1, (this.time - this.lastSwitch) / autoCycleSeconds) }
  get zone() {
    if (this.mode !== 'endless') return levels[this.level - 1]
    if (this.endlessZone?.level !== this.level) this.endlessZone = { level: this.level, zone: getEndlessZone(this.level) }
    return this.endlessZone.zone
  }
  get waveSize() { return this.zone.waves[this.wave - 1].members.length }
  get maxHp() { return suitIntegrity(this.level) }
  get breakSeconds() { return this.nextWave ? Math.max(0, Math.ceil(this.nextWave - this.time)) : 0 }
  get streak() { return this.time < this.combo?.expiresAt ? this.combo.streak : 0 }
  get scoreMultiplier() { return comboMultiplier(this.streak) }
  get overdrive() { return this.time < this.combo?.overdriveUntil }
  get dashRemaining() { return dashStatus(this.time, this.dashStarted).remaining }
  radarSnapshot() {
    return {
      limit: this.zone.arenaLimit,
      walls: this.walls,
      player: { x: this.camera.position.x, z: this.camera.position.z, yaw: this.yaw },
      monsters: this.monsters.map(({ x, z, apex, shiny }) => ({ x, z, apex, shiny })),
      spark: this.spark ? { x: this.spark.position.x, z: this.spark.position.z } : null,
    }
  }
  get streakProgress() {
    if (this.overdrive) return (this.combo.overdriveUntil - this.time) / overdriveDuration
    return this.streak ? (this.combo.expiresAt - this.time) / comboWindow : 0
  }

  reset(mode: GameMode = this.mode) {
    for (const monster of this.monsters) this.removeWild(monster)
    this.monsters = []
    this.collection = startingCollection()
    this.party = strongestParty(this.collection)
    this.catchNotice = null
    this.combo = emptyCombo
    this.rapidUntil = 0
    this.cooldowns = Array.from({ length: partySize }, () => 0)
    this.active = this.score = this.caught = this.time = 0
    this.level = 1
    this.mode = mode
    this.hp = this.maxHp
    this.result = null
    this.gunType = 'pulse'
    this.gun.setType?.('pulse')
    this.slot(0)
    this.startLevel()
  }

  advanceLevel() {
    if (!this.levelComplete || this.result || (this.mode !== 'endless' && this.level >= levels.length)) return false
    this.level++
    this.repair(levelRepair)
    this.startLevel(this.mode === 'endless')
    return true
  }

  private startLevel(keepInputs = false) {
    this.reactionNotice = null
    this.dashStarted = -Infinity
    this.camera.fov = baseFov
    this.camera.updateProjectionMatrix()
    this.clearSpark()
    for (const shot of this.shots) this.removeShot(shot)
    for (const burst of this.bursts) { burst.mesh.removeFromParent(); burst.mesh.material.dispose() }
    for (const { node } of this.damageNumbers) node.remove()
    this.shots = []
    this.bursts = []
    this.damageNumbers = []
    if (!keepInputs) {
      this.keys.clear()
      this.firing = false
    }
    this.levelComplete = false
    this.inWave = this.nextWave = this.recoil = this.flashTime = this.lift = this.jumpSpeed = this.yaw = this.walkBob = 0
    this.nextFire = this.lastSwitch = this.time
    this.wave = 1
    this.pitch = -.077
    const { palette, terrain, layout, arenaLimit } = this.zone
    const wallsKey = `${layout}:${arenaLimit}`
    if (this.wallsKey !== wallsKey) {
      this.wallsKey = wallsKey
      this.walls = buildWalls(layout, arenaLimit)
    }
    this.camera.position.set(0, this.groundHeight(0, 0) + 2.04, 0)
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
    this.arena.setZone(palette, terrain, this.walls, arenaLimit)
    this.spawnWave()
  }

  private groundHeight(x: number, z: number) {
    return terrainHeight(this.zone.terrain, x, z)
  }

  private displace(m: Wild, x: number, z: number, amount: number) {
    const dx = m.x - x, dz = m.z - z, distance = Math.hypot(dx, dz)
    if (distance <= .1) return
    const position = moveCircleWalls(m.x, m.z, amount * dx / distance, amount * dz / distance, wildRadius(m.apex), this.walls, this.zone.arenaLimit)
    m.x = position.x
    m.z = position.z
    m.route = undefined
  }

  slot(index: number) {
    if (!this.party[index]) return false
    if (this.active !== index) this.switchAnim = 1
    this.active = index
    this.lastSwitch = this.time
    this.tintGun()
    return true
  }

  private tintGun() {
    this.gun.core.color.set(roster[this.species].color)
    this.gun.core.emissive.set(roster[this.species].color)
  }

  cycle(direction: -1 | 1) { this.slot(nextSlot(this.party, this.active, direction)) }

  setGun(type: GunType) {
    if (this.gunType !== type) this.switchAnim = 1
    this.gunType = type
    this.gun?.setType?.(type)
  }

  cycleGun(direction: -1 | 1 = 1) {
    this.setGun(nextGun(this.gunType, direction))
    return this.gunType
  }

  look(dx: number, dy: number) {
    this.yaw -= dx * .0024
    this.pitch = T.MathUtils.clamp(this.pitch - dy * .0024, -1.35, 1.33)
  }

  jump() {
    if (this.playing && this.lift === 0) this.jumpSpeed = 6.6
  }

  fire() {
    if (!this.playing || this.time < this.nextFire) return
    const species = this.species, def = roster[species], profile = ammo[species]
    const gunDef = guns[this.gunType ?? 'pulse']
    const modifiers = surpriseShotModifiers(this.overdrive, this.time < this.rapidUntil)
    const multiplier = levelDamageMultiplier(this.party[this.active]?.level ?? 1) * modifiers.damage
    this.nextFire = this.time + def.rate * fireInterval(this.level) * modifiers.interval * gunDef.interval
    this.recoil = profile.kick * gunDef.recoil
    this.flashTime = .095
    this.flash.material.color.set(def.color)
    this.sound('shot', species)
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
    const direction = this.camera.getWorldDirection(new T.Vector3())
    const ray = new T.Ray(this.camera.position, direction)
    const shotSpeed = profile.speed * gunDef.speed
    const shotDamage = def.damage * multiplier * gunDef.damage
    const piercing = isPiercing(species) || gunDef.piercing
    const spreads = gunSpread(this.gunType ?? 'pulse', profile.spread, Math.random())
    if (piercing) {
      for (const spread of spreads) {
        const spreadRay = spread ? new T.Ray(this.camera.position, direction.clone().applyAxisAngle(worldUp, spread)) : ray
        const { origin, velocity } = piercingLaunch(spreadRay, shotSpeed)
        this.projectile('ammo', origin, velocity, def.color, gunDef.scale, ammoLife, species, shotDamage, multiplier, true, gunDef.splashRadius, gunDef.splashFactor)
      }
      return
    }
    const muzzle = this.gun.muzzle.getWorldPosition(new T.Vector3())
    const muzzleHit = hitsWall(this.camera.position, muzzle, this.walls, this.zone.terrain)
    const origin = muzzleHit === null ? muzzle : this.camera.position.clone()
    let depth = shotSpeed * ammoLife
    for (const m of this.monsters) {
      depth = targetDepth(ray, this.monsterCenter(m, this.vec), depth, ammoHitRadiusSquared * m.group.scale.x ** 2)
    }
    if (this.spark) depth = targetDepth(ray, this.spark.position, depth, sparkRadius ** 2)
    for (const spread of spreads) {
      const velocity = direction.clone().applyAxisAngle(worldUp, spread).multiplyScalar(depth)
        .add(this.camera.position).sub(origin).normalize().multiplyScalar(shotSpeed)
      this.projectile('ammo', origin, velocity, def.color, gunDef.scale, ammoLife, species, shotDamage, multiplier, false, gunDef.splashRadius, gunDef.splashFactor)
    }
  }

  ability() {
    if (!this.playing || this.cooldowns[this.active] > 0) return
    const species = this.species, def = roster[species]
    this.sound('ability', species)
    this.cooldowns[this.active] = def.cooldown
    const { radius, damage } = abilities[species]
    const multiplier = levelDamageMultiplier(this.party[this.active]?.level ?? 1)
    const range = this.camera.position.clone()
    range.y = this.groundHeight(range.x, range.z) + .21
    this.burst(range, def.color, radius, .65, true)
    if (species === 'aqua' || species === 'umbra' || species === 'steel') {
      const restored = this.repair(species === 'aqua' ? 28 : species === 'steel' ? 24 : 12)
      this.message(`${def.ability} · ${restored ? `+${restored} integrity` : 'suit at full integrity'}`)
    } else this.message(def.ability + ' unleashed')
    this.recoil = .6
    for (const m of [...this.monsters]) {
      const dx = m.x - range.x, dz = m.z - range.z, distance = Math.hypot(dx, dz)
      if (distance > radius) continue
      if (species === 'volt' || species === 'cryo' || species === 'leaf' || species === 'storm' || species === 'void') {
        m.root = Math.max(m.root, species === 'volt' ? 2.1 : species === 'storm' ? 2.4 : species === 'void' ? 2.2 : 4)
      }
      if (species === 'terra' || species === 'aether') m.root = Math.max(m.root, species === 'terra' ? 3 : 2.5)
      if (species === 'volt' || species === 'storm') m.shock = 4
      if (species === 'pyro' || species === 'solar' || species === 'venom' || species === 'magma' || species === 'void') {
        const dur = species === 'solar' || species === 'venom' || species === 'magma' ? 4 : species === 'void' ? 3.5 : 3
        const dps = species === 'solar' ? 9 : species === 'magma' ? 8.5 : species === 'void' ? 8 : species === 'venom' ? 7.5 : 5.5
        applyBurn(m, dur, dps * multiplier, species === 'venom')
      }
      if (species === 'aether') applyBurn(m, 3.5, 7 * multiplier)
      if (species === 'venom') m.slow = Math.max(m.slow, 3)
      if (species === 'crystal') m.root = Math.max(m.root, 2.6)
      if (species === 'coral' || species === 'sand' || species === 'chrono') {
        m.slow = Math.max(m.slow, species === 'chrono' ? 6 : species === 'sand' ? 4 : 3)
      }
      if (species === 'coral' && distance > .1) this.displace(m, range.x, range.z, 4.5)
      if (species === 'chrono') m.root = Math.max(m.root, 3)
      if ((species === 'aqua' || species === 'plasma' || species === 'gale' || species === 'umbra' || species === 'steel' || species === 'magma' || species === 'storm' || species === 'void') && distance > .1) {
        const push = species === 'aqua' ? 3 : species === 'gale' ? 6 : species === 'steel' || species === 'storm' ? 4 : species === 'magma' ? 3.5 : -T.MathUtils.clamp(distance - 1.5, 0, 4.5)
        this.displace(m, range.x, range.z, push)
        m.slow = Math.max(m.slow, 3)
      }
      this.damage(m, damage * multiplier, species)
    }
  }

  private showCatchNotice(species: Species, text: string, tone: 'success' | 'miss', slot?: number) {
    const { rarity } = roster[species]
    this.catchNotice = { text: `${text} · ${rarityLabel[rarity]}`, rarity, tone, slot, until: this.time + (tone === 'success' ? 4 : 2.3) }
  }

  private linkCatch(species: Species, shiny = false) {
    const previousSpecies = this.party[this.active]?.species
    const prevCooldowns = new Map<Species, number>()
    this.party.forEach((member, idx) => {
      if (member) prevCooldowns.set(member.species, this.cooldowns[idx] ?? 0)
    })
    const result = captureMonster(this.collection, species, shinyCatchLevels(shiny))
    this.party = result.party
    this.cooldowns = this.party.map(member => member ? (prevCooldowns.get(member.species) ?? 0) : 0)
    if (previousSpecies) {
      const keptIndex = this.party.findIndex(member => member?.species === previousSpecies)
      if (keptIndex >= 0) this.active = keptIndex
      else if (!this.party[this.active]) this.active = Math.max(0, this.party.findIndex(Boolean))
    }
    this.tintGun()
    const name = (shiny ? '★ Shiny ' : '') + roster[species].name
    let text: string
    if (result.promoted) {
      text = `${name} Lv.${result.level} promoted to active #${result.slot! + 1}!`
    } else if (result.leveledUp) {
      text = `${name} leveled up to Lv.${result.level}!`
    } else if (result.inActiveParty && result.displaced) {
      text = `Caught ${name} Lv.${result.level}! Active #${result.slot! + 1} · ${roster[result.displaced.species].name} to reserve`
    } else if (result.inActiveParty) {
      text = `Caught ${name} Lv.${result.level}! Active #${result.slot! + 1}`
    } else {
      text = `Caught ${name} Lv.${result.level}! Stored in reserve (${result.totalCollected} collected)`
    }
    this.showCatchNotice(species, text, 'success', result.slot ?? undefined)
    return result
  }

  private resize() {
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.quality === 'high' ? 1.5 : 1))
    this.renderer.setSize(innerWidth, innerHeight)
    if (!this.running && this.wallsKey) this.render()
  }

  private repair(amount: number) {
    const restored = Math.min(this.maxHp - this.hp, amount)
    this.hp += restored
    return restored
  }

  private spawnWave() {
    this.clearSpark()
    this.sparkAt = this.time + 2.5
    const { arenaLimit: limit, formation, waves } = this.zone
    const { members, apex } = waves[this.wave - 1]
    const player = this.camera.position
    const centerX = T.MathUtils.clamp(player.x - Math.sin(this.yaw) * 11, -limit + 9, limit - 9)
    const centerZ = T.MathUtils.clamp(player.z - Math.cos(this.yaw) * 11, -limit + 9, limit - 9)
    const nearCenter = Math.hypot(centerX - player.x, centerZ - player.z) < 5
    const angle = nearCenter
      ? Math.atan2(-player.x, -player.z) : Math.atan2(centerX - player.x, centerZ - player.z)
    const x = nearCenter ? player.x + Math.sin(angle) * 12 : centerX
    const z = nearCenter ? player.z + Math.cos(angle) * 12 : centerZ
    members.forEach((species, i) => {
      const offset = i - (members.length - 1) / 2
      const side = offset * (formation === 'flanks' ? 5.2 : 3.8)
      const depth = formation === 'wedge' ? Math.abs(offset) * 2
        : formation === 'flanks' ? -Math.abs(offset) * 1.5 : 0
      const boss = species === apex
      const spot = findClearSpot(x - Math.cos(angle) * side + Math.sin(angle) * depth,
        z + Math.sin(angle) * side + Math.cos(angle) * depth, wildRadius(boss), this.walls, limit)
      this.spawn(species, spot.x, spot.z, i, boss)
    })
    this.nextWindup = this.time + 1.6
  }

  private clearSpark() {
    this.spark?.removeFromParent()
    this.spark = undefined
    this.sparkAt = 0
  }

  private updateSpark() {
    const player = this.camera.position
    if (this.sparkAt && this.time >= this.sparkAt) {
      this.sparkAt = 0
      const group = new T.Group()
      const core = new T.Mesh(shardGeometry, sparkCoreMaterial)
      core.scale.setScalar(.47)
      const ring = new T.Mesh(ringGeometry, sparkRingMaterial)
      ring.scale.setScalar(.75)
      group.add(core, ring)
      const limit = this.zone.arenaLimit
      let spot = findClearSpot(player.x - Math.sin(this.yaw) * 7, player.z - Math.cos(this.yaw) * 7, sparkRadius, this.walls, limit)
      if (Math.hypot(spot.x - player.x, spot.z - player.z) < 4) {
        spot = findClearSpot(player.x * .8, player.z * .8, sparkRadius, this.walls, limit)
      }
      group.position.set(spot.x, 0, spot.z)
      this.scene.add(group)
      this.spark = group
      this.message('Wildspark Orb · shoot or walk into it')
    }
    if (!this.spark) return
    const { x, z } = this.spark.position
    this.spark.position.y = this.groundHeight(x, z) + 1.5 + Math.sin(this.time * 3.5) * .2
    this.spark.rotation.set(.65, this.time * 2.5, this.time)
    if (this.vec.copy(player).addScaledVector(worldUp, -.64).distanceToSquared(this.spark.position) < 1.2 ** 2) this.popSpark()
  }

  private popSpark() {
    if (!this.spark) return
    const position = this.spark.position.clone()
    this.clearSpark()
    this.sound('pickup')
    this.burst(position, '#72ffdf', 2.4, .48)
    const boon = rollWildsparkBoon(Math.random())
    switch (boon.kind) {
      case 'repair': {
        const restored = this.repair(boon.amount)
        this.message(`Wildspark Repair · ${restored ? `+${Math.ceil(restored)} integrity` : 'suit at full integrity'}`)
        break
      }
      case 'surge':
        this.cooldowns[this.active] = boon.cooldown
        this.message('Wildspark Surge · active ability ready')
        break
      case 'rapid':
        this.rapidUntil = this.time + boon.duration
        this.message(`Wildspark Rapid Fire · ${boon.duration}s`)
        break
      case 'shockwave':
        this.burst(position.clone().setY(this.groundHeight(position.x, position.z) + .21), '#72ffdf', boon.radius, .65, true)
        for (const m of [...this.monsters]) {
          if (Math.hypot(m.x - position.x, m.z - position.z) > boon.radius) continue
          this.displace(m, position.x, position.z, boon.push)
          this.damage(m, boon.damage)
        }
        this.message('Wildspark Shockwave · nearby monsters blasted back')
        break
    }
  }

  private spawn(species: Species, x: number, z: number, index: number, apex: boolean) {
    const visual = makeCreature(species, apex)
    const shiny = !apex && isShinySpawn(apex, Math.random())
    let aura: T.Mesh | undefined
    if (shiny) {
      aura = new T.Mesh(ringGeometry, shinyMaterial)
      aura.position.y = 1
      aura.scale.setScalar(1.46)
      visual.group.add(aura)
    }
    if (apex) visual.group.scale.setScalar(1.5)
    visual.group.position.set(x, this.groundHeight(x, z), z)
    this.scene.add(visual.group)
    const warning = new T.Mesh(ringGeometry, warningMaterial)
    warning.rotation.x = -Math.PI / 2
    warning.visible = false
    this.scene.add(warning)
    const tag = document.createElement('div')
    const def = roster[species]
    tag.className = apex ? 'wild-tag apex' : shiny ? 'wild-tag shiny' : 'wild-tag'
    tag.style.setProperty('--element', def.color)
    tag.innerHTML = `<div><b>${def.glyph}</b> ${apex ? 'Apex ' : ''}${def.name} <em class="rarity" data-rarity="${def.rarity}">${rarityLabel[def.rarity]}</em>${shiny ? ' <strong>★ Shiny</strong>' : ''}</div><i></i><span></span><small></small>`
    this.tags.append(tag)
    const maxHp = wildMaxHp(def.rarity, this.level, apex)
    const phase = index * 2.3
    const yaw = Math.atan2(this.camera.position.x - x, this.camera.position.z - z)
    this.monsters.push({ ...visual, tag, warning, x, z, species, apex, shiny, aura, phase, maxHp, hp: maxHp,
      attack: 1.5 + index * .55, windup: 0, aim: new T.Vector3(), slow: 0, root: 0, burn: 0, burnDamage: 0, burnIsVenom: false,
      venom: 0, shock: 0, hurt: 0, aggro: false, yaw, stride: phase, lunge: 0 })
  }

  private removeWild(m: Wild) {
    m.group.removeFromParent()
    m.warning.removeFromParent()
    m.statusMat.dispose()
    m.tag.remove()
  }

  private finishWild(m: Wild) {
    this.removeWild(m)
    this.monsters = this.monsters.filter(other => m !== other)
    const captured = Math.random() < shinyCatchChance(autoCatchChance(m.species), m.shiny)
    const def = roster[m.species]
    const { combo, triggered } = recordDefeat(this.combo ?? emptyCombo, this.time)
    this.combo = combo
    this.score += defeatScore(captured, m.shiny, combo.streak)
    if (triggered) this.sound('overdrive')
    this.burst(m.group.position.clone().add(new T.Vector3(0, .65, 0)), def.color, captured ? 2.2 : 1.5, captured ? .52 : .4)
    if (captured) {
      this.caught++
      this.sound('caught')
      this.linkCatch(m.species, m.shiny)
    } else {
      this.showCatchNotice(m.species, `${def.name} defeated · escaped capture`, 'miss')
      this.sound('escaped')
    }
    this.inWave++
    if (this.monsters.length) return
    for (const shot of this.shots) if (shot.kind === 'enemy') shot.life = 0
    this.settleEncounter()
  }

  private settleEncounter() {
    if (this.wave === this.zone.waves.length) {
      if (this.mode === 'endless') {
        this.nextWave = this.time + waveBreather
        this.message('Zone cleared · get ready for the next arena')
      } else if (this.level === levels.length) this.end('won')
      else this.levelComplete = true
      return
    }
    this.nextWave = this.time + waveBreather
    const restored = this.repair(22)
    this.message(`Wave cleared · ${restored ? `+${restored} integrity` : 'suit at full integrity'}`)
  }

  private monsterCenter(m: Wild, out: T.Vector3) {
    return out.set(m.x, m.group.position.y + 1.02 * m.group.scale.x, m.z)
  }

  private damage(m: Wild, amount: number, element?: Species, critical = false) {
    if (m.hp <= 0) return
    const dealt = Math.min(m.hp, amount)
    m.hp = Math.max(0, m.hp - amount)
    m.aggro = true
    if (element) {
      m.hurt = .19
      const label = (damage: number) => `${critical ? 'CRIT ' : ''}${Math.ceil(damage)}`
      const recent = this.damageNumbers.find(number => number.target === m && number.element === element && number.critical === critical && number.age < .10)
      if (recent) {
        recent.amount += dealt
        recent.node.textContent = label(recent.amount)
      } else {
        const node = document.createElement('div')
        node.className = critical ? 'damage-number crit' : 'damage-number'
        if (!critical) node.style.color = roster[element].color
        node.textContent = label(dealt)
        this.tags.append(node)
        const previous = this.damageNumbers.find(number => number.target === m)
        const offset = previous?.offset === 1 ? -1 : 1
        this.damageNumbers.unshift({ node, target: m, element, critical, amount: dealt, position: this.monsterCenter(m, new T.Vector3()), age: 0, offset })
      }
      this.feedback(m.hp === 0 ? 'defeat' : 'hit')
      if (critical) {
        this.feedback('crit')
        this.sound('crit')
      } else this.sound('hit', element)
    }
    if (m.hp === 0) this.finishWild(m)
  }

  private hurt(amount: number) {
    if (!this.running || dashStatus(this.time, this.dashStarted).active) return
    this.hp = Math.max(0, this.hp - amount)
    this.feedback('hurt')
    if (this.hp === 0) this.end('lost')
  }

  private end(result: 'won' | 'lost') {
    this.result = result
    this.running = false
    this.feedback('end')
  }

  private projectile(kind: Shot['kind'], position: T.Vector3, velocity: T.Vector3, color: string, size: number, life: number, species?: Species, damage = 0, levelMultiplier = 1, piercing = false, splashRadius = 0, splashFactor = 0) {
    let material = this.shotMaterials.get(color)
    if (!material) {
      material = new T.MeshBasicMaterial({ color })
      this.shotMaterials.set(color, material)
    }
    const profile = species && ammo[species]
    const mesh = new T.Mesh(profile ? profile.geometry : shotGeometry, material)
    mesh.position.copy(position)
    mesh.scale.setScalar(size)
    if (profile) {
      const [x, y, z] = profile.shape
      mesh.scale.set(x * size, y * size, z * size)
      const tail = new T.Mesh(shardGeometry, new T.MeshBasicMaterial({ color, transparent: true, opacity: .47, depthWrite: false }))
      tail.scale.set(.67, .67, profile.tail)
      tail.position.z = -profile.tail - .35
      mesh.add(tail)
    } else mesh.scale.z *= 1.3
    mesh.quaternion.setFromUnitVectors(shotAxis, shotDirection.copy(velocity).normalize())
    this.scene.add(mesh)
    this.shots.push({ mesh, velocity, life, kind, species, damage, levelMultiplier, hit: new Set(), piercing, splashRadius, splashFactor })
  }

  private burst(position: T.Vector3, color: string, size: number, duration: number, flat = false) {
    const mesh = new T.Mesh(ringGeometry, new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false }))
    mesh.position.copy(position)
    if (flat) mesh.rotation.x = Math.PI / 2
    else mesh.quaternion.copy(this.camera.quaternion)
    mesh.scale.setScalar(.09)
    this.scene.add(mesh)
    this.bursts.push({ mesh, age: 0, duration, size })
  }

  private movementInput() {
    return {
      forward: Number(this.keys.has('KeyW')) - Number(this.keys.has('KeyS')),
      side: Number(this.keys.has('KeyD')) - Number(this.keys.has('KeyA')),
    }
  }

  dash() {
    if (!this.playing || this.dashRemaining > 0) return
    const { forward, side } = this.movementInput()
    this.dashVector = dashDirection(forward, side, this.yaw)
    this.dashStarted = this.time
    this.sound('dash')
  }

  private move(dt: number) {
    if (this.keys.has('ArrowLeft')) this.yaw += dt * 1.9
    if (this.keys.has('ArrowRight')) this.yaw -= dt * 1.9
    if (this.keys.has('ArrowUp')) this.look(0, -dt * 650)
    if (this.keys.has('ArrowDown')) this.look(0, dt * 650)
    const { forward, side } = this.movementInput()
    const moving = Boolean(side || forward)
    const burstTime = dashStep(this.time, dt, this.dashStarted)
    const speed = 6.4 * (dt - burstTime)
    const walk = dashDirection(forward, side, this.yaw)
    const camera = this.camera
    const position = camera.position
    if (burstTime > 0) {
      const burst = moveCircleWalls(position.x, position.z, this.dashVector.x * 22 * burstTime,
        this.dashVector.z * 22 * burstTime, playerRadius, this.walls, this.zone.arenaLimit)
      camera.position.x = burst.x
      camera.position.z = burst.z
    }
    if (moving && speed > 0) {
      const step = moveCircleWalls(position.x, position.z, walk.x * speed, walk.z * speed, playerRadius, this.walls, this.zone.arenaLimit)
      camera.position.x = step.x
      camera.position.z = step.z
    }
    const fov = baseFov + dashStatus(this.time, this.dashStarted).fovKick
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    if (this.lift > 0 || this.jumpSpeed > 0) {
      this.lift = Math.max(0, this.lift + this.jumpSpeed * dt)
      this.jumpSpeed -= 18 * dt
      if (this.lift === 0) this.jumpSpeed = 0
    }
    this.walkBob += ((moving ? 1 : 0) - this.walkBob) * Math.min(1, dt * 10)
    camera.position.y = this.groundHeight(camera.position.x, camera.position.z) + 2.04 + this.lift + Math.sin(this.time * 12) * .038 * this.walkBob
    camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
  }

  private updateWild(dt: number, visualTime: number) {
    for (const m of [...this.monsters]) {
      const dx = this.camera.position.x - m.x, dz = this.camera.position.z - m.z
      const distance = Math.hypot(dx, dz)
      if (this.playing) {
        m.slow = Math.max(0, m.slow - dt)
        m.root = Math.max(0, m.root - dt)
        m.shock = Math.max(0, m.shock - dt)
        m.venom = Math.max(0, m.venom - dt)
        m.hurt = Math.max(0, m.hurt - dt)
        if (m.burn > 0) {
          const burnTime = Math.min(dt, m.burn)
          m.burn -= burnTime
          this.damage(m, burnTime * m.burnDamage)
          if (m.hp === 0) continue
        }
        if (distance < 18) m.aggro = true
        this.updateWildAttack(m, dx, dz, distance, dt)
      }
      m.lunge = Math.max(0, m.lunge - dt * 3.8)
      const hpRatio = m.hp / m.maxHp
      const weak = hpRatio < .4
      const activeSpeed = m.root > 0 ? .15 : (m.slow > 0 ? .5 : 1) * (weak ? .72 : 1) * (m.aggro ? 1.25 : .92)
      m.stride += dt * 5.2 * activeSpeed

      // Smooth shortest-angle yaw interpolation
      const targetYaw = Math.atan2(dx, dz)
      let deltaYaw = targetYaw - m.yaw
      while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2
      while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2
      m.yaw += deltaYaw * Math.min(1, dt * 8.5)

      const hopWave = Math.abs(Math.sin(visualTime * (weak ? 3.2 : 4.4) + m.phase))
      const hopHeight = m.root > 0 ? .015 : hopWave * (weak ? .11 : .18)
      const groundY = this.groundHeight(m.x, m.z)
      m.group.position.set(m.x, groundY + hopHeight, m.z)

      // Attack telegraph wind-up synced with encounter windup
      const windup = m.windup > 0 ? Math.min(1, m.windup * 1.4) : 0
      const forwardLean = (m.aggro && !m.root ? .09 : .02) + m.lunge * .26 - windup * .18 - m.hurt * .8
      m.group.rotation.set(forwardLean, m.yaw, Math.sin(m.stride) * .045 + m.hurt * 1.4)
      m.aura?.rotation.set(Math.PI / 2 + Math.sin(visualTime * 2.8) * .38, visualTime * 1.8 + m.phase, 0)

      // Squash & stretch on hop + hurt pop
      const stretch = 1 + (hopWave - .45) * (m.root > 0 ? .02 : .13) + m.lunge * .12 - m.hurt * .65
      const squash = 1 / Math.sqrt(Math.max(.65, stretch))
      m.body.scale.set(squash, stretch, squash)

      // Articulated limbs & head
      const swing = Math.sin(m.stride) * (m.root > 0 ? .08 : .42)
      m.leftFoot.position.z = .04 + swing * .26
      m.rightFoot.position.z = .04 - swing * .26
      m.leftFoot.position.y = .22 + Math.max(0, -swing) * .12
      m.rightFoot.position.y = .22 + Math.max(0, swing) * .12

      m.leftArm.rotation.x = -swing * .75 - windup * .7 - m.lunge * .5
      m.rightArm.rotation.x = swing * .75 - windup * .7 - m.lunge * .5
      m.head.rotation.x = (weak ? .14 : 0) + Math.sin(visualTime * 3.1 + m.phase) * .05 - windup * .12
      m.head.rotation.z = Math.sin(visualTime * 2.4 + m.phase) * .06
      m.tail.rotation.y = Math.sin(visualTime * (m.aggro ? 8.5 : 5.5) + m.phase) * .42
      m.tail.rotation.x = Math.cos(visualTime * 4.2 + m.phase) * .1

      // Species-specific silhouette accent motion
      if (isPiercing(m.species)) {
        m.accent.position.y = Math.sin(visualTime * 3.6 + m.phase) * .06
        m.accent.rotation.y = visualTime * 1.4 + m.phase
      } else if (m.species === 'crystal') {
        m.accent.position.y = Math.sin(visualTime * 3.6 + m.phase) * .07
      } else if (m.species === 'leaf') {
        m.accent.rotation.z = Math.sin(visualTime * 3.2 + m.phase) * .12
      } else if (m.species === 'aqua') {
        m.accent.rotation.z = Math.sin(visualTime * 5 + m.phase) * .1
      }

      // Encounter attack telegraph ring
      m.warning.visible = m.windup > 0
      if (m.warning.visible) {
        const attack = wildAttacks[m.species]
        m.warning.position.set(m.x, groundY + .19, m.z)
        m.warning.scale.setScalar(attack.kind === 'melee' ? (m.apex ? attack.range * 1.15 : attack.range) : m.apex ? 1.8 : 1.15)
      }

      // Ground status ring (pinned to ground Y)
      m.statusRing.position.y = (.06 - hopHeight) / m.group.scale.y
      if (m.root > 0) {
        m.statusRing.visible = true
        m.statusMat.color.set('#a8f08a')
        m.statusMat.opacity = .75
        m.statusRing.scale.setScalar(1.04 + Math.sin(visualTime * 9) * .05)
      } else if (m.burn > 0) {
        m.statusRing.visible = true
        m.statusMat.color.set('#ff8b4a')
        m.statusMat.opacity = .72
        m.statusRing.scale.setScalar(1 + Math.sin(visualTime * 12) * .08)
      } else if (m.slow > 0) {
        m.statusRing.visible = true
        m.statusMat.color.set('#66ddff')
        m.statusMat.opacity = .68
        m.statusRing.scale.setScalar(1 + Math.sin(visualTime * 6) * .05)
      } else {
        m.statusRing.visible = false
      }
    }
  }

  private updateWildAttack(m: Wild, dx: number, dz: number, distance: number, dt: number) {
    const attack = wildAttacks[m.species]
    if (m.root) {
      if (m.windup) {
        m.windup = 0
        m.attack = .65
      }
      return
    }
    const { arenaLimit, terrain, pace } = this.zone
    const player = this.camera.position
    if (m.windup) {
      m.windup = Math.max(0, m.windup - dt)
      if (m.windup) return
      m.attack = (m.apex ? 1.9 : attack.recovery) + (m.phase % .4)
      m.lunge = attack.kind === 'melee' ? 1 : .85
      if (attack.kind === 'melee') {
        const reach = m.apex ? attack.range * 1.15 : attack.range
        if (distance < reach && this.lift < .8 && !pathBlocked(m, player, 0, this.walls)) this.hurt(attack.damage)
        if (m.apex) {
          const pos = new T.Vector3(m.x, terrainHeight(terrain, m.x, m.z) + 1.4, m.z)
          const direction = m.aim.clone().sub(pos).normalize()
          for (const offset of [-.45, -.15, .15, .45]) {
            const velocity = direction.clone().applyAxisAngle(worldUp, offset).multiplyScalar(11)
            this.projectile('enemy', pos, velocity, roster[m.species].color, .24, 2.8, undefined, Math.round(attack.damage * .75))
          }
        }
      } else {
        const pos = new T.Vector3(m.x, terrainHeight(terrain, m.x, m.z) + (m.apex ? 1.8 : 1.34), m.z)
        const direction = m.aim.clone().sub(pos).normalize()
        const spread = m.apex
          ? (m.species === 'void' ? [-.42, -.21, 0, .21, .42] : m.species === 'aether' ? [-.30, -.10, .10, .30] : m.species === 'storm' ? [-.22, 0, .22] : [-.28, 0, .28])
          : m.species === 'solar' || m.species === 'void' ? [-.17, 0, .17]
          : m.species === 'plasma' || m.species === 'storm' ? [0, .09] : m.species === 'aqua' ? [0, .18] : [0]
        for (const offset of spread) {
          const velocity = direction.clone().applyAxisAngle(worldUp, offset).multiplyScalar(attack.speed)
          this.projectile('enemy', pos, velocity, roster[m.species].color, m.apex ? .25 : .17, 3.1, undefined, attack.damage)
        }
      }
      return
    }
    m.attack -= dt
    if (m.aggro && m.attack <= 0 && distance < attack.range && this.time >= this.nextWindup && !pathBlocked(m, player, 0, this.walls)) {
      m.windup = m.apex ? 1.3 : attack.windup
      m.aim.copy(this.camera.position).y -= .48
      this.nextWindup = this.time + .58
      return
    }
    const t = this.time * .8 + m.phase
    const radius = wildRadius(m.apex)
    const far = distance > 5.5
    let route = m.route
    if (m.aggro && (!route || this.time >= route.until || route.far !== far ||
      Math.hypot(player.x - route.goalX, player.z - route.goalZ) > 1.2 ||
      (route.waypoint && Math.hypot(route.waypoint.x - m.x, route.waypoint.z - m.z) < .16))) {
      const blocked = pathBlocked(m, player, far ? radius : 0, this.walls)
      const waypoint = blocked ? steerAroundWalls(m, player, radius, this.walls, arenaLimit) : null
      m.route = route = { until: this.time + .25, goalX: player.x, goalZ: player.z, far, waypoint }
    }
    const target = m.aggro ? route?.waypoint : null
    const routing = Boolean(target)
    const tx = target ? target.x - m.x : dx, tz = target ? target.z - m.z : dz
    const radial = !m.aggro ? 0 : routing ? 1 : attack.kind === 'melee' ? Number(distance > attack.range * .8)
      : distance > 9 ? 1 : distance < 5.5 ? -.72 : 0
    const strafe = !routing && m.aggro && attack.kind === 'ranged' ? Math.sin(t) * .55 : 0
    const speed = (m.slow ? .43 : 1) * (m.hp < m.maxHp * .37 ? .63 : 1) * attack.pace * pace * dt
    const length = Math.max(Math.hypot(tx, tz), speed, .001)
    let vx = (tx * radial - tz * strafe) / length
    let vz = (tz * radial + tx * strafe) / length
    for (const other of this.monsters) {
      if (other === m) continue
      const x = m.x - other.x, z = m.z - other.z, gap = Math.hypot(x, z)
      const separation = (1 - gap / 2.3) * (routing ? .35 : 1)
      if (gap > 0 && gap < 2.3) { vx += x / gap * separation; vz += z / gap * separation }
    }
    const position = moveCircleWalls(m.x, m.z, vx * speed, vz * speed, radius, this.walls, arenaLimit)
    m.x = position.x
    m.z = position.z
  }

  private applyReaction(m: Wild, reaction: NonNullable<ReturnType<typeof elementalReaction>>, shotDamage: number, species: Species) {
    const source = this.monsterCenter(m, new T.Vector3())
    const ring = source.clone()
    ring.y = this.groundHeight(m.x, m.z) + .24
    this.burst(ring, reaction.color, reaction.radius || 1.8, .45, true)
    this.reactionNotice = { text: reaction.label, color: reaction.color, until: this.time + 1.35 }
    this.sound('reaction')
    for (const other of [...this.monsters]) {
      if (other === m) continue
      if (Math.hypot(other.x - source.x, other.z - source.z) >= reaction.radius ||
          hitsWall(source, this.monsterCenter(other, this.vec), this.walls, this.zone.terrain) !== null) continue
      if (reaction.push) this.displace(other, source.x, source.z, reaction.push)
      this.damage(other, shotDamage * reaction.bonus * .65 * elementalMultiplier(species, other.species, other.apex), species)
    }
  }

  private updateShots(dt: number) {
    const terrain = this.zone.terrain
    for (const shot of this.shots) {
      if (!this.playing) break
      shot.life -= dt
      if (shot.life <= 0) continue
      const pos = shot.mesh.position
      if (shot.species === 'leaf' || shot.species === 'umbra' || shot.species === 'void') {
        let nearest: Wild | undefined
        let best = shot.species === 'void' ? 6.2 : shot.species === 'umbra' ? 5.5 : 4.4
        for (const m of this.monsters) {
          if (shot.hit.has(m)) continue
          const center = this.monsterCenter(m, this.vec)
          const length = center.distanceTo(pos)
          if (length >= best || hitsWall(pos, center, this.walls, terrain) !== null) continue
          if (center.sub(pos).dot(shot.velocity) > 0) { nearest = m; best = length }
        }
        if (nearest) {
          const speed = shot.velocity.length()
          shot.velocity.lerp(this.monsterCenter(nearest, this.vec).sub(pos).normalize().multiplyScalar(speed), Math.min(1, dt * 9))
          shot.mesh.quaternion.setFromUnitVectors(shotAxis, shotDirection.copy(shot.velocity).normalize())
        }
        shot.mesh.rotateZ(dt * 15)
      }
      const { start: old, end } = shotSegment
      old.copy(pos)
      pos.addScaledVector(shot.velocity, dt)
      const wallHit = hitsWall(old, pos, this.walls, terrain)
      if (wallHit !== null) pos.lerp(old, 1 - wallHit)
      end.copy(pos)
      if (shot.kind === 'enemy') {
        const feet = shotTarget.copy(this.camera.position)
        feet.y -= .64
        if (shotSegment.closestPointToPoint(feet, true, this.vec).distanceToSquared(feet) < .43 &&
            hitsWall(old, feet, this.walls, terrain) === null) {
          shot.life = 0
          this.hurt(shot.damage)
        }
      } else {
        const contacts: { m: Wild | null; depth: number }[] = []
        for (const m of this.monsters) {
          if (shot.hit.has(m)) continue
          const center = this.monsterCenter(m, this.vec)
          const depth = shotSegment.closestPointToPointParameter(center, true)
          const radiusSquared = ammoHitRadiusSquared * m.group.scale.x ** 2
          if (shotSegment.at(depth, shotPoint).distanceToSquared(center) < radiusSquared &&
              hitsWall(old, center, this.walls, terrain) === null) contacts.push({ m, depth })
        }
        if (this.spark) {
          const depth = shotSegment.closestPointToPointParameter(this.spark.position, true)
          if (shotSegment.at(depth, shotPoint).distanceToSquared(this.spark.position) < sparkRadius ** 2 &&
              hitsWall(old, this.spark.position, this.walls, terrain) === null) contacts.push({ m: null, depth })
        }
        contacts.sort((a, b) => a.depth - b.depth)
        for (const { m, depth } of contacts) {
          const shotPiercing = Boolean(shot.piercing || (shot.species && isPiercing(shot.species)))
          if (!m) {
            this.popSpark()
            if (!shotPiercing) { shot.life = 0; break }
            continue
          }
          if (m.hp <= 0) continue
          if (!shot.species) continue
          const point = shotSegment.at(depth, shotPoint)
          shot.hit.add(m)
          this.burst(point, roster[shot.species].color, .62, .24)
          const reaction = elementalReaction(shot.species, {
            burn: m.burnIsVenom ? 0 : m.burn, slow: m.slow, root: m.root, shock: m.shock, venom: m.venom,
          })
          if (reaction) {
            m[reaction.consume] = 0
            if (reaction.consume === 'venom' && m.burnIsVenom) m.burn = 0
          }
          if (shot.species === 'pyro') applyBurn(m, 1.4, 5.5 * shot.levelMultiplier)
          if (shot.species === 'venom') { applyBurn(m, 2.2, 6.5 * shot.levelMultiplier, true); m.slow = Math.max(m.slow, 1.2) }
          if (shot.species === 'magma') applyBurn(m, 2.4, 7.5 * shot.levelMultiplier)
          if (shot.species === 'volt' || shot.species === 'storm') m.shock = 4
          if (shot.species === 'aqua') m.slow = Math.max(m.slow, 2.2)
          if (shot.species === 'cryo') m.slow = Math.max(m.slow, 1.1)
          if (shot.species === 'coral' || shot.species === 'chrono') {
            m.slow = Math.max(m.slow, shot.species === 'coral' ? 1.8 : 2.6)
          }
          if (shot.species === 'umbra') {
            m.slow = Math.max(m.slow, 1.8)
            this.repair(2)
          }
          if (shot.species === 'terra' || shot.species === 'steel') {
            this.displace(m, point.x - shot.velocity.x, point.z - shot.velocity.z, shot.species === 'terra' ? 2.1 : 1.8)
          }
          const critical = isCriticalHit(point.y, m.group.position.y, 1.8 * m.group.scale.y)
          const directDamage = shot.damage * elementalMultiplier(shot.species, m.species, m.apex)
          this.damage(m, directDamage * (critical ? criticalMultiplier : 1), shot.species, critical)
          if (reaction) {
            this.damage(m, directDamage * reaction.bonus, shot.species)
            this.applyReaction(m, reaction, shot.damage, shot.species)
            if (reaction.push && m.hp > 0) this.displace(m, point.x - shot.velocity.x, point.z - shot.velocity.z, reaction.push)
          }
          if (shot.species === 'terra' || shot.species === 'magma' || shot.species === 'sand') {
            const radius = shot.species === 'terra' ? 2.8 : shot.species === 'magma' ? 2.6 : 2.3
            this.burst(point, roster[shot.species].color, radius, .32, true)
            for (const other of [...this.monsters]) {
              if (other !== m && Math.hypot(other.x - point.x, other.z - point.z) < radius) {
                this.displace(other, point.x, point.z, 1.2)
                this.damage(other, shot.damage * .45 * elementalMultiplier(shot.species, other.species, other.apex), shot.species)
              }
            }
          }
          if (shot.species === 'void') {
            this.burst(point, roster.void.color, 3.2, .3, true)
            for (const other of [...this.monsters]) {
              if (other !== m && Math.hypot(other.x - point.x, other.z - point.z) < 3.4) {
                this.displace(other, point.x, point.z, -1.6)
              }
            }
          }
          if (shot.splashRadius && shot.splashRadius > 0) {
            this.burst(point, roster[shot.species].color, shot.splashRadius, .34, true)
            for (const other of [...this.monsters]) {
              if (other !== m && Math.hypot(other.x - point.x, other.z - point.z) < shot.splashRadius) {
                this.displace(other, point.x, point.z, 1.4)
                this.damage(other, shot.damage * (shot.splashFactor ?? .55) * elementalMultiplier(shot.species, other.species, other.apex), shot.species)
              }
            }
          }
          if (shot.species === 'volt' || shot.species === 'storm') {
            const source = this.monsterCenter(m, shotTarget)
            const other = this.monsters.find(candidate => candidate !== m && Math.hypot(candidate.x - m.x, candidate.z - m.z) < 5.4 &&
              hitsWall(source, this.monsterCenter(candidate, this.vec), this.walls, terrain) === null)
            if (other) {
              const end = this.monsterCenter(other, this.vec)
              const bolt = this.projectileArc(point, end)
              this.bursts.push({ mesh: bolt, duration: .15, age: 0, size: 0 })
              this.damage(other, (shot.species === 'storm' ? 8 : 9) * shot.levelMultiplier * elementalMultiplier(shot.species, other.species, other.apex), shot.species)
            }
          }
          if (!shotPiercing) { shot.life = 0; break }
        }
      }
      if (shot.life > 0 && wallHit !== null) {
        this.burst(pos, shot.species ? roster[shot.species].color : '#ffbe92', .38, .2)
        shot.life = 0
      }
      if (pos.y < terrainHeight(terrain, pos.x, pos.z) + .08) shot.life = 0
    }
    this.shots = this.shots.filter(shot => {
      if (shot.life > 0) return true
      this.removeShot(shot)
      return false
    })
  }

  private removeShot(shot: Shot) {
    shot.mesh.removeFromParent()
    const detail = shot.mesh.children[0]
    if (detail instanceof T.Mesh && detail.material instanceof T.MeshBasicMaterial) detail.material.dispose()
  }

  private projectileArc(a: T.Vector3, b: T.Vector3) {
    const mesh = new T.Mesh(shotGeometry, new T.MeshBasicMaterial({ color: roster.volt.color, transparent: true }))
    mesh.position.copy(a).lerp(b, .5)
    mesh.scale.set(.085, .085, a.distanceTo(b) * .58)
    mesh.quaternion.setFromUnitVectors(shotAxis, shotDirection.subVectors(b, a).normalize())
    this.scene.add(mesh)
    return mesh
  }

  private updateTags() {
    this.camera.updateMatrixWorld()
    for (const m of this.monsters) {
      const dist = this.camera.position.distanceTo(m.group.position)
      const projected = this.vec.set(m.x, m.group.position.y + 2.24 * m.group.scale.x, m.z).project(this.camera)
      const visible = Math.abs(projected.x) < 1.02 && Math.abs(projected.y) < 1.02 && projected.z > 0 && projected.z < 1 && dist < 29
      m.tag.hidden = !visible
      if (!visible) continue
      const hp = m.hp / m.maxHp
      const px = T.MathUtils.clamp((projected.x * .5 + .5) * innerWidth, 56, innerWidth - 56)
      const py = T.MathUtils.clamp((.5 - projected.y * .5) * innerHeight, 74, innerHeight - 110)
      const scale = T.MathUtils.clamp(1.08 - (dist - 6) * .018, .78, 1.04)
      m.tag.style.transform = `translate(${px}px,${py}px) translate(-50%,-100%) scale(${scale.toFixed(3)})`
      m.tag.style.zIndex = String(Math.max(1, Math.round(100 - dist)))
      m.tag.style.setProperty('--hp', String(hp))
      const matchup = elementalMultiplier(this.species, m.species, m.apex)
      const warning = m.windup ? wildAttacks[m.species].label : ''
      const label = m.tag.querySelector('span')!
      const text = warning || (matchup > 1 ? `Weak to ${roster[this.species].element}` : matchup < 1 ? `Resists ${roster[this.species].element}` : '')
      if (label.textContent !== text) label.textContent = text
      m.tag.classList.toggle('charging', Boolean(warning))
      m.tag.classList.toggle('resists', matchup < 1)
      const status = m.venom > 0 ? 'VENOM' : m.shock > 0 ? 'SHOCKED' : m.root > 0 ? 'SNARED' : m.burn > 0 ? 'BURN' : m.slow > 0 ? 'SLOW' : ''
      const badge = m.tag.lastElementChild!
      if (badge.textContent !== status) badge.textContent = status
      m.tag.classList.toggle('has-status', Boolean(status))
    }
  }

  private updateDamageNumbers(dt: number) {
    this.damageNumbers = this.damageNumbers.filter(number => {
      number.age += dt
      const progress = number.age / .75
      if (progress >= 1) { number.node.remove(); return false }
      const projected = this.vec.copy(number.position)
      projected.y += .4 + .78 * progress
      projected.project(this.camera)
      number.node.hidden = projected.z < -1 || projected.z > 1 || Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1
      if (!number.node.hidden) {
        const x = (projected.x * .5 + .5) * innerWidth + number.offset * (19 + 20 * progress)
        const y = (.5 - projected.y * .5) * innerHeight
        number.node.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`
        number.node.style.opacity = String(Math.min(1, (1 - progress) * 2.8))
      }
      return true
    })
  }

  private frame(now: number) {
    this.frameId = undefined
    if (document.hidden || !this.running) return
    this.inFrame = true
    const dt = Math.min(.05, (now - (this.last || now)) / 1000)
    this.last = now
    if (this.playing) {
      const pausedComboTime = Math.min(dt, this.nextWave - this.time)
      if (pausedComboTime > 0 && (this.streak || this.overdrive)) {
        const { streak, expiresAt, overdriveUntil } = this.combo
        this.combo = {
          streak,
          expiresAt: expiresAt > this.time ? expiresAt + pausedComboTime : expiresAt,
          overdriveUntil: overdriveUntil > this.time ? overdriveUntil + pausedComboTime : overdriveUntil,
        }
      }
      this.time += dt
      const next = autoCycleSlot(this.party, this.active, this.time - this.lastSwitch)
      if (next !== this.active) {
        this.slot(next)
        this.sound('switch')
      }
      this.cooldowns = this.cooldowns.map(timer => Math.max(0, timer - dt))
      this.move(dt)
      if (this.nextWave && this.time >= this.nextWave) {
        this.nextWave = 0
        if (this.wave === this.zone.waves.length) this.levelComplete = true
        else {
          this.inWave = 0
          this.wave++
          this.spawnWave()
          const apex = this.zone.waves[this.wave - 1].apex
          this.message(apex ? `Final wave · Apex ${roster[apex].name}` : `Wave ${this.wave} · wild monsters incoming`)
        }
      }
      if (this.playing) {
        this.updateSpark()
        if (this.firing) this.fire()
        this.updateShots(dt)
        this.recoil *= Math.exp(-dt * 15)
        this.switchAnim = Math.max(0, this.switchAnim - dt * 5.2)
      }
    }
    const visualTime = this.time
    this.arena.update(visualTime)
    this.updateWild(dt, visualTime)
    if (this.playing) {
      this.bursts = this.bursts.filter(burst => {
        burst.age += dt
        const progress = burst.age / burst.duration
        if (progress >= 1) {
          burst.mesh.removeFromParent()
          burst.mesh.material.dispose()
          return false
        }
        if (burst.size) burst.mesh.scale.setScalar(.09 + burst.size * (1 - (1 - progress) ** 2))
        burst.mesh.material.opacity = 1 - progress
        return true
      })
    }
    this.updateHud()
    this.render(dt)
    this.inFrame = false
    this.requestFrame()
  }

  private render(dt = 0) {
    if (document.hidden) {
      this.needsRender = true
      return
    }
    this.needsRender = false
    const t = this.time
    const side = T.MathUtils.clamp(this.camera.aspect * .31, .28, .66)
    const gunScale = T.MathUtils.clamp(.76 + this.camera.aspect * .07, .78, .88)
    const dip = Math.sin(this.switchAnim * Math.PI) * .18
    const bobX = Math.cos(t * 6) * .014 * this.walkBob
    const bobY = Math.abs(Math.sin(t * 6)) * .016 * this.walkBob
    this.gun.group.position.set(side + Math.sin(t * 4.5) * .009 + bobX, -.47 + Math.sin(t * 3.8) * .007 + this.recoil * .045 - bobY - dip, -1.16 + this.recoil * .22)
    this.gun.group.scale.setScalar(gunScale)
    this.gun.group.rotation.set(.055 + this.recoil * .26 - dip * 1.1, .25, -.09 - this.recoil * .055)
    if (this.gunType === 'repeater' && (this.firing || this.recoil > .05)) {
      this.gun.rotary.rotation.z += dt * (10 + this.recoil * 18)
    }
    this.gun.core.emissiveIntensity = .71 + this.recoil * 1.2 + Math.sin(t * 3.8) * .08
    this.gun.group.visible = this.running
    this.tags.hidden = !this.running
    this.flash.visible = this.flashTime > 0
    if (this.running) {
      const intensity = this.flashTime / .095
      this.flash.scale.set(.08 + .17 * intensity, .08 + .17 * intensity, .19 + .17 * intensity)
      this.flash.material.opacity = .88 * intensity
      this.flashCore.material.opacity = intensity
      if (this.playing) this.flashTime = Math.max(0, this.flashTime - dt)
      this.updateTags()
      this.updateDamageNumbers(this.playing ? dt : 0)
    }
    this.renderer.render(this.scene, this.camera)
  }
}
