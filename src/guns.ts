export const guns = {
  pulse: {
    name: 'Pulse Blaster',
    short: 'PULSE',
    trait: 'Balanced',
    interval: 1,
    damage: 1,
    speed: 1,
    recoil: 1,
    piercing: false,
    splashRadius: 0,
    splashFactor: 0,
    scale: 1,
    jitter: 0,
  },
  scatter: {
    name: 'Scatter Cannon',
    short: 'SCATTER',
    trait: 'Wide Pellet Fan',
    interval: 1.35,
    damage: .58,
    speed: .92,
    recoil: 1.38,
    piercing: false,
    splashRadius: 0,
    splashFactor: 0,
    scale: .92,
    jitter: 0,
  },
  rail: {
    name: 'Rail Rifle',
    short: 'RAIL',
    trait: 'Piercing Beam',
    interval: 1.45,
    damage: 1.55,
    speed: 1.5,
    recoil: 1.3,
    piercing: true,
    splashRadius: 0,
    splashFactor: 0,
    scale: 1.15,
    jitter: 0,
  },
  repeater: {
    name: 'Gatling Repeater',
    short: 'GATLING',
    trait: 'Rapid Rotary',
    interval: .56,
    damage: .64,
    speed: 1.12,
    recoil: .62,
    piercing: false,
    splashRadius: 0,
    splashFactor: 0,
    scale: .84,
    jitter: .035,
  },
  launcher: {
    name: 'Nova Launcher',
    short: 'NOVA',
    trait: 'Explosive AoE',
    interval: 1.55,
    damage: 1.45,
    speed: .78,
    recoil: 1.45,
    piercing: false,
    splashRadius: 3.4,
    splashFactor: .55,
    scale: 1.45,
    jitter: 0,
  },
} as const

export type GunType = keyof typeof guns
export const gunOrder: readonly GunType[] = ['pulse', 'scatter', 'rail', 'repeater', 'launcher']

export function nextGun(current: GunType, direction: -1 | 1 = 1): GunType {
  const index = gunOrder.indexOf(current)
  const next = ((index + direction) % gunOrder.length + gunOrder.length) % gunOrder.length
  return gunOrder[next]
}

export function gunSpread(gun: GunType, baseSpread: readonly number[], jitterRoll = .5): number[] {
  if (gun === 'rail' || gun === 'launcher') return [0]
  if (gun === 'scatter') {
    if (baseSpread.length === 1) return [-.11, 0, .11]
    if (baseSpread.length === 2) return [-.12, -.04, .04, .12]
    return [-.16, -.08, 0, .08, .16]
  }
  const jitter = guns[gun].jitter
  if (!jitter) return [...baseSpread]
  const offset = (jitterRoll - .5) * 2 * jitter
  return baseSpread.map(angle => angle + offset)
}
