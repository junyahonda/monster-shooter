import { levels } from './encounters'
import type { GameMode } from './encounters'

type Progress = {
  bestScore: number; furthestLevel: number; completed: boolean
  endlessBestScore: number; endlessBestLevel: number
}
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>

const key = 'monster-shooter:progress'
const endlessKey = 'monster-shooter:endless-progress'
const legacyExpeditionLength = 6
const recordValue = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) ? Math.max(0, value) : 0

function readRecord(storage: Storage | undefined, key: string) {
  try {
    const raw = storage?.getItem(key)
    return raw == null ? undefined : JSON.parse(raw) ?? null
  } catch { return null }
}

function writeRecord(storage: Storage | undefined, key: string, record: Partial<Progress>) {
  try { storage?.setItem(key, JSON.stringify(record)) } catch { /* Storage may be blocked. */ }
}

export function loadProgress(storage: Storage | undefined): Progress {
  const expedition = readRecord(storage, key)
  const separate = readRecord(storage, endlessKey)
  const endless = separate === undefined ? expedition : separate
  const furthestLevel = Math.min(levels.length, recordValue(expedition?.furthestLevel))
  const bests = {
    endlessBestScore: recordValue(endless?.endlessBestScore),
    endlessBestLevel: recordValue(endless?.endlessBestLevel),
  }
  if (separate === undefined && (bests.endlessBestScore || bests.endlessBestLevel)) writeRecord(storage, endlessKey, bests)
  return {
    bestScore: recordValue(expedition?.bestScore),
    furthestLevel,
    completed: furthestLevel >= legacyExpeditionLength && expedition?.completed === true,
    ...bests,
  }
}

export function recordProgress(storage: Storage | undefined, previous: Progress, score: number, level: number, won: boolean, mode: GameMode = 'expedition'): Progress {
  const endless = mode === 'endless'
  const improved = endless
    ? score > previous.endlessBestScore || level > previous.endlessBestLevel
    : score > previous.bestScore || level > previous.furthestLevel || (won && !previous.completed)
  if (!improved) return previous
  const saved = loadProgress(storage)
  const expedition = {
    bestScore: Math.max(previous.bestScore, saved.bestScore, endless ? 0 : score),
    furthestLevel: Math.max(previous.furthestLevel, saved.furthestLevel, endless ? 0 : level),
    completed: previous.completed || saved.completed || (!endless && won),
  }
  const bests = {
    endlessBestScore: Math.max(previous.endlessBestScore, saved.endlessBestScore, endless ? score : 0),
    endlessBestLevel: Math.max(previous.endlessBestLevel, saved.endlessBestLevel, endless ? level : 0),
  }
  if (bests.endlessBestScore !== saved.endlessBestScore || bests.endlessBestLevel !== saved.endlessBestLevel) {
    writeRecord(storage, endlessKey, bests)
  }
  if (expedition.bestScore !== saved.bestScore || expedition.furthestLevel !== saved.furthestLevel || expedition.completed !== saved.completed) {
    writeRecord(storage, key, expedition)
  }
  return { ...expedition, ...bests }
}
