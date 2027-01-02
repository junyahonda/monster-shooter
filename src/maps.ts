const profiles = {
  meadow: (x: number, z: number) => .85 + 1.15 * Math.sin(x * .13) * Math.cos(z * .18),
  canopy_hills: (x: number, z: number) => 1.25 + 1.4 * Math.sin(x * .16 + z * .05) * Math.cos(z * .14),
  basin_flats: (x: number, z: number) => -.4 + .24 * Math.cos(x * .14) + .15 * Math.sin(z * .16),
  ruins_terrace: (x: number, z: number) => terrace(1 + Math.sin(x * .12) + .75 * Math.cos(z * .13)),
  frost_ridge: (x: number, z: number) => 2.8 * Math.exp(-((x + .45 * z - 14) ** 2) / 112) + .35 * Math.cos(z * .24),
  ember_crater: (x: number, z: number) => 2.7 * Math.exp(-((Math.hypot(x - 7, z + 9) - 25) ** 2) / 94) - .5,
  obsidian_canyon: (x: number, z: number) => 2.6 * (1 - Math.exp(-((x - 8 * Math.sin(z * .09)) ** 2) / 180)),
  nova_dunes: (x: number, z: number) => .65 + 1.15 * Math.sin(x * .18 + z * .13 + .9 * Math.sin(z * .12)),
  astral_steps: (x: number, z: number) => terrace(2.3 * Math.sin(Math.hypot(x + 13, z - 9) * .13)),
  solar_mesa: (x: number, z: number) => 2.7 * smooth((21 - Math.hypot((x - 21) * .8, z + 13)) / 13) + .35 * Math.sin(z * .16),
}
export type TerrainType = keyof typeof profiles
export const terrainTypes = Object.keys(profiles) as TerrainType[]

function clamp(value: number, min: number, max: number) { return Math.min(max, Math.max(min, value)) }
function smooth(value: number) {
  const t = clamp(value, 0, 1)
  return t * t * (3 - 2 * t)
}
function terrace(value: number) {
  const step = Math.floor(value)
  return .86 * (step + smooth((value - step - .2) / .6))
}

export function terrainHeight(terrain: TerrainType, x: number, z: number) {
  const distance = Math.hypot(x, z)
  return distance <= 7 ? 0 : profiles[terrain](x, z) * smooth((distance - 7) / 12)
}

type WallExtents = { minX: number; maxX: number; minZ: number; maxZ: number }
export type WallBox = { x: number; z: number; w: number; d: number; h: number } & Partial<WallExtents>
type Point = { x: number; z: number }
type Point3 = Point & { y: number }
type Span = { enter: number; exit: number }
type WallSpec = [x: number, z: number, width: number, depth: number, height?: number]

const layouts = {
  courtyard: [[-16, 0, 2.4, 14], [16, 0, 2.4, 14], [0, -17, 15, 2.4], [0, 17, 15, 2.4], [-26, -21, 10, 2.5, 2.4], [26, 21, 10, 2.5, 2.4]],
  cross_corridors: [[-17, -12, 18, 2.6], [17, 12, 18, 2.6], [-12, 17, 2.6, 18], [12, -17, 2.6, 18], [-30, 4, 3, 12], [30, -4, 3, 12]],
  ring_labyrinth: [[0, -14, 20, 2.4], [0, 14, 20, 2.4], [-16, 0, 2.4, 12], [16, 0, 2.4, 12], [-25, -13, 2.5, 19], [25, 13, 2.5, 19], [12, -27, 20, 2.5], [-12, 27, 20, 2.5]],
  canyon_pass: [[-13, -12, 3.6, 22, 4.5], [13, 12, 3.6, 22, 4.5], [-13, 16, 3.6, 16, 4.5], [13, -16, 3.6, 16, 4.5], [-26, -5, 3.2, 18], [26, 5, 3.2, 18], [0, 29, 11, 3]],
  pillar_maze: [-24, -8, 8, 24].flatMap((x, i) => [-24, -9, 9, 24].flatMap((z, j): WallSpec[] =>
    (i + j) % 3 === 0 ? [] : [[x, z, 3.8, 3.8, 3.3 + (i + j) % 3 * .5]])),
  spiral_fort: [[3, -11, 23, 2.5], [15, 7, 2.5, 22], [-5, 23, 25, 2.5], [-23, 3, 2.5, 29], [-9, -23, 26, 2.5], [23, -24, 3, 12], [27, 22, 2.5, 15]],
  twin_bastions: [[-15, 0, 3, 17], [15, 0, 3, 17], [-25, -16, 15, 3], [25, 16, 15, 3], [-28, 8, 3, 18], [28, -8, 3, 18], [-8, 25, 13, 2.6], [8, -25, 13, 2.6]],
  grid_ruins: [-22, 0, 22].flatMap((x, i) => [-24, -12, 0, 12, 24].flatMap((z, j): WallSpec[] =>
    x === 0 && z === 0 ? [] : [[x, z, (i + j) % 2 === 0 ? 11 : 2.4, 2.4, (i + j) % 2 === 0 ? 3.2 : 4.1]])),
  switchbacks: [[-12, -11, 19, 2.5], [12, 11, 19, 2.5], [12, -22, 19, 2.5], [-12, 22, 19, 2.5], [-31, -3, 2.8, 16], [31, 3, 2.8, 16], [-26, -24, 2.5, 9], [26, 24, 2.5, 9]],
  crown: [[0, -22, 18, 3, 4.2], [0, 22, 18, 3, 4.2], [-20, 0, 3, 18, 4.2], [20, 0, 3, 18, 4.2], [-25, -23, 4, 8], [25, 23, 4, 8], [25, -23, 8, 4], [-25, 23, 8, 4], [0, -10, 5, 2.4, 2.8], [0, 10, 5, 2.4, 2.8]],
} satisfies Record<string, WallSpec[]>

