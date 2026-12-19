import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Sfx } from '../src/audio.ts'
import { roster } from '../src/roster.ts'
import { loadSettings, saveSettings } from '../src/settings.ts'

test('control settings persist together, including zero volume; invalid values fall back or clamp', () => {
  let saved = null
  const storage = { getItem: () => saved, setItem: (_, value) => { saved = value } }
  const defaults = { muted: false, volume: .65, sensitivity: 1 }
  assert.deepEqual(loadSettings(storage), defaults)
  const custom = { muted: true, volume: 0, sensitivity: 2.2 }
  saveSettings(storage, custom)
  assert.deepEqual(loadSettings(storage), custom)
  saved = '{"volume":120,"sensitivity":0,"muted":"true"}'
  assert.deepEqual(loadSettings(storage), { muted: false, volume: 1, sensitivity: .25 })
  saved = '{'
  assert.deepEqual(loadSettings(storage), defaults)
  const blocked = { getItem() { throw new Error() }, setItem() { throw new Error() } }
  assert.doesNotThrow(() => saveSettings(blocked, custom))
  assert.deepEqual(loadSettings(blocked), defaults)
})

test('audio is lazy, survives unavailable Web Audio, and gates all voices behind mute', async () => {
  const blocked = new Sfx(() => { throw new Error() })
  await blocked.unlock()
  assert.doesNotThrow(() => blocked.play('shot', 'pyro'))

  const { context, voices, levels } = mockAudio()
  let created = 0
  const sfx = new Sfx(() => { created++; return context })
  sfx.play('shot', 'pyro')
  assert.equal(created, 0)
  sfx.setLevel(.31, true)
  await sfx.unlock()
  assert.equal(created, 1)
  sfx.play('shot', 'pyro')
  assert.equal(voices.length, 0)
  sfx.setLevel(.31, false)
  assert.deepEqual(levels, [.31])
  sfx.play('shot', 'pyro')
  assert.ok(voices.length > 0)
  sfx.stop()
  assert.ok(voices.every(voice => voice.stopAt === undefined))
})

test('the five elements each schedule different shots, impacts, and abilities', async () => {
  const { context, voices } = mockAudio()
  const sfx = new Sfx(() => context)
  await sfx.unlock()
  for (const kind of ['shot', 'hit', 'ability']) {
    const signatures = Object.keys(roster).map(species => {
      context.currentTime++
      voices.length = 0
      sfx.play(kind, species)
      assert.ok(voices.length > 0)
      return JSON.stringify(voices.map(({ type, frequency }) => [type, frequency?.from]))
    })
    assert.equal(new Set(signatures).size, Object.keys(roster).length)
  }
  for (const kind of ['throw', 'engage', 'caught', 'escaped', 'miss', 'hurt', 'switch', 'resume', 'pause', 'end', 'toggle']) {
    voices.length = 0
    sfx.play(kind)
    assert.ok(voices.length > 0, kind)
  }
})

test('victory lets the confirming hit and capture sounds finish, but defeat stops gameplay sounds', async () => {
  const { context, voices } = mockAudio()
  const sfx = new Sfx(() => context)
  await sfx.unlock()
  sfx.play('hit', 'pyro')
  sfx.play('caught')
  const confirmingVoices = [...voices]
  const scheduledEnds = confirmingVoices.map(voice => voice.stopAt)
  assert.ok(scheduledEnds.length > 0 && scheduledEnds.every(time => time > context.currentTime))
  sfx.finishRun(true)
  assert.deepEqual(confirmingVoices.map(voice => voice.stopAt), scheduledEnds)
  assert.ok(voices.length > confirmingVoices.length)
  const victoryVoices = [...voices]
  sfx.finishRun(false)
  assert.ok(victoryVoices.every(voice => voice.stopAt === undefined))
  assert.ok(voices.length > victoryVoices.length)
})

function mockAudio() {
  const voices = [], levels = []
  const param = () => ({
    setValueAtTime(value) { this.from = value },
    exponentialRampToValueAtTime() {},
    setTargetAtTime(value) { levels.push(value) },
  })
  const node = () => ({ connect: target => target, disconnect() {} })
  const source = (type, frequency) => ({
    ...node(), type, frequency,
    start() { voices.push(this) },
    stop(time) { this.stopAt = time },
  })
  const context = {
    state: 'suspended', currentTime: 0, sampleRate: 10, destination: node(),
    async resume() { this.state = 'running' },
    createGain: () => ({ ...node(), gain: param() }),
    createDynamicsCompressor: node,
    createOscillator: () => source('sine', param()),
    createBufferSource: () => source('noise'),
    createBuffer: () => ({ getChannelData: () => new Float32Array(10) }),
    createBiquadFilter: () => ({ ...node(), frequency: param() }),
  }
  return { context, voices, levels }
}
