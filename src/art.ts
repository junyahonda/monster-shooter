import * as T from 'three'
import { roster } from './roster'
import type { Species } from './roster'

const sphere = new T.SphereGeometry(1, 12, 8)
const rock = new T.IcosahedronGeometry(1, 0)
const round = new T.IcosahedronGeometry(1, 1)
const box = new T.BoxGeometry(1, 1, 1)
const cone = new T.ConeGeometry(1, 1, 6)
const prism = new T.CylinderGeometry(.72, 1, 1, 8)
const crystal = new T.OctahedronGeometry(1)
const materials = new Map<T.ColorRepresentation, T.MeshStandardMaterial>()

export function paint(color: T.ColorRepresentation) {
  let material = materials.get(color)
  if (!material) {
    material = new T.MeshStandardMaterial({ color, flatShading: true, roughness: .83 })
    materials.set(color, material)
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

export function height(x: number, z: number) {
  const hills = Math.min(1, Math.max(0, (Math.hypot(x, z + 6) - 9) / 20))
  return hills * (1.45 + 1.4 * Math.sin(x * .13) * Math.cos(z * .18) + .65 * Math.sin(z * .28 + x * .11))
}

export function makeArena(scene: T.Scene) {
  scene.fog = new T.Fog('#a0e0dd', 35, 102)
  const sky = new T.Mesh(new T.SphereGeometry(130, 24, 14), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 v; void main(){float h=max(normalize(v).y,0.); gl_FragColor=vec4(mix(vec3(.73,.94,.89),vec3(.19,.64,.83),smoothstep(0.,.68,h)),1.);}',
  }))
  scene.add(sky)
  scene.add(new T.HemisphereLight('#fff7d8', '#408a92', 2.05))
  const sun = new T.DirectionalLight('#fff0cf', 2.05)
  sun.position.set(-19, 35, 14)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, near: 1, far: 89 })
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.normalBias = .045
  sun.shadow.bias = -.0004
  scene.add(sun)

  let seed = 313
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const terrain = new T.PlaneGeometry(148, 148, 106, 106).rotateX(-Math.PI / 2).toNonIndexed()
  const v = terrain.attributes.position
  for (let i = 0; i < v.count; i++) v.setY(i, height(v.getX(i), v.getZ(i)))
  const colors: number[] = []
  const color = new T.Color()
  for (let i = 0; i < v.count; i += 3) {
    const x = v.getX(i), z = v.getZ(i)
    const trail = Math.abs(x - 3.2 * Math.sin((z - 4) * .16)) < 1.7 + rand() * .65
    color.set(trail ? '#d0c991' : '#79ae63').multiplyScalar(.88 + rand() * .23)
    for (let j = 0; j < 3; j++) colors.push(color.r, color.g, color.b)
  }
  terrain.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  terrain.computeVertexNormals()
  const ground = new T.Mesh(terrain, new T.MeshStandardMaterial({ vertexColors: true, roughness: .96 }))
  ground.receiveShadow = true
  scene.add(ground)

  for (let i = 0; i < 35; i++) {
    const a = i * Math.PI * 2 / 35, r = 37 + rand() * 15
    const x = Math.cos(a) * r, z = Math.sin(a) * r
    const crag = shape(scene, rock, i % 2 ? '#5b9699' : '#78aaa0', x, 3.3, z, 3 + rand() * 6, 3 + rand() * 12, 4 + rand() * 5)
    crag.rotation.y = rand() * 6
  }

  for (let i = 0; i < 72; i++) {
    const x = (rand() - .5) * 80, z = (rand() - .5) * 80
    if (Math.hypot(x, z + 3) < 14 || Math.abs(x) < 4 && z > -29) continue
    const y = height(x, z), s = .65 + rand() * 1.25
    const trunk = shape(scene, prism, '#92724e', x, y + 1.02 * s, z, .23 * s, 2.1 * s, .23 * s)
    trunk.rotation.z = .14
    for (let j = 0; j < 3; j++) {
      const branch = shape(scene, cone, ['#3c9877', '#50a881', '#80b878'][j], x - .13 * j, y + (1.95 + j * .64) * s, z, (1.44 - j * .23) * s, (1.83 - j * .14) * s, (1.4 - j * .23) * s)
      branch.rotation.y = i + j * .42
    }
  }

  for (const [x, z, s] of [[-5, 1, .6], [7, -2, .9], [-9, -11, 1.4], [11, -14, 1.5], [-17, -3, 1.8], [4.6, 8, .5], [16, -6, 1.2], [-11, 5, 1]]) {
    const y = height(x, z)
    shape(scene, rock, '#6d8790', x, y + .25 * s, z, 1.05 * s, .55 * s, .85 * s)
    for (let j = -1; j < 2; j++) {
      const gem = shape(scene, crystal, j === 0 ? '#67deeb' : '#41b4d0', x + j * .45 * s, y + .62 * s, z + j * .16, .32 * s, (1.25 - Math.abs(j) * .48) * s, .34 * s)
      gem.rotation.set(.16, .65, j * -.34)
    }
  }

  const marker = new T.Group()
  marker.position.set(1.5, height(1.5, -23), -23)
  marker.rotation.y = -.12
  scene.add(marker)
  shape(marker, prism, '#709e90', 0, .32, 0, 5.5, .7, 3.6)
  shape(marker, prism, '#c4b8a0', 0, .78, 0, 4.3, .28, 2.65)
  for (const x of [-3.1, 3.1]) {
    shape(marker, prism, '#586e7a', x, 3, 0, .47, 4.7, .65).rotation.z = -.2 * Math.sign(x)
    shape(marker, box, '#f5ae68', x * .9, 4.4, .5, .56, .34, .18)
    shape(marker, crystal, '#72d9dd', x * 1.13, 5.55, 0, .5, 1, .48)
  }
  const halo = shape(marker, new T.TorusGeometry(2.05, .22, 6, 12), '#f0cb83', 0, 3.7, 0, 1, 1, 1)
  halo.rotation.z = .26
  shape(marker, crystal, '#b7edf0', 0, 3.7, 0, .75, 1.4, .65)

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
  const cloud = new T.MeshBasicMaterial({ color: '#e9fbec', fog: false })
  for (const [x, y, z, s] of [[-30, 17, -53, 1.6], [26, 19, -58, 1.8], [2, 22, -78, 2.2], [-57, 24, -38, 2.3], [49, 25, -39, 1.8], [-38, 27, 40, 2], [39, 23, 40, 2]]) {
    for (let j = -2; j <= 2; j++) {
      const puff = shape(scene, round, cloud, x + j * s * 1.6, y - Math.abs(j) * .2, z + j * .25, s * 1.8, s * (.72 - .1 * Math.abs(j)), s * .85)
      puff.castShadow = false
    }
  }
}

