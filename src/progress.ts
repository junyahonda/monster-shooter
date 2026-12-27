import { levels } from './encounters'
import type { GameMode } from './encounters'

type Progress = {
  bestScore: number; furthestLevel: number; completed: boolean
  endlessBestScore: number; endlessBestLevel: number
}
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>

const key = 'monster-shooter:progress'
const legacyExpeditionLength = 6
const defaults: Progress = { bestScore: 0, furthestLevel: 0, completed: false, endlessBestScore: 0, endlessBestLevel: 0 }
const recordValue = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) ? Math.max(0, value) : 0

export function loadProgress(storage: Storage | undefined): Progress {
  try {
    const saved = JSON.parse(storage?.getItem(key) ?? 'null')
    const furthestLevel = Math.min(levels.length, recordValue(saved?.furthestLevel))
    return {
      bestScore: recordValue(saved?.bestScore),
      furthestLevel,
      completed: furthestLevel >= legacyExpeditionLength && saved?.completed === true,
      endlessBestScore: recordValue(saved?.endlessBestScore),
      endlessBestLevel: recordValue(saved?.endlessBestLevel),
    }
  } catch { return { ...defaults } }
}

export function recordProgress(storage: Storage | undefined, previous: Progress, score: number, level: number, won: boolean, mode: GameMode = 'expedition'): Progress {
  const endless = mode === 'endless'
  const improved = endless
    ? score > previous.endlessBestScore || level > previous.endlessBestLevel
    : score > previous.bestScore || level > previous.furthestLevel || (won && !previous.completed)
  if (!improved) return previous
  const saved = loadProgress(storage)
  const next = {
    bestScore: Math.max(previous.bestScore, saved.bestScore, endless ? 0 : score),
    furthestLevel: Math.max(previous.furthestLevel, saved.furthestLevel, endless ? 0 : level),
    completed: previous.completed || saved.completed || (!endless && won),
    endlessBestScore: Math.max(previous.endlessBestScore, saved.endlessBestScore, endless ? score : 0),
    endlessBestLevel: Math.max(previous.endlessBestLevel, saved.endlessBestLevel, endless ? level : 0),
  }
  if (Object.keys(next).every(key => next[key as keyof Progress] === saved[key as keyof Progress])) return next
  try { storage?.setItem(key, JSON.stringify(next)) } catch { /* Storage may be blocked. */ }
  return next
}
