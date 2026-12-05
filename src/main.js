import '@fontsource/space-grotesk/400.css'
import '@fontsource/space-grotesk/600.css'
import '@fontsource/space-grotesk/700.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import './style.css'
import * as THREE from 'three'
import { buildRoom } from './room.js'
import { createRig, clamp } from './camera.js'
import { photos, lightboxHTML } from './gallery.js'
import { createEggs } from './eggs.js'
import { createGame, gameHTML } from './game.js'
import { LAYOUTS, drawSchematic, schematicSVG, stepsHTML, legendHTML } from './schematic.js'
import { canvasTexture, SANS, MONO } from './util.js'
import { spots, projects, travel, profile } from './content.js'
import { panelHTML, plainHTML, project } from './ui.js'
import { facingRotation } from './globe.js'
import { startSound, play, isOn, onSound, setSound, setAway, fetchSounds, soundOnFirstTouch } from './sound.js'
import { createBrowser } from './browser.js'
import { createEffects } from './effects.js'

const $ = (s) => document.querySelector(s)
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const finePointer = matchMedia('(pointer: fine)').matches
const TOP = 60
const CLOSE_UP = 1.35 // seconds spent on the object before the camera lifts to the window

// Which side each object is best seen from.
const ANGLES = {
  index: [0, 0.08, 1], btc: [-0.18, 0.1, 1], travel: [0.22, 0.2, 1], chain: [0.3, 0.32, 1],
  photos: [0.8, 0.16, 0.62, 1.75], about: [0, 0.015, 1, 1.4], contact: [0, 0.02, 1, 1.5], career: [0, 0.015, 1], plain: [-0.25, 0.12, 1],
  bigstar: [-0.1, 0.36, 1], days: [0.08, 0.42, 1], jobs: [-0.06, 0.34, 1], mind: [0.34, 0.3, 1], nexus: [-0.34, 0.3, 1], talks: [-0.22, 0.34, 1],
}

const stage = $('#stage')
const layer = $('#hotspots')
const panel = $('#panel')
const panelBody = $('#panel-body')
const plain = $('#plain')
const label = (id) => (id === 'btc' ? 'Market tools' : id === 'keys' ? 'Play: Ship the Stack' : spots.find((s) => s.id === id)?.label ?? project(id)?.title)
const spotFor = (id) => (id === 'rank' ? 'btc' : id)
// what each thing in the room sounds like when it is opened
const VOICE = {
  jobs: 'gauge', days: 'cards', bigstar: 'clap', btc: 'ticker', chain: 'lock', nexus: 'spark', mind: 'film', travel: 'globe', talks: 'mic', contact: 'paper',
  index: 'screen', about: 'hello', career: 'clock', photos: 'shutter', stack: 'key',
}

/* ---------- navigation ---------- */
const NAV = [['about', 'About'], ['career', 'Career'], ['index', 'Projects'], ['stack', 'Play'], ['guess', 'Where was I?'], ['photos', 'Photos'], ['travel', 'Travel'], ['talks', 'Talks'], ['contact', 'Say hello']]
$('#nav').innerHTML = NAV.map(([id, t]) => `<a href="#${id}">${t}</a>`).join('')
$('#rail').innerHTML = [...NAV, ...projects.map((p) => [p.id, p.title])]
  .map(([id, t]) => `<a href="#${id}">${t}</a>`)
  .join('')
// The built page already holds this, plus questions and page links that search engines must keep seeing.
if (!plain.querySelector('main')) plain.innerHTML = plainHTML()
const eggs = createEggs($('#stage'), { play, openPhoto: (photo) => openViewer({ photo }), instagram: profile.links.find((l) => l.label === 'Instagram').url })
const game = createGame(panelBody, {
  play,
  // keep the globe still while someone aims
  hold() {
    room.globe.select(null)
    Object.assign(room.spin, { idle: false, to: null, rest: 600 })
  },
  show(answer, guess) {
    room.globe.select(answer.key)
    room.globe.ping(guess)
    room.globe.ping(answer)
    turnTo(answer)
  },
})
const browser = createBrowser($('#browser'), { play })

const go = (id) => {
  if (id) location.hash = id
  else {
    history.pushState('', '', location.pathname + location.search)
    route()
  }
}

