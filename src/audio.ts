import type { Species } from './roster'

type Voice = [wave: OscillatorType | 'noise', start: number, end: number, length: number, gain: number, delay?: number]
type ElementSfx = 'shot' | 'hit' | 'ability'
type CommonSfx = 'caught' | 'escaped' | 'hurt' | 'switch' | 'resume' | 'pause' | 'end' | 'toggle' | 'overdrive' | 'pickup' | 'dash' | 'crit' | 'reaction'
export type Sound = [kind: ElementSfx, element: Species] | [kind: CommonSfx]

const elements: Record<Species, Record<ElementSfx, Voice[]>> = {
  pyro: {
    shot: [['triangle', 238, 91, .15, .22], ['noise', 1500, 380, .12, .23]],
    hit: [['triangle', 155, 66, .09, .18], ['noise', 950, 340, .08, .16]],
    ability: [['sawtooth', 100, 48, .36, .13], ['noise', 1900, 280, .38, .28]],
  },
  aqua: {
    shot: [['sine', 370, 660, .08, .23], ['sine', 530, 160, .12, .17, .04], ['noise', 700, 380, .11, .15]],
    hit: [['sine', 430, 112, .10, .23], ['noise', 840, 500, .08, .16]],
    ability: [['sine', 245, 390, .22, .25], ['sine', 330, 525, .29, .22, .10], ['noise', 390, 1200, .38, .21]],
  },
  volt: {
    shot: [['square', 720, 165, .10, .13], ['square', 930, 320, .07, .10, .04]],
    hit: [['square', 340, 59, .085, .13], ['noise', 2500, 900, .05, .16]],
    ability: [['sawtooth', 160, 620, .16, .16], ['square', 920, 150, .30, .17, .12], ['noise', 2700, 650, .22, .26, .12]],
  },
  leaf: {
    shot: [['triangle', 380, 195, .075, .20], ['noise', 1150, 640, .16, .25]],
    hit: [['triangle', 212, 92, .08, .22], ['noise', 620, 285, .12, .19]],
    ability: [['noise', 500, 1700, .33, .26], ['triangle', 190, 108, .26, .18, .08], ['triangle', 280, 138, .23, .13, .18]],
  },
  cryo: {
    shot: [['sine', 1120, 840, .15, .20], ['triangle', 1700, 1250, .10, .12], ['noise', 2800, 1800, .09, .13]],
    hit: [['sine', 1360, 940, .14, .13], ['noise', 3000, 1300, .10, .18]],
    ability: [['triangle', 520, 490, .30, .17], ['sine', 783, 748, .30, .19, .09], ['sine', 1174, 1090, .33, .14, .17], ['noise', 2500, 1450, .38, .15]],
  },
  plasma: {
    shot: [['sawtooth', 470, 175, .11, .16], ['sine', 620, 225, .13, .18, .04]],
    hit: [['triangle', 740, 95, .12, .17], ['noise', 1600, 720, .09, .13]],
    ability: [['sine', 420, 62, .48, .28], ['triangle', 280, 54, .38, .16, .13]],
  },
  solar: {
    shot: [['triangle', 1340, 270, .21, .23], ['noise', 1900, 420, .14, .19]],
    hit: [['sawtooth', 370, 62, .15, .16], ['noise', 2400, 250, .13, .22]],
    ability: [['triangle', 220, 880, .34, .23], ['sine', 440, 1320, .35, .18, .09], ['noise', 2100, 340, .42, .25, .18]],
  },
  terra: {
    shot: [['triangle', 160, 48, .19, .24], ['noise', 540, 180, .17, .22]],
    hit: [['noise', 800, 180, .12, .25]],
    ability: [['sawtooth', 75, 38, .42, .17], ['noise', 700, 120, .46, .26]],
  },
  gale: {
    shot: [['noise', 2500, 620, .10, .23]],
    hit: [['triangle', 630, 260, .08, .15]],
    ability: [['noise', 580, 2200, .37, .24], ['noise', 2100, 370, .40, .20, .16]],
  },
  umbra: {
    shot: [['sine', 270, 115, .18, .24], ['sine', 520, 155, .20, .14]],
    hit: [['triangle', 190, 73, .15, .18]],
    ability: [['sine', 105, 44, .47, .28], ['triangle', 210, 56, .44, .13, .09]],
  },
  aether: {
    shot: [['triangle', 1180, 530, .16, .20], ['sine', 1770, 795, .21, .14]],
    hit: [['sine', 1000, 360, .14, .20]],
    ability: [['sine', 520, 783, .38, .22], ['triangle', 780, 1175, .40, .17, .13], ['sine', 1040, 1565, .43, .14, .24]],
  },
  venom: {
    shot: [['sine', 310, 145, .14, .21], ['noise', 1350, 520, .12, .16]],
    hit: [['sine', 240, 95, .11, .20], ['noise', 900, 320, .09, .14]],
    ability: [['sawtooth', 140, 82, .38, .15], ['noise', 1450, 360, .42, .22]],
  },
  steel: {
    shot: [['square', 520, 210, .11, .17], ['triangle', 840, 420, .09, .14]],
    hit: [['square', 680, 290, .09, .16], ['noise', 2200, 1100, .07, .14]],
    ability: [['triangle', 320, 640, .28, .22], ['square', 480, 960, .30, .14, .10]],
  },
  magma: {
    shot: [['sawtooth', 180, 64, .19, .22], ['noise', 980, 210, .18, .24]],
    hit: [['triangle', 140, 52, .14, .22], ['noise', 860, 190, .12, .20]],
    ability: [['sawtooth', 88, 36, .46, .20], ['noise', 1200, 160, .48, .28]],
  },
  storm: {
    shot: [['square', 820, 240, .11, .15], ['noise', 2400, 740, .12, .19]],
    hit: [['square', 490, 110, .10, .16], ['noise', 2600, 820, .08, .16]],
    ability: [['sawtooth', 210, 760, .22, .18], ['noise', 2800, 420, .40, .26, .10]],
  },
  void: {
    shot: [['sine', 190, 68, .22, .25], ['sawtooth', 380, 94, .18, .14, .03]],
    hit: [['sine', 150, 48, .16, .23], ['triangle', 310, 84, .13, .14]],
    ability: [['sine', 120, 38, .54, .28], ['sawtooth', 240, 52, .48, .16, .11], ['noise', 1100, 180, .44, .18, .15]],
  },
  crystal: {
    shot: [['triangle', 920, 1440, .09, .18], ['sine', 1320, 970, .12, .13, .026]],
    hit: [['triangle', 1520, 510, .10, .17], ['noise', 3200, 1090, .085, .13]],
    ability: [['triangle', 660, 995, .22, .18], ['sine', 1090, 1420, .24, .18, .075], ['sine', 1660, 2010, .28, .16, .15]],
  },
  coral: {
    shot: [['sine', 280, 590, .12, .21], ['sine', 460, 920, .10, .14, .05]],
    hit: [['sine', 540, 190, .085, .23], ['noise', 740, 270, .11, .14, .025]],
    ability: [['sine', 177, 340, .29, .23], ['triangle', 312, 590, .35, .18, .07], ['noise', 530, 960, .38, .18, .12]],
  },
  sand: {
    shot: [['triangle', 320, 104, .13, .19], ['noise', 1840, 620, .15, .23]],
    hit: [['square', 124, 67, .075, .13], ['noise', 1330, 280, .13, .19]],
    ability: [['sawtooth', 98, 175, .29, .13], ['noise', 210, 1480, .45, .26], ['noise', 1900, 350, .37, .19, .13]],
  },
  chrono: {
    shot: [['triangle', 1010, 355, .14, .17], ['sine', 410, 1370, .18, .14, .042]],
    hit: [['triangle', 682, 512, .09, .20], ['sine', 1058, 340, .15, .14, .055]],
    ability: [['sine', 400, 800, .35, .22], ['triangle', 808, 404, .42, .18, .07], ['sine', 1500, 182, .46, .16, .14]],
  },
}

