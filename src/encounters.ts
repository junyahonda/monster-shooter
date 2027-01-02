import { roster } from './roster'
import type { Rarity, Species } from './roster'
import type { MazeLayout, TerrainType } from './maps'

type Wave = { members: readonly Species[]; apex?: Species }
export type GameMode = 'expedition' | 'endless'
export type ArenaTheme = 'glimmer' | 'canopy' | 'basin' | 'ruins' | 'frost' | 'ember' | 'obsidian' | 'nova' | 'astral' | 'solar'
export type ArenaPalette = { horizon: string; sky: string; zenith: string; ground: string; theme: ArenaTheme }
type Level = {
  name: string; palette: ArenaPalette; formation: 'line' | 'wedge' | 'flanks'; pace: number
  arenaLimit: number; terrain: TerrainType; layout: MazeLayout
  waves: readonly Wave[]
}

export const bossRoster: readonly Species[] = ['storm', 'magma', 'void', 'aether', 'solar', 'chrono']

export const levels: readonly Level[] = [
  {
    name: 'The Glimmerfields', formation: 'line', pace: 1,
    arenaLimit: 42, terrain: 'meadow', layout: 'courtyard',
    palette: { theme: 'glimmer', horizon: '#d6f5e6', sky: '#59c4de', zenith: '#217aba', ground: '#ffffff' },
    waves: [{ members: ['leaf', 'volt', 'pyro', 'leaf'] }, { members: ['pyro', 'leaf', 'aqua', 'venom', 'volt'] }],
  },
  {
    name: 'Whispering Canopy', formation: 'wedge', pace: 1.03,
    arenaLimit: 44, terrain: 'canopy_hills', layout: 'cross_corridors',
    palette: { theme: 'canopy', horizon: '#ade4a3', sky: '#3aab87', zenith: '#205b58', ground: '#9ad78a' },
    waves: [{ members: ['leaf', 'gale', 'venom', 'leaf'] }, { members: ['terra', 'gale', 'leaf', 'coral', 'venom'] }],
  },
  {
    name: 'Tideglass Basin', formation: 'flanks', pace: 1.06,
    arenaLimit: 46, terrain: 'basin_flats', layout: 'ring_labyrinth',
    palette: { theme: 'basin', horizon: '#a6e9e2', sky: '#409ab6', zenith: '#244f86', ground: '#8de2ee' },
    waves: [{ members: ['aqua', 'volt', 'steel', 'aqua'] }, { members: ['coral', 'steel', 'volt', 'storm', 'aqua'], apex: 'storm' }],
  },
  {
    name: 'Sunken Ruins', formation: 'line', pace: 1.08,
    arenaLimit: 48, terrain: 'ruins_terrace', layout: 'grid_ruins',
    palette: { theme: 'ruins', horizon: '#c4c5ad', sky: '#69938a', zenith: '#334962', ground: '#c9b999' },
    waves: [{ members: ['terra', 'steel', 'crystal', 'gale', 'steel'] }, { members: ['volt', 'terra', 'venom', 'umbra', 'terra'] }],
  },
  {
    name: 'Frostspire Ridge', formation: 'wedge', pace: 1.11,
    arenaLimit: 50, terrain: 'frost_ridge', layout: 'pillar_maze',
    palette: { theme: 'frost', horizon: '#e4ecff', sky: '#8da9e6', zenith: '#454b91', ground: '#b4c2ff' },
    waves: [{ members: ['cryo', 'pyro', 'crystal', 'steel', 'cryo'] }, { members: ['pyro', 'cryo', 'magma', 'plasma', 'steel'], apex: 'magma' }],
  },
  {
    name: 'Ember Rift', formation: 'line', pace: 1.17,
    arenaLimit: 52, terrain: 'ember_crater', layout: 'spiral_fort',
    palette: { theme: 'ember', horizon: '#ffcfab', sky: '#d67a64', zenith: '#843f68', ground: '#ffc98f' },
    waves: [{ members: ['pyro', 'magma', 'volt', 'solar', 'pyro'] }, { members: ['leaf', 'sand', 'solar', 'magma', 'plasma', 'volt'] }],
  },
  {
    name: 'Obsidian Wastes', formation: 'wedge', pace: 1.2,
    arenaLimit: 54, terrain: 'obsidian_canyon', layout: 'canyon_pass',
    palette: { theme: 'obsidian', horizon: '#a87990', sky: '#453b70', zenith: '#222044', ground: '#9b859b' },
    waves: [{ members: ['terra', 'umbra', 'venom', 'umbra', 'terra'] }, { members: ['cryo', 'steel', 'plasma', 'void', 'venom'], apex: 'void' }],
  },
  {
    name: 'Nova Hollow', formation: 'flanks', pace: 1.23,
    arenaLimit: 56, terrain: 'nova_dunes', layout: 'switchbacks',
    palette: { theme: 'nova', horizon: '#ccb5ef', sky: '#795baf', zenith: '#352454', ground: '#b9a1dc' },
    waves: [{ members: ['plasma', 'storm', 'cryo', 'sand', 'leaf', 'volt'] }, { members: ['volt', 'plasma', 'storm', 'solar', 'umbra', 'volt'] }],
  },
  {
    name: 'Astral Spire', formation: 'flanks', pace: 1.27,
    arenaLimit: 58, terrain: 'astral_steps', layout: 'twin_bastions',
    palette: { theme: 'astral', horizon: '#82a8c9', sky: '#315a98', zenith: '#1d2457', ground: '#91badd' },
    waves: [{ members: ['gale', 'umbra', 'storm', 'chrono', 'terra', 'gale'] }, { members: ['volt', 'aether', 'plasma', 'void', 'gale'], apex: 'aether' }],
  },
  {
    name: 'Solar Crown', formation: 'wedge', pace: 1.3,
    arenaLimit: 60, terrain: 'solar_mesa', layout: 'crown',
    palette: { theme: 'solar', horizon: '#ffe1a4', sky: '#f6a650', zenith: '#ac5138', ground: '#f4d58c' },
    waves: [{ members: ['cryo', 'chrono', 'magma', 'plasma', 'void', 'pyro'] }, { members: ['pyro', 'solar', 'storm', 'aether', 'pyro'], apex: 'solar' }],
  },
]

