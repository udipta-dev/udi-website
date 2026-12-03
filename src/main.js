import '@fontsource/space-grotesk/400.css'
import '@fontsource/space-grotesk/600.css'
import '@fontsource/space-grotesk/700.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import './style.css'
import * as THREE from 'three'
import { ART, hotspots, GLOBE } from './hotspots.js'
import { buildPlate, wx, wy } from './plate.js'
import { LAYOUTS, drawSchematic } from './schematic.js'
import { canvasTexture, SANS, MONO } from './util.js'
import { spots, projects, travel } from './content.js'
import { panelHTML, plainHTML, countryHTML, project } from './ui.js'
import { facingRotation } from './globe.js'

const $ = (s) => document.querySelector(s)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const finePointer = matchMedia('(pointer: fine)').matches
const TOP = 60

const stage = $('#stage')
const layer = $('#hotspots')
const panel = $('#panel')
const panelBody = $('#panel-body')
const plain = $('#plain')

const label = (id) => spots.find((s) => s.id === id)?.label ?? project(id)?.title

/* ---------- navigation ---------- */
const NAV = [['index', 'Projects'], ['career', 'Career'], ['talks', 'Talks'], ['travel', 'Travel'], ['photos', 'Photos'], ['writing', 'Writing']]
$('#nav').innerHTML = NAV.map(([id, t]) => `<a href="#${id}">${t}</a>`).join('')
$('#rail').innerHTML = [...NAV, ['blueprints', 'Blueprints'], ...projects.map((p) => [p.id, p.title])]
  .map(([id, t]) => `<a href="#${id}">${t}</a>`)
  .join('')
plain.innerHTML = plainHTML()

const go = (id) => {
  if (id) location.hash = id
  else {
    history.pushState('', '', location.pathname + location.search)
    route()
  }
}

/* ---------- state ---------- */
const state = { open: null, since: 0, dim: false, globe: false, instant: reduced }
const view = { cx: ART.w / 2, cy: ART.h / 2, s: 1 }
const target = { ...view }
const screen = { w: 1, h: 1, cover: 1, sheet: false, panel: 0 }
const pointer = { x: 0, y: 0 }
let panX = 860
let renderer, scene, camera, room
let schematic = null

function measure() {
  screen.w = innerWidth
  screen.h = innerHeight
  screen.cover = Math.max(screen.w / ART.w, screen.h / ART.h)
  screen.sheet = !(screen.w / screen.h > 1.15 && screen.w >= 640)
  screen.panel = screen.sheet ? Math.round(screen.h * 0.5) : Math.round(clamp(screen.w * 0.34, 320, 440))
  document.body.classList.toggle('sheet', screen.sheet)
  document.documentElement.style.setProperty('--panel', `${screen.panel}px`)
  renderer?.setSize(screen.w, screen.h)
}

// The part of the screen not covered by the top bar or the panel.
function freeArea() {
  const { w, h, sheet, panel: size } = screen
  return sheet ? { x: 0, y: TOP, w, h: h - size - TOP } : { x: 0, y: TOP, w: w - size, h: h - TOP }
}

// Keep the picture covering an area of the screen, or centre it if it cannot.
function limit(centre, scale, from, length, total, size) {
  const lo = (total / 2 - from) / scale
  const hi = size - (from + length - total / 2) / scale
  return lo > hi ? (lo + hi) / 2 : clamp(centre, lo, hi)
}

// Put an image point in the middle of an area. The picture must cover that area
// (and the top bar); whatever sits behind an open panel is free to run off the art.
function frame(x, y, s, area) {
  const cx = x - (area.x + area.w / 2 - screen.w / 2) / s
  const cy = y - (area.y + area.h / 2 - screen.h / 2) / s
  return {
    s,
    cx: limit(cx, s, area.x, area.w, screen.w, ART.w),
    cy: limit(cy, s, 0, area.y + area.h, screen.h, ART.h),
  }
}

function homeView() {
  const s = screen.cover
  const full = { x: 0, y: 0, w: screen.w, h: screen.h }
  const slack = ART.w - screen.w / s
  const cx = finePointer && screen.w > screen.h ? ART.w / 2 + pointer.x * Math.max(0, slack) * 0.55 : panX
  return frame(cx, 480, s, full)
}

function focusRect([x, y, w, h], maxZoom = 1.9) {
  const area = freeArea()
  const s = clamp(Math.min(area.w / (w * 1.25), area.h / (h * 1.2)), screen.cover * 0.75, screen.cover * maxZoom)
  return frame(x + w / 2, y + h / 2, s, area)
}

