import * as T from 'three'
import { ammoHitRadiusSquared, piercingLaunch, targetDepth } from './aim'
import { height, makeArena, makeCreature, makeGun } from './art'
import { elementalMultiplier, waves, wildAttacks } from './encounters'
import type { ArenaHandle } from './art'
import { addCatch, catchChance, nextSlot, roster, startingParty } from './roster'
import type { Sound } from './audio'
import type { Species } from './roster'

const worldUp = new T.Vector3(0, 1, 0)
const shotGeometry = new T.IcosahedronGeometry(1, 1)
const dropGeometry = new T.SphereGeometry(1, 10, 7)
const leafGeometry = new T.SphereGeometry(1, 6, 4)
const shardGeometry = new T.OctahedronGeometry(1)
const shotAxis = new T.Vector3(0, 0, 1)
const ringGeometry = new T.TorusGeometry(1, .045, 5, 26)
const ammo = {
  pyro: { geometry: shotGeometry, shape: [.12, .12, .34], tail: 1.55, kick: .70, speed: 36, spread: [0] },
  aqua: { geometry: dropGeometry, shape: [.105, .105, .18], tail: .65, kick: 1, speed: 36, spread: [-.08, 0, .08] },
  volt: { geometry: shardGeometry, shape: [.075, .075, .62], tail: 1.25, kick: .76, speed: 55, spread: [0] },
  leaf: { geometry: leafGeometry, shape: [.18, .065, .26], tail: .85, kick: .60, speed: 36, spread: [0] },
  cryo: { geometry: shardGeometry, shape: [.145, .145, .43], tail: .75, kick: 1.16, speed: 36, spread: [0] },
} as const
const ammoLife = 1.3
const limit = 33
const maxSpheres = 5
const sphereGravity = 4.4
const sphereSpeed = 22
const captureDuration = 1.36
const captureColor = '#fff2b0'
const missedSphere = 'Sphere missed · aim at the monster or move closer'
const warningMaterial = new T.MeshBasicMaterial({ color: '#ffb047', transparent: true, depthWrite: false, toneMapped: false })

type Wild = ReturnType<typeof makeCreature> & {
  species: Species; hp: number; maxHp: number; tag: HTMLDivElement
  x: number; z: number; phase: number; attack: number; slow: number; root: number
  burn: number; hurt: number; aggro: boolean; pending: boolean; apex: boolean
  warning: T.Mesh; windup: number; aim: T.Vector3
  yaw: number; stride: number; lunge: number
}
type Shot = {
  mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>; velocity: T.Vector3; life: number; kind: 'ammo' | 'sphere' | 'enemy'
  species?: Species; hit: Set<Wild>; target?: Wild; shake?: number; trailTime?: number; enemyDamage: number
}
type Burst = { mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>; age: number; duration: number; size: number }
type DamageNumber = { node: HTMLDivElement; target: Wild; element: Species; amount: number; position: T.Vector3; age: number; offset: number }

