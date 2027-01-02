export const dashDuration = .25
export const dashCooldown = 2.2
export const criticalMultiplier = 1.5

export function dashStatus(time: number, startedAt: number) {
  const elapsed = time - startedAt
  return {
    active: elapsed >= 0 && elapsed < dashDuration,
    remaining: Math.max(0, dashCooldown - elapsed),
    fovKick: 4 * Math.max(0, 1 - elapsed / .35),
  }
}

export function dashStep(time: number, dt: number, startedAt: number) {
  return Math.max(0, Math.min(time, startedAt + dashDuration) - Math.max(time - dt, startedAt))
}

export function dashDirection(forward: number, side: number, yaw: number) {
  if (!forward && !side) forward = 1
  const length = Math.hypot(forward, side)
  return {
    x: (side * Math.cos(yaw) - forward * Math.sin(yaw)) / length,
    z: (-side * Math.sin(yaw) - forward * Math.cos(yaw)) / length,
  }
}

export function isCriticalHit(shotY: number, monsterBaseY: number, monsterHeight: number) {
  const height = (shotY - monsterBaseY) / monsterHeight
  return monsterHeight > 0 && height >= 2 / 3 && height <= 1
}