/* ---------- state ---------- */
const state = { open: null, since: 0, hover: null, entered: false, enteredAt: 0, instant: reduced, browsing: false, tall: false, guessing: false, globeZoom: 1, full: false }
const look = { yaw: 0, pitch: 0, pan: 0, zoom: 1, pointer: { x: 0, y: 0 } }
const screen = { w: 1, h: 1, sheet: false, panel: 0 }
let renderer, scene, rig, room, target, effects
let schematic = null
// diagrams are drawn after the glow pass, which would otherwise wash out the lit boxes
const overlay = new THREE.Scene()
let hotspots = []
const clock = () => performance.now() / 1000

function measure() {
  screen.w = innerWidth
  screen.h = innerHeight
  screen.sheet = !(screen.w / screen.h > 1.15 && screen.w >= 640)
  // with a diagram showing, a bottom sheet starts low so the diagram gets the screen
  const low = screen.sheet && Boolean(project(state.open))
  const guessing = location.hash === '#guess' // the game needs room for the photo and its buttons
  screen.panel = screen.sheet ? Math.round(screen.h * (state.tall ? 0.82 : low ? 0.34 : guessing ? 0.57 : 0.5)) : Math.round(clamp(screen.w * 0.34, 320, 440))
  document.body.classList.toggle('sheet', screen.sheet)
  // full screen globe: the panel steps aside, keeping only the photo while a game is on
  const full = state.full && state.open === 'travel'
  if (full) screen.panel = screen.sheet && guessing ? 196 : 0
  document.body.classList.toggle('full', full)
  document.documentElement.style.setProperty('--panel', `${screen.panel}px`)
  renderer?.setSize(screen.w, screen.h)
  if (state?.covered) state.covered = performance.now() / 1000 // a resized room needs drawing again
  effects?.resize()
}

// The part of the screen not covered by the top bar or the panel.
function freeArea() {
  const { w, h, sheet, panel: size } = screen
  return sheet ? { x: 0, y: TOP, w, h: h - size - TOP } : { x: 0, y: TOP, w: w - size, h: h - TOP }
}

/* ---------- schematic on the window ---------- */
function hideSchematic() {
  if (!schematic) return
  overlay.remove(schematic.mesh)
  schematic.mesh.geometry.dispose()
  schematic.mesh.material.dispose()
  schematic.tex.dispose()
  schematic = null
}

function showSchematic(id, delay) {
  hideSchematic()
  const area = freeArea()
  // Left to right wherever there is width for it; top to bottom on narrow screens.
  const L = area.w >= 620 && area.w / area.h > 0.95 ? LAYOUTS.wide : LAYOUTS.tall
  const w = L.tall ? 1.02 : 2.1
  const h = (w * L.H) / L.W
  const centre = new THREE.Vector3(0.08, 1.68, -2.98)
  const tex = canvasTexture(L.W, L.H)
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }),
  )
  mesh.position.copy(centre)
  mesh.renderOrder = 20
  mesh.visible = false
  overlay.add(mesh)
  schematic = { mesh, tex, L, project: project(id), from: clock() + delay, view: { area, centre, w: w * 1.04, h: h * 1.06 }, sounded: false }
}

/* ---------- full screen diagram ---------- */
const viewer = $('#viewer')
// What fills the screen: a project's diagram, or one photograph.
function showViewer(step) {
  const shot = step?.photo
  if (shot != null) $('#viewer-body').innerHTML = lightboxHTML(shot)
  else {
    const p = project(state.open)
    if (!p) return false
    $('#viewer-body').innerHTML = `<h2>${p.title}</h2>${legendHTML()}<div class="v-diagram">${schematicSVG(p)}</div>${stepsHTML(p)}`
  }
  viewer.classList.toggle('photo', shot != null)
  viewer.hidden = false
  viewer.scrollTop = 0
  $('#viewer-close').focus({ preventScroll: true })
  return true
}
function hideViewer() {
  if (viewer.hidden) return
  viewer.hidden = true
  $('#viewer-body').innerHTML = '' // stops a playing video
}
// Full screen is its own step in history, so the phone's back gesture closes it.
function openViewer(step = {}) {
  if (!showViewer(step)) return
  play(step.photo != null ? 'shutter' : 'click')
  if (!history.state?.viewer) history.pushState({ viewer: true, ...step }, '')
}
function closeViewer() {
  play('close')
  hideViewer()
  if (history.state?.viewer) history.back()
}
function turnPhoto(by) {
  if (viewer.hidden || history.state?.photo == null) return
  const photo = (history.state.photo + by + photos.length) % photos.length
  history.replaceState({ viewer: true, photo }, '')
  showViewer({ photo })
  play('page')
}
let swipe = null
viewer.addEventListener('pointerdown', (e) => (swipe = e.target.closest('.lb') && !e.target.closest('video') ? [e.clientX, e.clientY] : null))
viewer.addEventListener('pointerup', (e) => {
  if (!swipe) return
  const [dx, dy] = [e.clientX - swipe[0], e.clientY - swipe[1]]
  swipe = null
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) turnPhoto(dx < 0 ? 1 : -1)
})
viewer.addEventListener('click', (e) => {
  const button = e.target.closest('[data-step]')
  if (button) turnPhoto(Number(button.dataset.step))
})

