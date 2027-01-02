import * as T from 'three'
import type { ArenaPalette, ArenaTheme } from './encounters'
import type { GunType } from './guns'
import { terrainHeight, wallHeights } from './maps'
import type { TerrainType, WallBox } from './maps'
import { roster } from './roster'
import type { Species } from './roster'

const sphere = new T.SphereGeometry(1, 12, 8)
const rock = new T.IcosahedronGeometry(1, 0)
const round = new T.IcosahedronGeometry(1, 1)
const box = new T.BoxGeometry(1, 1, 1)
const cone = new T.ConeGeometry(1, 1, 6)
const prism = new T.CylinderGeometry(.72, 1, 1, 8)
const crystal = new T.OctahedronGeometry(1)
const backdropRing = new T.TorusGeometry(1, .035, 6, 38)
const voidRingGeo = new T.TorusGeometry(.44, .06, 6, 18)
const apexCrownGeo = new T.TorusGeometry(.56, .065, 6, 20)
const statusRingGeo = new T.RingGeometry(.76, .94, 24)
statusRingGeo.rotateX(-Math.PI / 2)
const materials = new Map<T.ColorRepresentation, T.MeshStandardMaterial>()
const glowingMaterials = new Map<string, T.MeshStandardMaterial>()

export function paint(color: T.ColorRepresentation) {
  let material = materials.get(color)
  if (!material) {
    material = new T.MeshStandardMaterial({ color, flatShading: true, roughness: .83 })
    materials.set(color, material)
  }
  return material
}

function glowPaint(color: T.ColorRepresentation, intensity = .55) {
  const key = `${color}:${intensity}`
  let material = glowingMaterials.get(key)
  if (!material) {
    material = new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, flatShading: true, roughness: .35 })
    glowingMaterials.set(key, material)
  }
  return material
}

