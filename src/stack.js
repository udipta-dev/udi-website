// Ship the Stack: the mini game on the desk computer. One tap drops a layer of an AI system onto the
// tower; whatever overhangs is sliced off. Drawn as a neon grid city. Loaded only when somebody opens it.
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { MONO } from './util.js'
import { createGrid } from './stack-world.js'
import { createBoard } from './stack-board.js'
import { onSound, setSound } from './sound.js'
import './stack.css'

// [name, is it AI]. AI layers are lit solid and everything else is dark glass, as in the diagrams.
const LAYERS = [
  ['Data', false], ['Pipelines', false], ['Identity', false], ['Embeddings', true], ['Retrieval', true], ['Model', true],
  ['Prompts', false], ['AI agent', true], ['Tools', false], ['Memory', true], ['Guardrails', false], ['Evals', false],
  ['Gen AI content', true], ['Journeys', false], ['Activation', false], ['Users', false], ['Feedback', false], ['Agent team', true],
]
const MILESTONES = { 8: 'Pilot approved', 18: 'Live in production', 30: 'Scaled across the enterprise' }
const verdict = (n) => (n < 8 ? 'Stuck in proof of concept' : n < 18 ? 'A promising pilot' : n < 30 ? 'Live in production' : 'Scaled across the enterprise')

const SIZE = 3.2 // the first layer
const TALL = 0.52
const REACH = 4.4 // how far a sliding layer travels either side
const SLACK = 0.17 // closer than this counts as perfect
const BEST = 'stack-best'