/* ---------- where the camera wants to be ---------- */
function showSound(on) {
  const b = $('#sound')
  b.setAttribute('aria-pressed', on)
  b.setAttribute('aria-label', on ? 'Sound is on. Turn it off' : 'Sound is off. Turn it on')
}
onSound(showSound)

// the whole display, wherever the browser allows it (iPhones do not for web pages)
const fill = $('#fill')
fill.hidden = !document.fullscreenEnabled
fill.addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  else document.documentElement.requestFullscreen().catch(() => {})
})
let globeAskedForDisplay = false

function setFull(on, redraw = true) {
  state.full = on
  state.globeZoom = on && screen.sheet ? 1.4 : 1
  // on a computer, ask the browser for the whole display too (iPhones have no such thing for pages)
  if (redraw && on && !screen.sheet && !document.fullscreenElement) {
    globeAskedForDisplay = true
    document.documentElement.requestFullscreen?.().catch(() => {})
  }
  // only hand the display back if it was the globe that took it
  if (!on && globeAskedForDisplay) {
    globeAskedForDisplay = false
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
  }
  const b = $('#globefull')
  b.textContent = on ? 'Exit full screen' : 'Full screen ⤢'
  b.setAttribute('aria-pressed', on)
  if (redraw) measure()
  else document.body.classList.remove('full')
}
$('#globefull').addEventListener('click', () => setFull(!state.full))
// leaving with Escape or the browser's own control puts the page back too
document.addEventListener('fullscreenchange', () => {
  const whole = Boolean(document.fullscreenElement)
  fill.setAttribute('aria-pressed', whole)
  fill.setAttribute('aria-label', whole ? 'Leave full screen' : 'Full screen')
  if (!whole) {
    globeAskedForDisplay = false
    if (state.full && !screen.sheet) setFull(false)
  }
})

// On a phone the game is all globe: it fills the space above the photo. Pinching goes closer.
function globeShot() {
  const { center, r } = room.layout.globe
  const close = state.full || (screen.sheet && state.guessing)
  const card = state.full && state.guessing && !screen.sheet ? 372 : 0 // the photo floats bottom left
  const area = close ? { x: card, y: 6, w: screen.w - card, h: screen.h - screen.panel - 12 } : freeArea()
  const shot = screen.sheet || state.full
    ? rig.object(screen, area, { center, size: [r * 2, r * 2] }, [0.05, 0.08, 1], !close ? 0.72 : screen.sheet ? 0.6 : 0.7)
    : rig.object(screen, area, room.layout.hotspots.travel, ANGLES.travel.slice(0, 3))
  shot.f *= state.globeZoom
  return shot
}

function aim() {
  const id = state.open
  if (!id) return rig.home(screen, look)
  if (id === 'travel' && !state.browsing) return globeShot()
  // the browser opens out of the middle screen, so stand square in front of it
  if (state.browsing) return rig.object(screen, { x: 0, y: 0, w: screen.w, h: screen.h }, room.layout.hotspots.index, [0, 0.04, 1], 0.85)
  const key = spotFor(id)
  const spot = room.layout.hotspots[key]
  const closeUp = spot && (!schematic || clock() < schematic.from)
  if (schematic && !closeUp) return rig.flat(schematic.view.area, schematic.view.centre, schematic.view.w, schematic.view.h)
  const use = spot ?? room.layout.hotspots.index
  const [x, y, z, back = 1] = ANGLES[key] ?? ANGLES.index
  return rig.object(screen, freeArea(), use, [x, y, z], back)
}

// the address that is on screen; history steps that keep it only open or close full screen
let routed = null
function navigate() {
  if (location.hash !== routed) return route()
  if (!history.state?.viewer) hideViewer()
  else if (viewer.hidden) showViewer(history.state)
}