/* ---------- schematic on the window ---------- */
function placeSchematic() {
  const area = freeArea()
  const v = frame(1010, screen.sheet ? 300 : 420, screen.cover, area)
  const toImg = (sx, sy) => [v.cx + (sx - screen.w / 2) / v.s, v.cy + (sy - screen.h / 2) / v.s]
  const [x0, y0] = toImg(area.x + 8, area.y + 8)
  const [x1, y1] = toImg(area.x + area.w - 8, area.y + area.h - 8)
  const left = Math.max(x0, 20)
  const right = Math.min(x1, ART.w - 12)
  const top = Math.max(y0, 14)
  const bottom = Math.min(y1, screen.sheet ? 700 : 378)
  const fits = (L) => Math.min((right - left) / L.W, (bottom - top) / L.H)
  const L = fits(LAYOUTS.wide) * LAYOUTS.wide.title >= fits(LAYOUTS.tall) * LAYOUTS.tall.title ? LAYOUTS.wide : LAYOUTS.tall
  const k = fits(L)
  const w = L.W * k
  const h = L.H * k
  const cx = clamp(screen.sheet ? (left + right) / 2 : 1030, left + w / 2, right - w / 2)
  return { view: v, L, rect: [cx - w / 2, (top + bottom) / 2 - h / 2, w, h] }
}

function showSchematic(id) {
  const { view: v, L, rect } = placeSchematic()
  hideSchematic()
  const tex = canvasTexture(L.W, L.H)
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(rect[2], rect[3]),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }),
  )
  mesh.position.set(wx(rect[0] + rect[2] / 2), wy(rect[1] + rect[3] / 2), 20)
  mesh.renderOrder = 5
  scene.add(mesh)
  schematic = { mesh, tex, L, project: project(id) }
  return v
}

function hideSchematic() {
  if (!schematic) return
  scene.remove(schematic.mesh)
  schematic.mesh.geometry.dispose()
  schematic.mesh.material.dispose()
  schematic.tex.dispose()
  schematic = null
}

/* ---------- opening things ---------- */
function aim() {
  const id = state.open
  hideSchematic()
  if (!id) return Object.assign(target, homeView())
  if (project(id) || id === 'blueprints') return Object.assign(target, showSchematic(project(id) ? id : projects[0].id))
  if (id === 'travel') {
    const d = GLOBE.r * GLOBE.liftedScale * 2
    return Object.assign(target, focusRect([GLOBE.x - d / 2, GLOBE.liftedY - d / 2, d, d]))
  }
  // Things with no object in this render yet are shown from the main screen.
  const spot = hotspots[id] ?? hotspots.index
  Object.assign(target, focusRect(spot.rect))
}

function route() {
  const id = decodeURIComponent(location.hash.slice(1))
  const isPlain = id === 'plain' || !room
  document.body.classList.toggle('plain', isPlain)
  plain.hidden = !isPlain
  stage.inert = isPlain
  if (isPlain) {
    if (id !== 'plain' && !room) return
    state.open = null
    panel.classList.remove('open')
    document.body.classList.remove('viewing')
    return
  }
  const known = project(id) || panelHTML(id)
  state.open = known ? id : null
  state.since = performance.now() / 1000
  state.dim = Boolean(project(id) || id === 'blueprints')
  state.globe = id === 'travel'
  panel.classList.toggle('open', Boolean(known))
  panel.inert = !known
  document.body.classList.toggle('viewing', Boolean(known))
  document.querySelectorAll('#nav a, #rail a').forEach((a) => a.setAttribute('aria-current', a.hash === `#${id}`))
  if (known) {
    panelBody.innerHTML = panelHTML(id)
    panelBody.scrollTop = 0
    panel.setAttribute('aria-label', label(id))
    panel.focus({ preventScroll: true })
  }
  aim()
}

function pickCountry(name) {
  room.globe.select(name)
  const slot = $('#country')
  if (slot) slot.innerHTML = countryHTML(name)
  const v = travel.visited.find((c) => c.name === name)
  if (v) {
    room.spin.y = facingRotation(v.lon)
    room.spin.x = THREE.MathUtils.degToRad(v.lat) * 0.8
  }
}

/* ---------- hotspots ---------- */
const buttons = Object.entries(hotspots).map(([id, h]) => {
  const el = document.createElement('button')
  el.className = 'hot'
  el.dataset.id = id
  const text = id === 'btc' ? 'Market tools' : label(id)
  el.setAttribute('aria-label', text)
  el.innerHTML = `<i></i><span>${text}</span>`
  el.addEventListener('click', () => !drag.moved && go(id))
  layer.append(el)
  return { id, h, el, dot: el.querySelector('i'), tag: el.querySelector('span') }
})

function placeButtons() {
  for (const { h, el, dot, tag } of buttons) {
    const [dx, dy] = room.shift(h.depth)
    const sx = (x) => (x + dx - view.cx) * view.s + screen.w / 2
    const sy = (y) => (y - dy - view.cy) * view.s + screen.h / 2
    const [x, y, w, hh] = h.rect
    el.style.transform = `translate(${sx(x)}px, ${sy(y)}px)`
    el.style.width = `${w * view.s}px`
    el.style.height = `${hh * view.s}px`
    const px = (h.dot[0] - x) * view.s
    const py = (h.dot[1] - y) * view.s
    dot.style.transform = `translate(${px}px, ${py}px)`
    tag.style.transform = `translate(${px}px, ${py}px) translate(-50%, -34px)`
  }
}