function shape(parent: T.Object3D, geometry: T.BufferGeometry, color: T.ColorRepresentation | T.Material,
  x: number, y: number, z: number, sx: number, sy: number, sz: number) {
  const mesh = new T.Mesh(geometry, color instanceof T.Material ? color : paint(color))
  mesh.position.set(x, y, z)
  mesh.scale.set(sx, sy, sz)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function batchScenery(group: T.Group) {
  const batches = new Map<string, T.Mesh<T.BufferGeometry, T.Material>[]>()
  group.updateMatrixWorld(true)
  group.traverse(node => {
    if (!(node instanceof T.Mesh)) return
    const key = [node.geometry.id, node.material.id, node.castShadow, node.receiveShadow].join(':')
    const batch = batches.get(key)
    if (batch) batch.push(node)
    else batches.set(key, [node])
  })
  const toLocal = group.matrixWorld.clone().invert()
  const matrix = new T.Matrix4()
  group.clear()
  for (const meshes of batches.values()) {
    const { geometry, material, castShadow, receiveShadow } = meshes[0]
    const batch = new T.InstancedMesh(geometry, material, meshes.length)
    batch.castShadow = castShadow
    batch.receiveShadow = receiveShadow
    meshes.forEach((mesh, i) => batch.setMatrixAt(i, matrix.multiplyMatrices(toLocal, mesh.matrixWorld)))
    group.add(batch)
  }
}

export type ArenaHandle = {
  setZone: (palette: ArenaPalette, terrain: TerrainType, walls: readonly WallBox[], limit: number) => void
  setShadows: (enabled: boolean) => void
  update: (time: number) => void
}

const groundColors: Record<TerrainType, [low: string, high: string, seam: string, wall: string, cap: string]> = {
  meadow: ['#82b663', '#568a48', '#d7ce96', '#657669', '#c1cb94'],
  canopy_hills: ['#4a8754', '#295338', '#a9ae62', '#5c6945', '#a5cd68'],
  basin_flats: ['#5c9f9d', '#3d7c92', '#a7c6ac', '#44707e', '#9debdc'],
  ruins_terrace: ['#b4a07e', '#807264', '#d2bf97', '#766a59', '#dcc198'],
  frost_ridge: ['#c0def1', '#e7f5ff', '#7db4d6', '#6b92b1', '#e1f8ff'],
  ember_crater: ['#58464b', '#402d37', '#ff943e', '#59434a', '#e88f57'],
  obsidian_canyon: ['#585065', '#373449', '#a47199', '#504357', '#a885b0'],
  nova_dunes: ['#ad86c0', '#735c9e', '#cbb2dc', '#706087', '#cda8e9'],
  astral_steps: ['#4e7393', '#34466e', '#83b2cb', '#455c80', '#9ed7e6'],
  solar_mesa: ['#ca8b51', '#a75f43', '#f0c786', '#9a6249', '#facf83'],
}

const atmosphere: Record<ArenaTheme, { sun: string; light: number; stars: number; motes: string }> = {
  glimmer: { sun: '#ffefc8', light: 1, stars: 0, motes: '#fff7c8' },
  canopy: { sun: '#eaffad', light: .72, stars: 0, motes: '#caff88' },
  basin: { sun: '#c0f5ff', light: .84, stars: 0, motes: '#8deeff' },
  ruins: { sun: '#ffe3ac', light: .63, stars: 0, motes: '#c8ffcb' },
  frost: { sun: '#e1faff', light: .78, stars: 0, motes: '#ecfaff' },
  ember: { sun: '#ffc183', light: 1.24, stars: 0, motes: '#ff9b4f' },
  obsidian: { sun: '#e0aaff', light: .36, stars: .52, motes: '#fc8cbe' },
  nova: { sun: '#f2b5ff', light: .48, stars: .76, motes: '#e0a4ff' },
  astral: { sun: '#afeaff', light: .56, stars: 1, motes: '#9ffbff' },
  solar: { sun: '#ffcb71', light: 1.45, stars: 0, motes: '#ffda74' },
}

function makeBackdrop(theme: ArenaTheme) {
  const group = new T.Group()
  const accent = glowPaint(atmosphere[theme].motes, .6)
  const bounds = new T.Box3()
  const clearance = 67
  for (let i = 0; i < 10; i++) {
    const a = (i + .5) * Math.PI / 5
    const radius = 72 + (i % 3) * 3
    const vignette = new T.Group()
    vignette.position.set(Math.sin(a) * radius, 1, -Math.cos(a) * radius)
    vignette.rotation.y = -a
    group.add(vignette)
    const s = .85 + (i % 4) * .15
    const prop = (geometry: T.BufferGeometry, material: string | T.Material,
      x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
      const mesh = shape(vignette, geometry, material, x * s, y * s, z * s, sx * s, sy * s, sz * s)
      mesh.castShadow = mesh.receiveShadow = false
      return mesh
    }
    switch (theme) {
      case 'canopy':
        for (const x of [-4, 3]) {
          prop(prism, '#446254', x, 5, 0, 1.3, 12, 1.45).rotation.z = x * .05
          prop(round, '#27654d', x, 11, 0, 6.2, 3.2, 5.8)
          prop(round, '#5ca765', x + 2, 13, -2, 4.8, 2.4, 4.2)
          prop(crystal, '#91c56b', x + 2, 7, 2, 1.1, 3.5, .38).rotation.z = .4
        }
        break
      case 'basin':
        prop(prism, '#567c8e', 1, 4, -2, 8, 12, 6)
        prop(prism, '#719b9f', 3, 9, -3, 5.6, 4.5, 4.5)
        for (let j = 0; j < 3; j++) {
          prop(box, j === 1 ? '#a1f1ec' : '#65c5e0', j - .5, 5.4, 3.1 + .23 * j, 1, 11, .45)
        }
        prop(round, '#84dadd', .5, .3, 4.8, 3.3, .42, 2.5)
        break
      case 'ruins':
        for (const x of [-4, 4]) {
          prop(box, '#a6a389', x, 1, 0, 3.4, 2, 3)
          prop(prism, '#788e79', x, 4, 0, 1.7, 8, 1.7).rotation.z = i % 3 === 0 ? x * .04 : 0
          prop(box, '#cbc19a', x, 7.5, 0, 2.9, 1, 2.5)
        }
        if (i % 3 !== 0) prop(box, '#a4ad89', 0, 8.5, 0, 11, 1.5, 2.7)
        prop(box, '#607763', -1, 1, 4, 3.6, 1.3, 2.1).rotation.y = .6
        break
      case 'frost':
        for (const sign of [-1, 1]) {
          prop(crystal, '#a3d8fa', sign * 4, 5, 0, 2.1, 8, 1.9).rotation.z = sign * .46
          prop(crystal, '#def8ff', sign * 6, 1.8, 2, 1.3, 3.5, 1.2).rotation.z = -sign * .46
        }
        break
      case 'ember':
        prop(cone, '#663f48', 0, 4.4, 0, 7, 13, 6)
        prop(prism, '#43303e', 0, 9, 0, 2.7, 2.2, 2.7)
        prop(cone, accent, .4, 5.2, 3.6, .9, 9.3, .72).rotation.x = -.3
        prop(round, '#92645e', -2, 12, -.3, 3, 1.4, 2.3)
        break
      case 'obsidian':
        for (let j = 0; j < 4; j++) {
          prop(crystal, j === 1 ? '#71527c' : '#312b49', (j - 1.5) * 3.3, 2.2 + j, j % 2, 2.8, 6 + j, 2.1)
            .rotation.z = -.59 + j * .14
        }
        break
      case 'nova':
        prop(rock, '#64578b', 0, 8.5, 0, 5.4, 4.8, 3.9).rotation.set(.34, i, .45)
        prop(crystal, accent, 1, 10, 1.2, 1.65, 3.2, 1.7)
        prop(rock, '#8571a6', -6.8, 5, 2, 2.1, 2.3, 2)
        prop(rock, '#736097', 6, 13, -1, 2.7, 2.3, 2.4)
        break
      case 'astral':
        prop(crystal, '#507aaa', 0, 9.4, 0, 2, 7.5, 2).rotation.z = -.18
        prop(backdropRing, accent, 0, 9.4, 0, 5.2, 5.2, 5.2).rotation.set(.65, .24, -.32)
        prop(backdropRing, '#adabf8', 0, 9.4, 0, 6.7, 6.7, 6.7).rotation.set(-.8, .24, .34)
        prop(crystal, '#b8f5ff', -6.2, 6.2, 2.1, .7, 2, .7)
        break
      case 'solar':
        prop(prism, '#a77353', 0, 2.3, 0, 8, 5.2, 5.7)
        prop(prism, '#ce955e', 0, 6.1, 0, 5.7, 3.4, 4.4)
        prop(prism, '#ebae67', 0, 8.4, 0, 3.9, 2.2, 3.5)
        prop(backdropRing, accent, 0, 12.1, 0, 3.2, 3.2, 3.2)
        prop(crystal, '#ffdc82', 0, 12.1, 0, 1.1, 2.1, 1.1)
        break
    }
    if (vignette.children.length) {
      bounds.setFromObject(vignette)
      const { x, z } = vignette.position
      const inwardX = x < 0 ? -bounds.max.x : bounds.min.x
      const inwardZ = z < 0 ? -bounds.max.z : bounds.min.z
      const offset = Math.abs(x) >= Math.abs(z)
        ? Math.max(0, clearance - inwardX) / Math.abs(x)
        : Math.max(0, clearance - inwardZ) / Math.abs(z)
      vignette.position.x += x * offset
      vignette.position.z += z * offset
    }
  }
  batchScenery(group)
  return group
}

export function makeArena(scene: T.Scene): ArenaHandle {
  const fog = new T.Fog('#a6e1dc', 54, 172)
  scene.fog = fog
  const sunDir = new T.Vector3(-19, 35, 14).normalize()
  const horizon = new T.Color(), midSky = new T.Color(), zenith = new T.Color()
  const sky = new T.Mesh(new T.SphereGeometry(218, 28, 16), new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: sunDir },
      uHorizon: { value: horizon },
      uMidSky: { value: midSky },
      uZenith: { value: zenith },
      uSunColor: { value: new T.Color() },
      uSunStrength: { value: 1 },
      uStars: { value: 0 },
    },
    vertexShader: 'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uHorizon, uMidSky, uZenith, uSunColor;
      uniform float uSunStrength, uStars;
      varying vec3 v;
      void main() {
        vec3 d = normalize(v);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.28, h));
        col = mix(col, uZenith, smoothstep(0.24, 0.82, h));
        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        float sunHalo = pow(sunDot, 12.0) * 0.34;
        float sunDisc = smoothstep(0.9965, 0.999, sunDot) * 0.85;
        float horizonWarm = (1.0 - smoothstep(0.0, 0.22, h)) * pow(max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0), 3.0) * 0.22;
        col += uSunColor * uSunStrength * (sunHalo + sunDisc + horizonWarm);
        if (uStars > 0.0) {
          vec3 cell = d * 140.0;
          vec3 id = floor(cell);
          float seed = fract(sin(dot(id, vec3(12.9898, 78.233, 45.164))) * 43758.5453);
          float star = 1.0 - smoothstep(0.04, 0.29, length(fract(cell) - 0.5));
          float band = exp(-abs(d.y - 0.32 + d.x * 0.3) * 11.0);
          col += uStars * smoothstep(0.01, 0.31, h) * (
            vec3(0.42, 0.26, 0.68) * band * (0.35 + 0.2 * sin(d.z * 9.0))
            + vec3(0.74, 0.9, 1.0) * star * step(0.96, seed));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  }))
  scene.add(sky)

  scene.add(new T.HemisphereLight('#fff8dc', '#3d8690', 1.95))
  const sun = new T.DirectionalLight('#ffefc8', 2.2)
  sun.position.copy(sunDir).multiplyScalar(106)
  sun.castShadow = true
  sun.shadow.camera.far = 210
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = .04
  sun.shadow.bias = -.00035
  scene.add(sun)

  // Subtle cool rim/fill light from opposite side for readable silhouettes
  const rim = new T.DirectionalLight('#9be5f2', .58)
  rim.position.set(24, 16, -22)
  scene.add(rim)

  let seed = 313
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const plane = new T.PlaneGeometry(220, 220, 154, 154).rotateX(-Math.PI / 2)
  const terrain = plane.toNonIndexed()
  plane.dispose()
  const v = terrain.attributes.position
  const colors = new T.Float32BufferAttribute(new Float32Array(v.count * 3), 3)
  terrain.setAttribute('color', colors)
  const color = new T.Color()
  const ground = new T.Mesh(terrain, new T.MeshStandardMaterial({ vertexColors: true, roughness: .96 }))
  ground.receiveShadow = true
  scene.add(ground)

  const cover = new T.Group()
  const wallMaterial = new T.MeshStandardMaterial({ roughness: .92 })
  const capMaterial = new T.MeshStandardMaterial({ roughness: .73 })
  let wallBatch: T.InstancedMesh | undefined
  let capBatch: T.InstancedMesh | undefined
  let previousWalls: readonly WallBox[] | undefined
  let previousTerrain: TerrainType | undefined
  let previousTint: string | undefined
  let previousLimit: number | undefined
  scene.add(cover)
  const meadow = new T.Group()
  const ridges = new T.Group()
  const backdrops = new Map<ArenaTheme, T.Group>()
  let activeBackdrop: T.Group | undefined
  scene.add(meadow, ridges)

  // Inner ridge crags
  for (let i = 0; i < 35; i++) {
    const a = i * Math.PI * 2 / 35, r = (69 + rand() * 11) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))
    const x = Math.cos(a) * r, z = Math.sin(a) * r
    const h = 4 + rand() * 12
    const crag = shape(ridges, rock, i % 3 === 0 ? '#528c92' : i % 3 === 1 ? '#6ca19d' : '#7cb0a2', x, 3.2, z, 3.2 + rand() * 5.8, h, 4 + rand() * 5)
    crag.rotation.y = rand() * 6
    crag.castShadow = crag.receiveShadow = false
  }

  // Distant outer mountain silhouettes for horizon parallax depth
  for (let i = 0; i < 24; i++) {
    const a = (i + .4) * Math.PI * 2 / 24, r = 103 + rand() * 26
    const x = Math.cos(a) * r, z = Math.sin(a) * r
    const h = 14 + rand() * 18
    const peak = shape(ridges, cone, i % 2 ? '#6ca8ae' : '#7db7b8', x, h * .42 - 1, z, 11 + rand() * 8, h, 10 + rand() * 7)
    peak.rotation.y = rand() * 6
    peak.castShadow = false
    peak.receiveShadow = false
    if (h > 22) {
      const cap = shape(ridges, cone, '#d7f3ef', x, h * .82 - 1, z, 4.2, h * .24, 3.9)
      cap.rotation.y = peak.rotation.y
      cap.castShadow = false
      cap.receiveShadow = false
    }
  }
  batchScenery(ridges)

  const height = (x: number, z: number) => terrainHeight('meadow', x, z)
  const north = -65, south = 65, west = -65, east = 65
  const landmarkClearances = [[1.5, north, 7], [west, -5, 5.5], [east, -9, 5.5], [0, south, 6]]
  for (let i = 0; i < 72; i++) {
    const a = rand() * Math.PI * 2
    const r = (63 + rand() * 7) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))
    const x = Math.cos(a) * r, z = Math.sin(a) * r
    if (landmarkClearances.some(([lx, lz, lr]) => Math.hypot(x - lx, z - lz) < lr)) continue
    const y = height(x, z), s = .65 + rand() * 1.25
    const trunk = shape(meadow, prism, '#8d6d49', x, y + 1.02 * s, z, .23 * s, 2.1 * s, .23 * s)
    trunk.rotation.z = .14
    for (let j = 0; j < 3; j++) {
      const branch = shape(meadow, cone, ['#379373', '#4ca67e', '#7fb977'][j], x - .13 * j, y + (1.95 + j * .64) * s, z, (1.44 - j * .23) * s, (1.83 - j * .14) * s, (1.4 - j * .23) * s)
      branch.rotation.y = i + j * .42
    }
  }

  // Crystal clusters
  const crystalGlow = glowPaint('#78ebf5', .42)
  for (const [x, z, s] of [[-65, 9, .6], [65, -24, .9], [-22, -65, 1.4], [24, -65, 1.5], [-65, -31, 1.8], [12, 65, .5], [65, 16, 1.2], [-22, 65, 1]]) {
    const y = height(x, z)
    const base = shape(meadow, rock, '#66818a', x, y + .25 * s, z, 1.05 * s, .55 * s, .85 * s)
    base.castShadow = base.receiveShadow = false
    for (let j = -1; j < 2; j++) {
      const gem = shape(meadow, crystal, j === 0 ? crystalGlow : '#41b4d0', x + j * .45 * s, y + .62 * s, z + j * .16, .32 * s, (1.25 - Math.abs(j) * .48) * s, .34 * s)
      gem.rotation.set(.16, .65, j * -.34)
      gem.castShadow = gem.receiveShadow = false
    }
  }
  batchScenery(meadow)

  // Landmark 1 (North): Sanctuary Gate with animated levitating crystal & halo
  const marker = new T.Group()
  marker.position.set(1.5, height(1.5, north), north)
  marker.rotation.y = -.12
  meadow.add(marker)
  shape(marker, prism, '#6b988c', 0, .32, 0, 5.5, .7, 3.6)
  shape(marker, prism, '#cabda5', 0, .78, 0, 4.3, .28, 2.65)
  const gateGlowMat = glowPaint('#b7f4f8', .75)
  const gateGoldMat = glowPaint('#f5d07a', .32)
  for (const x of [-3.1, 3.1]) {
    shape(marker, prism, '#536a76', x, 3, 0, .47, 4.7, .65).rotation.z = -.2 * Math.sign(x)
    shape(marker, box, '#f5ae68', x * .9, 4.4, .5, .56, .34, .18)
    shape(marker, crystal, glowPaint('#7ae5eb', .55), x * 1.13, 5.55, 0, .5, 1, .48)
  }
  const gateHalo = shape(marker, new T.TorusGeometry(2.05, .22, 6, 16), gateGoldMat, 0, 3.7, 0, 1, 1, 1)
  gateHalo.rotation.z = .26
  const gateCore = shape(marker, crystal, gateGlowMat, 0, 3.7, 0, .78, 1.48, .68)
  const gateBaseRing = new T.Mesh(new T.RingGeometry(1.4, 1.9, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#9cf3f5', transparent: true, opacity: .45 }))
  gateBaseRing.position.y = .95
  marker.add(gateBaseRing)

  // Landmark 2 (West): Amber Waystone Cairn
  const westCairn = new T.Group()
  westCairn.position.set(west, height(west, -5), -5)
  westCairn.rotation.y = .45
  meadow.add(westCairn)
  shape(westCairn, prism, '#6f7e82', 0, .35, 0, 3.1, .75, 3.1)
  shape(westCairn, prism, '#938b7d', 0, .95, 0, 2.1, .55, 2.1)
  shape(westCairn, prism, '#566873', 0, 2.5, 0, .7, 2.9, .7)
  const westGem = shape(westCairn, crystal, glowPaint('#ffb45c', .75), 0, 4.8, 0, .62, 1.18, .62)
  const westRing = shape(westCairn, new T.TorusGeometry(1.32, .12, 6, 16), glowPaint('#ffd878', .35), 0, 4.7, 0, 1, 1, 1)
  westRing.rotation.x = .95

  // Landmark 3 (East): Frostspire Obelisk Beacon
  const eastBeacon = new T.Group()
  eastBeacon.position.set(east, height(east, -9), -9)
  eastBeacon.rotation.y = -.35
  meadow.add(eastBeacon)
  shape(eastBeacon, prism, '#5d7b89', 0, .35, 0, 3.2, .75, 3.2)
  shape(eastBeacon, prism, '#496372', 0, 2.6, 0, .82, 4.1, .82)
  for (const s of [-1, 1]) {
    const fin = shape(eastBeacon, crystal, '#70c4db', s * 1.15, 2.2, 0, .36, 1.45, .36)
    fin.rotation.z = s * -.22
  }
  const eastGem = shape(eastBeacon, crystal, glowPaint('#7ff0ff', .8), 0, 5.5, 0, .65, 1.35, .65)
  const eastRing = shape(eastBeacon, new T.TorusGeometry(1.35, .11, 6, 16), glowPaint('#a8f4ff', .4), 0, 5.4, 0, 1, 1, 1)
  eastRing.rotation.x = 1.1

  // Landmark 4 (South): Reserve Arrival Pad behind spawn
  const southPad = new T.Group()
  southPad.position.set(0, height(0, south), south)
  meadow.add(southPad)
  shape(southPad, prism, '#7c8f88', 0, .18, 0, 4.4, .36, 4.4)
  shape(southPad, prism, '#c8bea3', 0, .38, 0, 3.4, .18, 3.4)
  const lanternMat = glowPaint('#ffe088', .85)
  for (const [lx, lz] of [[-2.9, -2.1], [2.9, -2.1], [-2.9, 2.1], [2.9, 2.1]]) {
    shape(southPad, prism, '#4c6270', lx, 1.05, lz, .24, 1.75, .24)
    const tip = shape(southPad, crystal, lanternMat, lx, 2.15, lz, .26, .34, .26)
    tip.castShadow = tip.receiveShadow = false
  }

  // Perimeter pylons are positioned on the current zone's square boundary.
  const pylons = [-1, 1].flatMap(side => [-.67, -.33, 0, .33, .67].flatMap(offset => [[side, offset], [offset, side]]))
  const pylonPosts = new T.InstancedMesh(prism, paint('#576f79'), pylons.length)
  const pylonTips = new T.InstancedMesh(crystal, glowPaint('#8de8dc', .5), pylons.length)
  pylonPosts.castShadow = pylonPosts.receiveShadow = true
  scene.add(pylonPosts, pylonTips)
  const setInstance = (batch: T.InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    instance.position.set(x, y, z)
    instance.scale.set(sx, sy, sz)
    instance.updateMatrix()
    batch.setMatrixAt(i, instance.matrix)
  }
  const instance = new T.Object3D()
  const refreshInstances = (batch: T.InstancedMesh) => {
    batch.instanceMatrix.needsUpdate = true
    batch.computeBoundingSphere()
  }

  // Grass tufts & wildflowers
  const grass = new T.InstancedMesh(cone, paint('#ffffff'), 1380)
  const flowers = new T.InstancedMesh(rock, paint('#ffffff'), 240)
  const obj = new T.Object3D()
  for (let i = 0; i < grass.count; i++) {
    const x = (rand() - .5) * 59, z = (rand() - .55) * 61
    const onTrail = Math.abs(x - 3.2 * Math.sin((z - 4) * .16)) < 2
    obj.position.set(x, height(x, z) + .07, z)
    obj.rotation.set(.18, rand() * 6, (rand() - .5) * .56)
    obj.scale.set(.075, onTrail ? .045 : .13 + rand() * .35, .045)
    obj.updateMatrix()
    grass.setMatrixAt(i, obj.matrix)
    grass.setColorAt(i, color.set(i % 3 ? '#739f48' : '#bad56b'))
    if (i < flowers.count) {
      obj.position.y += onTrail ? -.23 : .12
      obj.scale.set(.09, .1, .09)
      obj.updateMatrix()
      flowers.setMatrixAt(i, obj.matrix)
      flowers.setColorAt(i, color.set(['#fff2ab', '#fa9ea8', '#e2ddfd'][i % 3]))
    }
  }
  scene.add(grass, flowers)

  // Floating Glimmerfields pollen/sparkle motes
  const moteCount = 90
  const motePositions = new Float32Array(moteCount * 3)
  const moteGround = new Float32Array(moteCount)
  const moteBase: [number, number, number, number][] = []
  for (let i = 0; i < moteCount; i++) {
    const x = (rand() - .5) * 58
    const z = (rand() - .5) * 58
    const y = 1.1 + rand() * 5.2
    const phase = rand() * Math.PI * 2
    moteBase.push([x, y, z, phase])
    motePositions[i * 3] = x
    motePositions[i * 3 + 1] = y
    motePositions[i * 3 + 2] = z
  }
  const moteGeo = new T.BufferGeometry()
  moteGeo.setAttribute('position', new T.BufferAttribute(motePositions, 3))
  let moteMap: T.CanvasTexture | null = null
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 32
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 15)
      grad.addColorStop(0, 'rgba(255,252,224,1)')
      grad.addColorStop(.45, 'rgba(255,244,185,.65)')
      grad.addColorStop(1, 'rgba(255,244,185,0)')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, 32, 32)
      moteMap = new T.CanvasTexture(canvas)
    }
  }
  const motes = new T.Points(moteGeo, new T.PointsMaterial({
    color: '#fff7c8',
    size: .42,
    map: moteMap,
    transparent: true,
    opacity: .78,
    depthWrite: false,
    blending: T.AdditiveBlending,
  }))
  scene.add(motes)

  // Layered drifting clouds (sunlit top puff + softer underbelly)
  const cloudGroup = new T.Group()
  scene.add(cloudGroup)
  const cloudTop = new T.MeshBasicMaterial({ color: '#f3fdf4', fog: false })
  const cloudShade = new T.MeshBasicMaterial({ color: '#cde8e2', fog: false })
  const cloudSpecs: [number, number, number, number][] = [
    [-30, 17, -53, 1.6], [26, 19, -58, 1.8], [2, 22, -78, 2.2],
    [-57, 24, -38, 2.3], [49, 25, -39, 1.8], [-38, 27, 40, 2], [39, 23, 40, 2],
    [-6, 26, 56, 2.1],
  ]
  for (const [x, y, z, s] of cloudSpecs) {
    const c = new T.Group()
    c.position.set(x, y, z)
    for (let j = -2; j <= 2; j++) {
      const puff = shape(c, round, cloudTop, j * s * 1.55, -Math.abs(j) * .18, j * .22, s * 1.8, s * (.72 - .1 * Math.abs(j)), s * .85)
      puff.castShadow = false
      puff.receiveShadow = false
      if (Math.abs(j) <= 1) {
        const under = shape(c, round, cloudShade, j * s * 1.45, -.38 * s, j * .22, s * 1.55, s * .36, s * .72)
        under.castShadow = false
        under.receiveShadow = false
      }
    }
    cloudGroup.add(c)
  }
  batchScenery(cloudGroup)

  return {
    setShadows(enabled) { sun.castShadow = enabled },
    setZone(palette, profileType, walls, limit) {
      const { theme } = palette
      const profile = atmosphere[theme]
      const terrainChanged = previousTerrain !== profileType
      const limitChanged = previousLimit !== limit
      meadow.visible = grass.visible = flowers.visible = theme === 'glimmer'
      cloudGroup.visible = profile.stars === 0
      let backdrop: T.Group | undefined
      if (theme !== 'glimmer') {
        backdrop = backdrops.get(theme)
        if (!backdrop) {
          backdrop = makeBackdrop(theme)
          backdrops.set(theme, backdrop)
        }
      }
      if (activeBackdrop !== backdrop) {
        activeBackdrop?.removeFromParent()
        if (backdrop) scene.add(backdrop)
        activeBackdrop = backdrop
      }
      sky.material.uniforms.uStars.value = profile.stars
      sky.material.uniforms.uSunStrength.value = profile.light
      sky.material.uniforms.uSunColor.value.setStyle(profile.sun, T.LinearSRGBColorSpace)
      sun.color.set(profile.sun)
      sun.intensity = 1.25 + profile.light
      motes.material.color.set(profile.motes)
      horizon.setStyle(palette.horizon, T.LinearSRGBColorSpace)
      midSky.setStyle(palette.sky, T.LinearSRGBColorSpace)
      zenith.setStyle(palette.zenith, T.LinearSRGBColorSpace)
      fog.color.set(palette.horizon)
      fog.near = limit + 18
      fog.far = limit + 122
      cloudTop.color.set(palette.horizon)
      cloudShade.color.set(palette.sky).lerp(cloudTop.color, .55)

      if (limitChanged) {
        const bounds = limit * 1.45
        Object.assign(sun.shadow.camera, { left: -bounds, right: bounds, top: bounds, bottom: -bounds })
        sun.shadow.camera.updateProjectionMatrix()
        previousLimit = limit
      }
      if (terrainChanged || limitChanged) {
        pylons.forEach(([x, z], i) => {
          const px = x * (limit + .5), pz = z * (limit + .5)
          const y = terrainHeight(profileType, px, pz)
          setInstance(pylonPosts, i, px, y + .95, pz, .32, 2, .32)
          setInstance(pylonTips, i, px, y + 2.25, pz, .26, .45, .26)
        })
        refreshInstances(pylonPosts)
        refreshInstances(pylonTips)
      }

      const [base, crest, seam, stone, trim] = groundColors[profileType]
      if (terrainChanged) {
        for (let i = 0; i < v.count; i++) v.setY(i, terrainHeight(profileType, v.getX(i), v.getZ(i)))
        v.needsUpdate = true
        terrain.computeVertexNormals()
        terrain.computeBoundingSphere()
      }
      if (terrainChanged || previousTint !== palette.ground) {
        const low = new T.Color(base), high = new T.Color(crest), detail = new T.Color(seam)
        const tint = new T.Color(palette.ground)
        for (let i = 0; i < v.count; i += 3) {
          const x = (v.getX(i) + v.getX(i + 1) + v.getX(i + 2)) / 3
          const y = (v.getY(i) + v.getY(i + 1) + v.getY(i + 2)) / 3
          const z = (v.getZ(i) + v.getZ(i + 1) + v.getZ(i + 2)) / 3
          const noise = Math.sin(x * 71.21 + z * 45.17) * .5 + .5
          const stripe = Math.sin(x * .17 + z * .18 + 1.7 * Math.sin(z * .18))
          color.copy(low).lerp(high, T.MathUtils.clamp((y + .35) / 2.8 + stripe * .13, 0, 1))
          if (profileType === 'meadow') {
            const trail = Math.min(Math.abs(x - 3.2 * Math.sin((z - 4) * .16)), Math.abs(z + 6.5 - Math.sin(x * .14) * 1.6))
            if (trail < 1.55 + noise * .6) color.copy(detail)
          } else if (profileType === 'ember_crater') {
            if (Math.abs(stripe + .22 * Math.sin(x * .7 - z * .35)) < .13) color.lerp(detail, .78)
          } else {
            color.lerp(detail, Math.max(0, stripe) ** 5 * .36)
          }
          color.lerp(tint, .09).multiplyScalar(.92 + noise * .16)
          for (let j = 0; j < 3; j++) colors.setXYZ(i + j, color.r, color.g, color.b)
        }
        colors.needsUpdate = true
        previousTint = palette.ground
      }

      wallMaterial.color.set(stone)
      capMaterial.color.set(trim)
      if (terrainChanged || previousWalls !== walls) {
        if (!wallBatch || !capBatch || wallBatch.count !== walls.length) {
          wallBatch?.dispose()
          capBatch?.dispose()
          cover.clear()
          wallBatch = new T.InstancedMesh(box, wallMaterial, walls.length)
          capBatch = new T.InstancedMesh(box, capMaterial, walls.length)
          wallBatch.castShadow = wallBatch.receiveShadow = capBatch.castShadow = capBatch.receiveShadow = true
          cover.add(wallBatch, capBatch)
        }
        walls.forEach((wall, i) => {
          const { bottom, top } = wallHeights(wall, profileType)
          const cap = .23
          setInstance(wallBatch!, i, wall.x, (bottom + top - cap) / 2, wall.z, wall.w, top - bottom - cap, wall.d)
          setInstance(capBatch!, i, wall.x, top - cap / 2, wall.z, wall.w, cap, wall.d)
        })
        refreshInstances(wallBatch)
        refreshInstances(capBatch)
        previousWalls = walls
      }
      if (terrainChanged) {
        for (let i = 0; i < moteCount; i++) {
          const [x, y, z] = moteBase[i]
          moteGround[i] = terrainHeight(profileType, x, z)
          motePositions[i * 3 + 1] = y + moteGround[i]
        }
        moteGeo.computeBoundingSphere()
        previousTerrain = profileType
      }
    },
    update(time: number) {
      gateCore.position.y = 3.7 + Math.sin(time * 1.6) * .22
      gateCore.rotation.y = time * .7
      gateHalo.rotation.z = .26 + Math.sin(time * .85) * .18
      gateHalo.rotation.y = time * .35
      gateBaseRing.scale.setScalar(1 + Math.sin(time * 2.2) * .06)

      westGem.position.y = 4.8 + Math.sin(time * 1.9 + 1.2) * .18
      westGem.rotation.y = -time * .8
      westRing.rotation.z = time * .65

      eastGem.position.y = 5.5 + Math.sin(time * 1.7 + 2.4) * .2
      eastGem.rotation.y = time * .85
      eastRing.rotation.z = -time * .6

      cloudGroup.rotation.y = time * .0065

      const posAttr = moteGeo.attributes.position as T.BufferAttribute
      for (let i = 0; i < moteCount; i++) {
        const [bx, by, bz, ph] = moteBase[i]
        posAttr.setXYZ(
          i,
          bx + Math.sin(time * .55 + ph) * .55,
          by + moteGround[i] + Math.sin(time * 1.15 + ph * 1.7) * .38,
          bz + Math.cos(time * .48 + ph) * .55,
        )
      }
      posAttr.needsUpdate = true
    },
  }
}