function route() {
  routed = location.hash
  stopPing()
  game.stop()
  eggs.clear()
  const asked = decodeURIComponent(location.hash.slice(1))
  const guessing = asked === 'guess'
  state.guessing = guessing
  state.globeZoom = 1
  document.body.classList.toggle('guessing', guessing)
  setFull(false, false)
  const id = guessing ? 'travel' : asked === 'blueprints' ? 'index' : asked === 'work' ? 'career' : asked
  const isPlain = id === 'plain' || !room
  document.body.classList.toggle('plain', isPlain)
  plain.hidden = !isPlain
  stage.inert = isPlain
  setAway(isPlain)
  if (isPlain) {
    state.said = null
    state.open = null
    state.browsing = false
    browser.hide()
    panel.classList.remove('open')
    document.body.classList.remove('viewing')
    return
  }
  const own = id === 'about' || id === 'career' || id === 'photos' || id === 'stack' // pages with their own tab on the middle screen
  const screenPage = id === 'index' || own || id.startsWith('screen-')
  state.browsing = screenPage
  if (screenPage) {
    const wasClosed = !state.open
    state.open = 'index'
    state.hover = null
    hideSchematic()
    panel.classList.remove('open')
    panel.inert = true
    document.body.classList.add('viewing')
    document.body.classList.remove('diagram')
    browser.show(own ? id : id.startsWith('screen-') ? id.slice(7) : null)
    // once the game covers the room, the room stops being redrawn so the game gets the whole machine
    state.covered = id === 'stack' ? clock() : 0
    document.querySelectorAll('#nav a, #rail a').forEach((a) => a.setAttribute('aria-current', a.hash === (own ? `#${id}` : '#index')))
    if (state.said !== id) play(VOICE[id] ?? (wasClosed ? 'screen' : 'click'))
    state.said = id
    return
  }
  state.said = null
  browser.hide()
  state.covered = 0
  const html = guessing ? gameHTML() : panelHTML(id)
  const wasOpen = state.open
  state.open = html ? id : null
  state.since = clock()
  state.hover = null
  state.tall = false
  measure()
  panel.classList.toggle('open', Boolean(state.open))
  document.body.classList.toggle('globe', state.open === 'travel')
  panel.inert = !state.open
  document.body.classList.toggle('viewing', Boolean(state.open))
  document.body.classList.toggle('diagram', Boolean(project(state.open)))
  hideViewer()
  document.querySelectorAll('#nav a, #rail a').forEach((a) => a.setAttribute('aria-current', a.hash === `#${guessing ? 'guess' : id}`))
  hideSchematic()
  if (id === 'travel') {
    room.globe.detail()
    room.spin.rest = 0
  }
  if (!state.open) {
    if (wasOpen) play('close')
    room.spin.idle = true
    room.spin.to = null
    return
  }
  panelBody.innerHTML = html
  if (guessing) game.start()
  panelBody.scrollTop = 0
  panel.setAttribute('aria-label', label(id))
  panel.focus({ preventScroll: true })
  // the clapperboard takes a moment to snap shut
  play(guessing ? 'globe' : (VOICE[spotFor(id)] ?? 'open'), 0, id === 'bigstar' ? 0.35 : 0)
  if (project(id)) {
    // Projects with an object get a close look at it first.
    showSchematic(id, room.layout.hotspots[spotFor(id)] && !state.instant ? CLOSE_UP : 0)
  }
}

function pickCountry(name) {
  room.globe.select(name)
  for (const b of panelBody.querySelectorAll('[data-country]')) b.setAttribute('aria-pressed', b.dataset.country === name)
  const v = travel.visited.find((c) => c.key === name)
  if (v) {
    turnTo(v)
    room.globe.ping(v)
  }
  return v
}

function turnTo(v) {
  room.spin.idle = false
  room.spin.rest = 4.5
  room.spin.to = { x: THREE.MathUtils.degToRad(v.lat) * 0.8, y: facingRotation(v.lon) }
}

// keeps the chosen card in sight without scrolling anything but the panel
function reveal(name) {
  const card = panelBody.querySelector(`[data-country="${name}"]`)
  if (!card) return
  const view = panelBody.getBoundingClientRect()
  const box = card.getBoundingClientRect()
  if (box.top < view.top + 70 || box.bottom > view.bottom) panelBody.scrollTop += box.top - view.top - view.height / 2
}