export type MazeLayout = keyof typeof layouts
export const mazeLayouts = Object.keys(layouts) as MazeLayout[]

export function buildWalls(layout: MazeLayout, limit: number): (WallBox & WallExtents)[] {
  const scale = limit / 42
  return layouts[layout].map(([x, z, w, d, h = 3.6]) => {
    x *= scale; z *= scale; w *= scale; d *= scale
    return { x, z, w, d, h, minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 }
  })
}

function overlaps(x: number, z: number, radius: number, wall: WallBox) {
  const dx = Math.max(0, Math.abs(x - wall.x) - wall.w / 2)
  const dz = Math.max(0, Math.abs(z - wall.z) - wall.d / 2)
  return dx * dx + dz * dz < radius * radius
}

export function resolveCircleWalls(x: number, z: number, radius: number, walls: readonly WallBox[], limit: number) {
  const bound = Math.max(0, limit - radius)
  let px = clamp(x, -bound, bound), pz = clamp(z, -bound, bound)
  let hit = px !== x || pz !== z
  for (let pass = 0; pass < walls.length; pass++) {
    let pushed = false
    for (const wall of walls) {
      if (!overlaps(px, pz, radius, wall)) continue
      pushed = hit = true
      const dx = px - wall.x, dz = pz - wall.z
      const nearX = clamp(dx, -wall.w / 2, wall.w / 2), nearZ = clamp(dz, -wall.d / 2, wall.d / 2)
      const ux = dx - nearX, uz = dz - nearZ
      const distance = Math.hypot(ux, uz)
      if (distance > 0) {
        px = wall.x + nearX + ux * (radius + .0001) / distance
        pz = wall.z + nearZ + uz * (radius + .0001) / distance
      } else if (wall.w / 2 - Math.abs(dx) < wall.d / 2 - Math.abs(dz)) {
        px = wall.x + (dx < 0 ? -1 : 1) * (wall.w / 2 + radius + .0001)
      } else {
        pz = wall.z + (dz < 0 ? -1 : 1) * (wall.d / 2 + radius + .0001)
      }
      px = clamp(px, -bound, bound)
      pz = clamp(pz, -bound, bound)
    }
    if (!pushed) break
  }
  return { x: px, z: pz, hit }
}

export function moveCircleWalls(x: number, z: number, dx: number, dz: number, radius: number, walls: readonly WallBox[], limit: number): Point {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .45))
  for (let i = 0; i < steps; i++) {
    const next = resolveCircleWalls(x + dx / steps, z + dz / steps, radius, walls, limit)
    x = next.x
    z = next.z
  }
  return { x, z }
}

export function findClearSpot(x: number, z: number, radius: number, walls: readonly WallBox[], limit: number): Point {
  const point = resolveCircleWalls(x, z, radius, walls, limit)
  // Authored layouts reserve the center as a fallback for crowded placements.
  return walls.some(wall => overlaps(point.x, point.z, radius, wall)) ? { x: 0, z: 0 } : { x: point.x, z: point.z }
}

export function wallHeights(wall: WallBox, terrain: TerrainType) {
  const ground = terrainHeight(terrain, wall.x, wall.z)
  return { bottom: ground - 6, top: ground + wall.h }
}