export class Game {
  readonly camera = new T.PerspectiveCamera(63, 1, .05, 170)
  readonly renderer: T.WebGLRenderer
  readonly scene = new T.Scene()
  readonly gun = makeGun()
  readonly keys = new Set<string>()
  party = startingParty()
  cooldowns = [0, 0, 0, 0]
  active = 0
  hp = 100
  spheres = maxSpheres
  score = 0
  caught = 0
  wave = 1
  inWave = 0
  running = false
  pendingCatch: Species | null = null
  catchNotice: { text: string; tone: 'success' | 'miss'; until: number; slot?: number } | null = null
  result: 'won' | 'lost' | null = null
  firing = false
  yaw = 0
  pitch = -.05
  time = 0
  sphereTime = 0
  private nextFire = 0
  private nextCapture = 0
  private recoil = 0
  private flashTime = 0
  private readonly flash = new T.Mesh(shardGeometry, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }))
  private readonly flashCore = new T.Mesh(shardGeometry, new T.MeshBasicMaterial({ color: '#fff7da', transparent: true, depthWrite: false, toneMapped: false }))
  private switchAnim = 0
  private walkBob = 0
  private lift = 0
  private jumpSpeed = 0
  private last = 0
  private arena: ArenaHandle
  private monsters: Wild[] = []
  private shots: Shot[] = []
  private bursts: Burst[] = []
  private damageNumbers: DamageNumber[] = []
  private nextWave = 0
  private nextWindup = 0
  private readonly vec = new T.Vector3()
  private readonly shotMaterials = new Map<string, T.MeshBasicMaterial>()

  constructor(
    mount: HTMLElement, private readonly tags: HTMLElement,
    private readonly updateHud: () => void, private readonly message: (value: string) => void,
    private readonly feedback: (kind: 'hit' | 'defeat' | 'hurt' | 'end') => void,
    private readonly sound: (...sound: Sound) => void,
  ) {
    this.renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
    this.renderer.shadowMap.enabled = true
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
    this.reset()
    this.resize()
    window.addEventListener('resize', () => this.resize())
    requestAnimationFrame(this.frame)
  }

  get species() { return this.party[this.active] ?? 'pyro' }
  get playing() { return this.running && this.pendingCatch === null }
  get waveSize() { return waves[this.wave - 1].members.length }
  get breakSeconds() { return this.nextWave ? Math.max(0, Math.ceil(this.nextWave - this.time)) : 0 }

  reset() {
    for (const monster of this.monsters) this.removeWild(monster)
    for (const shot of this.shots) this.removeShot(shot)
    for (const burst of this.bursts) { burst.mesh.removeFromParent(); burst.mesh.material.dispose() }
    for (const { node } of this.damageNumbers) node.remove()
    this.monsters = []
    this.shots = []
    this.bursts = []
    this.damageNumbers = []
    this.party = startingParty()
    this.pendingCatch = this.catchNotice = null
    this.cooldowns = [0, 0, 0, 0]
    this.active = this.score = this.caught = this.inWave = this.time = this.sphereTime = this.nextWave = this.nextWindup = 0
    this.nextCapture = this.nextFire = this.recoil = this.flashTime = this.lift = this.jumpSpeed = this.yaw = 0
    this.hp = 100
    this.spheres = maxSpheres
    this.wave = 1
    this.result = null
    this.pitch = -.077
    this.camera.position.set(0, 2.04, 7.5)
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
    this.slot(0)
    this.spawnWave()
  }

  slot(index: number) {
    const species = this.party[index]
    if (!species) return false
    if (this.active !== index) this.switchAnim = 1
    this.active = index
    this.gun.core.color.set(roster[species].color)
    this.gun.core.emissive.set(roster[species].color)
    return true
  }

  cycle(direction: -1 | 1) { this.slot(nextSlot(this.party, this.active, direction)) }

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
    this.nextFire = this.time + def.rate
    this.recoil = profile.kick
    this.flashTime = .095
    this.flash.material.color.set(def.color)
    this.sound('shot', species)
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
    const direction = this.camera.getWorldDirection(new T.Vector3())
    const ray = new T.Ray(this.camera.position, direction)
    if (species === 'cryo') {
      const { origin, velocity } = piercingLaunch(ray, profile.speed)
      this.projectile('ammo', origin, velocity, def.color, 1, ammoLife, species)
      return
    }
    const muzzle = this.gun.muzzle.getWorldPosition(new T.Vector3())
    let depth = profile.speed * ammoLife
    for (const m of this.monsters) {
      if (!m.pending) depth = targetDepth(ray, this.monsterCenter(m, this.vec), depth, ammoHitRadiusSquared * m.group.scale.x ** 2)
    }
    for (const spread of profile.spread) {
      const velocity = direction.clone().applyAxisAngle(worldUp, spread).multiplyScalar(depth)
        .add(this.camera.position).sub(muzzle).normalize().multiplyScalar(profile.speed)
      this.projectile('ammo', muzzle, velocity, def.color, 1, ammoLife, species)
    }
  }

  capture() {
    if (!this.playing || this.time < this.nextCapture) return
    if (!this.spheres) { this.message('No spheres · recharging'); return }
    this.nextCapture = this.time + .43
    if (this.spheres === maxSpheres) this.sphereTime = 0
    this.spheres--
    const direction = this.camera.getWorldDirection(new T.Vector3())
    const origin = this.camera.position.clone().addScaledVector(direction, .7)
    const velocity = direction.multiplyScalar(sphereSpeed)
    velocity.y += 1
    this.projectile('sphere', origin, velocity, captureColor, .17, 1.4)
    this.sound('throw')
  }

  ability() {
    if (!this.playing || this.cooldowns[this.active] > 0) return
    const species = this.species, def = roster[species]
    this.sound('ability', species)
    this.cooldowns[this.active] = def.cooldown
    const radius = species === 'volt' ? 13 : species === 'cryo' ? 12 : 10
    const range = this.camera.position.clone()
    range.y = height(range.x, range.z) + .21
    this.burst(range, def.color, radius, .65, true)
    if (species === 'aqua') {
      const restored = this.repair(28)
      this.message(`${def.ability} · ${restored ? `+${restored} integrity` : 'suit at full integrity'}`)
    } else this.message(def.ability + ' unleashed')
    this.recoil = .6
    for (const m of [...this.monsters]) {
      const dx = m.x - range.x, dz = m.z - range.z, distance = Math.hypot(dx, dz)
      if (distance > radius || m.pending) continue
      if (species === 'volt' || species === 'cryo' || species === 'leaf') m.root = species === 'volt' ? 2.1 : 4
      if (species === 'pyro') m.burn = 3
      if (species === 'aqua' && distance > .1) {
        m.x = T.MathUtils.clamp(m.x + 3 * dx / distance, -limit, limit)
        m.z = T.MathUtils.clamp(m.z + 3 * dz / distance, -limit, limit)
        m.slow = 3
      }
      this.damage(m, { pyro: 35, aqua: 14, volt: 30, leaf: 17, cryo: 24 }[species], species)
    }
  }

  resolveCatch(replacement?: number) {
    const species = this.pendingCatch
    if (!species) return
    if (replacement === undefined) {
      this.pendingCatch = null
      this.showCatchNotice(`Released ${roster[species].name} · party unchanged`, 'success')
    } else if (this.linkCatch(species, replacement)) {
      this.pendingCatch = null
    }
    if (!this.pendingCatch && !this.monsters.length && this.wave === waves.length) this.end('won')
  }

  private showCatchNotice(text: string, tone: 'success' | 'miss', slot?: number) {
    this.catchNotice = { text, tone, slot, until: this.time + (tone === 'success' ? 4 : 2.3) }
  }

  private linkCatch(species: Species, replacement?: number) {
    const result = addCatch(this.party, species, replacement)
    if (!result) return false
    this.cooldowns[result.slot] = 0
    this.slot(this.active)
    const name = roster[species].name
    this.showCatchNotice(result.replaced
      ? `${name} replaced ${roster[result.replaced].name} in slot ${result.slot + 1}`
      : `Caught ${name}! Linked to slot ${result.slot + 1}`, 'success', result.slot)
    return true
  }

  private resize() {
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(innerWidth, innerHeight)
  }

  private repair(amount: number) {
    const restored = Math.min(100 - this.hp, amount)
    this.hp += restored
    return restored
  }

  private spawnWave() {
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
      const side = (i - (members.length - 1) / 2) * 3.8
      this.spawn(species, T.MathUtils.clamp(x - Math.cos(angle) * side, -limit, limit),
        T.MathUtils.clamp(z + Math.sin(angle) * side, -limit, limit), i, species === apex)
    })
    this.nextWindup = this.time + 1.6
  }

  private spawn(species: Species, x: number, z: number, index: number, apex: boolean) {
    const visual = makeCreature(species)
    if (apex) visual.group.scale.setScalar(1.5)
    visual.group.position.set(x, height(x, z), z)
    this.scene.add(visual.group)
    const warning = new T.Mesh(ringGeometry, warningMaterial)
    warning.rotation.x = -Math.PI / 2
    warning.visible = false
    this.scene.add(warning)
    const tag = document.createElement('div')
    tag.className = apex ? 'wild-tag apex' : 'wild-tag'
    tag.style.setProperty('--element', roster[species].color)
    tag.innerHTML = `<div><b>${roster[species].glyph}</b> ${apex ? 'Apex ' : ''}${roster[species].name}</div><i></i><span></span><small></small>`
    this.tags.append(tag)
    const maxHp = apex ? 180 : 64 + (this.wave - 1) * 12
    const phase = index * 2.3
    const yaw = Math.atan2(this.camera.position.x - x, this.camera.position.z - z)
    this.monsters.push({ ...visual, tag, warning, x, z, species, apex, phase, maxHp, hp: maxHp,
      attack: 1.5 + index * .55, windup: 0, aim: new T.Vector3(), slow: 0, root: 0, burn: 0, hurt: 0, aggro: false, pending: false, yaw, stride: phase, lunge: 0 })
  }

  private removeWild(m: Wild) {
    m.group.removeFromParent()
    m.warning.removeFromParent()
    m.statusMat.dispose()
    m.tag.remove()
  }

  private finishWild(m: Wild, captured = false) {
    this.removeWild(m)
    this.monsters = this.monsters.filter(other => m !== other)
    this.score += captured ? 150 : 100
    if (!captured) {
      this.spheres = Math.min(maxSpheres, this.spheres + 1)
      this.message(roster[m.species].name + ' driven off · +1 sphere')
      this.burst(m.group.position.clone().add(new T.Vector3(0, .65, 0)), roster[m.species].color, 1.5, .4)
    }
    this.inWave++
    if (this.monsters.length) return
    if (this.wave === waves.length) {
      if (!this.pendingCatch) this.end('won')
      return
    }
    for (const shot of this.shots) if (shot.kind === 'enemy') shot.life = 0
    this.nextWave = this.time + 4
    const restored = this.repair(22)
    this.message(`Wave cleared · ${restored ? `+${restored} integrity` : 'suit at full integrity'}`)
  }

  private monsterCenter(m: Wild, out: T.Vector3) {
    return out.set(m.x, m.group.position.y + 1.02 * m.group.scale.x, m.z)
  }

  private damage(m: Wild, amount: number, element?: Species) {
    if (m.pending || m.hp <= 0) return
    const dealt = Math.min(m.hp, amount)
    m.hp = Math.max(0, m.hp - amount)
    m.aggro = true
    if (element) {
      m.hurt = .19
      const recent = this.damageNumbers.find(number => number.target === m && number.element === element && number.age < .10)
      if (recent) {
        recent.amount += dealt
        recent.node.textContent = String(Math.ceil(recent.amount))
      } else {
        const node = document.createElement('div')
        node.className = 'damage-number'
        node.style.color = roster[element].color
        node.textContent = String(Math.ceil(dealt))
        this.tags.append(node)
        const previous = this.damageNumbers.find(number => number.target === m)
        const offset = previous?.offset === 1 ? -1 : 1
        this.damageNumbers.unshift({ node, target: m, element, amount: dealt, position: this.monsterCenter(m, new T.Vector3()), age: 0, offset })
      }
      this.feedback(m.hp === 0 ? 'defeat' : 'hit')
      this.sound('hit', element)
    }
    if (m.hp === 0) this.finishWild(m)
  }

  private hurt(amount: number) {
    if (!this.running) return
    this.hp = Math.max(0, this.hp - amount)
    this.feedback('hurt')
    if (this.hp === 0) this.end('lost')
  }

  private end(result: 'won' | 'lost') {
    this.result = result
    this.running = false
    this.feedback('end')
  }

  private projectile(kind: Shot['kind'], position: T.Vector3, velocity: T.Vector3, color: string, size: number, life: number, species?: Species, enemyDamage = 0) {
    let material = this.shotMaterials.get(color)
    if (!material) {
      material = new T.MeshBasicMaterial({ color })
      this.shotMaterials.set(color, material)
    }
    const profile = species && ammo[species]
    const mesh = new T.Mesh(profile ? profile.geometry : shotGeometry, material)
    mesh.position.copy(position)
    mesh.scale.setScalar(size)
    if (kind !== 'sphere') {
      if (profile) {
        const [x, y, z] = profile.shape
        mesh.scale.set(x, y, z)
        const tail = new T.Mesh(shardGeometry, new T.MeshBasicMaterial({ color, transparent: true, opacity: .47, depthWrite: false }))
        tail.scale.set(.67, .67, profile.tail)
        tail.position.z = -profile.tail - .35
        mesh.add(tail)
      } else mesh.scale.z *= 1.3
      mesh.quaternion.setFromUnitVectors(shotAxis, velocity.clone().normalize())
    } else {
      const band = new T.Mesh(ringGeometry, new T.MeshBasicMaterial({ color: '#243c56' }))
      band.rotation.x = Math.PI / 2
      band.scale.setScalar(.92)
      mesh.add(band)
    }
    this.scene.add(mesh)
    this.shots.push({ mesh, velocity, life, kind, species, enemyDamage, hit: new Set() })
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

  private move(dt: number) {
    if (this.keys.has('ArrowLeft')) this.yaw += dt * 1.9
    if (this.keys.has('ArrowRight')) this.yaw -= dt * 1.9
    if (this.keys.has('ArrowUp')) this.look(0, -dt * 650)
    if (this.keys.has('ArrowDown')) this.look(0, dt * 650)
    const forward = Number(this.keys.has('KeyW')) - Number(this.keys.has('KeyS'))
    const side = Number(this.keys.has('KeyD')) - Number(this.keys.has('KeyA'))
    const speed = 6.4 * dt / (Math.hypot(forward, side) || 1)
    const camera = this.camera
    camera.position.x = T.MathUtils.clamp(camera.position.x + (side * Math.cos(this.yaw) - forward * Math.sin(this.yaw)) * speed, -limit, limit)
    camera.position.z = T.MathUtils.clamp(camera.position.z + (-side * Math.sin(this.yaw) - forward * Math.cos(this.yaw)) * speed, -limit, limit)
    if (this.lift > 0 || this.jumpSpeed > 0) {
      this.lift = Math.max(0, this.lift + this.jumpSpeed * dt)
      this.jumpSpeed -= 18 * dt
      if (this.lift === 0) this.jumpSpeed = 0
    }
    const moving = Boolean(side || forward)
    this.walkBob += ((moving ? 1 : 0) - this.walkBob) * Math.min(1, dt * 10)
    camera.position.y = height(camera.position.x, camera.position.z) + 2.04 + this.lift + Math.sin(this.time * 12) * .038 * this.walkBob
    camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
  }

  private updateWild(dt: number, visualTime: number) {
    for (const m of [...this.monsters]) {
      const dx = this.camera.position.x - m.x, dz = this.camera.position.z - m.z
      const distance = Math.hypot(dx, dz)
      if (this.playing && !m.pending) {
        m.slow = Math.max(0, m.slow - dt)
        m.root = Math.max(0, m.root - dt)
        m.hurt = Math.max(0, m.hurt - dt)
        if (m.burn > 0) {
          m.burn -= dt
          this.damage(m, dt * 5.5)
          if (m.hp === 0) continue
        }
        if (distance < 18) m.aggro = true
        this.updateWildAttack(m, dx, dz, distance, dt)
      }
      if (m.pending) continue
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
      const groundY = height(m.x, m.z)
      m.group.position.set(m.x, groundY + hopHeight, m.z)

      // Attack telegraph wind-up synced with encounter windup
      const windup = m.windup > 0 ? Math.min(1, m.windup * 1.4) : 0
      const forwardLean = (m.aggro && !m.root ? .09 : .02) + m.lunge * .26 - windup * .18 - m.hurt * .8
      m.group.rotation.set(forwardLean, m.yaw, Math.sin(m.stride) * .045 + m.hurt * 1.4)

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
      if (m.species === 'cryo') {
        m.accent.position.y = Math.sin(visualTime * 3.6 + m.phase) * .06
        m.accent.rotation.y = visualTime * 1.4 + m.phase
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
        m.warning.scale.setScalar(attack.kind === 'melee' ? attack.range : m.apex ? 1.8 : 1.15)
      }

      // Ground status / catchable indicator ring (pinned to ground Y)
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
      } else if (weak) {
        m.statusRing.visible = true
        m.statusMat.color.set('#ffd878')
        m.statusMat.opacity = .48 + Math.sin(visualTime * 6.5 + m.phase) * .22
        m.statusRing.scale.setScalar(1.02 + Math.sin(visualTime * 6.5 + m.phase) * .08)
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
    if (m.windup) {
      m.windup = Math.max(0, m.windup - dt)
      if (m.windup) return
      m.attack = attack.recovery + (m.phase % .4)
      m.lunge = attack.kind === 'melee' ? 1 : .85
      if (attack.kind === 'melee') {
        if (distance < attack.range && this.lift < .8) this.hurt(attack.damage)
      } else {
        const pos = new T.Vector3(m.x, height(m.x, m.z) + (m.apex ? 1.8 : 1.34), m.z)
        const direction = m.aim.clone().sub(pos).normalize()
        const spread = m.apex ? [-.28, 0, .28] : m.species === 'aqua' ? [0, .18] : [0]
        for (const offset of spread) {
          const velocity = direction.clone().applyAxisAngle(worldUp, offset).multiplyScalar(attack.speed)
          this.projectile('enemy', pos, velocity, roster[m.species].color, m.apex ? .25 : .17, 3.1, undefined, attack.damage)
        }
      }
      return
    }
    m.attack -= dt
    if (m.aggro && m.attack <= 0 && distance < attack.range && this.time >= this.nextWindup) {
      m.windup = m.apex ? 1.3 : attack.windup
      m.aim.copy(this.camera.position).y -= .48
      this.nextWindup = this.time + .58
      return
    }
    const t = this.time * .8 + m.phase
    const radial = !m.aggro ? 0 : attack.kind === 'melee' ? Number(distance > attack.range * .8)
      : distance > 9 ? 1 : distance < 5.5 ? -.72 : 0
    const strafe = m.aggro && attack.kind === 'ranged' ? Math.sin(t) * .55 : 0
    const speed = (m.slow ? .43 : 1) * (m.hp < m.maxHp * .37 ? .63 : 1) * attack.pace * dt
    const length = distance || 1
    let vx = (dx * radial - dz * strafe) / length
    let vz = (dz * radial + dx * strafe) / length
    for (const other of this.monsters) {
      if (other === m || other.pending) continue
      const x = m.x - other.x, z = m.z - other.z, gap = Math.hypot(x, z)
      if (gap > 0 && gap < 2.3) { vx += x / gap * (1 - gap / 2.3); vz += z / gap * (1 - gap / 2.3) }
    }
    m.x = T.MathUtils.clamp(m.x + vx * speed, -limit, limit)
    m.z = T.MathUtils.clamp(m.z + vz * speed, -limit, limit)
  }

  private updateShots(dt: number) {
    for (const shot of this.shots) {
      if (!this.running) break
      shot.life -= dt
      const pos = shot.mesh.position
      if (shot.target) {
        const m = shot.target
        shot.shake = (shot.shake ?? 0) + dt
        const t = shot.shake
        pos.x = m.x + Math.sin(t * 25) * .14 * Math.sin(t * 4) ** 2
        pos.y = height(m.x, m.z) + .27 + Math.max(0, .75 - t * 3) + Math.abs(Math.sin(t * 9)) * .12
        pos.z = m.z
        shot.mesh.rotation.z = Math.sin(t * 23) * .39
        if (Math.floor(t * 3) > Math.floor((t - dt) * 3)) this.burst(pos, captureColor, .7, .3)
        if (shot.life <= 0) {
          if (Math.random() < catchChance(m.hp, m.maxHp)) {
            this.caught++
            this.burst(pos, roster[m.species].color, 2.2, .52)
            this.sound('caught')
            if (!this.linkCatch(m.species)) {
              this.pendingCatch = m.species
              this.keys.clear()
              this.firing = false
            }
            this.finishWild(m, true)
            if (!this.playing) break
            continue
          }
          m.pending = false
          m.group.visible = true
          m.aggro = true
          this.burst(pos, '#ff9c85', 1.0, .38)
          this.showCatchNotice(`${roster[m.species].name} broke free · lower its HP for better odds`, 'miss')
          this.sound('escaped')
        }
        continue
      }
      if (shot.life <= 0) {
        if (shot.kind === 'sphere') this.miss()
        continue
      }
      if (shot.kind === 'sphere') {
        shot.mesh.rotation.x += dt * 8
        shot.trailTime = (shot.trailTime ?? 0) + dt
        if (shot.trailTime >= .055) {
          shot.trailTime -= .055
          this.burst(pos, captureColor, .11, .24)
        }
      }
      if (shot.species === 'leaf') {
        let nearest: Wild | undefined
        let best = 4.4
        for (const m of this.monsters) {
          if (m.pending || shot.hit.has(m)) continue
          const dist = this.monsterCenter(m, this.vec).sub(pos)
          const length = dist.length()
          if (length < best && dist.dot(shot.velocity) > 0) { nearest = m; best = length }
        }
        if (nearest) {
          const speed = shot.velocity.length()
          shot.velocity.lerp(this.monsterCenter(nearest, this.vec).sub(pos).normalize().multiplyScalar(speed), Math.min(1, dt * 9))
          shot.mesh.quaternion.setFromUnitVectors(shotAxis, shot.velocity.clone().normalize())
        }
        shot.mesh.rotateZ(dt * 15)
      }
      const old = pos.clone()
      pos.addScaledVector(shot.velocity, dt)
      if (shot.kind === 'sphere') {
        pos.y -= sphereGravity * dt * dt / 2
        shot.velocity.y -= sphereGravity * dt
      }
      const segment = new T.Line3(old, pos)
      if (shot.kind === 'enemy') {
        const feet = this.camera.position.clone()
        feet.y -= .64
        if (segment.closestPointToPoint(feet, true, this.vec).distanceToSquared(feet) < .43) {
          shot.life = 0
          this.hurt(shot.enemyDamage)
        }
      } else {
        const contacts = this.monsters.flatMap(m => {
          if (m.pending || shot.hit.has(m)) return []
          const center = this.monsterCenter(m, this.vec)
          const point = segment.closestPointToPoint(center, true, new T.Vector3())
          const radiusSquared = (shot.kind === 'sphere' ? 1.02 : ammoHitRadiusSquared) * m.group.scale.x ** 2
          return point.distanceToSquared(center) < radiusSquared ? [{ m, point }] : []
        }).sort((a, b) => a.point.distanceToSquared(old) - b.point.distanceToSquared(old))
        for (const { m, point } of contacts) {
          if (shot.kind === 'sphere') {
            shot.target = m
            shot.life = captureDuration
            m.pending = true
            m.windup = 0
            m.attack = .65
            m.warning.visible = false
            m.group.visible = false
            this.burst(point, captureColor, .95, .32)
            this.sound('engage')
            break
          }
          if (!shot.species) continue
          shot.hit.add(m)
          this.burst(point, roster[shot.species].color, .62, .24)
          if (shot.species === 'pyro') m.burn = 1.4
          if (shot.species === 'aqua') m.slow = 2.2
          if (shot.species === 'cryo') m.slow = 1.1
          this.damage(m, roster[shot.species].damage * elementalMultiplier(shot.species, m.species), shot.species)
          if (shot.species === 'volt') {
            const other = this.monsters.find(candidate => candidate !== m && !candidate.pending && Math.hypot(candidate.x - m.x, candidate.z - m.z) < 5.4)
            if (other) {
              const end = this.monsterCenter(other, new T.Vector3())
              const bolt = this.projectileArc(point, end)
              this.bursts.push({ mesh: bolt, duration: .15, age: 0, size: 0 })
              this.damage(other, 9 * elementalMultiplier(shot.species, other.species), shot.species)
            }
          }
          if (shot.species !== 'cryo') { shot.life = 0; break }
        }
      }
      if (!shot.target && pos.y < height(pos.x, pos.z) + .08) shot.life = 0
      if (shot.life <= 0 && shot.kind === 'sphere') this.miss()
    }
    this.shots = this.shots.filter(shot => {
      if (shot.life > 0) return true
      this.removeShot(shot)
      return false
    })
  }

  private miss() {
    this.showCatchNotice(missedSphere, 'miss')
    this.sound('miss')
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
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), b.clone().sub(a).normalize())
    this.scene.add(mesh)
    return mesh
  }

  private updateTags() {
    this.camera.updateMatrixWorld()
    for (const m of this.monsters) {
      const dist = this.camera.position.distanceTo(m.group.position)
      const projected = this.vec.set(m.x, m.group.position.y + (m.pending ? 1.18 : 2.24) * m.group.scale.x, m.z).project(this.camera)
      const visible = Math.abs(projected.x) < 1.02 && Math.abs(projected.y) < 1.02 && projected.z > 0 && projected.z < 1 && dist < 29
      m.tag.hidden = !visible
      if (!visible) continue
      const hp = m.hp / m.maxHp
      m.tag.classList.toggle('capturing', m.pending)
      const px = T.MathUtils.clamp((projected.x * .5 + .5) * innerWidth, 56, innerWidth - 56)
      const py = T.MathUtils.clamp((.5 - projected.y * .5) * innerHeight, 74, innerHeight - 110)
      const scale = T.MathUtils.clamp(1.08 - (dist - 6) * .018, .78, 1.04)
      m.tag.style.transform = `translate(${px}px,${py}px) translate(-50%,-100%) scale(${scale.toFixed(3)})`
      m.tag.style.zIndex = String(Math.max(1, Math.round(100 - dist)))
      m.tag.style.setProperty('--hp', String(hp))
      m.tag.classList.toggle('weak', hp < .4)
      const matchup = elementalMultiplier(this.species, m.species)
      const warning = m.windup ? m.apex ? 'Ice fan · strafe' : wildAttacks[m.species].label : ''
      const label = m.tag.querySelector('span')!
      const text = m.pending ? '' : warning || (matchup > 1 ? `Weak to ${roster[this.species].element}` : matchup < 1 ? `Resists ${roster[this.species].element}` : '')
      if (label.textContent !== text) label.textContent = text
      m.tag.classList.toggle('charging', !m.pending && Boolean(warning))
      m.tag.classList.toggle('resists', matchup < 1)
      const status = m.root > 0 ? 'SNARED' : m.burn > 0 ? 'BURN' : m.slow > 0 ? 'SLOW' : ''
      const badge = m.tag.lastElementChild!
      badge.textContent = m.pending ? '◈ Catching…' : hp < .4
        ? `◈ ${Math.round(catchChance(m.hp, m.maxHp) * 100)}% CATCH${status ? ` · ${status}` : ''}`
        : status
      m.tag.classList.toggle('has-status', !m.pending && Boolean(status) && hp >= .4)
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

  private frame = (now: number) => {
    const dt = Math.min(.05, (now - (this.last || now)) / 1000)
    this.last = now
    if (this.playing) {
      this.time += dt
      this.sphereTime += dt
      if (this.sphereTime >= 9) {
        this.sphereTime = 0
        this.spheres = Math.min(maxSpheres, this.spheres + 1)
      }
      this.cooldowns = this.cooldowns.map(timer => Math.max(0, timer - dt))
      this.move(dt)
      if (this.firing) this.fire()
      if (this.nextWave && this.time >= this.nextWave) {
        this.nextWave = this.inWave = 0
        this.wave++
        this.spawnWave()
        const apex = waves[this.wave - 1].apex
        this.message(apex ? `Final wave · Apex ${roster[apex].name}` : `Wave ${this.wave} · wild monsters incoming`)
      }
      this.updateShots(dt)
      this.recoil *= Math.exp(-dt * 15)
      this.switchAnim = Math.max(0, this.switchAnim - dt * 5.2)
    }
    const visualTime = this.playing ? this.time : this.time === 0 ? now / 1000 : this.time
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
    const t = this.time
    const side = T.MathUtils.clamp(this.camera.aspect * .31, .28, .66)
    const gunScale = T.MathUtils.clamp(.76 + this.camera.aspect * .07, .78, .88)
    const dip = Math.sin(this.switchAnim * Math.PI) * .18
    const bobX = Math.cos(t * 6) * .014 * this.walkBob
    const bobY = Math.abs(Math.sin(t * 6)) * .016 * this.walkBob
    this.gun.group.position.set(side + Math.sin(t * 4.5) * .009 + bobX, -.47 + Math.sin(t * 3.8) * .007 + this.recoil * .045 - bobY - dip, -1.16 + this.recoil * .22)
    this.gun.group.scale.setScalar(gunScale)
    this.gun.group.rotation.set(.055 + this.recoil * .26 - dip * 1.1, .25, -.09 - this.recoil * .055)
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
    this.updateHud()
    this.renderer.render(this.scene, this.camera)
    requestAnimationFrame(this.frame)
  }
}