/* ---------- ping them all: one hop after another, always to the nearest place left ---------- */
function route66() {
  const left = [...travel.visited]
  const path = [left.splice(left.findIndex((v) => v.name === 'Singapore'), 1)[0]]
  const far = (a, b) => {
    const rad = Math.PI / 180
    return Math.acos(Math.min(1, Math.sin(a.lat * rad) * Math.sin(b.lat * rad) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((a.lon - b.lon) * rad)))
  }
  while (left.length) {
    const here = path.at(-1)
    let best = 0
    for (let i = 1; i < left.length; i++) if (far(here, left[i]) < far(here, left[best])) best = i
    path.push(left.splice(best, 1)[0])
  }
  return path
}

let pinging = null
function stopPing(note = '') {
  if (!pinging) return
  clearTimeout(pinging)
  pinging = null
  const button = $('#ping')
  if (button) button.textContent = 'Ping them all'
  const now = $('#ping-now')
  if (now) now.textContent = note
}

function startPing() {
  const path = route66()
  const hop = (i) => {
    if (i >= path.length) return stopPing(`${travel.total} countries travelled`)
    pickCountry(path[i].key)
    $('#ping-now').textContent = path[i].name
    play('pop')
    pinging = setTimeout(() => hop(i + 1), 620)
  }
  $('#ping').textContent = 'Stop'
  hop(0)
}

/* ---------- hotspots: markers for keyboards and thumbs, boxes for the mouse ---------- */
function setHover(id) {
  if (state.hover === id) return
  state.hover = id
  if (id) play('hover')
  stage.classList.toggle('pointing', Boolean(id))
  for (const h of hotspots) h.el.classList.toggle('lit', h.id === id)
}

/* ---------- objects that do something instead of opening a page ---------- */
const TOUR = ['career', 'bigstar', 'jobs', 'days', 'mind', 'nexus', 'chain', 'btc', 'travel', 'talks']
let tour = null

function stopTour() {
  if (!tour) return
  clearTimeout(tour.timer)
  tour = null
  $('#tour').hidden = true
}

function stepTour(i) {
  if (i >= TOUR.length) {
    stopTour()
    return go('contact')
  }
  tour = { i, timer: setTimeout(() => stepTour(i + 1), 9000) }
  $('#tour').hidden = false
  $('#tour').textContent = `Tour ${i + 1} of ${TOUR.length} · stop`
  location.replace(`#${TOUR[i]}`)
}

/* ---------- hidden things ---------- */
// a deck or a camera can be tapped repeatedly; one tap still opens it after a short pause
const knocks = { days: { need: 5, reward: () => eggs.cards() }, photos: { need: 3, reward: () => eggs.print() } }
function knock(id) {
  const k = knocks[id]
  k.n = (k.n ?? 0) + 1
  clearTimeout(k.timer)
  play(id === 'days' ? 'page' : 'click')
  if (k.n >= k.need) {
    k.n = 0
    return k.reward()
  }
  k.timer = setTimeout(() => {
    k.n = 0
    go(id)
  }, 450)
}

function outThere(e) {
  const what = room.city.hit(e.clientX, e.clientY, rig.camera, screen.w, screen.h)
  if (what === 'sands') {
    eggs.mark('sands')
    room.city.party()
    play('fireworks')
  }
  if (what === 'plane') {
    const places = travel.visited.filter((v) => !v.pinOnly && v.name !== 'Singapore')
    const v = places[Math.floor(Math.random() * places.length)]
    eggs.mark('plane')
    play('jet')
    go('travel')
    setTimeout(() => {
      if (state.open !== 'travel' || game.active) return
      pickCountry(v.key)
      reveal(v.key)
    }, 1100)
  }
}

function orbit() {
  eggs.mark('orbit')
  stopTour()
  go('travel')
  setTimeout(() => {
    if (state.open !== 'travel' || game.active) return
    stopPing()
    startPing()
  }, 1300)
}
let typed = ''
addEventListener('keydown', (e) => {
  if (!room || e.key.length !== 1) return
  typed = (typed + e.key.toLowerCase()).slice(-9)
  if (typed === 'landloper') orbit()
})

function activate(id) {
  stopTour()
  if (knocks[id]) return knock(id)
  if (id === 'keys') return go('stack')
  if (id === 'sound') return $('#sound').click()
  if (id === 'tour') {
    play('chair')
    return stepTour(0)
  }
  if (id === 'plain') play('switch')
  go(id)
}