const common: Record<CommonSfx, Voice[]> = {
  caught: [['triangle', 523, 523, .18, .24], ['triangle', 659, 659, .19, .22, .105], ['triangle', 784, 784, .20, .22, .21], ['sine', 1047, 1047, .35, .23, .315]],
  escaped: [['triangle', 390, 190, .15, .20], ['triangle', 270, 100, .20, .20, .13]],
  hurt: [['sawtooth', 116, 49, .16, .16], ['noise', 310, 90, .15, .17]],
  switch: [['triangle', 360, 600, .085, .16]],
  resume: [['triangle', 330, 490, .12, .19], ['sine', 540, 710, .14, .16, .07]],
  pause: [['triangle', 440, 230, .13, .17]],
  end: [['triangle', 330, 220, .22, .2], ['triangle', 196, 98, .32, .16, .15]],
  toggle: [['sine', 510, 710, .11, .20]],
  overdrive: [['sawtooth', 165, 330, .22, .12], ['triangle', 659, 988, .23, .20, .06], ['sine', 1047, 1319, .28, .19, .14]],
  pickup: [['triangle', 620, 930, .13, .20], ['sine', 1160, 1480, .19, .17, .06]],
  dash: [['noise', 620, 2200, .18, .23], ['sine', 260, 90, .20, .15]],
  crit: [['triangle', 1550, 940, .09, .20], ['noise', 3500, 2200, .055, .12]],
  reaction: [['sine', 270, 85, .22, .20], ['triangle', 420, 850, .14, .19, .05], ['noise', 2100, 380, .18, .18]],
}