export function makeCreature(species: Species) {
  const group = new T.Group()
  const palette = {
    pyro: ['#eb6d3f', '#ffe0a0', '#a84448'],
    aqua: ['#47a9dd', '#a4f1ef', '#337888'],
    volt: ['#ecc442', '#fff3a0', '#af7653'],
    leaf: ['#75bf64', '#daf09c', '#437d5d'],
    cryo: ['#9e86e0', '#e1d3ff', '#6256ab'],
  }
  const [base, light, dark] = palette[species]
  shape(group, species === 'cryo' ? round : sphere, base, 0, .7, -.13, .57, .62, .52)
  shape(group, sphere, light, 0, .63, .27, .38, .40, .27)
  shape(group, sphere, base, 0, 1.21, .16, .54, .45, .44)
  for (const sign of [-1, 1]) {
    shape(group, sphere, dark, .31 * sign, .22, .04, .24, .18, .33)
    shape(group, sphere, base, .54 * sign, .67, .02, .20, .29, .25).rotation.z = -.37 * sign
    shape(group, sphere, '#fff8dc', .205 * sign, 1.25, .51, .148, .181, .096)
    shape(group, sphere, '#202b39', .191 * sign, 1.25, .587, .084, .122, .041)
    shape(group, sphere, '#ffffff', .19 * sign - .021, 1.293, .622, .028, .038, .017)
    shape(group, sphere, light, .33 * sign, 1.08, .483, .1, .052, .044)
    if (species === 'pyro' || species === 'volt') {
      const tilt = -.29 * sign
      const l = species === 'volt' ? .83 : .60
      shape(group, cone, base, .36 * sign, 1.62, .08, .23, l, .22).rotation.z = tilt
      shape(group, cone, dark, .43 * sign, 1.68, .222, .115, l * .61, .07).rotation.z = tilt
    } else if (species === 'aqua') {
      shape(group, crystal, light, .55 * sign, 1.26, .03, .17, .42, .30).rotation.z = -.95 * sign
    } else if (species === 'cryo') {
      shape(group, crystal, light, .39 * sign, 1.65, -.1, .20, .57, .21).rotation.z = -.32 * sign
    } else {
      shape(group, round, dark, .36 * sign, 1.69, .04, .24, .42, .16).rotation.z = -.56 * sign
    }
  }
  shape(group, sphere, dark, 0, 1.07, .575, .075, .047, .034)
  const tail = new T.Group()
  tail.position.set(0, .72, -.44)
  group.add(tail)
  shape(tail, species === 'pyro' ? round : crystal, base, 0, .25, -.34, .3, .37, .53).rotation.x = -.35
  if (species === 'pyro') shape(tail, cone, light, 0, .65, -.58, .23, .59, .27).rotation.x = -.31
  if (species === 'volt') {
    shape(tail, box, light, .12, .55, -.69, .24, .67, .15).rotation.z = -.58
    shape(tail, box, base, -.04, .94, -.71, .33, .53, .15).rotation.z = .85
  }
  if (species === 'aqua') shape(group, crystal, dark, 0, 1.71, -.05, .14, .37, .42).rotation.x = -.48
  if (species === 'leaf') {
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2
      shape(group, sphere, '#fcbf76', Math.cos(a) * .19, 1.67 + Math.sin(a) * .19, .23, .135, .13, .077)
    }
    shape(group, sphere, '#a96a57', 0, 1.67, .304, .105, .105, .052)
  }
  if (species === 'cryo') shape(group, crystal, '#d7f5ff', 0, 1.72, .22, .19, .43, .19)
  return { group, tail }
}

