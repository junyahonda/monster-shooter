import { Game } from './game'
import { waves } from './encounters'
import { roster } from './roster'
import type { Species } from './roster'
import './style.css'

const icon = (d: string, size = 20) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`
const reserve = icon('m12 2 10 5.5v9L12 22 2 16.5v-9L12 2Zm0 5 2.2 3.4 3.8.6-2.8 2.8.6 3.8-3.8-1.8-3.8 1.8.6-3.8L6 11l3.8-.6L12 7Z', 26)
const sphere = icon('M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h6m8 0h6m-6 0a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z')
const heart = icon('M3 11h4l2-5 4 12 2-7h6')
const arrow = icon('M4 12h15m-6-6 6 6-6 6')
const target = icon('M12 2v5m0 10v5M2 12h5m10 0h5m-3-5a8 8 0 1 1-11-1', 19)
const capture = icon('M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5m0-9a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z', 19)
const portrait = (kind: Species) => {
  const top: Record<Species, string> = {
    pyro: 'M9 24 5 6l15 9m9 0L44 5l-5 20',
    aqua: 'M9 23 2 15l12 3m20 0 12-3-7 9M18 15l6-9 5 9',
    volt: 'M10 23 6 3l14 14m8 0L43 3l-5 20',
    leaf: 'M10 23 5 10q11-1 15 8m9-1q7-10 14-8l-5 14',
    cryo: 'M9 24 5 12l9 3 4-8 7 9 10-13 4 10-1 10',
  }
  return `<svg aria-hidden="true" viewBox="0 0 48 44" fill="none"><path d="${top[kind]}" fill="currentColor" stroke="#102739" stroke-width="2.2" stroke-linejoin="round"/><path d="M6 27c0-8 7-13 18-13s18 5 18 13-7 13-18 13S6 35 6 27Z" fill="currentColor" stroke="#102739" stroke-width="2.2"/><path d="M14 28c0-3 2.1-5 4.2-5s3.8 2 3.8 5-1.5 5-3.8 5-4.2-2-4.2-5Zm12 0c0-3 1.5-5 3.8-5s4.2 2 4.2 5-2 5-4.2 5-3.8-2-3.8-5Z" fill="#102739"/><path d="M16.7 26h.1m11.9 0h.1" stroke="#fff8d7" stroke-linecap="round" stroke-width="2.5"/><path d="M22 34q2 2 4 0" stroke="#102739" stroke-linecap="round" stroke-width="1.5"/></svg>`
}

const app = document.querySelector<HTMLElement>('#app')!
app.innerHTML = `
  <div id="world"></div><div class="vignette"></div><div id="tags" aria-hidden="true"></div>
  <section id="hud" aria-label="Game HUD" hidden>
    <header class="hud-top">
      <div class="hud-brand">${reserve}<div><strong>WILDSPARK RESERVE</strong><small>01 / THE GLIMMERFIELDS</small></div></div>
      <div class="wave"><span>WAVE</span><strong id="wave">01 / 04</strong><div id="wave-progress" class="wave-progress"></div><small id="wave-break" hidden></small></div>
      <div class="stats"><div><span>SCORE</span><strong id="score">0000</strong></div><div><span>CAUGHT</span><strong id="caught">00</strong></div><button id="pause" aria-label="Pause">Ⅱ</button></div>
    </header>
    <div id="crosshair" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b></div>
    <div id="hurt" aria-hidden="true"></div>
    <div id="toast" role="status"></div>
    <footer class="hud-bottom">
      <div class="readouts">
        <div class="health">${heart}<div><div class="metric"><span>SUIT INTEGRITY</span><strong id="hp">100</strong></div><div class="health-track"><i id="health-fill"></i></div></div></div>
        <div class="spheres">${sphere}<div><div class="metric"><span>CAPTURE SPHERES</span><strong id="spheres">5</strong></div><div class="pips" id="pips"></div></div></div>
      </div>
      <div class="party">
        <div class="party-line"><span>◈ &nbsp; MONSTER-PARTY GUN</span><span id="party-count">02 / 04 LINKED</span></div>
        <div id="slots" class="slots"></div>
        <div class="controls"><span><kbd>W A S D</kbd> Move</span><span><kbd>Space</kbd> Jump</span><span><kbd>LMB</kbd> Fire</span><span><kbd>E</kbd> Capture</span><span><kbd>1–4</kbd> Switch</span><span><kbd>Q</kbd> Ability</span></div>
      </div>
      <div class="ability" id="ability"><div class="ability-symbol" id="ability-icon"></div><div><span class="ability-label"><kbd>Q</kbd> ACTIVE ABILITY</span><strong id="ability-name"></strong><div class="ability-status" id="ability-status"></div><div class="ability-track"><i id="ability-fill"></i></div></div></div>
    </footer>
  </section>
  <section class="screen" id="screen" aria-label="Game menu">
    <div class="screen-grid"></div>
    <header class="mast"><div class="brand-mark">${reserve}</div><div><strong>WILDSPARK</strong><span>RESERVE OPERATIONS</span></div><div class="edition"><i></i> FIELD BUILD <b>01</b></div></header>
    <div class="landing">
      <div class="intro">
        <div class="overline"><i></i> WILDSPARK RESERVE &nbsp; / &nbsp; FIELD OPS</div>
        <h1 id="headline">MONSTER<br><em>SHOOTER</em><span>.</span></h1>
        <p id="description">Catch wild monsters and load them into your gun. Clear four waves to secure the Glimmerfields.</p>
        <button class="deploy" id="deploy"><span id="deploy-label">Enter the reserve</span>${arrow}</button>
        <div class="desktop-note" id="desktop-note">DESKTOP PLAY &nbsp; / &nbsp; KEYBOARD + MOUSE</div>
      </div>
      <aside class="field-card" aria-label="Field guide">
        <div class="field-header"><span>FIELD GUIDE</span><b>3 STEPS</b></div>
        <div class="brief"><div>${target}</div><section><strong>Read the wild</strong><p>Match ammo to weaknesses. Move when an attack warning appears.</p></section></div>
        <div class="brief"><div>${capture}</div><section><strong>Make the catch</strong><p>Throw a sphere with <kbd>E</kbd> or right-click. Low HP improves your odds.</p></section></div>
        <div class="brief"><div>${icon('m12 2-9 12h8l1 8 9-12h-8l-1-8Z', 19)}</div><section><strong>Switch your crew</strong><p><kbd>1–4</kbd> swaps monsters. <kbd>Q</kbd> uses the active ability.</p></section></div>
      </aside>
    </div>
    <footer class="screen-footer"><span><i></i> ZONE 01 <b>THE GLIMMERFIELDS</b></span><span>FIELD TERMINAL <b>V.01</b></span></footer>
  </section>
