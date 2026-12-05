// The world round the tower in Ship the Stack: a black city drawn in neon, a lit grid underneath,
// light cycles leaving walls behind them, and beams climbing into the dark.
import * as THREE from 'three'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'

const CYAN = '#19e6ff'
const ORANGE = '#ff8a1f'
const HAZE = '#01141c'
const CELL = 2.5 // one square of the grid
const EDGE = 15 // the cycles stay within this many squares of the middle
const FLOOR = -17

function sky() {
  const c = document.createElement('canvas')
  c.width = 4
  c.height = 512
  const g = c.getContext('2d')
  const fade = g.createLinearGradient(0, 0, 0, 512)
  for (const [at, colour] of [[0, '#000103'], [0.38, '#000a12'], [0.62, '#022634'], [0.74, '#06495c'], [0.82, '#01141c'], [1, '#000103']]) fade.addColorStop(at, colour)
  g.fillStyle = fade
  g.fillRect(0, 0, 4, 512)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

const gridVertex = /* glsl */ `varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const gridFragment = /* glsl */ `
  uniform float time, kick, since; varying vec2 at;
  float lines(float cell) { vec2 g = abs(fract(at / cell - 0.5) - 0.5) / fwidth(at / cell); return 1.0 - min(min(g.x, g.y), 1.0); }
  void main() {
    float r = length(at);
    float fine = lines(2.5), major = lines(12.5);
    // slow rings of light travel outwards, and every landed layer sends one of its own
    float wave = pow(fract(r / 22.0 - time * 0.22), 9.0);
    float hit = kick * exp(-pow((r - since * 34.0) / 2.2, 2.0));
    float fade = 1.0 - smoothstep(24.0, 76.0, r);
    vec3 cyan = vec3(0.01, 0.78, 1.0);
    vec3 col = cyan * (fine * (0.16 + wave * 0.9 + hit * 1.3) + major * 0.34);
    col += cyan * (wave * 0.035 + hit * 0.16);
    col += cyan * 0.10 * exp(-r / 9.0);
    gl_FragColor = vec4(col * fade, 1.0);
    #include <colorspace_fragment>
  }`

export function createGrid(scene) {
  const background = sky()
  scene.background = background
  scene.fog = new THREE.Fog(HAZE, 26, 70)
  const things = [background]
  const own = (x) => (things.push(x), x)

  const ground = new THREE.Group() // sinks away as the camera climbs
  scene.add(ground)

  const grid = own(new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, kick: { value: 0 }, since: { value: 9 } }, vertexShader: gridVertex, fragmentShader: gridFragment }))
  const floor = new THREE.Mesh(own(new THREE.PlaneGeometry(170, 170)), grid)
  floor.rotation.x = -Math.PI / 2
  floor.position.y = FLOOR
  ground.add(floor)

  /* the city: black blocks, every edge a tube of light */
  const COUNT = 96
  const block = own(new THREE.BoxGeometry(1, 1, 1))
  block.translate(0, 0.5, 0)
  const city = new THREE.InstancedMesh(block, own(new THREE.MeshBasicMaterial({ color: '#01090f' })), COUNT)
  ground.add(city)
  const paths = { cyan: [], orange: [] }
  const m = new THREE.Matrix4()
  for (let i = 0; i < COUNT; i++) {
    const a = (i / COUNT) * Math.PI * 2 + Math.random() * 0.07
    const r = 18 + Math.random() * 24
    const w = 1.5 + Math.random() * 2.4
    const h = 3 + Math.random() * Math.random() * 16
    const x = Math.cos(a) * r, z = Math.sin(a) * r, s = w / 2, y = FLOOR, top = FLOOR + h
    m.makeScale(w, h, w).setPosition(x, y, z)
    city.setMatrixAt(i, m)
    const list = Math.random() < 0.16 ? paths.orange : paths.cyan
    const corners = [[x - s, z - s], [x + s, z - s], [x + s, z + s], [x - s, z + s]]
    corners.forEach(([cx, cz], n) => {
      const [nx, nz] = corners[(n + 1) % 4]
      list.push(cx, y, cz, cx, top, cz, cx, top, cz, nx, top, nz)
    })
    // bands round the block, and thin runs of light up one face
    for (let b = 0; b < Math.floor(Math.random() * 3); b++) {
      const by = y + h * (0.25 + Math.random() * 0.65)
      corners.forEach(([cx, cz], n) => list.push(cx, by, cz, corners[(n + 1) % 4][0], by, corners[(n + 1) % 4][1]))
    }
    if (Math.random() < 0.5) {
      const side = Math.sign(-x) || 1
      for (let k = 1; k < 3; k++) list.push(x + side * (s + 0.01), y, z - s + (w * k) / 3, x + side * (s + 0.01), y + h * (0.4 + Math.random() * 0.55), z - s + (w * k) / 3)
    }
  }
  for (const [name, colour] of [['cyan', CYAN], ['orange', ORANGE]]) {
    const geo = own(new LineSegmentsGeometry().setPositions(paths[name]))
    for (const [width, opacity] of [[1.2, 0.85], [5, 0.12]]) {
      ground.add(new LineSegments2(geo, own(new LineMaterial({ color: colour, linewidth: width, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: true }))))
    }
  }

  const additive = (color, opacity) => own(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }))

  /* two rings round the foot of the tower, turning against each other */
  const halos = [[6.2, 6.38, CYAN, 0.75, 1.55], [8.3, 8.4, ORANGE, 0.7, 0.9]].map(([inner, outer, colour, opacity, arc]) => {
    const halo = new THREE.Group()
    const geo = own(new THREE.RingGeometry(inner, outer, 48, 1, 0, arc))
    const mat = additive(colour, opacity)
    for (let i = 0; i < 3; i++) {
      const piece = new THREE.Mesh(geo, mat)
      piece.rotation.set(-Math.PI / 2, 0, (i / 3) * Math.PI * 2)
      halo.add(piece)
    }
    halo.position.y = FLOOR + 0.05
    ground.add(halo)
    return halo
  })

  /* beams */
  const shaft = own(new THREE.CylinderGeometry(1, 1, 90, 10, 1, true))
  const beams = [[0.6, 33, CYAN], [2.2, 38, CYAN], [3.5, 30, ORANGE], [4.4, 41, CYAN], [5.5, 36, CYAN]].map(([a, r, colour], i) => {
    const beam = new THREE.Group()
    const core = new THREE.Mesh(shaft, additive(colour, 0.7))
    core.scale.set(0.09, 1, 0.09)
    const halo = new THREE.Mesh(shaft, additive(colour, 0.09))
    halo.scale.set(0.75, 1, 0.75)
    beam.add(core, halo)
    beam.position.set(Math.cos(a) * r, FLOOR + 45, Math.sin(a) * r)
    ground.add(beam)
    return { core, halo, phase: i * 1.7 }
  })

  /* light cycles: they run the grid lines, turn square corners and leave a wall of light */
  const wall = own(new THREE.BoxGeometry(1, 1, 1))
  const HEADINGS = [[1, 0], [0, 1], [-1, 0], [0, -1]]
  const allowed = (x, z) => Math.abs(x) <= EDGE && Math.abs(z) <= EDGE && !(Math.abs(x) < 3 && Math.abs(z) < 3)
  const cycles = Array.from({ length: 8 }, (_, i) => {
    const hot = i % 3 === 0
    const mat = additive(hot ? ORANGE : CYAN, 0.85)
    const tail = additive(hot ? ORANGE : CYAN, 0.32)
    const head = new THREE.Mesh(wall, additive('#ffffff', 1))
    head.scale.set(0.34, 0.34, 0.34)
    ground.add(head)
    let x = 0, z = 0
    while (!allowed(x, z)) {
      x = Math.round((Math.random() - 0.5) * EDGE * 2)
      z = Math.round((Math.random() - 0.5) * EDGE * 2)
    }
    const walls = Array.from({ length: 4 }, () => {
      const mesh = new THREE.Mesh(wall, tail)
      mesh.visible = false
      ground.add(mesh)
      return { mesh, from: [x, z], to: [x, z] }
    })
    return { x, z, way: Math.floor(Math.random() * 4), gone: 0, speed: 3.2 + Math.random() * 2.6, walls, head, mat, tail }
  })
  const lay = ({ mesh, from, to }, material) => {
    const dx = (to[0] - from[0]) * CELL, dz = (to[1] - from[1]) * CELL
    mesh.visible = Boolean(dx || dz)
    mesh.material = material
    mesh.position.set(((from[0] + to[0]) / 2) * CELL, FLOOR + 0.25, ((from[1] + to[1]) / 2) * CELL)
    mesh.scale.set(Math.abs(dx) + 0.08, 0.5, Math.abs(dz) + 0.08)
  }
  function steer(c) {
    const turns = [0, 1, 3].map((t) => (c.way + t) % 4).filter((w) => allowed(c.x + HEADINGS[w][0], c.z + HEADINGS[w][1]))
    const straight = turns.includes(c.way)
    const way = straight && (Math.random() < 0.76 || turns.length === 1) ? c.way : (turns.filter((w) => w !== c.way)[Math.floor(Math.random() * (turns.length - (straight ? 1 : 0)))] ?? (c.way + 2) % 4)
    if (way !== c.way) {
      const oldest = c.walls.shift()
      oldest.from = [c.x, c.z]
      oldest.to = [c.x, c.z]
      c.walls.push(oldest)
      c.way = way
    }
  }
  function drive(c, dt) {
    c.gone += c.speed * dt
    while (c.gone >= 1) {
      c.gone -= 1
      c.x += HEADINGS[c.way][0]
      c.z += HEADINGS[c.way][1]
      c.walls.at(-1).to = [c.x, c.z]
      steer(c)
    }
    const hx = c.x + HEADINGS[c.way][0] * c.gone, hz = c.z + HEADINGS[c.way][1] * c.gone
    c.walls.at(-1).to = [hx, hz]
    c.walls.forEach((w, i) => lay(w, i === c.walls.length - 1 ? c.mat : c.tail))
    c.head.position.set(hx * CELL, FLOOR + 0.25, hz * CELL)
  }
  cycles.forEach((c) => {
    for (let i = 0; i < 40; i++) drive(c, 0.12) // so the walls are already drawn on the first frame
  })

  /* bits of data rising */
  const motes = own(new THREE.BufferGeometry())
  const dots = new Float32Array(360 * 3)
  for (let i = 0; i < 360; i++) dots.set([(Math.random() - 0.5) * 38, Math.random() * 40 - 10, (Math.random() - 0.5) * 38], i * 3)
  motes.setAttribute('position', new THREE.BufferAttribute(dots, 3))
  const bits = new THREE.Points(motes, own(new THREE.PointsMaterial({ color: '#7ff3ff', size: 0.07, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending })))
  const again = bits.clone() // a second copy above, so the rise never shows a seam
  scene.add(bits, again)

  return {
    // a ring of light runs out across the floor
    pulse(strength) {
      grid.uniforms.kick.value = strength
      grid.uniforms.since.value = 0
    },
    update(t, dt, height, reach) {
      grid.uniforms.time.value = t
      grid.uniforms.since.value += dt
      grid.uniforms.kick.value *= Math.exp(-dt * 1.6)
      ground.position.y = Math.max(0, height * 0.72)
      // the haze stays behind the build however far back the camera stands
      scene.fog.near = reach + 8
      scene.fog.far = reach + 54
      halos[0].rotation.y = t * 0.45
      halos[1].rotation.y = -t * 0.28
      for (const b of beams) {
        const throb = 0.75 + 0.25 * Math.sin(t * 1.8 + b.phase)
        b.core.material.opacity = 0.7 * throb
        b.halo.material.opacity = 0.09 * throb
      }
      for (const c of cycles) drive(c, dt)
      const rise = (t * 0.9) % 40
      bits.position.y = height * 0.85 + rise
      again.position.y = bits.position.y - 40
    },
    destroy() {
      city.dispose()
      things.forEach((x) => x.dispose())
    },
  }
}