export function makeGun() {
  const group = new T.Group()
  const core = new T.MeshStandardMaterial({ color: roster.pyro.color, emissive: roster.pyro.color, emissiveIntensity: .75, roughness: .33, flatShading: true })
  const white = '#e9e3bb', navy = '#263e52', amber = '#c8883f'
  const tube = (color: T.ColorRepresentation | T.Material, x: number, y: number, z: number, width: number, length: number) => {
    const mesh = shape(group, prism, color, x, y, z, width, length, width)
    mesh.rotation.x = Math.PI / 2
    return mesh
  }
  shape(group, box, navy, 0, -.17, .20, .25, .44, .42).rotation.x = -.25
  shape(group, box, white, 0, -.08, .08, .39, .29, .53)
  tube(navy, 0, .01, -.22, .185, .58)
  tube(white, 0, .01, -.41, .215, .245)
  tube(amber, 0, .01, -.55, .182, .10)
  tube(navy, 0, .01, -.613, .142, .095)
  tube(core, 0, .01, -.664, .083, .017)
  shape(group, round, navy, 0, .145, .12, .237, .155, .23)
  shape(group, round, core, 0, .285, .13, .158, .143, .17)
  for (const s of [-1, 1]) {
    shape(group, box, amber, s * .17, .095, .11, .074, .14, .42).rotation.z = -.31 * s
    shape(group, box, navy, s * .19, -.026, .079, .066, .13, .453)
    shape(group, box, core, s * .225, .011, .055, .021, .036, .237)
    shape(group, box, white, s * .238, -.235, .3, .12, .24, .42).rotation.z = s * .25
  }
  shape(group, box, navy, 0, .17, -.39, .065, .18, .14)
  shape(group, box, core, 0, .264, -.39, .041, .032, .09)
  group.traverse(o => { if (o instanceof T.Mesh) { o.castShadow = false; o.receiveShadow = false } })
  const muzzle = new T.Group()
  muzzle.position.set(0, .01, -.68)
  group.add(muzzle)
  return { group, core, muzzle }
}