const species = Object.keys(roster) as Species[]
const common = species.filter(id => roster[id].rarity === 'common')
const rare = species.filter(id => roster[id].rarity === 'rare')
const legendary = species.filter(id => roster[id].rarity === 'legendary')

export function getEndlessZone(level: number): Level {
  const stage = Number.isSafeInteger(level) && level > 0 ? level : 1
  const location = levels[(stage - 1) % levels.length]
  const boss = stage % 3 === 0 ? bossRoster[(stage / 3 - 1) % bossRoster.length] : undefined
  const size = Math.min(9, 4 + Math.floor((stage - 1) / 3))
  const eliteSlots = Math.min(4, Math.floor((stage - 1) / 2))
  const waves = location.waves.map((wave, index): Wave => {
    const apex = index === location.waves.length - 1 ? boss : undefined
    const locals = wave.members.filter(id => roster[id].rarity === 'common')
    const pool = locals.length ? locals : common
    const elites = (stage >= 7 ? [...rare, ...legendary] : rare).filter(id => id !== apex)
    const ordinarySlots = size - Number(Boolean(apex))
    const members = Array.from({ length: ordinarySlots }, (_, slot) => {
      const candidates = slot >= ordinarySlots - eliteSlots ? elites : pool
      return candidates[((stage % candidates.length) + index + slot) % candidates.length]
    })
    if (apex) members.splice(Math.floor(members.length / 2), 0, apex)
    return { members, apex }
  })
  return { ...location, arenaLimit: 44 + Math.min(16, stage - 1), pace: 1 + Math.min(.85, (stage - 1) * .045), waves }
}

export const levelRepair = 35
export const suitIntegrity = (level: number) => 100 + (level - 1) * 8
export const fireInterval = (level: number) => Math.max(.45, 1 - (level - 1) * .04)

