import type { Rarity, Species } from './roster.ts'

type Wave = { members: readonly Species[]; apex?: Species }
export type ArenaPalette = { horizon: string; sky: string; zenith: string; ground: string }
type Level = {
  name: string; palette: ArenaPalette; formation: 'line' | 'wedge' | 'flanks'; pace: number
  waves: readonly Wave[]
}

export const levels: readonly Level[] = [
  {
    name: 'The Glimmerfields', formation: 'line', pace: 1,
    palette: { horizon: '#d6f5e6', sky: '#59c4de', zenith: '#217aba', ground: '#ffffff' },
    waves: [{ members: ['leaf', 'volt', 'pyro'] }, { members: ['pyro', 'leaf', 'aqua'] }],
  },
  {
    name: 'Tideglass Basin', formation: 'flanks', pace: 1.06,
    palette: { horizon: '#a6e9e2', sky: '#409ab6', zenith: '#244f86', ground: '#8de2ee' },
    waves: [{ members: ['aqua', 'volt', 'aqua'] }, { members: ['aqua', 'leaf', 'volt', 'cryo'] }],
  },
  {
    name: 'Frostspire Ridge', formation: 'wedge', pace: 1.11,
    palette: { horizon: '#e4ecff', sky: '#8da9e6', zenith: '#454b91', ground: '#b4c2ff' },
    waves: [{ members: ['cryo', 'pyro', 'cryo', 'leaf'] }, { members: ['pyro', 'cryo', 'volt', 'plasma'] }],
  },
  {
    name: 'Ember Rift', formation: 'line', pace: 1.17,
    palette: { horizon: '#ffcfab', sky: '#d67a64', zenith: '#843f68', ground: '#ffc98f' },
    waves: [{ members: ['pyro', 'volt', 'pyro', 'solar'] }, { members: ['leaf', 'pyro', 'solar', 'cryo', 'plasma'] }],
  },
  {
    name: 'Nova Hollow', formation: 'flanks', pace: 1.23,
    palette: { horizon: '#ccb5ef', sky: '#795baf', zenith: '#352454', ground: '#b9a1dc' },
    waves: [{ members: ['plasma', 'volt', 'cryo', 'plasma', 'leaf'] }, { members: ['volt', 'plasma', 'aqua', 'solar', 'plasma'] }],
  },
  {
    name: 'Solar Crown', formation: 'wedge', pace: 1.3,
    palette: { horizon: '#ffe1a4', sky: '#f6a650', zenith: '#ac5138', ground: '#f4d58c' },
    waves: [{ members: ['cryo', 'solar', 'aqua', 'plasma', 'pyro'] }, { members: ['pyro', 'solar', 'cryo'], apex: 'solar' }],
  },
]

export const levelRepair = 35
export const suitIntegrity = (level: number) => 100 + (level - 1) * 8
export const fireInterval = (level: number) => 1 - (level - 1) * .04

export const wildAttacks = {
  pyro: { kind: 'melee', windup: .72, recovery: 1.45, damage: 13, range: 2.45, pace: 2.75, label: 'Lunge · dodge' },
  leaf: { kind: 'melee', windup: .98, recovery: 1.8, damage: 15, range: 3, pace: 2.15, label: 'Sweep · back away' },
  aqua: { kind: 'ranged', windup: .82, recovery: 2.4, damage: 7, range: 14, pace: 1.9, speed: 8, label: 'Water volley · strafe' },
  volt: { kind: 'ranged', windup: .75, recovery: 2.25, damage: 9, range: 16, pace: 2.05, speed: 12, label: 'Spark shot · strafe' },
  cryo: { kind: 'ranged', windup: 1.06, recovery: 2.65, damage: 11, range: 16, pace: 1.65, speed: 9, label: 'Ice shard · strafe' },
  plasma: { kind: 'ranged', windup: .88, recovery: 2.5, damage: 13, range: 17, pace: 2.25, speed: 11, label: 'Plasma volley · strafe' },
  solar: { kind: 'ranged', windup: 1.12, recovery: 2.7, damage: 17, range: 18, pace: 2.1, speed: 13, label: 'Solar fan · strafe' },
} as const

const strongAgainst: Record<Species, readonly Species[]> = {
  pyro: ['leaf', 'cryo'],
  aqua: ['pyro', 'solar'],
  volt: ['aqua', 'plasma'],
  leaf: ['aqua'],
  cryo: ['leaf'],
  plasma: ['cryo', 'pyro'],
  solar: ['plasma', 'leaf', 'cryo'],
}

export function wildMaxHp(rarity: Rarity, level: number, apex: boolean) {
  if (apex) return 420
  return 64 + (level - 1) * 8 + { common: 0, rare: 18, legendary: 32 }[rarity]
}

export function elementalMultiplier(ammo: Species, target: Species, apex = false) {
  if (strongAgainst[ammo].includes(target)) return apex ? 1.25 : 1.5
  if (ammo === target || strongAgainst[target].includes(ammo)) return .7
  return 1
}
