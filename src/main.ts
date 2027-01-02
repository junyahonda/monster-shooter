import { Sfx } from './audio'
import type { Game } from './game'
import { dashCooldown } from './combat'
import { fireInterval, levelRepair, levels, suitIntegrity } from './encounters'
import type { GameMode } from './encounters'
import { guns } from './guns'
import { loadProgress, recordProgress } from './progress'
import { partySize, rarityLabel, roster } from './roster'
import type { Species } from './roster'
import { loadSettings, saveSettings } from './settings'
import './style.css'

const icon = (d: string, size = 20) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`
const reserve = icon('m12 2 10 5.5v9L12 22 2 16.5v-9L12 2Zm0 5 2.2 3.4 3.8.6-2.8 2.8.6 3.8-3.8-1.8-3.8 1.8.6-3.8L6 11l3.8-.6L12 7Z', 26)
const heart = icon('M3 11h4l2-5 4 12 2-7h6')
const arrow = icon('M4 12h15m-6-6 6 6-6 6')
const target = icon('M12 2v5m0 10v5M2 12h5m10 0h5m-3-5a8 8 0 1 1-11-1', 19)
const capture = icon('M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5m0-9a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z', 19)
const twoDigits = (n: number) => String(n).padStart(2, '0')
const zoneLabel = (level: number, name: string) => `${twoDigits(level)} / ${name.toUpperCase()}`
const expeditionBrief = `Defeat wild monsters to collect them all—your strongest 5 slot into your gun automatically. Clear ${levels.length} zones, switch between 5 gun types, and defeat 5 Apex bosses.`
const endlessBrief = 'Survive an escalating circuit through every arena. Keep your full collection and strongest 5 crew between zones, facing rotating Apex bosses every third zone.'
const rarityBadge = (species: Species) => {
  const { rarity } = roster[species]
  return `<em class="rarity" data-rarity="${rarity}">${rarityLabel[rarity]}</em>`
}
const portrait = (kind: Species) => {
  const top: Record<Species, string> = {
    pyro: 'M9 24 5 6l15 9m9 0L44 5l-5 20',
    aqua: 'M9 23 2 15l12 3m20 0 12-3-7 9M18 15l6-9 5 9',
    volt: 'M10 23 6 3l14 14m8 0L43 3l-5 20',
    leaf: 'M10 23 5 10q11-1 15 8m9-1q7-10 14-8l-5 14',
    cryo: 'M9 24 5 12l9 3 4-8 7 9 10-13 4 10-1 10',
    plasma: 'M8 25 1 11l18 8 5-9 5 9 18-8-7 14',
    solar: 'M8 25 5 12l10 5 3-10 6 7 5-11 5 13 9-7-3 16',
    terra: 'M7 26 4 16l6-7 8 2 6-5 7 5 8-2 5 8-3 9',
    gale: 'M9 26 2 14l14 4 8-13 5 12 17-4-8 13',
    umbra: 'M9 25 4 5q11 2 14 13m12 0Q34 7 44 5l-5 20',
    aether: 'M8 25 1 12l12 3-1-9 9 8 3-11 4 11 9-8-1 9 11-3-7 13',
    venom: 'M4 24C4 11 13 5 24 5s20 6 20 19H4Z',
    steel: 'M8 25 4 12l10 3 4-10 6 6 6-6 4 10 10-3-4 13',
    magma: 'M7 26 3 15l9 2 4-11 8 7 8-7 4 11 9-2-4 11',
    storm: 'M8 26 2 13l12 3 5-11 5 9 5-9 5 11 12-3-6 13',
    void: 'M7 26 2 10l12 6 10-12 10 12 12-6-5 16',
    crystal: 'M6 27 3 15l8 2 4 7m18 0 4-7 8-2-3 12M14 9l4-7 4 6-4 7Zm12 1 5-7 4 7-5 6Z',
    coral: 'M11 22 7 14 4 12 2 6l4-1 4 6 3-1-1-7 4 1 2 9-4 9Zm26 0 4-8 3-2 2-6-4-1-4 6-3-1 1-7-4 1-2 9 4 9Z',
    sand: 'M9 25 3 20 4 9 11 3l-2 10 7 5Zm30 0 6-5-1-11-7-6 2 10-7 5ZM20 17l4-10 4 10Z',
    chrono: 'M5 28 1 17l11 3 3 9m18 0 3-9 11-3-4 11M17 3h14l-2 5-4 2 4 2 2 5H17l2-5 4-2-4-2Z',
  }
  return `<svg aria-hidden="true" viewBox="0 0 48 44" fill="none"><path d="${top[kind]}" fill="currentColor" stroke="#102739" stroke-width="2.2" stroke-linejoin="round"/><path d="M6 27c0-8 7-13 18-13s18 5 18 13-7 13-18 13S6 35 6 27Z" fill="currentColor" stroke="#102739" stroke-width="2.2"/><path d="M14 28c0-3 2.1-5 4.2-5s3.8 2 3.8 5-1.5 5-3.8 5-4.2-2-4.2-5Zm12 0c0-3 1.5-5 3.8-5s4.2 2 4.2 5-2 5-4.2 5-3.8-2-3.8-5Z" fill="#102739"/><path d="M16.7 26h.1m11.9 0h.1" stroke="#fff8d7" stroke-linecap="round" stroke-width="2.5"/><path d="M22 34q2 2 4 0" stroke="#102739" stroke-linecap="round" stroke-width="1.5"/></svg>`
}

const app = document.querySelector<HTMLElement>('#app')!
app.innerHTML = `
  <div id="world"></div><div class="vignette"></div><div id="tags" aria-hidden="true"></div>
  <section id="hud" aria-label="Game HUD" hidden>
    <header class="hud-top">
      <div class="hud-identity">
        <div class="hud-brand">${reserve}<div><strong id="hud-mode">WILDSPARK RESERVE</strong><small id="zone"></small><small id="hud-record" hidden></small></div></div>
        <div id="streak-badge" hidden><strong id="streak-label"></strong><div class="streak-track" aria-hidden="true"><i id="streak-fill"></i></div></div>
      </div>
      <div class="wave"><span>LEVEL</span><strong id="level"></strong><small id="wave"></small><div id="wave-progress" class="wave-progress"></div><small id="wave-break" hidden></small></div>
      <div class="hud-field">
        <div class="stats"><div><span>SCORE</span><strong id="score">0000</strong></div><div><span>CAUGHT</span><strong id="caught">00</strong></div><button class="sound-toggle" id="hud-mute" type="button" aria-label="Mute sound" aria-keyshortcuts="M" title="Toggle sound (M)">SFX</button><button id="pause" aria-label="Pause" title="Pause (Esc or P)">Ⅱ</button></div>
        <div class="radar"><span>RADAR</span><canvas id="radar" width="192" height="192" role="img" aria-label="Arena radar: red dots are wild monsters, gold diamonds are shiny monsters, purple triangles are Apex monsters, and cyan rings are Wildspark orbs"></canvas></div>
      </div>
    </header>
    <div id="crosshair" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b><svg id="hit-marker" viewBox="0 0 40 40"><path d="m8 8 6 6m12 12 6 6m0-24-6 6M14 26l-6 6"/></svg></div>
    <div id="hurt" aria-hidden="true"></div>
    <div id="toast" role="status"></div>
    <div id="reaction-notice" role="status" hidden></div>
    <div id="catch-notice" role="status" hidden></div>
    <footer class="hud-bottom">
      <div class="health">${heart}<div><div class="metric"><span>SUIT INTEGRITY</span><strong id="hp"></strong></div><div class="health-track"><i id="health-fill"></i></div><small class="capture-label">AUTO-CATCH ON DEFEAT</small><div class="dash"><kbd>Shift</kbd><span id="dash-status">DASH READY</span><div class="dash-track" aria-hidden="true"><i id="dash-fill"></i></div></div></div></div>
      <div class="party">
        <div class="party-line">
          <span>◈ &nbsp; STRONGEST 5 ACTIVE</span>
          <button type="button" id="gun-switch" class="gun-switch" title="Switch gun type (G or Right-Click)"><kbd>G</kbd> <strong id="gun-name">PULSE BLASTER</strong> <small id="gun-trait">Balanced</small></button>
          <span id="party-count">02 / 05 · 02 COLLECTED</span>
        </div>
        <div id="slots" class="slots"></div>
        <div class="cycle"><span>AUTO-CYCLE</span><div class="cycle-track" aria-hidden="true"><i id="cycle-fill"></i></div></div>
        <div class="controls"><span><kbd>W A S D</kbd> Move</span><span><kbd>Space</kbd> Jump</span><span><kbd>Shift</kbd> Dash</span><span><kbd>LMB</kbd> Fire</span><span><kbd>G</kbd> / <kbd>RMB</kbd> Gun</span><span><kbd>1–5</kbd> / <kbd>Scroll</kbd> Monster</span><span><kbd>Q</kbd> Ability</span></div>
      </div>
      <div class="ability" id="ability"><div class="ability-symbol" id="ability-icon"></div><div><span class="ability-label"><kbd>Q</kbd> <span id="ability-slot">SLOT 1</span> ABILITY</span><strong id="ability-name"></strong><div class="ability-status" id="ability-status"></div><div class="ability-track"><i id="ability-fill"></i></div></div></div>
    </footer>
  </section>
  <section class="screen" id="screen" aria-label="Game menu">
    <div class="screen-grid"></div>
    <header class="mast"><div class="brand-mark">${reserve}</div><div><strong>WILDSPARK</strong><span>RESERVE OPERATIONS</span></div><div class="edition"><i></i> FIELD BUILD <b>01</b></div></header>
    <div class="landing">
      <div class="intro">
        <div class="overline"><i></i> WILDSPARK RESERVE &nbsp; / &nbsp; FIELD OPS</div>
        <h1 id="headline">MONSTER<br><em>SHOOTER</em><span>.</span></h1>
        <p id="description">${expeditionBrief}</p>
        <fieldset class="mode-picker" id="mode-picker">
          <legend>SELECT MODE</legend>
          <label><input type="radio" name="game-mode" value="expedition" checked><span>Expedition</span></label>
          <label><input type="radio" name="game-mode" value="endless"><span>Endless Mode</span></label>
        </fieldset>
        <button class="deploy" id="deploy"><span id="deploy-label">Enter the reserve</span>${arrow}</button>
        <div class="desktop-note" id="progress-record" hidden></div>
        <div class="desktop-note endless-record" id="endless-record"></div>
        <div class="desktop-note" id="desktop-note">DESKTOP PLAY &nbsp; / &nbsp; KEYBOARD + MOUSE</div>
      </div>
      <aside class="field-card" aria-label="Field guide">
        <div class="field-header"><span>FIELD GUIDE</span><b>3 STEPS</b></div>
        <div class="brief"><div>${target}</div><section><strong>Read the wild</strong><p>Aim high for critical hits. Press <kbd>Shift</kbd> to dash when an attack warning appears.</p></section></div>
        <div class="brief"><div>${capture}</div><section><strong>Keep every catch</strong><p>Defeated monsters join your collection automatically without releasing any. Your strongest 5 stay active; duplicates level them up.</p></section></div>
        <div class="brief"><div>${icon('m12 2-9 12h8l1 8 9-12h-8l-1-8Z', 19)}</div><section><strong>Guns &amp; crew</strong><p>Press <kbd>G</kbd> or right-click to swap between 5 gun types. Monsters auto-cycle; <kbd>1–5</kbd> or scroll switches early and <kbd>Q</kbd> fires abilities.</p></section></div>
        <section class="field-settings" aria-label="Audio and controls">
          <div class="field-header"><span>AUDIO &amp; CONTROLS</span><button class="sound-toggle" id="menu-mute" type="button" aria-label="Mute sound" aria-keyshortcuts="M"></button></div>
          <label for="volume">SFX volume <output id="volume-value" for="volume"></output></label>
          <input id="volume" type="range" min="0" max="100" step="1">
          <label for="sensitivity">Mouse sensitivity <output id="sensitivity-value" for="sensitivity"></output></label>
          <input id="sensitivity" type="range" min="25" max="250" step="5">
          <label for="quality">Graphics quality <select id="quality"><option value="high">High</option><option value="low">Low</option></select></label>
        </section>
      </aside>
    </div>
    <footer class="screen-footer"><span><i></i> ZONE <b id="menu-zone">${zoneLabel(1, levels[0].name)}</b></span><span>FIELD TERMINAL <b>V.01</b></span></footer>
  </section>
