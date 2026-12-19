import type { Species } from './roster.ts'

export const waves: ReadonlyArray<{ members: readonly Species[]; apex?: Species }> = [
  { members: ['leaf', 'volt', 'pyro'] },
  { members: ['pyro', 'aqua', 'leaf', 'cryo'] },
  { members: ['leaf', 'volt', 'aqua', 'cryo', 'pyro'] },
  { members: ['pyro', 'cryo', 'volt'], apex: 'cryo' },
]

export const wildAttacks = {
  pyro: { kind: 'melee', windup: .72, recovery: 1.45, damage: 13, range: 2.45, pace: 2.75, label: 'Lunge · dodge' },
  leaf: { kind: 'melee', windup: .98, recovery: 1.8, damage: 15, range: 3, pace: 2.15, label: 'Sweep · back away' },
  aqua: { kind: 'ranged', windup: .82, recovery: 2.4, damage: 7, range: 14, pace: 1.9, speed: 8, label: 'Water volley · strafe' },
  volt: { kind: 'ranged', windup: .75, recovery: 2.25, damage: 9, range: 16, pace: 2.05, speed: 12, label: 'Spark shot · strafe' },
  cryo: { kind: 'ranged', windup: 1.06, recovery: 2.65, damage: 11, range: 16, pace: 1.65, speed: 9, label: 'Ice shard · strafe' },
} as const

const strongAgainst: Record<Species, readonly Species[]> = {
  pyro: ['leaf', 'cryo'],
  aqua: ['pyro'],
  volt: ['aqua'],
  leaf: ['aqua'],
  cryo: ['leaf'],
}

export function elementalMultiplier(ammo: Species, target: Species) {
  if (strongAgainst[ammo].includes(target)) return 1.5
  if (ammo === target || strongAgainst[target].includes(ammo)) return .7
  return 1
}
