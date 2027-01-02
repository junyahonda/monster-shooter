import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildWalls, findClearSpot, hitsWall, mazeLayouts, moveCircleWalls, pathBlocked,
  resolveCircleWalls, steerAroundWalls, terrainHeight, terrainTypes, wallHeights,
} from '../src/maps.ts'

const wall = { x: 0, z: -6, w: 2, d: 4, h: 3 }

test('terrain profiles are distinct, deterministic and gentle around the arrival point', () => {
  const points = Array.from({ length: 113 }, (_, i) => [i - 56, Math.sin(i) * 52])
  const signatures = new Set()
  for (const terrain of terrainTypes) {
    const heights = points.map(([x, z]) => terrainHeight(terrain, x, z))
    assert.deepEqual(points.map(([x, z]) => terrainHeight(terrain, x, z)), heights, terrain)
    assert.ok(heights.every(y => Number.isFinite(y) && Math.abs(y) <= 3.5), terrain)
    assert.equal(terrainHeight(terrain, 0, 0), 0)
    assert.ok(Math.abs(terrainHeight(terrain, 6, -2)) < .02, terrain)
    assert.ok(points.every(([x, z], i) => Math.abs(terrainHeight(terrain, x + .05, z) - heights[i]) < .05), terrain)
    signatures.add(heights.join(','))
  }
  assert.equal(signatures.size, terrainTypes.length)
})

test('every layout keeps a clear arrival, connected cover gaps and bounds as the arena grows', () => {
  const signatures = new Set()
  for (const layout of mazeLayouts) {
    const base = buildWalls(layout, 42)
    assert.ok(base.length >= 4, layout)
    signatures.add(JSON.stringify(base))
    for (const limit of [42, 60]) {
      const walls = buildWalls(layout, limit)
      assert.equal(resolveCircleWalls(0, 0, 6, walls, limit).hit, false, layout)
      walls.forEach((a, i) => {
        assert.deepEqual([a.minX, a.maxX, a.minZ, a.maxZ], [a.x - a.w / 2, a.x + a.w / 2, a.z - a.d / 2, a.z + a.d / 2])
        assert.ok(limit - Math.max(Math.abs(a.x) + a.w / 2, Math.abs(a.z) + a.d / 2) >= 4.5, layout)
        for (const b of walls.slice(i + 1)) {
          const dx = Math.max(0, Math.abs(a.x - b.x) - (a.w + b.w) / 2)
          const dz = Math.max(0, Math.abs(a.z - b.z) - (a.d + b.d) / 2)
          assert.ok(Math.hypot(dx, dz) >= 4.5, layout)
        }
      })
      if (limit > 42) assert.ok(walls[0].w > base[0].w, layout)
    }
  }
  assert.equal(signatures.size, mazeLayouts.length)
})

test('circle movement handles empty space, arena edges, round corners and sweeping knockback', () => {
  assert.deepEqual(resolveCircleWalls(3, 2, .5, [], 10), { x: 3, z: 2, hit: false })
  assert.deepEqual(resolveCircleWalls(12, -14, .5, [], 10), { x: 9.5, z: -9.5, hit: true })
  const contact = resolveCircleWalls(0, -4.2, .6, [wall], 10)
  assert.equal(contact.hit, true)
  assert.ok(contact.z > -3.4)
  const corner = resolveCircleWalls(1.3, -3.7, .6, [wall], 10)
  assert.ok(corner.x > 1.3 && corner.z > -3.7)
  const moved = moveCircleWalls(0, -2, 0, -7, .6, [wall], 10)
  assert.ok(moved.z > -3.4 && moved.z < -3.39)
})

test('spawn queries keep open positions and move buried or out-of-bounds positions to clear ground', () => {
  assert.deepEqual(findClearSpot(2, 1, 1, [], 10), { x: 2, z: 1 })
  const buried = findClearSpot(0, -6, 1.12, [wall], 10)
  assert.equal(resolveCircleWalls(buried.x, buried.z, 1.12, [wall], 10).hit, false)
  const edge = findClearSpot(-20, 30, .85, [wall], 10)
  assert.deepEqual(edge, { x: -9.15, z: 9.15 })
})

test('shot segments take the nearest wall at its terrain-relative height and can clear the top', () => {
  const at = (z, y = 2, x = 0) => ({ x, y, z })
  assert.equal(hitsWall(at(0), at(-16), [], 'meadow'), null)
  assert.equal(hitsWall(at(0), at(-16), [{ ...wall, z: -13 }, wall], 'meadow'), .25)
  assert.equal(hitsWall(at(-6), at(0), [wall], 'meadow'), 0)
  assert.equal(hitsWall(at(0, 3.1), at(-16, 3.1), [wall], 'meadow'), null)
  assert.equal(hitsWall(at(0, 2, 1.01), at(-16, 2, 1.01), [wall], 'meadow'), null)
  const ridgeWall = { ...wall, x: 18 }
  const { top } = wallHeights(ridgeWall, 'frost_ridge')
  assert.ok(top > ridgeWall.h)
  assert.equal(hitsWall(at(0, top - .01, 18), at(-16, top - .01, 18), [ridgeWall], 'frost_ridge'), .25)
  assert.equal(hitsWall(at(0, top + .01, 18), at(-16, top + .01, 18), [ridgeWall], 'frost_ridge'), null)
  const walls = buildWalls('courtyard', 42)
  assert.equal(hitsWall(at(0), at(-40), walls, 'meadow'), (17 - 1.2) / 40)
})

test('navigation takes the direct route when open and goes around successive cover corners when blocked', () => {
  const start = { x: 0, z: 0 }, goal = { x: 0, z: -14 }
  assert.deepEqual(steerAroundWalls(start, goal, .75, [], 20), goal)
  for (const layout of mazeLayouts) {
    const walls = buildWalls(layout, 42)
    for (const wall of walls) {
      const destination = findClearSpot(wall.x * 1.42, wall.z * 1.42, 1.6, walls, 42)
      let point = start
      for (let i = 0; i <= walls.length * 4 && point !== destination; i++) {
        const next = steerAroundWalls(point, destination, 1.12, walls, 42)
        assert.equal(pathBlocked(point, next, 1.12, walls), false, layout)
        if (Math.hypot(next.x - destination.x, next.z - destination.z) < .001) {
          point = destination
          break
        }
        assert.notDeepEqual(next, point, layout)
        point = next
      }
      assert.equal(point, destination, layout)
    }
  }
})
