import assert from 'node:assert/strict'
import { test } from 'node:test'
import { elementalReaction } from '../src/reactions.ts'

const empty = { burn: 0, slow: 0, root: 0, shock: 0, venom: 0 }
const cases = [
  ['VAPORIZE · STEAM BURST', 'slow', 'pyro', 'magma'],
  ['VAPORIZE · STEAM BURST', 'burn', 'aqua', 'cryo', 'coral'],
  ['OVERLOAD', 'burn', 'volt', 'storm'],
  ['OVERLOAD', 'shock', 'pyro', 'magma'],
  ['SHATTER', 'root', 'terra', 'steel', 'sand'],
  ['SHATTER', 'slow', 'terra', 'steel', 'sand'],
  ['TOXIC IGNITE', 'venom', 'pyro', 'magma', 'solar'],
]

test('each elemental reaction uses only the matching prior status', () => {
  for (const [label, key, ...species] of cases) {
    for (const element of species) {
      const status = Object.freeze({ ...empty, [key]: 1 })
      const reaction = elementalReaction(element, status)
      assert.equal(reaction.label, label)
      assert.equal(reaction.consume, key)
      assert.ok(reaction.bonus > 0)
      assert.equal(reaction.radius > 0, label !== 'SHATTER')
      assert.equal(reaction.push > 0, label.startsWith('VAPORIZE'))
    }
  }
})

test('no reaction is triggered by absent, expired, or incompatible status', () => {
  assert.equal(elementalReaction('pyro', empty), null)
  assert.equal(elementalReaction('pyro', { ...empty, slow: -.01 }), null)
  assert.equal(elementalReaction('aqua', { ...empty, venom: 2 }), null)
  assert.equal(elementalReaction('volt', { ...empty, root: 2 }), null)
  assert.equal(elementalReaction('pyro', { ...empty, burn: 2 }), null)
  assert.equal(elementalReaction('coral', empty), null)
  assert.equal(elementalReaction('sand', { ...empty, root: -.01, burn: 2 }), null)
})

test('more specific primes take precedence over generic slows', () => {
  assert.equal(elementalReaction('pyro', { ...empty, venom: 1, shock: 1, slow: 1 }).consume, 'venom')
  assert.equal(elementalReaction('magma', { ...empty, shock: 1, slow: 1 }).consume, 'shock')
})
