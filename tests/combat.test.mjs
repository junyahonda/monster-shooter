import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dashDirection, dashStatus, dashStep, isCriticalHit } from '../src/combat.ts'

test('dash starts ready and grants a quarter second of invulnerability with a 2.2s cooldown', () => {
  assert.deepEqual(dashStatus(0, -Infinity), { active: false, remaining: 0, fovKick: 0 })
  assert.deepEqual(dashStatus(0, 0), { active: true, remaining: 2.2, fovKick: 4 })
  assert.equal(dashStatus(.249, 0).active, true)
  assert.equal(dashStatus(.25, 0).active, false)
  assert.equal(dashStatus(.35, 0).fovKick, 0)
  assert.ok(dashStatus(2.19, 0).remaining > 0)
  assert.equal(dashStatus(2.2, 0).remaining, 0)
  assert.ok(Math.abs(dashStep(.27, .05, 0) - .03) < 1e-9)
  assert.equal(dashStep(.3, .03, 0), 0)
})

test('dash uses camera-relative movement, normalizing diagonals and falling back to forward', () => {
  assert.equal(dashDirection(0, 0, 0).z, -1)
  assert.equal(dashDirection(0, 0, Math.PI / 2).x, -1)
  assert.equal(dashDirection(-1, 0, 0).z, 1)
  const diagonal = dashDirection(1, 1, 0)
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.z) - 1) < 1e-9)
  assert.ok(diagonal.x > 0 && diagonal.z < 0)
})

test('only strikes in the scaled upper region of the monster count as critical hits', () => {
  assert.equal(isCriticalHit(6.9, 5, 3), false)
  assert.equal(isCriticalHit(7, 5, 3), true)
  assert.equal(isCriticalHit(8, 5, 3), true)
  assert.equal(isCriticalHit(8.1, 5, 3), false)
  assert.equal(isCriticalHit(4, 5, 3), false)
  assert.equal(isCriticalHit(5, 5, 0), false)
  assert.equal(isCriticalHit(5, 5, -1), false)
})