`

const elements = new Map<string, HTMLElement>()
function el<T extends HTMLElement = HTMLElement>(id: string) {
  let node = elements.get(id)
  if (!node) elements.set(id, node = document.getElementById(id)!)
  return node as T
}
function set(id: string, value: string) {
  const node = el(id)
  if (node.textContent !== value) node.textContent = value
}
function hide(node: HTMLElement, hidden: boolean) {
  if (node.hidden !== hidden) node.hidden = hidden
}
function fill(id: string, progress: number) {
  const style = el(id).style
  const transform = `scaleX(${Math.round(progress * 1000) / 1000})`
  if (style.transform !== transform) style.transform = transform
}
const screen = el('screen')
const hud = el('hud')
const deploy = el<HTMLButtonElement>('deploy')
const modePicker = el<HTMLFieldSetElement>('mode-picker')
let selectedMode: GameMode = 'expedition'
let hasStarted = false
const volume = el<HTMLInputElement>('volume')
const sensitivity = el<HTMLInputElement>('sensitivity')
const quality = el<HTMLSelectElement>('quality')
const storage = (() => { try { return window.localStorage } catch { return undefined } })()
const settings = loadSettings(storage)
let progress = loadProgress(storage)
const audio = new Sfx()
audio.setLevel(settings.volume, settings.muted)
let game: Game
let renderedParty = ''
let renderedReactionColor: string | undefined
let savedRun: Pick<Game, 'score' | 'level' | 'result' | 'mode'> | undefined
let aimMode: 'menu' | 'requesting' | 'locked' | 'drag' = 'menu'
let lockAttempt = 0
let pointer: number | undefined
let dragMoved = false
let mouseFiring = false
let toastTimer = 0
let hitTimer = 0
let critTimer = 0
let damageTimer = 0
const radar = el<HTMLCanvasElement>('radar')
const radarContext = radar.getContext('2d')
let nextRadarDraw = 0

function drawSettings() {
  volume.value = String(Math.round(settings.volume * 100))
  sensitivity.value = String(Math.round(settings.sensitivity * 100))
  quality.value = settings.quality
  set('volume-value', volume.value + '%')
  set('sensitivity-value', settings.sensitivity.toFixed(2) + '×')
  sensitivity.setAttribute('aria-valuetext', settings.sensitivity.toFixed(2) + ' times')
  for (const id of ['menu-mute', 'hud-mute']) el(id).setAttribute('aria-pressed', String(settings.muted))
  set('menu-mute', (settings.muted ? 'Muted' : 'Sound on') + ' · M')
}

function toggleMute() {
  settings.muted = !settings.muted
  audio.setLevel(settings.volume, settings.muted)
  if (settings.muted) void audio.suspend()
  else previewAudio()
  saveSettings(storage, settings)
  drawSettings()
  if (game?.running) toast(settings.muted ? 'Sound muted · M to unmute' : 'Sound on')
}

function previewAudio() {
  if (settings.muted || !settings.volume || document.hidden) return
  void audio.unlock().then(() => {
    if (document.hidden || settings.muted) return
    audio.play('toggle')
    if (aimMode === 'menu') void audio.suspend(true)
  })
}

for (const id of ['menu-mute', 'hud-mute']) el(id).addEventListener('click', toggleMute)
volume.addEventListener('input', () => {
  settings.volume = volume.valueAsNumber / 100
  audio.setLevel(settings.volume, settings.muted)
  saveSettings(storage, settings)
  drawSettings()
})
volume.addEventListener('change', () => {
  if (settings.volume) previewAudio()
  else void audio.suspend()
})
sensitivity.addEventListener('input', () => {
  settings.sensitivity = sensitivity.valueAsNumber / 100
  saveSettings(storage, settings)
  drawSettings()
})
quality.addEventListener('change', () => {
  settings.quality = quality.value === 'low' ? 'low' : 'high'
  saveSettings(storage, settings)
  game?.setQuality(settings.quality)
})
modePicker.addEventListener('change', event => {
  const input = event.target as HTMLInputElement
  selectedMode = input.value === 'endless' ? 'endless' : 'expedition'
  if (!hasStarted) set('description', selectedMode === 'endless' ? endlessBrief : expeditionBrief)
  set('deploy-label', selectedMode === 'endless' ? 'Start Endless Mode' : 'Enter the reserve')
})
document.addEventListener('keydown', event => {
  if (event.key.toLowerCase() !== 'm' || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return
  if (event.target instanceof HTMLElement &&
    (event.target.isContentEditable || event.target.matches('input:not([type="range"]), textarea, select'))) return
  event.preventDefault()
  toggleMute()
})
drawSettings()

const endlessRecord = () => `BEST ${progress.endlessBestScore} · LV.${progress.endlessBestLevel}`

function drawProgress() {
  el('progress-record').hidden = progress.furthestLevel === 0
  set('progress-record', `BEST SCORE ${progress.bestScore} · ${progress.completed ? 'RESERVE SECURED' : `FURTHEST LEVEL ${progress.furthestLevel} / ${levels.length}`}`)
  set('endless-record', 'ENDLESS ' + endlessRecord())
}
drawProgress()

function saveRunProgress() {
  const { score, level, result, mode } = game
  if (score === savedRun?.score && level === savedRun.level && result === savedRun.result && mode === savedRun.mode) return
  savedRun = { score, level, result, mode }
  progress = recordProgress(storage, progress, score, level, result === 'won', mode)
}

function advanceEndless() {
  if (!game.advanceLevel()) return
  toast(`Level ${game.level} · ${game.zone.name}`)
}

function toast(text: string) {
  set('toast', text)
  el('toast').classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => el('toast').classList.remove('show'), 2300)
}

function drawRadar(force: boolean) {
  const ctx = radarContext
  const now = performance.now()
  if (!ctx || (!force && now < nextRadarDraw)) return
  nextRadarDraw = now + 80
  const { limit, walls, player, monsters, spark } = game.radarSnapshot()
  const size = radar.width, margin = 8
  const span = size - margin * 2
  const scale = span / (2 * limit)
  const at = (coordinate: number) => size / 2 + coordinate * scale
  ctx.clearRect(0, 0, size, size)
  ctx.strokeStyle = '#add7d173'
  ctx.lineWidth = 1.5
  ctx.strokeRect(margin, margin, span, span)
  ctx.fillStyle = '#adcfc29c'
  for (const { x, z, w, d } of walls) {
    ctx.fillRect(at(x - w / 2), at(z - d / 2), w * scale, d * scale)
  }
  for (const { x, z, apex, shiny } of monsters) {
    if (apex || shiny) continue
    ctx.fillStyle = '#ff8779'
    ctx.beginPath()
    ctx.arc(at(x), at(z), 2.8, 0, Math.PI * 2)
    ctx.fill()
  }
  for (const { x, z, apex, shiny } of monsters) {
    if (!apex && !shiny) continue
    const px = at(x), pz = at(z)
    ctx.fillStyle = apex ? '#dbb2ff' : '#ffd274'
    ctx.beginPath()
    ctx.moveTo(px, pz - 6)
    ctx.lineTo(px + 5, pz + (apex ? 4 : 0))
    if (!apex) ctx.lineTo(px, pz + 6)
    ctx.lineTo(px - 5, pz + (apex ? 4 : 0))
    ctx.fill()
  }
  if (spark) {
    ctx.strokeStyle = '#63ffec'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.arc(at(spark.x), at(spark.z), 5, 0, Math.PI * 2)
    ctx.stroke()
  }
  const px = at(player.x), pz = at(player.z), heading = -Math.PI / 2 - player.yaw
  ctx.fillStyle = '#b4fff67d'
  ctx.beginPath()
  ctx.moveTo(px, pz)
  ctx.arc(px, pz, 16, heading - .43, heading + .43)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#effffa'
  ctx.beginPath()
  ctx.arc(px, pz, 3.6, 0, Math.PI * 2)
  ctx.fill()
}

function drawHud(forceRadar = false) {
  if (!game.running) return
  if (game.levelComplete) {
    if (game.mode === 'endless') advanceEndless()
    else { pause('level'); return }
  }
  if (game.score !== savedRun?.score || game.level !== savedRun.level) saveRunProgress()
  const notice = game.catchNotice
  const showNotice = notice && notice.until > game.time
  const catchNotice = el('catch-notice')
  hide(catchNotice, !showNotice)
  if (showNotice) {
    if (catchNotice.dataset.tone !== notice.tone) catchNotice.dataset.tone = notice.tone
    if (catchNotice.dataset.rarity !== notice.rarity) catchNotice.dataset.rarity = notice.rarity
    set('catch-notice', notice.text)
  }
  const newSlot = showNotice ? notice.slot : undefined
  const key = game.party.map(member => member ? `${member.species}:${member.level}` : '').join('/') + ':' + game.active + ':' + newSlot + ':' + game.collection.length + ':' + game.gunType
  if (key !== renderedParty) {
    renderedParty = key
    el('slots').innerHTML = game.party.map((member, index) => {
      const live = index === game.active
      if (!member) return `<button type="button" class="slot empty" data-slot="${index}" aria-label="Slot ${index + 1}: empty"><span class="slot-num">${index + 1}</span><span class="portrait empty-portrait">+</span><span class="slot-copy"><strong>Empty link</strong><small>Catch to fill</small></span></button>`
      const { species, level } = member
      const m = roster[species]
      const status = [live ? 'ACTIVE' : '', newSlot === index ? 'NEW' : ''].filter(Boolean).join(' · ')
      return `<button type="button" class="slot ${live ? 'selected' : ''} ${newSlot === index ? 'new-link' : ''}" data-slot="${index}" aria-pressed="${live}" title="${m.name} · ${m.element} · ${m.ammo}" style="--element:${m.color}"><span class="slot-num">${index + 1} · Lv.${level}</span>${status ? `<span class="slot-flag">${status}</span>` : ''}<span class="portrait">${portrait(species)}</span><span class="slot-copy"><strong>${m.name}</strong><small>${rarityBadge(species)} · ${m.ammo}</small></span></button>`
    }).join('')
    const activeCount = game.party.filter(Boolean).length
    const reserve = game.reserveCount
    set('party-count', `${String(activeCount).padStart(2, '0')} / 0${partySize} ACTIVE · ${String(game.collection.length).padStart(2, '0')} COLLECTED${reserve ? ` (${reserve} RESERVE)` : ''}`)
    const gunDef = guns[game.gunType]
    set('gun-name', gunDef.name.toUpperCase())
    set('gun-trait', gunDef.trait)
    el('ability').style.setProperty('--element', roster[game.species].color)
    set('ability-icon', roster[game.species].glyph)
    set('ability-name', roster[game.species].ability)
    set('ability-slot', `SLOT ${game.active + 1}`)
    const world = el('world')
    world.style.setProperty('--element', roster[game.species].color)
    hud.style.setProperty('--element', roster[game.species].color)
  }
  set('hp', String(Math.ceil(game.hp)))
  const hpTitle = `Maximum integrity: ${game.maxHp}`
  if (el('hp').title !== hpTitle) el('hp').title = hpTitle
  const integrity = game.hp / game.maxHp
  fill('health-fill', integrity)
  el('hp').closest('.health')!.classList.toggle('critical', integrity <= .3)
  fill('cycle-fill', game.cycleProgress)
  set('score', String(game.score).padStart(4, '0'))
  set('caught', String(game.caught).padStart(2, '0'))
  const streakBadge = el('streak-badge')
  const streak = game.streak, overdrive = game.overdrive
  hide(streakBadge, !streak && !overdrive)
  if (!streakBadge.hidden) {
    streakBadge.classList.toggle('overdrive', overdrive)
    set('streak-label', streak ? `${overdrive ? 'OVERDRIVE' : 'STREAK'} · ${streak} · ×${game.scoreMultiplier}` : 'OVERDRIVE')
    fill('streak-fill', game.streakProgress)
  }
  const endless = game.mode === 'endless'
  set('hud-mode', endless ? 'ENDLESS MODE' : 'WILDSPARK RESERVE')
  hide(el('hud-record'), !endless)
  if (endless) set('hud-record', endlessRecord())
  set('zone', zoneLabel(game.level, game.zone.name))
  set('level', endless ? twoDigits(game.level) : `${twoDigits(game.level)} / ${twoDigits(levels.length)}`)
  set('wave', `WAVE ${game.wave} / ${game.zone.waves.length}`)
  const waveProgress = `${game.inWave}/${game.waveSize}`
  if (el('wave-progress').dataset.count !== waveProgress) {
    el('wave-progress').dataset.count = waveProgress
    el('wave-progress').setAttribute('aria-label', `${game.inWave} of ${game.waveSize} monsters cleared`)
    el('wave-progress').innerHTML = Array.from({ length: game.waveSize }, (_, i) => `<i class="${i < game.inWave ? 'filled' : ''}"></i>`).join('')
  }
  const rest = game.breakSeconds
  hide(el('wave-break'), !rest)
  if (rest) set('wave-break', `NEXT ${game.wave === game.zone.waves.length ? 'ZONE' : 'WAVE'} IN ${rest}s`)
  const remaining = game.cooldowns[game.active]
  set('ability-status', remaining ? `RECHARGING · ${Math.ceil(remaining)}s` : '●  READY')
  fill('ability-fill', 1 - remaining / roster[game.species].cooldown)
  const dash = game.dashRemaining
  set('dash-status', dash > 0 ? `DASH ${(Math.ceil(dash * 10) / 10).toFixed(1)}s` : 'DASH READY')
  fill('dash-fill', 1 - dash / dashCooldown)
  const reaction = game.reactionNotice
  const reactionNotice = el('reaction-notice')
  hide(reactionNotice, !reaction || reaction.until <= game.time)
  if (reaction && !reactionNotice.hidden) {
    set('reaction-notice', reaction.text)
    if (renderedReactionColor !== reaction.color) {
      renderedReactionColor = reaction.color
      reactionNotice.style.color = reaction.color
    }
  }
  drawRadar(forceRadar)
}

function clearPointer() {
  if (pointer === undefined) return
  const canvas = game.renderer.domElement
  const id = pointer
  pointer = undefined
  if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
}

function pause(mode: 'paused' | 'level' | 'end', announce = true) {
  if (aimMode === 'menu') return
  const won = mode === 'end' && game.result === 'won'
  aimMode = 'menu'
  lockAttempt++
  game.keys.clear()
  game.firing = mouseFiring = false
  game.pause()
  clearPointer()
  if (document.pointerLockElement === game.renderer.domElement) document.exitPointerLock()
  if (mode === 'end' && announce) audio.finishRun(won)
  else {
    audio.stop()
    if (announce) audio.play('pause')
  }
  void audio.suspend(announce && !document.hidden && !settings.muted)
  clearTimeout(toastTimer)
  clearTimeout(critTimer)
  el('toast').classList.remove('show')
  el('crosshair').classList.remove('hit', 'defeat', 'crit')
  el('hurt').classList.remove('flash')
  hud.hidden = true
  screen.hidden = false
  deploy.disabled = false
  modePicker.hidden = mode !== 'end'
  modePicker.disabled = false
  saveRunProgress()
  drawProgress()
  set('menu-zone', zoneLabel(game.level, game.zone.name))
  if (mode === 'end') {
    el('headline').innerHTML = won ? 'RESERVE<br><em>SECURED</em><span>.</span>' : 'SUIT<br><em>OFFLINE</em><span>.</span>'
    set('description', `${won ? `All ${levels.length} zones secured and Apex Solarion defeated` : `${game.mode === 'endless' ? 'Endless Mode · ' : ''}Reached level ${game.level}: ${game.zone.name}`} · ${game.caught} caught · ${game.score} score.${won && game.catchNotice ? ` ${game.catchNotice.text}` : ''}`)
    set('deploy-label', 'Start a new run')
  } else if (mode === 'level') {
    const next = game.level + 1
    el('headline').innerHTML = `LEVEL ${twoDigits(game.level)}<br><em>CLEARED</em><span>.</span>`
    set('description', `${game.zone.name} secured · ${game.score} score · ${game.caught} caught. Next: ${levels[next - 1].name}. Your crew carries over, with up to +${levelRepair} repairs, ${suitIntegrity(next)} max integrity, and ${Math.round((1 - fireInterval(next)) * 100)}% shorter time between shots.`)
    set('deploy-label', `Enter ${levels[next - 1].name}`)
  } else {
    el('headline').innerHTML = 'FIELD OPS<br><em>PAUSED</em><span>.</span>'
    set('description', 'Resume to keep firing. Your crew auto-cycles and defeated monsters have a chance to join.')
    set('deploy-label', game.mode === 'endless' ? 'Resume Endless Mode' : 'Resume expedition')
  }
  if (document.hasFocus()) deploy.focus({ preventScroll: true })
}

function feedback(kind: 'hit' | 'crit' | 'defeat' | 'hurt' | 'end') {
  if (kind === 'end') { pause('end'); return }
  if (kind === 'crit') {
    const crosshair = el('crosshair')
    crosshair.classList.add('crit')
    clearTimeout(critTimer)
    critTimer = window.setTimeout(() => crosshair.classList.remove('crit'), 190)
  } else if (kind === 'hit' || kind === 'defeat') {
    const crosshair = el('crosshair')
    crosshair.classList.add('hit')
    if (kind === 'defeat') crosshair.classList.add('defeat')
    clearTimeout(hitTimer)
    hitTimer = window.setTimeout(() => crosshair.classList.remove('hit', 'defeat'), 190)
  } else {
    audio.play('hurt')
    el('hurt').classList.add('flash')
    clearTimeout(damageTimer)
    damageTimer = window.setTimeout(() => el('hurt').classList.remove('flash'), 210)
  }
}

let GameClass: typeof Game | undefined
let loadingGame: Promise<typeof Game> | undefined
let requestAim: (() => void) | undefined
function loadGame() {
  return loadingGame ??= import('./game').then(module => GameClass = module.Game).catch(error => {
    loadingGame = undefined
    throw error
  })
}

const prefetchGame = () => { if (!GameClass) void loadGame().catch(() => {}) }
deploy.addEventListener('pointerenter', prefetchGame)
deploy.addEventListener('focus', prefetchGame)
deploy.addEventListener('click', async () => {
  if (requestAim) { requestAim(); return }
  deploy.disabled = modePicker.disabled = true
  if (!GameClass) {
    if (!settings.muted && settings.volume) void audio.unlock()
    set('deploy-label', 'Loading the reserve…')
    try {
      await loadGame()
    } catch (error) {
      console.error('Monster Shooter could not load the arena', error)
      set('deploy-label', 'Retry loading')
      void audio.suspend()
      deploy.disabled = modePicker.disabled = false
      return
    }
  }
  if (document.hidden) {
    set('deploy-label', selectedMode === 'endless' ? 'Start Endless Mode' : 'Enter the reserve')
    void audio.suspend()
    deploy.disabled = modePicker.disabled = false
    return
  }
  try {
    game = new GameClass!(el('world'), el('tags'), drawHud, toast, feedback, (...sound) => audio.play(...sound), settings.quality)
  } catch (error) {
    console.error('Monster Shooter could not initialize WebGL', error)
    set('description', 'WebGL 2 is required. Enable hardware acceleration or try a browser with WebGL 2 support, then reload.')
    set('deploy-label', 'Arena unavailable')
    void audio.suspend()
    return
  }
  requestAim = bindGame()
  requestAim()
})
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return
  if (aimMode === 'menu') void audio.suspend()
  else pause('paused', false)
})

function bindGame() {
  const canvas = game.renderer.domElement
  canvas.setAttribute('aria-label', 'Wildspark Reserve arena')
  const isLocked = () => document.pointerLockElement === canvas
  let unlock: Promise<void>
  let legacyLockRequest = false
  const start = (mode: 'locked' | 'drag') => {
    aimMode = mode
    if (!hasStarted || game.result) {
      game.reset(selectedMode)
      savedRun = undefined
    } else if (game.levelComplete) game.advanceLevel()
    hasStarted = true
    game.resume()
    screen.hidden = true
    hud.hidden = false
    deploy.disabled = false
    saveRunProgress()
    drawHud(true)
    const attempt = lockAttempt
    void unlock.then(() => { if (game.running && attempt === lockAttempt) audio.play('resume') })
    if (mode === 'drag') toast('Mouse lock unavailable · drag to aim, tap to fire')
  }
  const fallback = (attempt: number) => {
    if (aimMode === 'requesting' && attempt === lockAttempt) start('drag')
  }

  const requestAim = () => {
    if (aimMode !== 'menu') return
    aimMode = 'requesting'
    const attempt = ++lockAttempt
    deploy.disabled = true
    modePicker.disabled = true
    unlock = !settings.muted && settings.volume ? audio.unlock() : Promise.resolve()
    legacyLockRequest = false
    try {
      const result = canvas.requestPointerLock()
      if (result) void result.catch(() => fallback(attempt))
      else legacyLockRequest = true
    } catch { fallback(attempt) }
  }

  const switchGun = () => {
    if (!game.playing) return
    const type = game.cycleGun(1)
    audio.play('switch')
    toast(`${guns[type].name} · ${guns[type].trait}`)
  }

  el('gun-switch').addEventListener('click', event => {
    switchGun()
    ;(event.currentTarget as HTMLElement).blur()
  })
  canvas.addEventListener('contextmenu', event => { if (game.playing) event.preventDefault() })

  document.addEventListener('pointerlockchange', () => {
    if (isLocked()) {
      if (aimMode === 'requesting') start('locked')
      else if (aimMode !== 'locked') document.exitPointerLock()
    } else if (aimMode === 'locked') pause('paused')
  })
  document.addEventListener('pointerlockerror', () => { if (legacyLockRequest) fallback(lockAttempt) })
  el('pause').addEventListener('click', () => pause('paused'))
  const select = (index: number) => {
    const previous = game.active
    if (!game.slot(index)) toast('Empty link · catch a wild monster')
    else if (previous !== game.active) audio.play('switch')
  }
  el('slots').addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLElement>('[data-slot]')
    if (game.playing && button) { select(Number(button.dataset.slot)); button.blur() }
  })
  const updateFiring = () => { game.firing = game.keys.has('KeyF') || mouseFiring }
  canvas.addEventListener('mousedown', event => {
    if (!game.playing) return
    if (event.button === 2) {
      event.preventDefault()
      switchGun()
      return
    }
    if (event.button === 0 && aimMode === 'locked') {
      mouseFiring = true
      updateFiring()
      game.fire()
    }
  })
  document.addEventListener('mouseup', event => {
    if (event.button !== 0 || !mouseFiring) return
    mouseFiring = false
    updateFiring()
  })
  canvas.addEventListener('pointerdown', event => {
    if (aimMode !== 'drag' || event.button !== 0 || pointer !== undefined) return
    pointer = event.pointerId
    dragMoved = false
    canvas.setPointerCapture(event.pointerId)
  })
  document.addEventListener('pointermove', event => {
    if (!game.playing) return
    if (aimMode !== 'locked' && pointer !== event.pointerId) return
    if (event.movementX || event.movementY) dragMoved = true
    game.look(event.movementX * settings.sensitivity, event.movementY * settings.sensitivity)
  })
  document.addEventListener('pointerup', event => {
    if (pointer !== event.pointerId) return
    clearPointer()
    if (game.playing && event.button === 0 && !dragMoved) game.fire()
  })
  const cancelPointer = (event: PointerEvent) => {
    if (pointer === event.pointerId) clearPointer()
    if (event.pointerType === 'mouse' && mouseFiring) {
      mouseFiring = false
      updateFiring()
    }
  }
  canvas.addEventListener('lostpointercapture', cancelPointer)
  document.addEventListener('pointercancel', cancelPointer)
  canvas.addEventListener('wheel', event => {
    if (!game.playing || !event.deltaY) return
    event.preventDefault()
    const previous = game.active
    game.cycle(event.deltaY > 0 ? 1 : -1)
    if (previous !== game.active) audio.play('switch')
  }, { passive: false })
  document.addEventListener('keydown', event => {
    const code = event.code
    if (aimMode !== 'menu' && !event.repeat && (code === 'Escape' || code === 'KeyP')) {
      event.preventDefault()
      pause('paused')
      return
    }
    if (!game.playing) return
    if ((code === 'Space' || code === 'Enter') && event.target instanceof Element &&
      event.target.closest('button, input, [role="button"], [role="slider"]')) return
    if (!/^(Key[WASDQFG]|Space|Shift(Left|Right)|Arrow(Up|Down|Left|Right)|Digit[1-5])$/.test(code)) return
    event.preventDefault()
    if (event.repeat) return
    game.keys.add(code)
    if (code === 'Space') game.jump()
    else if (code === 'ShiftLeft' || code === 'ShiftRight') game.dash()
    else if (code === 'KeyQ') game.ability()
    else if (code === 'KeyG') switchGun()
    else if (code === 'KeyF') { updateFiring(); game.fire() }
    else if (code.startsWith('Digit')) select(Number(code.at(-1)) - 1)
  })
  document.addEventListener('keyup', event => {
    game.keys.delete(event.code)
    if (event.code === 'KeyF') updateFiring()
  })
  window.addEventListener('blur', () => { pause('paused', false) })
  return requestAim
}
