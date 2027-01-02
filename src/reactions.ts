import type { Species } from './roster'

type Status = 'burn' | 'slow' | 'root' | 'shock' | 'venom'
type Reaction = { label: string; color: string; bonus: number; radius: number; push: number }

const vaporize = { label: 'VAPORIZE · STEAM BURST', color: '#a7f5ff', bonus: .65, radius: 3.8, push: 1.8 }
const overload = { label: 'OVERLOAD', color: '#ffc873', bonus: .8, radius: 4.6, push: 0 }
const shatter = { label: 'SHATTER', color: '#ded7ff', bonus: 1.1, radius: 0, push: 0 }
const toxicIgnite = { label: 'TOXIC IGNITE', color: '#bcf67c', bonus: .95, radius: 4.2, push: 0 }

export function elementalReaction(element: Species, status: Readonly<Record<Status, number>>): Reaction & { consume: Status } | null {
  const fire = element === 'pyro' || element === 'magma'
  if ((fire || element === 'solar') && status.venom > 0) return { ...toxicIgnite, consume: 'venom' }
  if (fire && status.shock > 0) return { ...overload, consume: 'shock' }
  if ((element === 'volt' || element === 'storm') && status.burn > 0) return { ...overload, consume: 'burn' }
  if (fire && status.slow > 0) return { ...vaporize, consume: 'slow' }
  if ((element === 'aqua' || element === 'cryo' || element === 'coral') && status.burn > 0) return { ...vaporize, consume: 'burn' }
  if (element === 'terra' || element === 'steel' || element === 'sand') {
    if (status.root > 0) return { ...shatter, consume: 'root' }
    if (status.slow > 0) return { ...shatter, consume: 'slow' }
  }
  return null
}
