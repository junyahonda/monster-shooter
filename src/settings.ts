export type GraphicsQuality = 'high' | 'low'
type Settings = { muted: boolean; volume: number; sensitivity: number; quality: GraphicsQuality }
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>

const key = 'monster-shooter:controls'
const defaults: Settings = { muted: false, volume: .65, sensitivity: 1, quality: 'high' }
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function loadSettings(storage: Storage | undefined): Settings {
  try {
    const saved = JSON.parse(storage?.getItem(key) ?? 'null')
    return {
      muted: typeof saved?.muted === 'boolean' ? saved.muted : defaults.muted,
      volume: Number.isFinite(saved?.volume) ? clamp(saved.volume, 0, 1) : defaults.volume,
      sensitivity: Number.isFinite(saved?.sensitivity) ? clamp(saved.sensitivity, .25, 2.5) : defaults.sensitivity,
      quality: saved?.quality === 'low' ? 'low' : defaults.quality,
    }
  } catch { return { ...defaults } }
}

export function saveSettings(storage: Storage | undefined, settings: Settings) {
  try { storage?.setItem(key, JSON.stringify(settings)) } catch { /* Storage may be blocked. */ }
}
