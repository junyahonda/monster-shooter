export const comboWindow = 5.5
export const overdriveDuration = 6
export const rapidFireDuration = 5

export type Combo = { streak: number; expiresAt: number; overdriveUntil: number }
export const emptyCombo: Combo = { streak: 0, expiresAt: 0, overdriveUntil: 0 }

export function comboMultiplier(streak: number) {
  return 1 + Math.max(0, Math.min(streak - 1, 10)) * .25
}

export function recordDefeat(combo: Combo, time: number) {
  const streak = (time < combo.expiresAt ? combo.streak : 0) + 1
  const triggered = streak % 5 === 0
  return {
    combo: { streak, expiresAt: time + comboWindow, overdriveUntil: triggered ? time + overdriveDuration : combo.overdriveUntil },
    triggered,
  }
}

export function surpriseShotModifiers(overdrive: boolean, rapid: boolean) {
  return { interval: (overdrive ? .72 : 1) * (rapid ? .68 : 1), damage: overdrive ? 1.25 : 1 }
}

export function isShinySpawn(apex: boolean, roll: number) {
  return !apex && roll < .12
}

export function shinyCatchChance(chance: number, shiny: boolean) {
  return shiny ? Math.min(.95, chance + .15) : chance
}

export function shinyCatchLevels(shiny: boolean) {
  return shiny ? 2 : 1
}

export function defeatScore(captured: boolean, shiny: boolean, streak: number) {
  return Math.round((captured ? 150 : 100) * (shiny ? 2 : 1) * comboMultiplier(streak))
}

const wildsparkBoons = [
  { kind: 'repair', amount: 25 },
  { kind: 'surge', cooldown: 0 },
  { kind: 'rapid', duration: rapidFireDuration },
  { kind: 'shockwave', radius: 16, damage: 30, push: 4 },
] as const

export function rollWildsparkBoon(roll: number) {
  return wildsparkBoons[Math.floor(roll * wildsparkBoons.length)]
}
