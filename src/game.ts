import * as T from 'three'
import { ammoHitRadiusSquared, piercingOrigin, targetDepth } from './aim'
import { height, makeArena, makeCreature, makeGun } from './art'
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

type Wild = ReturnType<typeof makeCreature> & {
  species: Species; hp: number; maxHp: number; tag: HTMLDivElement
  x: number; z: number; phase: number; attack: number; slow: number; root: number
  burn: number; hurt: number; aggro: boolean; pending: boolean
}
type Shot = {
  mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>; velocity: T.Vector3; life: number; kind: 'ammo' | 'sphere' | 'enemy'
  species?: Species; hit: Set<Wild>; target?: Wild; shake?: number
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
  dead = false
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
  private lift = 0
  private jumpSpeed = 0
  private last = 0
  private monsters: Wild[] = []
  private shots: Shot[] = []
  private bursts: Burst[] = []
  private damageNumbers: DamageNumber[] = []
  private respawns = 0
  private respawnTime = 0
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
    makeArena(this.scene)
    this.reset()
    this.resize()
    window.addEventListener('resize', () => this.resize())
    requestAnimationFrame(this.frame)
  }

  get species() { return this.party[this.active] ?? 'pyro' }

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
    this.cooldowns = [0, 0, 0, 0]
    this.active = this.score = this.caught = this.inWave = this.time = this.sphereTime = this.respawns = this.respawnTime = 0
    this.nextCapture = this.nextFire = this.recoil = this.flashTime = this.lift = this.jumpSpeed = this.yaw = 0
    this.hp = 100
    this.spheres = maxSpheres
    this.wave = 1
    this.dead = false
    this.pitch = -.077
    this.camera.position.set(0, 2.04, 7.5)
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
    this.slot(0)
    this.spawn('volt', -.17, -.9, .1)
    this.spawn('leaf', -4.5, -2.3, 2.3)
    this.spawn('cryo', 4.7, -3.5, 4.6)
    this.spawn('pyro', -5.8, -10, 6)
    this.spawn('aqua', 4.9, -13.4, 8)
  }

  slot(index: number) {
    const species = this.party[index]
    if (!species) return false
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
    if (this.running && this.lift === 0) this.jumpSpeed = 6.6
  }

  fire() {
    if (!this.running || this.time < this.nextFire) return
    const species = this.species, def = roster[species], profile = ammo[species]
    this.nextFire = this.time + def.rate
    this.recoil = profile.kick
    this.flashTime = .095
    this.flash.material.color.set(def.color)
    this.sound('shot', species)
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
    const direction = this.camera.getWorldDirection(new T.Vector3())
    const muzzle = this.gun.muzzle.getWorldPosition(new T.Vector3())
    const ray = new T.Ray(this.camera.position, direction)
    if (species === 'cryo') {
      const origin = piercingOrigin(ray, muzzle, this.vec)
      this.projectile('ammo', origin, direction.multiplyScalar(profile.speed), def.color, 1, ammoLife, species)
      return
    }
    let depth = profile.speed * ammoLife
    for (const m of this.monsters) {
      if (!m.pending) depth = targetDepth(ray, this.monsterCenter(m, this.vec), depth)
    }
    for (const spread of profile.spread) {
      const velocity = direction.clone().applyAxisAngle(worldUp, spread).multiplyScalar(depth)
        .add(this.camera.position).sub(muzzle).normalize().multiplyScalar(profile.speed)
      this.projectile('ammo', muzzle, velocity, def.color, 1, ammoLife, species)
    }
  }

  capture() {
    if (!this.running || this.time < this.nextCapture) return
    if (!this.spheres) { this.message('No spheres · recharging'); return }
    this.nextCapture = this.time + .43
    if (this.spheres === maxSpheres) this.sphereTime = 0
    this.spheres--
    const direction = this.camera.getWorldDirection(new T.Vector3())
    this.projectile('sphere', this.camera.position.clone().addScaledVector(direction, .7), direction.multiplyScalar(22), '#fff2b0', .17, 1.4)
    this.sound('throw')
  }

  ability() {
    if (!this.running || this.cooldowns[this.active] > 0) return
    const species = this.species, def = roster[species]
    this.sound('ability', species)
    this.cooldowns[this.active] = def.cooldown
    const radius = species === 'volt' ? 13 : species === 'cryo' ? 12 : 10
    const range = this.camera.position.clone()
    range.y = height(range.x, range.z) + .21
    this.burst(range, def.color, radius, .65, true)
    this.message(def.ability + (species === 'aqua' ? ' · suit repaired' : ' unleashed'))
    this.recoil = .6
    if (species === 'aqua') this.hp = Math.min(100, this.hp + 28)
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

  private resize() {
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(innerWidth, innerHeight)
  }

  private spawn(species: Species, x: number, z: number, phase: number) {
    const visual = makeCreature(species)
    visual.group.position.set(x, height(x, z), z)
    this.scene.add(visual.group)
    const tag = document.createElement('div')
    tag.className = 'wild-tag'
    tag.style.setProperty('--element', roster[species].color)
    tag.innerHTML = `<div><b>${roster[species].glyph}</b> ${roster[species].name}</div><i></i><small></small>`
    this.tags.append(tag)
    const maxHp = Math.min(126, 72 + (this.wave - 1) * 8)
    this.monsters.push({ ...visual, tag, x, z, species, phase, maxHp, hp: maxHp, attack: 2 + phase % 3, slow: 0, root: 0, burn: 0, hurt: 0, aggro: false, pending: false })
  }

  private removeWild(m: Wild) {
    m.group.removeFromParent()
    m.tag.remove()
  }

  private finishWild(m: Wild, captured: boolean) {
    this.removeWild(m)
    this.monsters = this.monsters.filter(other => m !== other)
    this.score += captured ? 150 : 100
    if (!captured) {
      this.spheres = Math.min(maxSpheres, this.spheres + 1)
      this.message(roster[m.species].name + ' driven off · +1 sphere')
      this.burst(m.group.position.clone().add(new T.Vector3(0, .65, 0)), roster[m.species].color, 1.5, .4)
    }
    this.inWave++
    this.respawns++
    if (!this.respawnTime) this.respawnTime = this.time + 2.8
    if (this.inWave === 5) {
      this.inWave = 0
      this.wave++
      this.hp = Math.min(100, this.hp + 15)
      this.respawns++
      this.message(`Wave ${this.wave} · reinforcements incoming`)
    }
  }

  private monsterCenter(m: Wild, out: T.Vector3) {
    return out.set(m.x, m.group.position.y + 1.02, m.z)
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
    if (m.hp === 0) this.finishWild(m, false)
  }

  private hurt(amount: number) {
    if (this.dead) return
    this.hp = Math.max(0, this.hp - amount)
    this.feedback('hurt')
    if (this.hp === 0) {
      this.dead = true
      this.running = false
      this.feedback('end')
    }
  }

  private projectile(kind: Shot['kind'], position: T.Vector3, velocity: T.Vector3, color: string, size: number, life: number, species?: Species) {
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
    this.shots.push({ mesh, velocity, life, kind, species, hit: new Set() })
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
    camera.position.y = height(camera.position.x, camera.position.z) + 2.04 + this.lift + (side || forward ? Math.sin(this.time * 13) * .042 : 0)
    camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
  }

  private updateWild(dt: number, visualTime: number) {
    for (const m of [...this.monsters]) {
      const dx = this.camera.position.x - m.x, dz = this.camera.position.z - m.z
      const distance = Math.hypot(dx, dz)
      if (this.running && !m.pending) {
        m.slow = Math.max(0, m.slow - dt)
        m.root = Math.max(0, m.root - dt)
        m.hurt = Math.max(0, m.hurt - dt)
        if (m.burn > 0) {
          m.burn -= dt
          this.damage(m, dt * 5.5)
          if (m.hp === 0) continue
        }
        if (distance < 6 || this.time > 2.4 + m.phase % 3 && distance < 21) m.aggro = true
        if (!m.root) {
          const chase = m.aggro && distance > (m.species === 'pyro' || m.species === 'leaf' ? 1.65 : 6.1)
          const speed = (m.slow ? .43 : 1) * (m.hp < m.maxHp * .37 ? .63 : 1)
          const t = this.time * .78 + m.phase
          const vx = chase ? dx / distance * 1.65 : Math.sin(t) * .46
          const vz = chase ? dz / distance * 1.65 : Math.cos(t * .8) * .36
          m.x = T.MathUtils.clamp(m.x + vx * speed * dt, -limit, limit)
          m.z = T.MathUtils.clamp(m.z + vz * speed * dt, -limit, limit)
        }
        m.attack -= dt
        if (m.aggro && m.attack <= 0 && distance < 17 && !m.root) {
          const melee = m.species === 'pyro' || m.species === 'leaf'
          if (melee && distance < 2.3 && this.lift < .8) {
            this.hurt(10 + this.wave)
            m.attack = 1.55
            m.hurt = .18
          } else if (!melee) {
            const pos = new T.Vector3(m.x, height(m.x, m.z) + 1.34, m.z)
            this.projectile('enemy', pos, this.camera.position.clone().add(new T.Vector3(0, -.24, 0)).sub(pos).normalize().multiplyScalar(7.3 + Math.min(4, this.wave * .55)), roster[m.species].color, .14, 3.1)
            m.attack = 2.4 + (m.phase % 3) * .5
          }
        }
      }
      if (m.pending) continue
      m.group.position.set(m.x, height(m.x, m.z) + Math.abs(Math.sin(visualTime * 4.3 + m.phase)) * (m.root ? .02 : .17), m.z)
      m.group.rotation.set(0, Math.atan2(dx, dz), Math.sin(visualTime * 6 + m.phase) * .038 + m.hurt * 1.55)
      m.tail.rotation.y = Math.sin(visualTime * 6 + m.phase) * .36
    }
  }

  private updateShots(dt: number) {
    for (const shot of this.shots) {
      shot.life -= dt
      const pos = shot.mesh.position
      if (shot.target) {
        const m = shot.target
        shot.shake = (shot.shake ?? 0) + dt
        const t = shot.shake
        pos.x = m.x + Math.sin(t * 25) * .14 * Math.sin(t * 4) ** 2
        pos.y = height(m.x, m.z) + .27 + Math.max(0, .75 - t * 3) + Math.abs(Math.sin(t * 9)) * .12
        shot.mesh.rotation.z = Math.sin(t * 23) * .39
        if (shot.life <= 0) {
          if (Math.random() < catchChance(m.hp, m.maxHp)) {
            const result = addCatch(this.party, m.species, this.active)
            if (result) {
              this.cooldowns[result.slot] = 0
              this.slot(this.active)
              this.caught++
              this.finishWild(m, true)
              this.message(result.replaced
                ? `Caught ${roster[m.species].name}! Replaced ${roster[result.replaced].name} in slot ${result.slot + 1}`
                : `Caught ${roster[m.species].name}! Added to slot ${result.slot + 1}`)
              this.burst(pos, '#fff2b0', 2.2, .52)
              this.sound('caught')
              continue
            }
          }
          m.pending = false
          m.group.visible = true
          m.aggro = true
          this.burst(pos, '#fff2b0', 1.0, .38)
          this.message(`${roster[m.species].name} broke free · weaken it first`)
          this.sound('escaped')
        }
        continue
      }
      if (shot.life <= 0) {
        if (shot.kind === 'sphere') this.miss()
        continue
      }
      if (shot.kind === 'sphere') {
        shot.velocity.y -= dt * 3.2
        shot.mesh.rotation.x += dt * 8
      }
      if (shot.species === 'leaf') {
        let nearest: Wild | undefined
        let best = 4.4
        for (const m of this.monsters) {
          if (m.pending || shot.hit.has(m)) continue
          const dist = this.vec.set(m.x, m.group.position.y + 1, m.z).sub(pos)
          const length = dist.length()
          if (length < best && dist.dot(shot.velocity) > 0) { nearest = m; best = length }
        }
        if (nearest) {
          const speed = shot.velocity.length()
          shot.velocity.lerp(this.vec.set(nearest.x, nearest.group.position.y + 1, nearest.z).sub(pos).normalize().multiplyScalar(speed), Math.min(1, dt * 9))
          shot.mesh.quaternion.setFromUnitVectors(shotAxis, shot.velocity.clone().normalize())
        }
        shot.mesh.rotateZ(dt * 15)
      }
      const old = pos.clone()
      pos.addScaledVector(shot.velocity, dt)
      const segment = new T.Line3(old, pos)
      if (shot.kind === 'enemy') {
        const feet = this.camera.position.clone()
        feet.y -= .64
        if (segment.closestPointToPoint(feet, true, this.vec).distanceToSquared(feet) < .43) {
          shot.life = 0
          this.hurt(7 + this.wave)
        }
      } else {
        const contacts = this.monsters.flatMap(m => {
          if (m.pending || shot.hit.has(m)) return []
          const center = this.monsterCenter(m, this.vec)
          const point = segment.closestPointToPoint(center, true, new T.Vector3())
          return point.distanceToSquared(center) < (shot.kind === 'sphere' ? 1.02 : ammoHitRadiusSquared) ? [{ m, point }] : []
        }).sort((a, b) => a.point.distanceToSquared(old) - b.point.distanceToSquared(old))
        for (const { m, point } of contacts) {
          if (shot.kind === 'sphere') {
            shot.target = m
            shot.life = 1.36
            m.pending = true
            m.group.visible = false
            this.burst(point, '#fff2b0', .95, .32)
            this.message('Sphere engaged…')
            this.sound('engage')
            break
          }
          if (!shot.species) continue
          shot.hit.add(m)
          this.burst(point, roster[shot.species].color, .62, .24)
          if (shot.species === 'pyro') m.burn = 1.4
          if (shot.species === 'aqua') m.slow = 2.2
          if (shot.species === 'cryo') m.slow = 1.1
          this.damage(m, roster[shot.species].damage, shot.species)
          if (shot.species === 'volt') {
            const other = this.monsters.find(candidate => candidate !== m && !candidate.pending && Math.hypot(candidate.x - m.x, candidate.z - m.z) < 5.4)
            if (other) {
              const end = other.group.position.clone().add(new T.Vector3(0, 1, 0))
              const bolt = this.projectileArc(point, end)
              this.bursts.push({ mesh: bolt, duration: .15, age: 0, size: 0 })
              this.damage(other, 9, shot.species)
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
    this.message('Sphere missed · aim at a wild monster')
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
      const projected = this.vec.set(m.x, m.group.position.y + 2.18, m.z).project(this.camera)
      const visible = !m.pending && Math.abs(projected.x) < 1 && Math.abs(projected.y) < 1 && projected.z > 0 && projected.z < 1 && this.camera.position.distanceTo(m.group.position) < 27
      m.tag.hidden = !visible
      if (!visible) continue
      const hp = m.hp / m.maxHp
      m.tag.style.transform = `translate(${(projected.x * .5 + .5) * innerWidth}px,${(.5 - projected.y * .5) * innerHeight}px) translate(-50%,-100%)`
      m.tag.style.setProperty('--hp', String(hp))
      m.tag.classList.toggle('weak', hp < .4)
      m.tag.lastElementChild!.textContent = hp < .4 ? `◈ ${Math.round(catchChance(m.hp, m.maxHp) * 100)}% catch` : ''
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
    if (this.running) {
      this.time += dt
      this.sphereTime += dt
      if (this.sphereTime >= 9) {
        this.sphereTime = 0
        this.spheres = Math.min(maxSpheres, this.spheres + 1)
      }
      this.cooldowns = this.cooldowns.map(timer => Math.max(0, timer - dt))
      this.move(dt)
      if (this.firing) this.fire()
      if (this.respawns && this.time >= this.respawnTime) {
        this.respawns--
        this.respawnTime = this.respawns ? this.time + 1.6 : 0
        if (this.monsters.length < 9) {
          const angle = this.yaw + (Math.random() - .5) * 2.5
          const radius = 10 + Math.random() * 8
          this.spawn((Object.keys(roster) as Species[])[Math.floor(Math.random() * 5)],
            T.MathUtils.clamp(this.camera.position.x - Math.sin(angle) * radius, -limit, limit),
            T.MathUtils.clamp(this.camera.position.z - Math.cos(angle) * radius, -limit, limit), Math.random() * 9)
        }
      }
      this.updateShots(dt)
      this.recoil *= Math.exp(-dt * 15)
    }
    this.updateWild(dt, this.running ? this.time : this.time === 0 ? now / 1000 : this.time)
    if (this.running) {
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
    const side = T.MathUtils.clamp(this.camera.aspect * .255, .20, .64)
    this.gun.group.position.set(side + Math.sin(t * 5) * .012, -.46 + Math.sin(t * 4) * .008 + this.recoil * .045, -1.13 + this.recoil * .22)
    this.gun.group.scale.setScalar(.90)
    this.gun.group.rotation.set(.065 + this.recoil * .26, .25, -.10 - this.recoil * .055)
    this.gun.core.emissiveIntensity = .71 + this.recoil * 1.2 + Math.sin(t * 3.8) * .08
    this.gun.group.visible = this.running
    this.tags.hidden = !this.running
    this.flash.visible = this.flashTime > 0
    if (this.running) {
      const intensity = this.flashTime / .095
      this.flash.scale.set(.08 + .17 * intensity, .08 + .17 * intensity, .19 + .17 * intensity)
      this.flash.material.opacity = .88 * intensity
      this.flashCore.material.opacity = intensity
      this.flashTime = Math.max(0, this.flashTime - dt)
      this.updateTags()
      this.updateDamageNumbers(dt)
    }
    this.updateHud()
    this.renderer.render(this.scene, this.camera)
    requestAnimationFrame(this.frame)
  }
}
