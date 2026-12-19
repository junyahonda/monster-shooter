import { levels } from './encounters'

type Progress = { bestScore: number; furthestLevel: number; completed: boolean }
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>

const key = 'monster-shooter:progress'
const defaults: Progress = { bestScore: 0, furthestLevel: 0, completed: false }

export function loadProgress(storage: Storage | undefined): Progress {
  try {
    const saved = JSON.parse(storage?.getItem(key) ?? 'null')
    const bestScore = Number.isSafeInteger(saved?.bestScore) ? Math.max(0, saved.bestScore) : 0
    const furthestLevel = Number.isSafeInteger(saved?.furthestLevel)
      ? Math.min(levels.length, Math.max(0, saved.furthestLevel)) : 0
    return { bestScore, furthestLevel, completed: furthestLevel === levels.length && saved?.completed === true }
  } catch { return { ...defaults } }
}

export function recordProgress(storage: Storage | undefined, previous: Progress, score: number, level: number, won: boolean): Progress {
  const bestScore = Math.max(previous.bestScore, score)
  const furthestLevel = Math.max(previous.furthestLevel, level)
  const completed = previous.completed || won
  if (bestScore === previous.bestScore && furthestLevel === previous.furthestLevel && completed === previous.completed) return previous
  const saved = loadProgress(storage)
  const next = {
    bestScore: Math.max(bestScore, saved.bestScore),
    furthestLevel: Math.max(furthestLevel, saved.furthestLevel),
    completed: completed || saved.completed,
  }
  if (next.bestScore === saved.bestScore && next.furthestLevel === saved.furthestLevel && next.completed === saved.completed) return next
  try { storage?.setItem(key, JSON.stringify(next)) } catch { /* Storage may be blocked. */ }
  return next
}