function buildHotspots() {
  // One marker per destination. The keyboard and script book still click, they just don't repeat a dot.
  const quiet = new Set(['keys'])
  const entries = Object.entries(room.layout.hotspots).filter(([id]) => id !== 'blueprints')
  hotspots = entries.map(([id, spot]) => {
    const size = spot.size.map((v) => Math.max(v, 0.05))
    const box = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial())
    box.position.set(...spot.center)
    box.userData.id = id
    box.updateMatrixWorld()
    const el = document.createElement('button')
    el.className = 'hot'
    el.setAttribute('aria-label', label(id))
    el.innerHTML = `<i></i><span>${label(id)}</span>`
    el.addEventListener('click', () => activate(id))
    el.addEventListener('pointerenter', () => setHover(id))
    el.addEventListener('pointerleave', () => setHover(null))
    el.addEventListener('focus', () => setHover(id))
    el.addEventListener('blur', () => setHover(null))
    if (!quiet.has(id)) layer.append(el)
    return { id, box, el, dot: new THREE.Vector3(...spot.dot) }
  })
}

const projected = new THREE.Vector3()
function nudge(now) {
  if (state.nudge == null) return
  const since = now - state.nudge
  const theirs = drag.on || state.open || document.body.classList.contains('panned')
  if (theirs || since > 4.6) {
    if (!theirs) look.pan = 0
    state.nudge = null
  } else if (since > 2) {
    const k = (since - 2) / 2.6
    look.pan = -0.42 * Math.sin(Math.PI * 2 * k) * (1 - k * 0.35)
  }
}

// Phones cannot hover, so the markers nearest the middle say what they are.
function nameDots(shown) {
  const taken = []
  const on = state.entered && !state.open && (!finePointer || screen.w < 700)
  for (const h of shown.sort((a, b) => Math.abs(a.x - screen.w / 2) - Math.abs(b.x - screen.w / 2))) {
    const half = label(h.id).length * 3.5 + 12
    const fits = on && h.seen && taken.length < 3 && h.x - half > 4 && h.x + half < screen.w - 4 && h.y > 108 && h.y < screen.h - 130
    const clear = fits && taken.every((t) => Math.abs(t.x - h.x) > t.half + half + 4 || Math.abs(t.y - h.y) > 30)
    if (clear) taken.push({ x: h.x, y: h.y, half })
    h.el.classList.toggle('named', clear)
  }
}

function placeHotspots() {
  const shown = []
  for (const { id, el, dot } of hotspots) {
    projected.copy(dot).project(rig.camera)
    const x = ((projected.x + 1) / 2) * screen.w
    const y = ((1 - projected.y) / 2) * screen.h
    const seen = projected.z < 1 && x > 8 && x < screen.w - 8 && y > 40 && y < screen.h - 40
    el.style.transform = `translate(${x}px, ${y}px)`
    el.style.visibility = seen ? 'visible' : 'hidden'
    shown.push({ id, el, x, y, seen })
  }
  nameDots(shown)
}

const ray = new THREE.Raycaster()
const ndc = new THREE.Vector2()
function castAt(e, objects) {
  ndc.set((e.clientX / screen.w) * 2 - 1, -(e.clientY / screen.h) * 2 + 1)
  ray.setFromCamera(ndc, rig.camera)
  return ray.intersectObjects(objects, false)[0]
}
const hitSpot = (e) => castAt(e, hotspots.map((h) => h.box))?.object.userData.id ?? null

/* ---------- pointer ---------- */
const drag = { on: false, moved: false }
let press
const touches = new Map()
let pinch = 0

