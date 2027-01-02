import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gunOrder, guns, gunSpread, nextGun } from '../src/guns.ts'

test('all 5 gun types have distinct names, traits, and cycle smoothly in both directions', () => {
  assert.equal(gunOrder.length, 5)
  assert.equal(new Set(gunOrder.map(id => guns[id].name)).size, 5)
  assert.equal(nextGun('pulse', 1), 'scatter')
  assert.equal(nextGun('launcher', 1), 'pulse')
  assert.equal(nextGun('pulse', -1), 'launcher')
})

test('gun spreads produce wide scatter fans, single rail/launcher rounds, and repeater jitter', () => {
  assert.deepEqual(gunSpread('pulse', [0]), [0])
  assert.deepEqual(gunSpread('scatter', [0]), [-.11, 0, .11])
  assert.equal(gunSpread('scatter', [-.08, 0, .08]).length, 5)
  assert.deepEqual(gunSpread('rail', [-.08, 0, .08]), [0])
  assert.deepEqual(gunSpread('launcher', [-.08, 0, .08]), [0])
  assert.ok(gunSpread('repeater', [0], 0)[0] < 0)
  assert.ok(gunSpread('repeater', [0], 1)[0] > 0)
})

test('each gun type has distinct combat modifiers', () => {
  assert.equal(guns.rail.piercing, true)
  assert.ok(guns.rail.speed > guns.pulse.speed && guns.rail.damage > guns.pulse.damage)
  assert.ok(guns.repeater.interval < guns.pulse.interval)
  assert.ok(guns.launcher.splashRadius > 0 && guns.launcher.splashFactor > 0)
  assert.ok(guns.scatter.damage < guns.pulse.damage)
})