export type CreatureRig = {
  group: T.Group
  body: T.Group
  head: T.Group
  leftArm: T.Group
  rightArm: T.Group
  leftFoot: T.Group
  rightFoot: T.Group
  tail: T.Group
  accent: T.Group
  statusRing: T.Mesh
  statusMat: T.MeshBasicMaterial
}

export function makeCreature(species: Species, apex = false): CreatureRig {
  const group = new T.Group()
  const palette: Record<Species, [string, string, string]> = {
    pyro: ['#eb6d3f', '#ffe0a0', '#a84448'],
    aqua: ['#47a9dd', '#a4f1ef', '#337888'],
    volt: ['#ecc442', '#fff3a0', '#af7653'],
    leaf: ['#75bf64', '#daf09c', '#437d5d'],
    cryo: ['#9e86e0', '#e1d3ff', '#6256ab'],
    plasma: ['#8858b9', '#f6b0ff', '#453474'],
    solar: ['#e8953d', '#fff1a8', '#a84d34'],
    terra: ['#a67351', '#f6d098', '#593e42'],
    gale: ['#42af91', '#d7ffdb', '#257384'],
    umbra: ['#564183', '#e3a9ff', '#27203c'],
    aether: ['#4f99cb', '#d4ffff', '#3d537f'],
    venom: ['#56b94c', '#c8ff8c', '#365b3a'],
    steel: ['#8fa5b5', '#ddeaf2', '#475968'],
    magma: ['#b83a2c', '#ff9b54', '#4d2329'],
    storm: ['#4981c4', '#c5ecff', '#274373'],
    void: ['#5b2e8c', '#e5a8ff', '#22143a'],
    crystal: ['#bb3e8e', '#ffbddd', '#692751'],
    coral: ['#dc655b', '#a1f2d4', '#763752'],
    sand: ['#c68c46', '#ffe0a2', '#794a32'],
    chrono: ['#258788', '#f8d787', '#302958'],
  }
  const [base, light, dark] = palette[species]

  // Ground status ring
  const statusMat = new T.MeshBasicMaterial({
    color: '#ffd878',
    transparent: true,
    opacity: 0,
    side: T.DoubleSide,
    depthWrite: false,
  })
  const statusRing = new T.Mesh(statusRingGeo, statusMat)
  statusRing.position.y = .06
  statusRing.visible = false
  group.add(statusRing)

  const body = new T.Group()
  group.add(body)

  // Torso & belly
  const faceted = species === 'cryo' || species === 'terra' || species === 'magma' || species === 'steel' || species === 'crystal' || species === 'sand'
  shape(body, faceted ? round : species === 'chrono' ? prism : sphere, base, 0, .7, -.13, .57, species === 'chrono' ? 1.13 : .62, .52)
  shape(body, species === 'crystal' || species === 'chrono' ? crystal : sphere, light, 0, .63, .27, .38, .40, .27)

  // Articulated feet
  const leftFoot = new T.Group()
  leftFoot.position.set(-.31, .22, .04)
  shape(leftFoot, sphere, dark, 0, 0, 0, .24, .18, .33)
  group.add(leftFoot)

  const rightFoot = new T.Group()
  rightFoot.position.set(.31, .22, .04)
  shape(rightFoot, sphere, dark, 0, 0, 0, .24, .18, .33)
  group.add(rightFoot)

  // Articulated arms
  const leftArm = new T.Group()
  leftArm.position.set(-.52, .72, .02)
  shape(leftArm, sphere, base, -.03, -.06, 0, .20, .29, .25).rotation.z = .37
  body.add(leftArm)

  const rightArm = new T.Group()
  rightArm.position.set(.52, .72, .02)
  shape(rightArm, sphere, base, .03, -.06, 0, .20, .29, .25).rotation.z = -.37
  body.add(rightArm)

  // Articulated head
  const head = new T.Group()
  head.position.set(0, 1.21, .16)
  body.add(head)
  shape(head, sphere, base, 0, 0, 0, .54, .45, .44)

  for (const sign of [-1, 1]) {
    shape(head, sphere, '#fff8dc', .205 * sign, .04, .35, .148, .181, .096)
    shape(head, sphere, '#202b39', .191 * sign, .04, .427, .084, .122, .041)
    shape(head, sphere, '#ffffff', .19 * sign - .021, .083, .462, .028, .038, .017)
    shape(head, sphere, species === 'volt' ? glowPaint('#fff278', .6) : light, .33 * sign, -.13, .323, .105, .058, .046)

    if (species === 'pyro' || species === 'volt') {
      const tilt = -.29 * sign
      const l = species === 'volt' ? .88 : .64
      shape(head, cone, base, .36 * sign, .41, -.08, .23, l, .22).rotation.z = tilt
      shape(head, cone, dark, .43 * sign, .47, .062, .115, l * .61, .07).rotation.z = tilt
    } else if (species === 'aqua') {
      shape(head, crystal, light, .56 * sign, .05, -.13, .18, .45, .30).rotation.z = -.98 * sign
    } else if (species === 'cryo') {
      shape(head, crystal, light, .39 * sign, .44, -.26, .20, .6, .21).rotation.z = -.32 * sign
      // Angular shoulder crystal shards for distinct silhouette
      shape(body, crystal, '#c8efff', .56 * sign, 1.02, -.16, .16, .34, .16).rotation.z = -.52 * sign
    } else if (species === 'plasma') {
      shape(head, crystal, dark, .6 * sign, .15, -.07, .19, .68, .39).rotation.z = -1.11 * sign
      shape(body, crystal, light, .69 * sign, .86, -.35, .22, .79, .37).rotation.z = -1.22 * sign
    } else if (species === 'solar') {
      shape(head, cone, light, .37 * sign, .4, -.18, .16, .64, .16).rotation.z = -.42 * sign
      for (let i = 0; i < 3; i++) {
        shape(body, crystal, i === 1 ? light : base, (.66 + .11 * i) * sign, 1.1 - .21 * i, -.35, .155, .64, .22).rotation.z = (-.7 - .3 * i) * sign
      }
    } else if (species === 'terra') {
      shape(head, rock, dark, .4 * sign, .32, -.02, .28, .25, .36)
      shape(body, rock, base, .6 * sign, .9, -.05, .36, .38, .41).rotation.z = -.45 * sign
      shape(body, round, dark, .41 * sign, .84, -.37, .37, .46, .37)
    } else if (species === 'gale') {
      for (let i = 0; i < 3; i++) {
        shape(body, crystal, i === 0 ? base : light, (.77 + i * .12) * sign, 1.04 - i * .17, -.39,
          .18, .60 - i * .07, .14).rotation.z = (-1.0 - i * .25) * sign
      }
    } else if (species === 'umbra') {
      shape(head, cone, dark, .42 * sign, .43, -.13, .22, .67, .23).rotation.z = -.67 * sign
      shape(body, sphere, light, .84 * sign, .91, -.20, .14, .14, .14)
    } else if (species === 'aether') {
      for (let i = 0; i < 3; i++) {
        shape(body, crystal, i === 1 ? '#c4b0ff' : light, (.74 + i * .16) * sign, 1.25 - i * .27, -.38,
          .13, .78 - i * .09, .19).rotation.z = (-.55 - i * .57) * sign
      }
    } else if (species === 'venom') {
      shape(body, sphere, glowPaint(light, .7), .58 * sign, .96, -.12, .22, .22, .22)
      shape(head, sphere, glowPaint(light, .6), .36 * sign, .46, .08, .12, .10, .12)
    } else if (species === 'steel') {
      shape(head, cone, light, .36 * sign, .44, -.04, .16, .58, .18).rotation.z = -.38 * sign
      shape(body, box, dark, .62 * sign, .96, -.08, .32, .28, .42).rotation.z = -.25 * sign
    } else if (species === 'magma') {
      shape(head, cone, dark, .38 * sign, .42, -.12, .22, .58, .22).rotation.z = -.42 * sign
      shape(body, rock, dark, .62 * sign, .95, -.14, .34, .42, .38).rotation.z = -.35 * sign
      shape(body, crystal, glowPaint('#ff8340', .85), .42 * sign, 1.05, -.35, .16, .46, .18).rotation.z = -.28 * sign
    } else if (species === 'storm') {
      shape(body, round, light, .64 * sign, .95, -.16, .28, .22, .26)
      for (let i = 0; i < 2; i++) {
        shape(body, crystal, glowPaint('#9be4ff', .75), (.78 + i * .16) * sign, 1.12 - i * .22, -.34, .15, .64 - i * .1, .16).rotation.z = (-.82 - i * .35) * sign
      }
    } else if (species === 'void') {
      shape(head, crystal, dark, .46 * sign, .46, -.10, .18, .72, .20).rotation.z = -.56 * sign
      for (let i = 0; i < 2; i++) {
        shape(body, crystal, i === 0 ? dark : glowPaint(light, .8), (.76 + i * .18) * sign, 1.05 - i * .26, -.32, .14, .74, .18).rotation.z = (-.68 - i * .42) * sign
      }
    } else if (species === 'crystal') {
      shape(head, crystal, light, .47 * sign, .24, -.09, .13, .32, .16).rotation.z = -.65 * sign
      shape(body, crystal, glowPaint('#ff8ccf', .72), .63 * sign, 1.02, -.07, .17, .43, .18).rotation.z = -.72 * sign
      shape(body, crystal, dark, .72 * sign, .79, -.12, .14, .29, .18).rotation.z = -1.05 * sign
    } else if (species === 'coral') {
      shape(head, prism, base, .48 * sign, .37, -.12, .10, .55, .10).rotation.z = -.50 * sign
      shape(head, prism, base, .60 * sign, .67, -.12, .085, .31, .085).rotation.z = .22 * sign
      shape(head, prism, light, .73 * sign, .56, -.12, .078, .33, .078).rotation.z = -1.02 * sign
      shape(head, sphere, light, .57 * sign, .82, -.12, .067, .078, .065)
    } else if (species === 'sand') {
      shape(head, prism, dark, .42 * sign, .36, -.13, .14, .39, .16).rotation.z = -.45 * sign
      shape(head, cone, light, .52 * sign, .63, -.14, .13, .40, .13).rotation.z = .22 * sign
      shape(head, cone, light, .43 * sign, -.22, .28, .12, .34, .12).rotation.z = (Math.PI - .55) * sign
      shape(body, rock, dark, .57 * sign, .94, -.07, .33, .27, .38).rotation.z = -.30 * sign
      shape(body, rock, light, .59 * sign, 1.04, -.05, .29, .17, .35).rotation.z = -.30 * sign
    } else if (species === 'chrono') {
      shape(head, prism, dark, .43 * sign, .25, -.04, .17, .40, .14).rotation.z = -.6 * sign
      shape(body, crystal, dark, .71 * sign, 1.1, -.39, .28, .67, .17).rotation.z = -.71 * sign
      shape(body, crystal, glowPaint('#7ef5d8', .65), .91 * sign, .91, -.42, .15, .48, .11).rotation.z = -1.08 * sign
    } else {
      shape(head, round, dark, .38 * sign, .48, -.12, .26, .45, .16).rotation.z = -.58 * sign
    }
  }
  shape(head, sphere, dark, 0, -.14, .415, .075, .047, .034)

  // Species silhouette accents
  const accent = new T.Group()
  head.add(accent)

  if (species === 'pyro') {
    // Fiery collar tufts
    for (const sign of [-1, 1]) {
      shape(body, cone, light, .34 * sign, .94, .22, .14, .26, .12).rotation.z = -.65 * sign
    }
  }
  if (species === 'aqua') {
    shape(accent, crystal, dark, 0, .52, -.21, .15, .44, .46).rotation.x = -.48
  }
  if (species === 'leaf') {
    // Leafy cape collar + blooming crown
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2
      shape(body, cone, dark, Math.cos(a) * .48, .98, Math.sin(a) * .36 - .08, .18, .28, .08).rotation.set(.9, -a, 0)
    }
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2
      shape(accent, sphere, '#fcbf76', Math.cos(a) * .19, .46 + Math.sin(a) * .19, .07, .135, .13, .077)
    }
    shape(accent, sphere, '#a96a57', 0, .46, .144, .105, .105, .052)
  }
  if (species === 'cryo') {
    shape(accent, crystal, glowPaint('#dff8ff', .65), 0, .58, .06, .2, .48, .2)
  }
  if (species === 'plasma') {
    shape(accent, crystal, glowPaint(light, .8), 0, .36, .38, .15, .3, .11)
  }
  if (species === 'solar') {
    shape(accent, sphere, glowPaint(light, .8), 0, .65, 0, .17, .17, .17)
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3
      shape(accent, crystal, light, Math.sin(a) * .28, .65 + Math.cos(a) * .28, 0, .07, .23, .09).rotation.z = -a
    }
  }
  if (species === 'gale') {
    shape(accent, crystal, light, 0, .54, -.12, .12, .44, .19).rotation.x = -.52
    shape(head, cone, '#ffd77d', 0, -.08, .46, .105, .21, .095).rotation.x = Math.PI / 2
  }
  if (species === 'umbra' || species === 'aether') {
    shape(accent, species === 'umbra' ? sphere : crystal, glowPaint(light, .8), 0, .63, .04, .14,
      species === 'umbra' ? .14 : .33, .14)
  }
  if (species === 'venom') {
    shape(accent, sphere, dark, 0, .42, -.02, .68, .24, .64)
    shape(accent, sphere, glowPaint(light, .75), 0, .55, .12, .15, .10, .15)
  }
  if (species === 'steel') {
    shape(accent, box, glowPaint('#b7e4ff', .65), 0, .38, .24, .36, .12, .24)
  }
  if (species === 'magma') {
    shape(accent, crystal, glowPaint('#ff9447', .9), 0, .54, -.08, .24, .54, .24)
  }
  if (species === 'storm') {
    shape(accent, crystal, glowPaint('#9be4ff', .85), 0, .58, .02, .18, .52, .18)
  }
  if (species === 'void') {
    const voidRing = shape(accent, voidRingGeo, glowPaint(light, .85), 0, .62, -.06, 1, 1, 1)
    voidRing.rotation.x = .55
    shape(accent, sphere, glowPaint('#ffffff', .95), 0, .62, -.06, .14, .14, .14)
  }
  if (species === 'crystal') {
    for (const sign of [-1, 1]) {
      shape(accent, crystal, glowPaint(light, .75), .28 * sign, .69 + .04 * sign, -.04, .105, .29, .115).rotation.z = -.38 * sign
    }
  } else if (species === 'coral') {
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5
      shape(body, sphere, i % 2 ? light : '#ffa195', Math.sin(a) * .50, .91, Math.cos(a) * .41, .107, .15, .21)
        .rotation.set(-.43, a, 0, 'YXZ')
    }
    shape(accent, sphere, glowPaint(light, .45), 0, .42, .26, .15, .10, .10)
  } else if (species === 'sand') {
    shape(accent, crystal, glowPaint('#ffbd52', .7), 0, .28, .34, .115, .17, .08)
  } else if (species === 'chrono') {
    for (const sign of [-1, 1]) {
      const ring = shape(accent, voidRingGeo, glowPaint(sign > 0 ? light : '#7ef5d8', .7), 0, .67, -.04, 1.12, 1.12, 1.12)
      ring.rotation.set(.55 * sign, .65 * sign, 0)
      shape(accent, cone, glowPaint('#a5ffe9', .8), 0, .67 + .12 * sign, -.04, .135, .24, .135).rotation.z = sign > 0 ? Math.PI : 0
    }
  }
  if (apex) {
    const crown = shape(accent, apexCrownGeo, glowPaint('#ffd878', .9), 0, .78, -.04, 1, 1, 1)
    crown.rotation.x = Math.PI / 2
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2
      shape(accent, crystal, glowPaint('#ffe89a', .9), Math.cos(a) * .56, .92, Math.sin(a) * .56 - .04, .10, .24, .10)
    }
  }

  // Articulated tail
  const tail = new T.Group()
  tail.position.set(0, .72, -.44)
  body.add(tail)
  if (species === 'sand') {
    const segments = [
      [.11, -.14, -1.22], [.19, -.33, -1.06], [.31, -.51, -.86],
      [.47, -.65, -.57], [.65, -.72, -.20],
    ]
    for (const [i, [y, z, tilt]] of segments.entries()) {
      shape(tail, round, i % 2 ? base : dark, 0, y, z,
        .24 - .022 * i, .23 - .015 * i, .20 - .018 * i).rotation.x = tilt
    }
    shape(tail, cone, glowPaint('#ffbd52', .85), 0, .80, -.66, .128, .42, .128).rotation.x = .47
  } else {
    shape(tail, species === 'pyro' ? round : crystal, base, 0, .25, -.34, .3, .37, .53).rotation.x = -.35
  }
  if (species === 'pyro') {
    shape(tail, cone, glowPaint('#ffcf75', .7), 0, .68, -.58, .25, .64, .28).rotation.x = -.31
  }
  if (species === 'aqua') {
    shape(tail, crystal, light, 0, .38, -.68, .44, .26, .34).rotation.x = .3
  }
  if (species === 'volt') {
    shape(tail, box, glowPaint('#fff39e', .5), .12, .55, -.69, .24, .67, .15).rotation.z = -.58
    shape(tail, box, base, -.04, .94, -.71, .33, .53, .15).rotation.z = .85
  }
  if (species === 'crystal') {
    shape(tail, crystal, glowPaint(light, .65), 0, .53, -.74, .22, .37, .24).rotation.x = -.45
  } else if (species === 'coral') {
    for (let i = -2; i <= 2; i++) {
      shape(tail, sphere, i % 2 ? base : light, i * .153, .54 - Math.abs(i) * .065, -.72,
        .125, .31, .09).rotation.z = -i * .46
    }
  } else if (species === 'chrono') {
    shape(tail, crystal, glowPaint(light, .6), 0, .5, -.75, .13, .30, .19)
  }

  return { group, body, head, leftArm, rightArm, leftFoot, rightFoot, tail, accent, statusRing, statusMat }
}