stage.addEventListener('pointerdown', (e) => {
  if (!room || e.target.id !== 'room') return
  touches.set(e.pointerId, e)
  Object.assign(drag, { on: true, moved: touches.size > 1, x: e.clientX, y: e.clientY, yaw: look.yaw, pitch: look.pitch, pan: look.pan, spinX: room.spin.x, spinY: room.spin.y })
  pinch = 0
  // holding the globe is the phone's way to type its secret word
  clearTimeout(press)
  if ((!state.open && hitSpot(e) === 'travel') || (state.open === 'travel' && !game.active && castAt(e, [room.globe.ball]))) {
    press = setTimeout(() => {
      if (!drag.on || drag.moved) return
      drag.moved = true
      orbit()
    }, 850)
  }
})
addEventListener('pointermove', (e) => {
  if (!room) return
  if (finePointer) {
    look.pointer.x = (e.clientX / screen.w) * 2 - 1
    look.pointer.y = (e.clientY / screen.h) * 2 - 1
  }
  if (touches.has(e.pointerId)) touches.set(e.pointerId, e)
  if (touches.size === 2) {
    const [a, b] = [...touches.values()]
    const gap = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
    if (pinch && !state.open) look.zoom = clamp((look.zoom * gap) / pinch, 1, 2)
    if (pinch && state.open === 'travel') state.globeZoom = clamp((state.globeZoom * gap) / pinch, 0.8, 3.2)
    pinch = gap
    return
  }
  if (!drag.on) {
    if (finePointer && e.target.id === 'room' && !state.open && state.entered) setHover(hitSpot(e))
    return
  }
  const dx = e.clientX - drag.x
  const dy = e.clientY - drag.y
  if (Math.hypot(dx, dy) > 8) drag.moved = true
  if (!drag.moved) return
  setHover(null)
  if (state.open === 'travel') {
    room.spin.idle = false
    room.spin.to = null
    room.spin.rest = 3
    stopPing()
    // the bigger the globe on screen, the less each pixel of drag should turn it
    const grip = 1 / (state.globeZoom * ((state.guessing && screen.sheet) || state.full ? 1.6 : 1))
    room.spin.y = drag.spinY + dx * 0.007 * grip
    room.spin.x = clamp(drag.spinX + dy * 0.006 * grip, -1.2, 1.2)
  } else if (!state.open) {
    document.body.classList.add('panned')
    if (screen.w < screen.h) {
      look.pan = clamp(drag.pan - (dx / screen.h) * 2.9, -1.22, 1.05)
    } else {
      look.yaw = clamp(drag.yaw + (dx / screen.w) * 0.9, -0.34, 0.34)
    }
    look.pitch = clamp(drag.pitch + (dy / screen.h) * 0.45, -0.07, 0.2)
  }
})
const release = (e) => {
  clearTimeout(press)
  touches.delete(e.pointerId)
  if (room && drag.on && !drag.moved && e.type === 'pointerup' && e.target.id === 'room' && state.entered) {
    if (state.open === 'travel') {
      const hit = castAt(e, [room.globe.ball])
      if (hit) {
        stopPing()
        const name = room.globe.countryAt(hit.uv)
        if (game.active) game.guess(hit.uv.y * 180 - 90, hit.uv.x * 360 - 180, name)
        else if (pickCountry(name)) reveal(name)
      }
    } else if (!state.open) {
      const id = hitSpot(e)
      if (id) activate(id)
      else outThere(e)
    } else if (schematic?.mesh.visible && castAt(e, [schematic.mesh])) openViewer()
  }
  drag.on = false
}
addEventListener('pointerup', release)
addEventListener('pointercancel', release)
stage.addEventListener(
  'wheel',
  (e) => {
    if (!state.open && e.target.id === 'room') look.zoom = clamp(look.zoom * Math.exp(-e.deltaY * 0.0012), 1, 2)
    if (state.open === 'travel' && e.target.id === 'room') state.globeZoom = clamp(state.globeZoom * Math.exp(-e.deltaY * 0.0012), 0.8, 3.2)
  },
  { passive: true },
)
addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') return turnPhoto(e.key === 'ArrowLeft' ? -1 : 1)
  if (e.key !== 'Escape') return
  if (!viewer.hidden) return closeViewer()
  if (state.full) return setFull(false)
  stopTour()
  if (state.open || location.hash === '#plain') go('')
})
addEventListener('hashchange', navigate)
addEventListener('popstate', navigate)
addEventListener('resize', () => {
  measure()
  if (schematic) showSchematic(schematic.project.id, 0)
})
$('#expand').addEventListener('click', () => openViewer())
$('#browser').addEventListener('click', (e) => {
  const tile = e.target.closest('[data-photo]')
  if (!tile) return
  e.preventDefault()
  openViewer({ photo: Number(tile.dataset.photo) })
})
$('#viewer-close').addEventListener('click', closeViewer)
$('#grip').addEventListener('click', () => {
  state.tall = !state.tall
  $('#grip').setAttribute('aria-expanded', state.tall)
  measure()
  if (schematic && !state.tall) showSchematic(schematic.project.id, 0)
})
$('#close').addEventListener('click', () => {
  stopTour()
  go('')
})
$('#browser').addEventListener('click', (e) => {
  if (e.target.closest('.b-close')) stopTour()
  if (e.target.closest('[data-view]')) play('click')
})
$('#tour').addEventListener('click', () => {
  stopTour()
  go('')
})
panelBody.addEventListener('click', (e) => {
  game.click(e.target)
  if (state.guessing && !game.active && state.full) setFull(false) // the score needs the whole panel
  const c = e.target.closest('[data-country]')
  if (c) {
    stopPing()
    pickCountry(c.dataset.country)
    play('pop')
  }
  if (e.target.closest('#ping')) {
    if (pinging) stopPing()
    else startPing()
  }
})
// go by what the button shows: on a first visit the same click may just have started the sound
$('#sound').addEventListener('click', (e) => {
  const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'
  setSound(on)
  showSound(isOn())
  if (on) play('power')
})