`

function el<T extends HTMLElement = HTMLElement>(id: string) { return document.getElementById(id) as T }
function set(id: string, value: string) {
  const node = el(id)
  if (node.textContent !== value) node.textContent = value
}
const screen = el('screen')
const hud = el('hud')
const deploy = el<HTMLButtonElement>('deploy')
let game: Game
let renderedParty = ''
let lockedOnce = false
let pressed = false
let dragMoved = false
let toastTimer = 0
let hitTimer = 0
let damageTimer = 0

function toast(text: string) {
  set('toast', text)
  el('toast').classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => el('toast').classList.remove('show'), 2300)
}

function drawHud() {
  if (!game.running) return
  const key = game.party.join('/') + ':' + game.active
  if (key !== renderedParty) {
    renderedParty = key
    el('slots').innerHTML = game.party.map((species, index) => {
      const live = index === game.active
      if (!species) return `<button type="button" class="slot empty" data-slot="${index}" aria-label="Slot ${index + 1}: empty"><span class="slot-num">${index + 1}</span><span class="portrait empty-portrait">+</span><span class="slot-copy"><strong>Empty link</strong><small>Catch to fill</small></span></button>`
      const m = roster[species]
      return `<button type="button" class="slot ${live ? 'selected' : ''}" data-slot="${index}" aria-pressed="${live}" style="--element:${m.color}"><span class="slot-num">${index + 1}</span><span class="portrait">${portrait(species)}</span><span class="slot-copy"><strong>${m.name}</strong><small><b>${m.element}</b> · ${m.ammo}</small></span></button>`
    }).join('')
    set('party-count', `${String(game.party.filter(Boolean).length).padStart(2, '0')} / 04 LINKED`)
    el('ability').style.setProperty('--element', roster[game.species].color)
    set('ability-icon', roster[game.species].glyph)
    set('ability-name', roster[game.species].ability)
    const world = el('world')
    world.style.setProperty('--element', roster[game.species].color)
  }
  set('hp', String(Math.ceil(game.hp)))
  el('health-fill').style.width = game.hp + '%'
  el('hp').closest('.health')!.classList.toggle('critical', game.hp <= 30)
  set('spheres', String(game.spheres))
  set('score', String(game.score).padStart(4, '0'))
  set('caught', String(game.caught).padStart(2, '0'))
  set('wave', `${String(game.wave).padStart(2, '0')} / ${String(waves.length).padStart(2, '0')}`)
  const progress = `${game.inWave}/${game.waveSize}`
  if (el('wave-progress').dataset.count !== progress) {
    el('wave-progress').dataset.count = progress
    el('wave-progress').setAttribute('aria-label', `${game.inWave} of ${game.waveSize} monsters cleared`)
    el('wave-progress').innerHTML = Array.from({ length: game.waveSize }, (_, i) => `<i class="${i < game.inWave ? 'filled' : ''}"></i>`).join('')
  }
  const rest = game.breakSeconds
  el('wave-break').hidden = !rest
  if (rest) set('wave-break', `NEXT WAVE IN ${rest}s`)
  if (el('pips').dataset.count !== String(game.spheres)) {
    el('pips').dataset.count = String(game.spheres)
    el('pips').innerHTML = Array.from({ length: 5 }, (_, i) => `<i class="${i < game.spheres ? 'filled' : ''}"></i>`).join('')
  }
  const remaining = game.cooldowns[game.active]
  set('ability-status', remaining ? `RECHARGING · ${Math.ceil(remaining)}s` : '●  READY')
  el('ability-fill').style.width = 100 * (1 - remaining / roster[game.species].cooldown) + '%'
}

function pause(mode: 'paused' | 'end') {
  game.running = false
  game.keys.clear()
  game.firing = pressed = false
  lockedOnce = false
  if (document.pointerLockElement) document.exitPointerLock()
  hud.hidden = true
  screen.hidden = false
  if (mode === 'end') {
    const won = game.result === 'won'
    el('headline').innerHTML = won ? 'RESERVE<br><em>SECURED</em><span>.</span>' : 'SUIT<br><em>OFFLINE</em><span>.</span>'
    set('description', `${won ? 'Apex encounter cleared' : `Reached wave ${game.wave} of ${waves.length}`} · ${game.caught} caught · ${game.score} score.`)
    set('deploy-label', 'Start a new run')
  } else {
    el('headline').innerHTML = 'FIELD OPS<br><em>PAUSED</em><span>.</span>'
    set('description', 'Your squad is on standby. Resume to return to the Glimmerfields.')
    set('deploy-label', 'Resume expedition')
  }
  deploy.focus({ preventScroll: true })
}

function feedback(kind: 'hit' | 'hurt' | 'end') {
  if (kind === 'end') { pause('end'); return }
  if (kind === 'hit') {
    el('crosshair').classList.add('hit')
    clearTimeout(hitTimer)
    hitTimer = window.setTimeout(() => el('crosshair').classList.remove('hit'), 175)
  } else {
    el('hurt').classList.add('flash')
    clearTimeout(damageTimer)
    damageTimer = window.setTimeout(() => el('hurt').classList.remove('flash'), 210)
  }
}

try {
  game = new Game(el('world'), el('tags'), drawHud, toast, feedback)
} catch (error) {
  console.error('Monster Shooter could not initialize WebGL', error)
  set('description', 'WebGL 2 is required. Enable hardware acceleration or try a browser with WebGL 2 support, then reload.')
  deploy.disabled = true
}

if (game!) {
  const canvas = game.renderer.domElement
  canvas.setAttribute('aria-label', 'Glimmerfields arena')
  const isLocked = () => document.pointerLockElement === canvas
  const fallback = () => { if (game.running && !isLocked()) toast('Drag or use arrow keys to aim · tap to fire') }

  deploy.addEventListener('click', () => {
    if (game.result) {
      game.reset()
      el('toast').classList.remove('show')
      el('hurt').classList.remove('flash')
      el('crosshair').classList.remove('hit')
    }
    game.running = true
    screen.hidden = true
    hud.hidden = false
    deploy.blur()
    drawHud()
    if (canvas.requestPointerLock) {
      try {
        const result = canvas.requestPointerLock()
        if (result) void result.catch(fallback)
      } catch { fallback() }
    } else fallback()
  })
  document.addEventListener('pointerlockchange', () => {
    if (isLocked()) lockedOnce = true
    else if (lockedOnce && game.running) pause('paused')
  })
  document.addEventListener('pointerlockerror', fallback)
  el('pause').addEventListener('click', () => pause('paused'))
  el('slots').addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLElement>('[data-slot]')
    if (button) { if (!game.slot(Number(button.dataset.slot))) toast('Empty link · catch a wild monster'); button.blur() }
  })
  canvas.addEventListener('contextmenu', event => event.preventDefault())
  canvas.addEventListener('pointerdown', event => {
    if (!game.running) return
    if (event.button === 2) { game.capture(); return }
    if (event.button !== 0) return
    if (isLocked()) { game.firing = true; game.fire() }
    else { pressed = true; dragMoved = false; canvas.setPointerCapture(event.pointerId) }
  })
  document.addEventListener('pointermove', event => {
    if (!game.running) return
    if (isLocked() || pressed) {
      if (pressed && (event.movementX || event.movementY)) dragMoved = true
      game.look(event.movementX, event.movementY)
    }
  })
  document.addEventListener('pointerup', event => {
    if (event.button !== 0) return
    game.firing = false
    if (game.running && pressed && !dragMoved) game.fire()
    pressed = false
  })
  document.addEventListener('pointercancel', () => { pressed = game.firing = false })
  canvas.addEventListener('wheel', event => {
    if (!game.running || !event.deltaY) return
    event.preventDefault()
    game.cycle(event.deltaY > 0 ? 1 : -1)
  }, { passive: false })
  document.addEventListener('keydown', event => {
    if (!game.running) return
    const code = event.code
    if (code === 'Escape' || code === 'KeyP') { event.preventDefault(); pause('paused'); return }
    if (!/^(Key[WASDEQF]|Space|Arrow(Up|Down|Left|Right)|Digit[1-4])$/.test(code)) return
    event.preventDefault()
    game.keys.add(code)
    if (event.repeat) return
    if (code === 'Space') game.jump()
    else if (code === 'KeyE') game.capture()
    else if (code === 'KeyQ') game.ability()
    else if (code === 'KeyF') { game.firing = true; game.fire() }
    else if (code.startsWith('Digit') && !game.slot(Number(code.at(-1)) - 1)) toast('Empty link · catch a wild monster')
  })
  document.addEventListener('keyup', event => {
    game.keys.delete(event.code)
    if (event.code === 'KeyF') game.firing = false
  })
  window.addEventListener('blur', () => { if (game.running) pause('paused') })
}