export function makeGun() {
  const group = new T.Group()
  const core = new T.MeshStandardMaterial({ color: roster.pyro.color, emissive: roster.pyro.color, emissiveIntensity: .75, roughness: .33, flatShading: true })
  const white = '#e9e3bb', navy = '#263e52', amber = '#c8883f'
  const tube = (parent: T.Object3D, color: T.ColorRepresentation | T.Material, x: number, y: number, z: number, width: number, length: number) => {
    const mesh = shape(parent, prism, color, x, y, z, width, length, width)
    mesh.rotation.x = Math.PI / 2
    return mesh
  }
  // Shared receiver & monster link chamber
  shape(group, box, navy, 0, -.17, .20, .25, .44, .42).rotation.x = -.25
  shape(group, box, white, 0, -.08, .08, .39, .29, .53)
  shape(group, round, navy, 0, .145, .12, .237, .155, .23)
  shape(group, round, core, 0, .285, .13, .158, .143, .17)
  for (const s of [-1, 1]) {
    shape(group, box, amber, s * .17, .095, .11, .074, .14, .42).rotation.z = -.31 * s
    shape(group, box, navy, s * .19, -.026, .079, .066, .13, .453)
    shape(group, box, core, s * .225, .011, .055, .021, .036, .237)
    shape(group, box, white, s * .238, -.235, .3, .12, .24, .42).rotation.z = s * .25
  }

  // 1. Pulse Blaster (balanced standard barrel)
  const pulse = new T.Group()
  tube(pulse, navy, 0, .01, -.22, .185, .58)
  tube(pulse, white, 0, .01, -.41, .215, .245)
  tube(pulse, amber, 0, .01, -.55, .182, .10)
  tube(pulse, navy, 0, .01, -.613, .142, .095)
  tube(pulse, core, 0, .01, -.664, .083, .017)
  shape(pulse, box, navy, 0, .17, -.39, .065, .18, .14)
  shape(pulse, box, core, 0, .264, -.39, .041, .032, .09)
  group.add(pulse)

  // 2. Scatter Cannon (wide twin-bore shotgun)
  const scatter = new T.Group()
  shape(scatter, box, white, 0, .01, -.34, .44, .22, .42)
  for (const s of [-1, 1]) {
    tube(scatter, navy, s * .11, .01, -.42, .125, .48)
    tube(scatter, amber, s * .11, .01, -.63, .135, .08)
    tube(scatter, core, s * .11, .01, -.68, .08, .02)
  }
  shape(scatter, box, amber, 0, -.12, -.38, .30, .10, .34)
  shape(scatter, box, core, 0, .14, -.44, .26, .04, .18)
  group.add(scatter)

  // 3. Rail Rifle (long twin-rail accelerator with glowing coils)
  const rail = new T.Group()
  tube(rail, navy, 0, .01, -.46, .11, .86)
  for (const s of [-1, 1]) {
    shape(rail, box, white, s * .11, .01, -.52, .055, .14, .78)
    shape(rail, box, core, s * .11, .01, -.56, .02, .05, .64)
  }
  for (const z of [-.28, -.52, -.76]) {
    tube(rail, amber, 0, .01, z, .165, .055)
    tube(rail, core, 0, .01, z - .035, .13, .025)
  }
  shape(rail, box, navy, 0, .19, -.36, .07, .14, .26)
  shape(rail, box, core, 0, .27, -.36, .05, .04, .18)
  group.add(rail)

  // 4. Gatling Repeater (rotary 4-barrel cluster)
  const repeater = new T.Group()
  tube(repeater, white, 0, .01, -.26, .24, .24)
  const rotary = new T.Group()
  rotary.position.set(0, .01, 0)
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4
    tube(rotary, navy, Math.cos(a) * .09, Math.sin(a) * .09, -.46, .055, .64)
    tube(rotary, core, Math.cos(a) * .09, Math.sin(a) * .09, -.79, .036, .02)
  }
  tube(rotary, amber, 0, 0, -.58, .17, .06)
  tube(rotary, amber, 0, 0, -.72, .16, .05)
  repeater.add(rotary)
  group.add(repeater)

  // 5. Nova Launcher (heavy mortar cannon with energy rings)
  const launcher = new T.Group()
  tube(launcher, navy, 0, .01, -.36, .26, .58)
  tube(launcher, white, 0, .01, -.56, .31, .22)
  tube(launcher, amber, 0, .01, -.66, .33, .08)
  tube(launcher, core, 0, .01, -.71, .22, .03)
  for (const z of [-.24, -.40]) {
    const coil = shape(launcher, new T.TorusGeometry(.27, .032, 6, 18), core, 0, .01, z, 1, 1, 1)
    coil.castShadow = coil.receiveShadow = false
  }
  group.add(launcher)

  const variants: Record<GunType, { mesh: T.Group; muzzleZ: number }> = {
    pulse: { mesh: pulse, muzzleZ: -.68 },
    scatter: { mesh: scatter, muzzleZ: -.70 },
    rail: { mesh: rail, muzzleZ: -.94 },
    repeater: { mesh: repeater, muzzleZ: -.82 },
    launcher: { mesh: launcher, muzzleZ: -.74 },
  }

  group.traverse(o => { if (o instanceof T.Mesh) { o.castShadow = false; o.receiveShadow = false } })
  const muzzle = new T.Group()
  muzzle.position.set(0, .01, -.68)
  group.add(muzzle)

  const setType = (type: GunType) => {
    for (const [key, variant] of Object.entries(variants) as [GunType, { mesh: T.Group; muzzleZ: number }][]) {
      variant.mesh.visible = key === type
    }
    muzzle.position.z = variants[type].muzzleZ
  }
  setType('pulse')

  return { group, core, muzzle, rotary, setType }
}
