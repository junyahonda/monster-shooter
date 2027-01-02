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
  venom: { name: 'Venospore', element: 'Poison', rarity: 'common', color: '#8cf058', glyph: '☣', ammo: 'Acid globs', ability: 'Toxic Cloud', cooldown: 13, rate: .34, damage: 15 },
  steel: { name: 'Ferrox', element: 'Steel', rarity: 'common', color: '#b7cbd8', glyph: '⬡', ammo: 'Heavy slugs', ability: 'Iron Aegis', cooldown: 14, rate: .38, damage: 19 },
  magma: { name: 'Magmadon', element: 'Magma', rarity: 'rare', color: '#ff6442', glyph: '▲', ammo: 'Lava shells', ability: 'Eruption', cooldown: 15, rate: .49, damage: 26 },
  storm: { name: 'Tempestus', element: 'Storm', rarity: 'rare', color: '#76b9ff', glyph: '☈', ammo: 'Cyclone bolts', ability: 'Thunderfall', cooldown: 14, rate: .36, damage: 24 },
  void: { name: 'Voidmaw', element: 'Void', rarity: 'legendary', color: '#c87dff', glyph: '◉', ammo: 'Singularity orbs', ability: 'Void Collapse', cooldown: 16, rate: .50, damage: 35 },
  crystal: { name: 'Crystalkin', element: 'Crystal', rarity: 'common', color: '#ff84c8', glyph: '❖', ammo: 'Prism needles', ability: 'Crystal Barrage', cooldown: 13, rate: .33, damage: 16 },
  coral: { name: 'Reefling', element: 'Coral', rarity: 'common', color: '#ff8c82', glyph: '❀', ammo: 'Bubble bursts', ability: 'Reef Pulse', cooldown: 14, rate: .40, damage: 11 },
  sand: { name: 'Dunefang', element: 'Sand', rarity: 'rare', color: '#f0c478', glyph: '◬', ammo: 'Dune spikes', ability: 'Sandstorm', cooldown: 14, rate: .35, damage: 24 },
  chrono: { name: 'Chronosyn', element: 'Chrono', rarity: 'legendary', color: '#7ef5d8', glyph: '⏳', ammo: 'Chrono lances', ability: 'Time Dilation', cooldown: 16, rate: .47, damage: 33 },
} as const

export type Species = keyof typeof roster
export type Rarity = typeof roster[Species]['rarity']
export type PartyMember = { species: Species; level: number }
export const partySize = 5
export type Party = [
  PartyMember | null,
  PartyMember | null,
  PartyMember | null,
  PartyMember | null,
  PartyMember | null,
]

export const rarityLabel: Record<Rarity, string> = { common: 'Common', rare: 'Rare', legendary: 'Legendary' }
export const autoCycleSeconds = 5

const rarityPower: Record<Rarity, number> = { common: 100, rare: 145, legendary: 200 }
const rarityRank: Record<Rarity, number> = { common: 0, rare: 1, legendary: 2 }

export function levelDamageMultiplier(level: number) {
  return 1 + (level - 1) * .2
}

export function monsterPower(member: PartyMember) {
  const def = roster[member.species]
  return Math.round((rarityPower[def.rarity] + def.damage * 1.5) * levelDamageMultiplier(member.level))
}

export function startingCollection(): PartyMember[] {
  return [{ species: 'pyro', level: 1 }, { species: 'aqua', level: 1 }]
}

export function strongestParty(collection: readonly PartyMember[]): Party {
  const ranked = collection
    .map((member, index) => ({ member, index, power: monsterPower(member) }))
    .sort((a, b) =>
      b.power - a.power ||
      b.member.level - a.member.level ||
      rarityRank[roster[b.member.species].rarity] - rarityRank[roster[a.member.species].rarity] ||
      a.index - b.index
    )
    .slice(0, partySize)
    .map(entry => entry.member)
  return [
    ranked[0] ?? null,
    ranked[1] ?? null,
    ranked[2] ?? null,
    ranked[3] ?? null,
    ranked[4] ?? null,
  ]
}

export function startingParty(): Party {
  return strongestParty(startingCollection())
}

export function autoCatchChance(species: Species) {
  return { common: .6, rare: .35, legendary: .22 }[roster[species].rarity]
}

export type CatchResult = {
  party: Party
  slot: number | null
  leveledUp: boolean
  level: number
  promoted: boolean
  displaced: PartyMember | null
  inActiveParty: boolean
  totalCollected: number
}

export function captureMonster(collection: PartyMember[], species: Species, levels = 1): CatchResult {
  const before = strongestParty(collection).filter((member): member is PartyMember => member !== null)
  const beforeSpecies = new Set(before.map(member => member.species))
  let member = collection.find(entry => entry.species === species)
  const leveledUp = Boolean(member)
  if (member) {
    member.level += levels
  } else {
    member = { species, level: levels }
    collection.push(member)
  }
  const party = strongestParty(collection)
  const afterSpecies = new Set(party.filter((entry): entry is PartyMember => entry !== null).map(entry => entry.species))
  const foundSlot = party.findIndex(entry => entry?.species === species)
  const slot = foundSlot >= 0 ? foundSlot : null
  const displaced = before.find(entry => !afterSpecies.has(entry.species)) ?? null
  return {
    party,
    slot,
    leveledUp,
    level: member.level,
    promoted: leveledUp && !beforeSpecies.has(species) && slot !== null,
    displaced,
    inActiveParty: slot !== null,
    totalCollected: collection.length,
  }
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