export class Sfx {
  private context?: AudioContext
  private master?: GainNode
  private noise?: AudioBuffer
  private level = .65
  private lastHit = -Infinity
  private lastHurt = -Infinity
  private active = new Set<AudioScheduledSourceNode>()
  private suspendWhenQuiet = false
  private suspensionRequested = false
  private readonly createContext: () => AudioContext

  constructor(createContext = () => new AudioContext()) { this.createContext = createContext }

  async unlock() {
    const resume = this.suspensionRequested
    this.suspensionRequested = false
    this.suspendWhenQuiet = false
    try {
      if (!this.context) {
        const context = this.createContext()
        const master = context.createGain()
        const compressor = context.createDynamicsCompressor()
        master.gain.value = this.level
        master.connect(compressor).connect(context.destination)
        this.master = master
        this.context = context
      }
      if (resume || this.context.state !== 'running') await this.context.resume()
    } catch {
      // Audio is optional if the browser blocks it.
    }
  }

  async suspend(afterVoices = false) {
    this.suspendWhenQuiet = afterVoices && this.active.size > 0
    if (this.suspendWhenQuiet) return
    try {
      if (this.context && this.context.state !== 'closed') {
        this.stop()
        this.suspensionRequested = true
        await this.context.suspend()
      }
    } catch {
      // Audio may be unavailable.
    }
  }

  setLevel(volume: number, muted: boolean) {
    this.level = muted ? 0 : volume
    if (this.context && this.master) this.master.gain.setTargetAtTime(this.level, this.context.currentTime, .012)
  }

  stop() {
    for (const source of this.active) source.stop()
    this.active.clear()
  }

  finishRun(won: boolean) {
    if (!won) this.stop()
    this.play('end')
  }

  play(...sound: Sound) {
    const [kind] = sound
    const ctx = this.context
    if (!ctx || !this.master || ctx.state !== 'running' || !this.level) return
    const now = ctx.currentTime
    if (kind === 'hit') {
      if (now - this.lastHit < .045) return
      this.lastHit = now
    } else if (kind === 'hurt') {
      if (now - this.lastHurt < .22) return
      this.lastHurt = now
    }
    const voices = sound.length === 2 ? elements[sound[1]][sound[0]] : common[sound[0]]
    for (const [wave, from, to, length, level, delay = 0] of voices) {
      const start = now + delay
      const end = start + length
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(.001, start)
      gain.gain.exponentialRampToValueAtTime(level, start + .008)
      gain.gain.exponentialRampToValueAtTime(.001, end)
      gain.connect(this.master)
      let source: AudioScheduledSourceNode
      let filter: BiquadFilterNode | undefined
      if (wave === 'noise') {
        if (!this.noise) {
          this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
          const samples = this.noise.getChannelData(0)
          for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
        }
        const buffer = ctx.createBufferSource()
        buffer.buffer = this.noise
        filter = ctx.createBiquadFilter()
        filter.type = 'bandpass'
        filter.frequency.setValueAtTime(from, start)
        filter.frequency.exponentialRampToValueAtTime(to, end)
        buffer.connect(filter).connect(gain)
        source = buffer
      } else {
        const oscillator = ctx.createOscillator()
        oscillator.type = wave
        oscillator.frequency.setValueAtTime(from, start)
        oscillator.frequency.exponentialRampToValueAtTime(to, end)
        oscillator.connect(gain)
        source = oscillator
      }
      this.active.add(source)
      source.onended = () => {
        this.active.delete(source)
        source.disconnect()
        filter?.disconnect()
        gain.disconnect()
        if (this.suspendWhenQuiet && !this.active.size) void this.suspend()
      }
      source.start(start)
      source.stop(end)
    }
  }
}