export const wildAttacks = {
  pyro: { kind: 'melee', windup: .72, recovery: 1.45, damage: 13, range: 2.45, pace: 2.75, label: 'Lunge · dodge' },
  leaf: { kind: 'melee', windup: .98, recovery: 1.8, damage: 15, range: 3, pace: 2.15, label: 'Sweep · back away' },
  aqua: { kind: 'ranged', windup: .82, recovery: 2.4, damage: 7, range: 14, pace: 1.9, speed: 8, label: 'Water volley · strafe' },
  volt: { kind: 'ranged', windup: .75, recovery: 2.25, damage: 9, range: 16, pace: 2.05, speed: 12, label: 'Spark shot · strafe' },
  cryo: { kind: 'ranged', windup: 1.06, recovery: 2.65, damage: 11, range: 16, pace: 1.65, speed: 9, label: 'Ice shard · strafe' },
  plasma: { kind: 'ranged', windup: .88, recovery: 2.5, damage: 13, range: 17, pace: 2.25, speed: 11, label: 'Plasma volley · strafe' },
  solar: { kind: 'ranged', windup: 1.12, recovery: 2.7, damage: 17, range: 18, pace: 2.1, speed: 13, label: 'Solar fan · strafe' },
  terra: { kind: 'melee', windup: 1.14, recovery: 2.15, damage: 19, range: 3.2, pace: 1.75, label: 'Quake slam · back away' },
  gale: { kind: 'ranged', windup: .74, recovery: 2.05, damage: 8, range: 16, pace: 2.5, speed: 14, label: 'Wind blade · strafe' },
  umbra: { kind: 'ranged', windup: .96, recovery: 2.5, damage: 14, range: 17, pace: 2.15, speed: 10, label: 'Shadow bolt · strafe' },
  aether: { kind: 'ranged', windup: 1.08, recovery: 2.65, damage: 16, range: 18, pace: 2.2, speed: 14, label: 'Prism bolt · strafe' },
  venom: { kind: 'ranged', windup: .86, recovery: 2.35, damage: 9, range: 15, pace: 1.95, speed: 9.5, label: 'Acid glob · strafe' },
  steel: { kind: 'melee', windup: .90, recovery: 1.85, damage: 16, range: 2.8, pace: 2.35, label: 'Iron charge · dodge' },
  magma: { kind: 'melee', windup: 1.10, recovery: 2.2, damage: 20, range: 3.4, pace: 1.95, label: 'Magma slam · back away' },
  storm: { kind: 'ranged', windup: .84, recovery: 2.25, damage: 14, range: 17, pace: 2.4, speed: 13.5, label: 'Storm burst · strafe' },
  void: { kind: 'ranged', windup: 1.14, recovery: 2.65, damage: 18, range: 18, pace: 2.15, speed: 12, label: 'Void fan · strafe' },
  crystal: { kind: 'ranged', windup: .88, recovery: 2.4, damage: 10, range: 16, pace: 1.85, speed: 13, label: 'Prism needle · strafe' },
  coral: { kind: 'ranged', windup: .89, recovery: 2.45, damage: 8, range: 14, pace: 1.85, speed: 7.5, label: 'Bubble burst · strafe' },
  sand: { kind: 'melee', windup: 1.02, recovery: 2.12, damage: 18, range: 3.3, pace: 2.4, label: 'Stinger sweep · back away' },
  chrono: { kind: 'ranged', windup: 1.16, recovery: 2.85, damage: 17, range: 18, pace: 2.05, speed: 15, label: 'Chrono lance · strafe' },
} as const satisfies Record<Species, unknown>

const strongAgainst: Record<Species, readonly Species[]> = {
  pyro: ['leaf', 'cryo', 'steel'],
  aqua: ['pyro', 'solar', 'terra', 'magma'],
  volt: ['aqua', 'plasma', 'gale', 'steel'],
  leaf: ['aqua', 'terra', 'storm'],
  cryo: ['leaf', 'gale', 'storm'],
  plasma: ['cryo', 'pyro', 'venom'],
  solar: ['plasma', 'leaf', 'cryo', 'void'],
  terra: ['volt', 'pyro', 'venom', 'steel'],
  gale: ['leaf', 'umbra', 'venom'],
  umbra: ['solar', 'plasma', 'void'],
  aether: ['umbra', 'terra', 'void'],
  venom: ['leaf', 'aqua', 'storm'],
  steel: ['cryo', 'venom', 'aether', 'crystal'],
  magma: ['steel', 'cryo', 'leaf'],
  storm: ['aqua', 'gale', 'magma', 'coral'],
  void: ['aether', 'plasma', 'storm', 'chrono'],
  crystal: ['umbra', 'gale', 'coral'],
  coral: ['pyro', 'magma', 'sand'],
  sand: ['volt', 'steel', 'crystal'],
  chrono: ['solar', 'storm', 'sand'],
}

export function wildMaxHp(rarity: Rarity, level: number, apex: boolean) {
  if (apex) return level <= levels.length ? 195 + (level - 1) * 25 : 420 + (level - levels.length) * 32
  return 64 + (level - 1) * 8 + { common: 0, rare: 18, legendary: 32 }[rarity]
}

export function elementalMultiplier(ammo: Species, target: Species, apex = false) {
  if (strongAgainst[ammo].includes(target)) return apex ? 1.25 : 1.5
  if (ammo === target || strongAgainst[target].includes(ammo)) return .7
  return 1
}