function labelTexture(text, ai) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 80
  const g = c.getContext('2d')
  g.font = `700 40px ${MONO}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.shadowColor = ai ? 'rgba(0, 20, 30, 0.9)' : '#19e6ff'
  g.shadowBlur = ai ? 6 : 12
  g.fillStyle = ai ? '#ffffff' : '#a8f6ff'
  g.fillText(text.toUpperCase(), 256, 42, 490)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

export function createStack(host, { play }) {
  host.innerHTML = `
    <button class="g-mute" type="button" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12.5 5v14L7.5 14.5H4z" fill="currentColor"/><path class="on" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/><path class="off" d="M16 9.5l5 5M21 9.5l-5 5"/></svg></button>
    <div class="g-hud" aria-live="polite">
      <div class="g-score">0</div>
      <div class="g-layer"></div>
      <div class="g-best"></div>
    </div>
    <div class="g-card g-start">
      <p class="kicker">A game on my desk</p>
      <h2>Ship the Stack</h2>
      <p>Drop each layer of an AI system on the one below. Overhang gets cut off.</p>
      <button class="cta" data-start>Start building</button>
      <small>Tap, click or press space</small>
      <small class="g-record"></small>
    </div>
    <div class="g-card g-over" hidden>
      <p class="kicker"></p>
      <h2></h2>
      <p></p>
      <div class="g-board"></div>
      <button class="cta" data-start>Build again</button>
    </div>`
  const $ = (s) => host.querySelector(s)
  const scoreEl = $('.g-score')
  const layerEl = $('.g-layer')
  const bestEl = $('.g-best')
  const startCard = $('.g-start')
  const overCard = $('.g-over')
  const board = createBoard($('.g-board'), $('.g-record'), () => play('saved'))

  // the game's own sound switch: the room's one is out of reach while this is up
  const mute = $('.g-mute')
  const unhear = onSound((on) => {
    mute.setAttribute('aria-pressed', on)
    mute.setAttribute('aria-label', on ? 'Sound is on. Turn it off' : 'Sound is off. Turn it on')
    mute.title = on ? 'Sound off' : 'Sound on'
  })
  mute.addEventListener('click', (e) => {
    const on = mute.getAttribute('aria-pressed') !== 'true'
    setSound(on)
    if (on) play('power')
    if (e.detail) mute.blur() // so the space bar goes back to dropping layers
  })

  let best = 0
  try {
    best = Number(localStorage.getItem(BEST)) || 0
  } catch {}

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  const glow = matchMedia('(pointer: fine)').matches
  renderer.setPixelRatio(Math.min(devicePixelRatio, glow ? 1.75 : 2))
  renderer.domElement.setAttribute('aria-hidden', 'true')
  host.prepend(renderer.domElement)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 260)
  scene.add(new THREE.HemisphereLight('#9ff4ff', '#00060a', 1.4))
  const sun = new THREE.DirectionalLight('#ffffff', 1.1)
  sun.position.set(3, 8, 5)
  scene.add(sun)

  // the city, the grid floor and everything that moves on it
  const world = createGrid(scene)

  // neon lines: a crisp core and a wide faint copy, so they glow even where bloom is off
  const neon = (color, width, opacity = 1) =>
    new LineMaterial({ color, linewidth: width, transparent: true, opacity, depthWrite: false, blending: opacity < 1 ? THREE.AdditiveBlending : THREE.NormalBlending })
  const LINES = {
    glass: [neon('#12b9d6', 1.5), neon('#19e6ff', 6, 0.07)],
    ai: [neon('#a9f4ff', 1.6), neon('#4ff0ff', 7, 0.09)],
    hot: [neon('#ffb057', 2.4), neon('#ff7a00', 10, 0.22)],
  }

  const unit = new THREE.BoxGeometry(1, 1, 1)
  const box = new THREE.EdgesGeometry(unit)
  const edgeGeo = new LineSegmentsGeometry().setPositions(box.attributes.position.array)
  box.dispose()
  // a light strip that runs round the middle of each layer
  const o = 0.503
  const stripeGeo = new LineSegmentsGeometry().setPositions([-o, -0.2, o, o, -0.2, o, o, -0.2, o, o, -0.2, -o, o, -0.2, -o, -o, -0.2, -o, -o, -0.2, -o, -o, -0.2, o])
  const shardGeo = new THREE.BoxGeometry(0.13, 0.13, 0.13)
  const shardHot = new THREE.MeshBasicMaterial({ color: '#ff9a2e', toneMapped: false })
  const shardIce = new THREE.MeshBasicMaterial({ color: '#8ff6ff', toneMapped: false })
  const keep = new Set([unit, edgeGeo, stripeGeo, shardGeo, shardHot, shardIce, ...Object.values(LINES).flat()])

  const tower = new THREE.Group()
  scene.add(tower)

  function light(layer, kind) {
    layer.userData.lines.forEach((line, i) => (line.material = LINES[kind][i % 2]))
  }

  // one layer: a box, its neon outline and, once it has landed, its name on the front face
  function slab(w, d, index) {
    const [name, ai] = index < 0 ? ['', false] : LAYERS[index % LAYERS.length]
    const group = new THREE.Group()
    const mat = ai
      ? new THREE.MeshStandardMaterial({ color: '#064556', emissive: '#08778d', emissiveIntensity: 0.34, roughness: 0.45 })
      : new THREE.MeshStandardMaterial({ color: '#052632', emissive: '#01141c', emissiveIntensity: 1, roughness: 0.2, metalness: 0.4 })
    const body = new THREE.Mesh(unit, mat)
    const kind = ai ? 'ai' : 'glass'
    const lines = []
    for (const geo of index < 0 ? [edgeGeo] : [edgeGeo, stripeGeo]) {
      for (let i = 0; i < 2; i++) {
        const line = new LineSegments2(geo, LINES[kind][i])
        lines.push(line)
        body.add(line)
      }
    }
    group.add(body)
    group.userData = { body, mat, name, ai, kind, lines, base: mat.emissiveIntensity, size: new THREE.Vector3(w, TALL, d) }
    body.scale.copy(group.userData.size)
    return group
  }

  function brand(layer) {
    const { name, ai, size } = layer.userData
    if (!name) return
    const width = Math.min(size.x * 0.94, TALL * 0.82 * 6.4)
    if (width < 0.7) return
    const tag = new THREE.Mesh(
      new THREE.PlaneGeometry(width, width / 6.4),
      new THREE.MeshBasicMaterial({ map: labelTexture(name, ai), transparent: true, depthWrite: false, toneMapped: false }),
    )
    tag.position.set(0, 0.07, size.z / 2 + 0.008)
    layer.add(tag)
  }

  function discard(object) {
    object.traverse((child) => {
      if (child.geometry && !keep.has(child.geometry)) child.geometry.dispose()
      if (child.material && !keep.has(child.material)) {
        child.material.map?.dispose()
        child.material.dispose()
      }
    })
    object.removeFromParent()
  }

  let stack = []
  let falling = []
  let rings = []
  let shards = []
  let moving = null
  let phase = 'start' // start, run, over
  let score = 0
  let combo = 0
  let perfects = 0
  let clockAt = 0
  let overAt = 0
  let shake = 0
  let spin = 0
  const focus = new THREE.Vector3(0, 0, 0)
  let reachNow = 12
  let aimAt = -2

  // what gets cut off breaks up into little cubes of light
  function derez(centre, size, count, material) {
    for (let i = 0; i < count; i++) {
      const bit = new THREE.Mesh(shardGeo, material)
      bit.position.set(centre.x + (Math.random() - 0.5) * size.x, centre.y + (Math.random() - 0.5) * size.y, centre.z + (Math.random() - 0.5) * size.z)
      const out = bit.position.clone().sub(centre)
      tower.add(bit)
      shards.push({ obj: bit, v: new THREE.Vector3(out.x * 2.4 + (Math.random() - 0.5) * 2, Math.random() * 3.5, out.z * 2.4 + (Math.random() - 0.5) * 2), age: 0, life: 0.6 + Math.random() * 0.8 })
    }
  }

  function reset() {
    ;[...stack, ...falling.map((f) => f.obj), ...rings.map((r) => r.obj), ...shards.map((s) => s.obj), moving].filter(Boolean).forEach(discard)
    stack = []
    falling = []
    rings = []
    shards = []
    moving = null
    score = combo = perfects = 0
    const base = slab(SIZE, SIZE, -1)
    base.userData.body.scale.y = 16
    base.userData.body.position.y = -8 + TALL / 2
    base.position.y = 0
    tower.add(base)
    stack.push(base)
    focus.set(0, 0, 0)
    spin = 0
  }

  function show() {
    scoreEl.textContent = score
    bestEl.textContent = best ? `Best ${best}` : ''
  }

  function next() {
    const top = stack.at(-1)
    const { size } = top.userData
    const axis = score % 2 ? 'z' : 'x'
    moving = slab(size.x, size.z, score)
    light(moving, 'hot') // the one in play burns orange until it lands
    moving.position.set(top.position.x, stack.length * TALL, top.position.z)
    moving.userData.axis = axis
    moving.userData.from = top.position[axis]
    clockAt = 0
    moving.position[axis] = moving.userData.from - REACH
    tower.add(moving)
  }

  function say(text, strong) {
    layerEl.textContent = text
    layerEl.classList.toggle('strong', Boolean(strong))
    layerEl.classList.remove('pop')
    void layerEl.offsetWidth // restart the animation
    layerEl.classList.add('pop')
  }

  function ring(layer) {
    const { size } = layer.userData
    const w = size.x / 2, d = size.z / 2
    const geo = new LineSegmentsGeometry().setPositions([-w, 0, d, w, 0, d, w, 0, d, w, 0, -d, w, 0, -d, -w, 0, -d, -w, 0, -d, -w, 0, d])
    const obj = new LineSegments2(geo, new LineMaterial({ color: '#ffffff', linewidth: 3, transparent: true, depthWrite: false }))
    obj.position.copy(layer.position)
    obj.position.y -= TALL / 2
    tower.add(obj)
    rings.push({ obj, age: 0 })
  }

  function drop() {
    const top = stack.at(-1)
    const layer = moving
    const axis = layer.userData.axis
    const side = layer.userData.size
    const width = side[axis]
    let off = layer.position[axis] - top.position[axis]
    if (Math.abs(off) >= width) return fail()
    const perfect = Math.abs(off) < SLACK
    if (perfect) {
      off = 0
      combo++
      perfects++
      // three clean drops in a row win back a little width
      if (combo >= 3) side[axis] = Math.min(SIZE, side[axis] + 0.18)
      layer.position[axis] = top.position[axis]
    } else {
      combo = 0
      const cut = Math.abs(off)
      side[axis] = width - cut
      layer.position[axis] = top.position[axis] + off / 2
      const piece = slab(side.x, side.z, score)
      light(piece, 'hot')
      piece.userData.size[axis] = cut
      piece.userData.body.scale[axis] = cut
      piece.position.copy(layer.position)
      piece.position[axis] = top.position[axis] + (Math.sign(off) * width) / 2 + off / 2
      tower.add(piece)
      falling.push({ obj: piece, v: new THREE.Vector3(axis === 'x' ? Math.sign(off) * 1.4 : 0, 0, axis === 'z' ? Math.sign(off) * 1.4 : 0), turn: new THREE.Vector3(axis === 'z' ? Math.sign(off) * 2.4 : 0, 0, axis === 'x' ? -Math.sign(off) * 2.4 : 0) })
      derez(piece.position, piece.userData.size, Math.round(8 + cut * 14), shardHot)
    }
    layer.userData.body.scale.copy(side)
    light(layer, layer.userData.kind)
    brand(layer)
    stack.push(layer)
    moving = null
    score++
    shake = perfect ? 0.05 : 0.09
    layer.userData.flash = perfect ? 1 : 0.45
    if (perfect) {
      ring(layer)
      derez(layer.position, side, 10, shardIce)
      play('perfect', Math.min(combo, 8))
    } else {
      play('place')
      play('slice', 0, 0.04)
    }
    world.pulse(perfect ? 1 : 0.45)
    const name = layer.userData.name
    if (MILESTONES[score]) {
      say(MILESTONES[score], true)
      play('milestone', 0, 0.2)
    } else say(perfect ? `${name} · perfect${combo > 1 ? ` x${combo}` : ''}` : name, perfect)
    show()
    next()
  }

  function fail() {
    derez(moving.position, moving.userData.size, 90, shardHot)
    discard(moving)
    moving = null
    phase = 'over'
    overAt = performance.now()
    shake = 0.2
    play('miss')
    const record = score > best
    if (record && score) play('record', 0, 1)
    if (record) {
      best = score
      try {
        localStorage.setItem(BEST, best)
      } catch {}
    }
    layerEl.textContent = ''
    overCard.querySelector('.kicker').textContent = record && score ? 'New best' : `Best ${best}`
    overCard.querySelector('h2').textContent = `${score} ${score === 1 ? 'layer' : 'layers'} shipped`
    overCard.querySelector('p:not(.kicker)').textContent = `${verdict(score)}.${perfects ? ` ${perfects} perfect ${perfects === 1 ? 'drop' : 'drops'}.` : ''}`
    overCard.hidden = false
    host.dataset.phase = phase
    show()
    board.over(score)
  }

  function start() {
    reset()
    board.clear()
    phase = 'run'
    host.dataset.phase = phase
    startCard.hidden = overCard.hidden = true
    next()
    say('Lay the foundation')
    show()
    play('begin')
  }

  function act() {
    if (phase === 'run') return drop()
    if (phase === 'over' && performance.now() - overAt < 700) return // a late tap should not skip the result
    start()
  }

  const onPointer = (e) => {
    if (e.button > 0 || e.target.closest('a')) return
    if (e.target.closest('button')) return // buttons act on click, so the keyboard works on them too
    if (phase !== 'run') return
    e.preventDefault()
    drop()
  }
  const onClick = (e) => {
    if (e.target.closest('[data-start]')) act()
  }
  const onKey = (e) => {
    if (e.code !== 'Space' && e.code !== 'Enter') return
    if (e.target.closest?.('a, button, input, textarea')) return // typing a name is not playing
    e.preventDefault()
    if (!e.repeat) act()
  }
  host.addEventListener('pointerdown', onPointer)
  host.addEventListener('click', onClick)
  addEventListener('keydown', onKey)

  let composer = null
  if (glow) {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
    composer = new EffectComposer(renderer, target)
    composer.addPass(new RenderPass(scene, camera))
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(512, 512), 0.42, 0.42, 0.56))
    composer.addPass(new OutputPass())
  }

  function resize() {
    const w = host.clientWidth
    const h = host.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    composer?.setPixelRatio(renderer.getPixelRatio())
    composer?.setSize(w, h)
    camera.aspect = w / h
    host.classList.toggle('wide', w >= 760)
    camera.updateProjectionMatrix()
  }
  const watch = new ResizeObserver(resize)
  watch.observe(host)

  reset()
  // a few layers already standing, so the first screen shows what the game is
  for (let i = 0; i < 6; i++) {
    const s = SIZE - i * 0.16
    const layer = slab(s, s, i)
    layer.position.set(0, (i + 1) * TALL, 0)
    brand(layer)
    tower.add(layer)
    stack.push(layer)
  }
  host.dataset.phase = phase
  show()
  resize()

  const eye = new THREE.Vector3()
  const goal = new THREE.Vector3()
  let last = performance.now()
  let frame = 0

  function tick(now) {
    frame = requestAnimationFrame(tick)
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.05))
    last = now

    if (moving) {
      clockAt += dt
      const speed = 3.7 + Math.min(score, 45) * 0.12
      const t = (clockAt * speed) % (REACH * 4)
      moving.position[moving.userData.axis] = moving.userData.from + (t < REACH * 2 ? t - REACH : REACH * 3 - t)
    }
    falling = falling.filter((f) => {
      f.v.y -= 22 * dt
      f.obj.position.addScaledVector(f.v, dt)
      f.obj.rotation.x += f.turn.x * dt
      f.obj.rotation.y += f.turn.y * dt
      f.obj.rotation.z += f.turn.z * dt
      if (f.obj.position.y > focus.y - 22) return true
      discard(f.obj)
      return false
    })
    shards = shards.filter((s) => {
      s.age += dt
      s.v.y -= 9 * dt
      s.obj.position.addScaledVector(s.v, dt)
      s.obj.rotation.x += dt * 5
      s.obj.rotation.y += dt * 4
      s.obj.scale.setScalar(Math.max(0.001, 1 - s.age / s.life))
      if (s.age < s.life) return true
      discard(s.obj)
      return false
    })
    rings = rings.filter((r) => {
      r.age += dt
      r.obj.scale.setScalar(1 + r.age * 1.7)
      r.obj.material.opacity = Math.max(0, 1 - r.age / 0.7)
      if (r.age < 0.7) return true
      discard(r.obj)
      return false
    })
    for (const layer of stack.slice(-4)) {
      if (!layer.userData.flash) continue
      layer.userData.flash = Math.max(0, layer.userData.flash - dt * 2.4)
      layer.userData.mat.emissiveIntensity = layer.userData.base + layer.userData.flash * (layer.userData.ai ? 0.35 : 4)
    }

    // the camera climbs with the build, and at the end steps back to take the whole thing in
    const height = (stack.length - 1) * TALL
    const narrow = Math.max(1, 0.95 / camera.aspect) // stand further off on tall screens
    let lift = height - 0.4
    let reach = 17.5 * narrow
    if (phase === 'over') {
      lift = height * 0.52 - 0.8
      reach = Math.max(19 * narrow, height * 2.35 + 11) * (host.classList.contains('wide') ? 1 : 1.12)
      spin += dt * 0.32
    } else if (phase === 'start') {
      lift = height * 0.62
      spin = Math.sin(now / 2600) * 0.22
    } else spin *= 1 - Math.min(1, dt * 4)
    const k = 1 - Math.exp(-dt * 3.4)
    goal.set(0, lift, 0)
    focus.lerp(goal, k)
    reachNow += (reach - reachNow) * k
    const a = Math.PI / 4 + spin
    eye.set(Math.sin(a) * 0.82, 0.6, Math.cos(a) * 0.82).normalize().multiplyScalar(reachNow)
    camera.position.copy(focus).add(eye)
    shake = Math.max(0, shake - dt * 0.7)
    camera.position.y += Math.sin(now * 0.075) * shake
    // while a card is up along the bottom, aim low so the tower stands clear above it
    const beside = host.classList.contains('wide')
    const dip = phase === 'over' ? (beside ? 0 : 0.17) : camera.aspect < 1 ? 0.085 : 0.13
    aimAt += ((phase === 'run' ? 0.5 : -reachNow * dip) - aimAt) * k
    camera.lookAt(focus.x, focus.y + aimAt, focus.z)

    world.update(now / 1000, dt, focus.y, reachNow)

    if (composer) composer.render()
    else renderer.render(scene, camera)
  }
  frame = requestAnimationFrame(tick)

  if (import.meta.env.DEV) {
    window.__stack = {
      state: () => ({ phase, score, offset: moving ? moving.position[moving.userData.axis] - moving.userData.from : null }),
      act,
      info: () => ({ ...renderer.info.memory }),
      // put the sliding layer a chosen distance from perfect and drop it, so tests can play
      place(offset) {
        if (!moving) return
        moving.position[moving.userData.axis] = moving.userData.from + offset
        drop()
      },
    }
  }

  return {
    destroy() {
      cancelAnimationFrame(frame)
      unhear()
      board.clear()
      watch.disconnect()
      host.removeEventListener('pointerdown', onPointer)
      host.removeEventListener('click', onClick)
      removeEventListener('keydown', onKey)
      reset()
      stack.forEach(discard)
      world.destroy()
      keep.forEach((thing) => thing.dispose())
      composer?.passes.forEach((p) => p.dispose?.())
      composer?.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      host.innerHTML = ''
    },
  }
}