function enter(withSound) {
  state.entered = true
  state.enteredAt = clock()
  document.body.classList.add('entered')
  $('#intro').inert = true
  if (screen.w < screen.h && !reduced && !location.hash) state.nudge = clock()
  if (withSound) {
    startSound()
    play('enter')
  }
}
soundOnFirstTouch(() => state.entered)
$('#enter').addEventListener('click', () => enter(true))

/* ---------- start ---------- */
async function start() {
  measure()
  renderer = new THREE.WebGLRenderer({ canvas: $('#room'), antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setSize(screen.w, screen.h)
  scene = new THREE.Scene()
  scene.background = new THREE.Color('#07090f')
  await Promise.all([`600 30px ${SANS}`, `500 24px ${MONO}`, `400 24px ${MONO}`].map((f) => document.fonts.load(f)))
  room = await buildRoom(scene, renderer, (p) => ($('#enter').textContent = `Loading ${Math.round(p * 100)}%`))
  rig = createRig(room.layout)
  buildHotspots()
  effects = createEffects(renderer, scene, rig.camera)
  await renderer.compileAsync(scene, rig.camera)
  fetchSounds()

  if (history.state?.viewer) history.replaceState(null, '')
  // The opening move: start out at the glass, then settle back into the room.
  const out = rig.flat({ x: 0, y: 0, w: screen.w, h: screen.h }, new THREE.Vector3(0.2, 1.75, -3), 1.5, 0.85)
  rig.snap(state.instant || location.hash ? rig.home(screen, look) : out)

  $('#enter').disabled = false
  $('#enter').textContent = 'Enter the room'
  if (location.hash) enter(false)
  route()
  if (location.hash && schematic) schematic.from = clock()
  if (location.hash && room) rig.snap(aim())

  let last = clock()
  const born = last
  renderer.setAnimationLoop(() => {
    const now = clock()
    const dt = Math.min(now - last, 0.1)
    last = now
    if (document.body.classList.contains('plain')) return
    if (state.covered && now - state.covered > 1.6) return
    nudge(now)
    target = state.entered || state.instant ? aim() : out
    const arriving = now - state.enteredAt < 2.8 && !state.open
    const speed = arriving ? 1.7 : 4.2
    const k = state.instant || (drag.on && drag.moved) ? 1 : 1 - Math.exp(-dt * speed)
    rig.update(target, k, screen)

    const drawing = Boolean(schematic && now >= schematic.from)
    room.update(reduced ? 0 : now - born, dt, { hover: state.hover, open: state.open && spotFor(state.open), schematic: drawing, calm: reduced })
    if (schematic) {
      schematic.mesh.visible = drawing
      if (drawing) {
        if (!schematic.sounded) {
          schematic.sounded = true
          play('draw')
        }
        drawSchematic(schematic.tex.userData.ctx, schematic.project, state.instant ? 30 : now - schematic.from, schematic.L)
        schematic.tex.needsUpdate = true
      }
    }
    placeHotspots()
    effects.render()
    if (schematic?.mesh.visible) {
      renderer.autoClear = false
      renderer.render(overlay, rig.camera)
      renderer.autoClear = true
    }
  })

  if (import.meta.env.DEV) window.__room = { state, look, screen, rig, room, renderer, schematic: () => schematic, target: () => target }
}

start().catch((error) => {
  console.error(error)
  // No WebGL or a file failed to load: the plain site still works.
  room = null
  location.hash = 'plain'
  route()
})
