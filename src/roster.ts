export const roster = {
  pyro: { name: 'Pyrokit', element: 'Fire', color: '#ff9160', glyph: '♨', ammo: 'Ember rounds', ability: 'Flame Nova', cooldown: 11, rate: .19, damage: 13 },
  aqua: { name: 'Aquafin', element: 'Water', color: '#66ddff', glyph: '◈', ammo: 'Hydro spread', ability: 'Tidal Surge', cooldown: 15, rate: .43, damage: 9 },
  volt: { name: 'Voltbit', element: 'Electric', color: '#ffe464', glyph: 'ϟ', ammo: 'Chain bolts', ability: 'Overcharge', cooldown: 12, rate: .32, damage: 17 },
  leaf: { name: 'Leafy', element: 'Grass', color: '#a8eb7b', glyph: '✿', ammo: 'Seeking leaves', ability: 'Vine Snare', cooldown: 12, rate: .29, damage: 14 },
  cryo: { name: 'Cryogem', element: 'Ice', color: '#c9aeff', glyph: '❄', ammo: 'Piercing shards', ability: 'Blizzard', cooldown: 14, rate: .46, damage: 20 },
} as const

export type Species = keyof typeof roster
export type Party = [Species | null, Species | null, Species | null, Species | null]

export function startingParty(): Party {
  return ['pyro', 'aqua', null, null]
}

export function catchChance(hp: number, maxHp: number) {
  if (!Number.isFinite(hp) || !Number.isFinite(maxHp) || maxHp <= 0 || hp <= 0) return 0
  const ratio = Math.min(1, hp / maxHp)
  return .1 + .86 * (1 - ratio) ** 1.45
}

export function addCatch(party: Party, species: Species, replacement?: number) {
  if (replacement !== undefined && (!Number.isInteger(replacement) || !party[replacement])) return null
  const empty = party.indexOf(null)
  const slot = empty < 0 ? replacement : empty
  if (slot === undefined) return null
  const replaced = party[slot]
  party[slot] = species
  return { slot, replaced }
}

export function nextSlot(party: Party, current: number, direction: -1 | 1) {
  for (let step = 1; step <= party.length; step++) {
    const slot = ((current + step * direction) % party.length + party.length) % party.length
    if (party[slot]) return slot
  }
  return current
}
