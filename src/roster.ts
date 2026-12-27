export const roster = {
  pyro: { name: 'Pyrokit', element: 'Fire', rarity: 'common', color: '#ff9160', glyph: '♨', ammo: 'Ember rounds', ability: 'Flame Nova', cooldown: 11, rate: .19, damage: 13 },
  aqua: { name: 'Aquafin', element: 'Water', rarity: 'common', color: '#66ddff', glyph: '◈', ammo: 'Hydro spread', ability: 'Tidal Surge', cooldown: 15, rate: .43, damage: 9 },
  volt: { name: 'Voltbit', element: 'Electric', rarity: 'common', color: '#ffe464', glyph: 'ϟ', ammo: 'Chain bolts', ability: 'Overcharge', cooldown: 12, rate: .32, damage: 17 },
  leaf: { name: 'Leafy', element: 'Grass', rarity: 'common', color: '#a8eb7b', glyph: '✿', ammo: 'Seeking leaves', ability: 'Vine Snare', cooldown: 12, rate: .29, damage: 14 },
  cryo: { name: 'Cryogem', element: 'Ice', rarity: 'common', color: '#c9aeff', glyph: '❄', ammo: 'Piercing shards', ability: 'Blizzard', cooldown: 14, rate: .46, damage: 20 },
  plasma: { name: 'Novaray', element: 'Plasma', rarity: 'rare', color: '#ef9aff', glyph: '✧', ammo: 'Twin pulses', ability: 'Gravity Well', cooldown: 13, rate: .44, damage: 23 },
  solar: { name: 'Solarion', element: 'Solar', rarity: 'legendary', color: '#ffc767', glyph: '☀', ammo: 'Piercing sunlance', ability: 'Solar Flare', cooldown: 15, rate: .48, damage: 34 },
  terra: { name: 'Terraclaw', element: 'Earth', rarity: 'common', color: '#d9aa79', glyph: '◆', ammo: 'Boulder rounds', ability: 'Quake Slam', cooldown: 14, rate: .54, damage: 22 },
  gale: { name: 'Galefinch', element: 'Wind', rarity: 'common', color: '#8af2d4', glyph: '≋', ammo: 'Wind blades', ability: 'Cyclone', cooldown: 12, rate: .22, damage: 12 },
  umbra: { name: 'Umbravex', element: 'Shadow', rarity: 'rare', color: '#bb8fff', glyph: '☾', ammo: 'Seeking shadow bolts', ability: 'Eclipse Rift', cooldown: 15, rate: .39, damage: 21 },
  aether: { name: 'Aetherwing', element: 'Aether', rarity: 'legendary', color: '#85f6ff', glyph: '✦', ammo: 'Piercing prism bolts', ability: 'Astral Storm', cooldown: 17, rate: .51, damage: 32 },
} as const

export type Species = keyof typeof roster
export type Rarity = typeof roster[Species]['rarity']
type PartyMember = { species: Species; level: number }
export type Party = [PartyMember | null, PartyMember | null, PartyMember | null, PartyMember | null]

export const rarityLabel: Record<Rarity, string> = { common: 'Common', rare: 'Rare', legendary: 'Legendary' }
export const autoCycleSeconds = 5

export function startingParty(): Party {
  return [{ species: 'pyro', level: 1 }, { species: 'aqua', level: 1 }, null, null]
}

export function autoCatchChance(species: Species) {
  return { common: .6, rare: .35, legendary: .22 }[roster[species].rarity]
}

export function levelDamageMultiplier(level: number) {
  return 1 + (level - 1) * .2
}

export function addCatch(party: Party, species: Species, replacement?: number, levels = 1) {
  const duplicate = party.findIndex(member => member?.species === species)
  if (duplicate >= 0) {
    const member = party[duplicate]!
    member.level += levels
    return { slot: duplicate, leveledUp: true, level: member.level, replaced: null }
  }
  if (replacement !== undefined && (!Number.isInteger(replacement) || !party[replacement])) return null
  const empty = party.indexOf(null)
  const slot = empty < 0 ? replacement : empty
  if (slot === undefined) return null
  const replaced = party[slot]
  party[slot] = { species, level: levels }
  return { slot, leveledUp: false, level: levels, replaced }
}

export function nextSlot(party: Party, current: number, direction: -1 | 1) {
  for (let step = 1; step <= party.length; step++) {
    const slot = ((current + step * direction) % party.length + party.length) % party.length
    if (party[slot]) return slot
  }
  return current
}

export function autoCycleSlot(party: Party, current: number, elapsed: number) {
  if (elapsed < autoCycleSeconds || party.filter(Boolean).length < 2) return current
  return nextSlot(party, current, 1)
}