/* ---------- pointer ---------- */
const drag = { on: false, x: 0, y: 0, moved: false, pan: 0 }
const ray = new THREE.Raycaster()

stage.addEventListener('pointerdown', (e) => {
  Object.assign(drag, { on: true, x: e.clientX, y: e.clientY, moved: false, pan: view.cx, spinX: room.spin.x, spinY: room.spin.y })
})
addEventListener('pointermove', (e) => {
  if (finePointer) {
    pointer.x = (e.clientX / screen.w) * 2 - 1
    pointer.y = (e.clientY / screen.h) * 2 - 1
  }
  if (!drag.on) return
  const dx = e.clientX - drag.x
  const dy = e.clientY - drag.y
  if (Math.hypot(dx, dy) > 8) drag.moved = true
  if (!drag.moved) return
  if (state.open === 'travel') {
    room.spin.y = drag.spinY + dx * 0.006
    room.spin.x = clamp(drag.spinX + dy * 0.004, -1.1, 1.1)
  } else if (!state.open) {
    const half = screen.w / 2 / view.s
    panX = clamp(drag.pan - dx / view.s, half, ART.w - half)
    document.body.classList.add('panned')
  }
})
addEventListener('pointerup', (e) => {
  if (drag.on && !drag.moved && state.open === 'travel' && e.target.closest('#stage')) {
    ray.setFromCamera(new THREE.Vector2((e.clientX / screen.w) * 2 - 1, -(e.clientY / screen.h) * 2 + 1), camera)
    const hit = ray.intersectObject(room.globe.ball)[0]
    if (hit) pickCountry(room.globe.countryAt(hit.uv))
  }
  drag.on = false
})
addEventListener('pointercancel', () => (drag.on = false))
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && (state.open || location.hash === '#plain')) go('')
})
addEventListener('hashchange', route)
addEventListener('popstate', route)
addEventListener('resize', () => {
  measure()
  if (room) aim()
})
$('#close').addEventListener('click', () => go(''))
panelBody.addEventListener('click', (e) => {
  const c = e.target.closest('[data-country]')
  if (c) pickCountry(c.dataset.country)
})
$('#enter').addEventListener('click', () => {
  document.body.classList.add('entered')
  $('#intro').inert = true
})

/* ---------- start ---------- */
async function start() {
  measure()
  renderer = new THREE.WebGLRenderer({ canvas: $('#room'), antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setSize(screen.w, screen.h)
  scene = new THREE.Scene()
  scene.background = new THREE.Color('#0a0c14')
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 3000)
  camera.position.z = 1500
  await Promise.all([`600 30px ${SANS}`, `500 24px ${MONO}`, `400 24px ${MONO}`].map((f) => document.fonts.load(f)))
  room = await buildPlate(scene)
  Object.assign(view, homeView())
  $('#enter').disabled = false
  $('#enter').textContent = 'Enter the room'
  if (location.hash) {
    document.body.classList.add('entered')
    $('#intro').inert = true
  }
  route()
  if (state.open) Object.assign(view, target)

  const timer = new THREE.Timer()
  timer.connect(document)
  renderer.setAnimationLoop((now) => {
    timer.update(now)
    const dt = Math.min(timer.getDelta(), 0.05)
    const t = timer.getElapsed()
    if (document.body.classList.contains('plain')) return
    if (!state.open) Object.assign(target, homeView())
    const k = state.instant || (drag.on && drag.moved) ? 1 : 1 - Math.exp(-dt * 5)
    for (const key of ['cx', 'cy', 's']) view[key] += (target[key] - view[key]) * k

    const par = room.uniforms.par.value
    const amount = reduced || state.open ? 0 : 0.0065
    par.x += (pointer.x * amount - par.x) * Math.min(1, dt * 4)
    par.y += (-pointer.y * amount * 0.7 - par.y) * Math.min(1, dt * 4)

    const hw = screen.w / 2 / view.s
    const hh = screen.h / 2 / view.s
    Object.assign(camera, { left: -hw, right: hw, top: hh, bottom: -hh })
    camera.position.set(wx(view.cx), wy(view.cy), 1500)
    camera.updateProjectionMatrix()

    room.update(reduced ? 0 : t, dt, state)
    if (schematic) {
      drawSchematic(schematic.tex.userData.ctx, schematic.project, state.instant ? 30 : performance.now() / 1000 - state.since, schematic.L)
      schematic.tex.needsUpdate = true
    }
    placeButtons()
    renderer.render(scene, camera)
  })

  if (import.meta.env.DEV) window.__room = { view, target, state, screen, schematic: () => schematic, room }
}

start().catch((error) => {
  console.error(error)
  // No WebGL or the art failed to load: the plain site still works.
  room = null
  location.hash = 'plain'
  route()
})