function boxEntry(a: number, b: number, min: number, max: number, span: Span) {
  if (a === b) return a >= min && a <= max
  const near = (min - a) / (b - a), far = (max - a) / (b - a)
  span.enter = Math.max(span.enter, Math.min(near, far))
  span.exit = Math.min(span.exit, Math.max(near, far))
  return span.enter <= span.exit
}

export function hitsWall(a: Point3, b: Point3, walls: readonly WallBox[], terrain: TerrainType): number | null {
  let hit: number | null = null
  const span: Span = { enter: 0, exit: 1 }
  for (const wall of walls) {
    span.enter = 0
    span.exit = hit ?? 1
    if (!boxEntry(a.x, b.x, wall.minX ?? wall.x - wall.w / 2, wall.maxX ?? wall.x + wall.w / 2, span) ||
        !boxEntry(a.z, b.z, wall.minZ ?? wall.z - wall.d / 2, wall.maxZ ?? wall.z + wall.d / 2, span)) continue
    const { bottom, top } = wallHeights(wall, terrain)
    if (boxEntry(a.y, b.y, bottom, top, span)) hit = span.enter
  }
  return hit
}

export function pathBlocked(a: Point, b: Point, radius: number, walls: readonly WallBox[]) {
  return walls.some(wall => {
    const span = { enter: 0, exit: 1 }
    return boxEntry(a.x, b.x, (wall.minX ?? wall.x - wall.w / 2) - radius, (wall.maxX ?? wall.x + wall.w / 2) + radius, span) &&
      boxEntry(a.z, b.z, (wall.minZ ?? wall.z - wall.d / 2) - radius, (wall.maxZ ?? wall.z + wall.d / 2) + radius, span)
  })
}

type NavGraph = { nodes: Point[]; edges: number[][] }
const navCache = new WeakMap<readonly WallBox[], Map<string, NavGraph>>()

function navigationGraph(walls: readonly WallBox[], radius: number, limit: number) {
  let cache = navCache.get(walls)
  if (!cache) navCache.set(walls, cache = new Map())
  const key = `${radius}:${limit}`
  const existing = cache.get(key)
  if (existing) return existing
  const margin = radius + .3
  const nodes = walls.flatMap(wall => [-1, 1].flatMap(x => [-1, 1].map(z => ({
    x: wall.x + x * (wall.w / 2 + margin), z: wall.z + z * (wall.d / 2 + margin),
  })))).filter(p => Math.abs(p.x) <= limit - radius && Math.abs(p.z) <= limit - radius && !pathBlocked(p, p, radius, walls))
  const edges = nodes.map(a => nodes.map(b => pathBlocked(a, b, radius, walls) ? Infinity : Math.hypot(a.x - b.x, a.z - b.z)))
  const graph = { nodes, edges }
  cache.set(key, graph)
  return graph
}

export function steerAroundWalls(start: Point, goal: Point, radius: number, walls: readonly WallBox[], limit: number): Point {
  if (!pathBlocked(start, goal, radius, walls)) return goal
  for (const wall of walls) {
    const w = wall.w / 2 + radius, d = wall.d / 2 + radius
    const dx = start.x - wall.x, dz = start.z - wall.z
    if (Math.abs(dx) > w || Math.abs(dz) > d) continue
    return w - Math.abs(dx) < d - Math.abs(dz)
      ? { x: wall.x + (dx < 0 ? -1 : 1) * (w + .3), z: start.z }
      : { x: start.x, z: wall.z + (dz < 0 ? -1 : 1) * (d + .3) }
  }
  goal = findClearSpot(goal.x, goal.z, radius * Math.SQRT2 + .05, walls, limit)
  if (!pathBlocked(start, goal, radius, walls)) return goal
  const { nodes, edges } = navigationGraph(walls, radius, limit)
  const distance = nodes.map(p => pathBlocked(p, goal, radius, walls) ? Infinity : Math.hypot(p.x - goal.x, p.z - goal.z))
  const visited = new Set<number>()
  let best = Infinity, waypoint = goal
  for (let i = 0; i < nodes.length; i++) {
    let next = -1, cost = best
    for (let j = 0; j < nodes.length; j++) {
      if (!visited.has(j) && distance[j] < cost) { next = j; cost = distance[j] }
    }
    if (next < 0) break
    visited.add(next)
    const p = nodes[next]
    const length = Math.hypot(p.x - start.x, p.z - start.z)
    if (cost + length < best && !pathBlocked(start, p, radius, walls)) {
      best = cost + length
      waypoint = p
    }
    for (let j = 0; j < nodes.length; j++) distance[j] = Math.min(distance[j], cost + edges[next][j])
  }
  return waypoint
}
