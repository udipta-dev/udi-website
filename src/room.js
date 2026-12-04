// The Blender studio, brought to life: baked geometry plus everything that moves or shines.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { canvasTexture, rng, SANS, MONO } from './util.js'
import { createGlobe, facingRotation } from './globe.js'
import { profile } from './content.js'

const BASE = '/room/web/'
const VERSION = typeof __BUILD__ === 'string' ? __BUILD__ : 'dev'
// phones get textures at half the size
const HALF = matchMedia('(max-width: 900px), (pointer: coarse)').matches ? 'm/' : ''
const PARENT = { reel_a: 'mind', reel_b: 'mind', web: 'nexus', needle: 'jobs', clap: 'bigstar' }
const GLOWS = {
  glow_led: [0.8, 0.91, 1.0], glow_edge: [0.46, 0.76, 1.0], glow_ice: [0.72, 0.9, 1.0], glow_bulb: [1.0, 0.93, 0.83],
  glow_core: [0.22, 0.42, 0.62], glow_node: [0.76, 0.91, 1.0], glow_lens: [1.0, 0.92, 0.74], glow_puck: [0.5, 0.88, 1.0], red: [0.5, 0.03, 0.02],
}

const v3 = (a) => new THREE.Vector3(...a)
const clamp01 = (v) => Math.max(0, Math.min(1, v))
const EXPOSURE = 1.27 // lifts the baked light a little, for screens seen in daylight

function radialTexture() {
  return canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.25, 'rgba(255,255,255,0.45)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
  })
}

const skyShader = {
  vertex: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragment: /* glsl */ `
    uniform sampler2D map; uniform float time, level; varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
    void main() {
      vec2 uv = vUv;
      float water = smoothstep(0.386, 0.366, uv.y);
      uv.x += water * (sin(uv.y * 1500.0 + time * 2.0) + sin(uv.y * 610.0 - time * 1.4 + uv.x * 80.0)) * 0.00032;
      vec3 col = texture2D(map, uv).rgb;
      // a scattering of tower windows switches on and off
      vec2 cell = floor(uv * vec2(1400.0, 430.0));
      float lit = smoothstep(0.42, 0.75, dot(col, vec3(0.62, 0.34, 0.04))) * smoothstep(0.43, 0.46, uv.y) * step(0.84, hash(cell));
      col *= 1.0 + lit * sin(time * (0.4 + hash(cell + 7.0) * 1.4) + hash(cell + 3.0) * 6.28) * 0.24;
      gl_FragColor = vec4(col * pow(level, 2.2), 1.0);
      #include <colorspace_fragment>
    }`,
}

export async function buildRoom(scene, renderer, onProgress) {
  const manager = new THREE.LoadingManager()
  manager.onProgress = (_, done, total) => onProgress?.(done / total)
  const textures = new THREE.TextureLoader(manager)
  const load = (file, colour = true) =>
    textures.loadAsync(`${file.startsWith('/') ? '' : BASE + HALF}${file}?v=${VERSION}`).then((t) => {
      t.anisotropy = renderer.capabilities.getMaxAnisotropy()
      if (colour) t.colorSpace = THREE.SRGBColorSpace
      return t
    })

  const layout = await fetch(`${BASE}layout.json?v=${VERSION}`).then((r) => r.json())
  const atlasNames = ['desk', 'shell', 'props', 'plant', 'far']
  const [gltf, sky, screenMain, screenSide, ...atlases] = await Promise.all([
    new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).loadAsync(`${BASE}room.glb?v=${VERSION}`),
    load('sky.webp'),
    load('screen_main.webp'),
    load('screen_side.webp'),
    ...atlasNames.map((n) => load(`atlas_${n}.webp`).then((t) => ((t.flipY = false), t))),
  ])
  const atlas = Object.fromEntries(atlasNames.map((n, i) => [`atlas_${n}`, atlases[i]]))

  /* ---------- baked meshes ---------- */
  // Materials are shared per clickable thing, so hovering can light one thing up.
  const dimmable = []
  const parts = {}
  const shared = {}
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return
    const [group] = o.name.split('__')
    const kind = o.material.name
    const id = PARENT[group] ?? (group === 'static' ? null : group)
    const key = `${id}|${kind}`
    let material = shared[key]
    if (!material) {
      material = atlas[kind]
        ? new THREE.MeshBasicMaterial({ map: atlas[kind], color: new THREE.Color().setScalar(EXPOSURE), side: THREE.DoubleSide, toneMapped: false })
        : new THREE.MeshBasicMaterial({ color: new THREE.Color(...(GLOWS[kind] ?? [1, 1, 1])), toneMapped: false })
      material.userData.base = material.color.clone()
      shared[key] = material
      const record = { material, id, glow: !atlas[kind] }
      dimmable.push(record)
    }
    o.material = material
    o.userData.home = o.position.clone()
    parts[group === 'static' ? o.name : group] ??= []
    parts[group === 'static' ? o.name : group].push(o)
  })
  scene.add(gltf.scene)
  const each = (name, fn) => parts[name]?.forEach(fn)

  /* ---------- the career wall ---------- */
  function poster(corners, w, h, id, draw, tint = new THREE.Color(0.92, 0.95, 1.0)) {
    const tex = canvasTexture(w, h, draw)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners.flat(), 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2))
    geometry.setIndex([0, 1, 2, 0, 2, 3])
    const material = new THREE.MeshBasicMaterial({ map: tex, color: tint, side: THREE.DoubleSide, toneMapped: false })
    material.userData.base = material.color.clone()
    dimmable.push({ material, id })
    scene.add(new THREE.Mesh(geometry, material))
  }
  // a dark glass display, lit from within
  const display = (ctx, w, h, title) => {
    const g = ctx.createLinearGradient(0, 0, w, h)
    g.addColorStop(0, '#142447')
    g.addColorStop(1, '#070d1d')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(140,200,255,0.09)'
    ctx.lineWidth = 2
    for (let y = 6; y < h; y += 12) ctx.strokeRect(-2, y, w + 4, 0.5)
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'left'
    ctx.font = `700 ${Math.round(w * 0.14)}px ${SANS}`
    ctx.fillText(title, w * 0.08, w * 0.2)
    ctx.fillStyle = '#7cc8ff'
    ctx.fillRect(w * 0.08, w * 0.24, w * 0.22, 7)
  }
  if (layout.posters?.career) {
    // one entry per chapter, newest first
    const chapters = [['2025 TO NOW', 'Adobe', 'Agentic AI, Firefly'], ['2024', 'CMO', 'Thravos, Bowled'], ['2021', 'Salesforce', 'Data and AI'], ['2020', 'RTB House', 'Deep learning ads'], ['2019', 'NK BigStar', 'Co-founder'], ['2014', 'Adobe', 'ML ad platform'], ['2009', 'The start', 'India, London']]
    poster(layout.posters.career, 500, 1070, 'career', (ctx, w, h) => {
      display(ctx, w, h, 'Career')
      ctx.strokeStyle = 'rgba(124,200,255,0.5)'
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.moveTo(52, 158)
      ctx.lineTo(52, 170 + (chapters.length - 1) * 128)
      ctx.stroke()
      chapters.forEach(([year, who, what], i) => {
        const y = 170 + i * 128
        ctx.fillStyle = i === 0 ? '#ffffff' : '#7cc8ff'
        ctx.beginPath()
        ctx.arc(52, y, 13, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#8fd0ff'
        ctx.font = `500 26px ${MONO}`
        ctx.fillText(year, 92, y + 8)
        ctx.fillStyle = '#ffffff'
        ctx.font = `700 48px ${SANS}`
        ctx.fillText(who, 92, y + 50, w - 110)
        ctx.fillStyle = '#b9cbee'
        ctx.font = `400 30px ${SANS}`
        ctx.fillText(what, 92, y + 82, w - 110)
      })
    })
  }
  if (layout.posters?.about) {
    const me = await load('/me.jpg').catch(() => null)
    const [a, b, , d] = layout.posters.about
    const aspect = (b[0] - a[0]) / (d[1] - a[1])
    if (me) {
      poster(layout.posters.about, Math.round(640 * aspect), 640, 'about', (ctx, w, h) => {
        // fill the frame, keeping the face in the middle
        const cut = Math.min(me.image.width, me.image.height * (w / h))
        ctx.drawImage(me.image, (me.image.width - cut) / 2, 0, cut, me.image.height, 0, 0, w, h)
      }, new THREE.Color(0.86, 0.88, 0.93))
    }
  }

  /* ---------- the view ---------- */
  const skyUniforms = { map: { value: sky }, time: { value: 0 }, level: { value: 1.04 } }
  const back = layout.backdrop
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(back.w, back.h),
    new THREE.ShaderMaterial({ uniforms: skyUniforms, vertexShader: skyShader.vertex, fragmentShader: skyShader.fragment }),
  )
  backdrop.position.copy(v3(back.center))
  scene.add(backdrop)

  const dot = radialTexture()
  const sprite = (position, color, size, opacity = 1, parent = scene) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))
    s.position.copy(Array.isArray(position) ? v3(position) : position)
    s.scale.setScalar(size)
    parent.add(s)
    return s
  }

  // The Flyer turns, and a few boats cross the bay.
  const flyer = new THREE.Group()
  flyer.position.copy(v3(back.flyer.center))
  scene.add(flyer)
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2
    sprite([Math.cos(a) * back.flyer.r, Math.sin(a) * back.flyer.r, 0.05], i % 6 ? '#8fb6ff' : '#ffe1b0', i % 6 ? 0.16 : 0.26, 0.9, flyer)
  }
  const water = (v) => 1.35 - ((v - 340) * 29.8) / 1448
  const boats = [[382, 0.13, 0, '#ffd29a'], [412, -0.08, 0.4, '#bcd6ff'], [368, 0.05, 0.75, '#ff9d8a']].map(([v, speed, offset, color]) => ({
    speed, offset, light: sprite([0, water(v), -29.8], color, 0.17),
  }))

  /* ---------- rain on the far side of the glass ---------- */
  const glass = layout.window
  const rand = rng(9)
  const drops = 900
  const seeds = Array.from({ length: drops }, () => ({
    x: -2.6 + rand() * 6, z: glass.z - 0.12 - rand() * 2.6, y: rand() * 4, v: 2.6 + rand() * 2.4, l: 0.035 + rand() * 0.08,
  }))
  const rainPos = new Float32Array(drops * 6)
  const rainGeo = new THREE.BufferGeometry()
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3))
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#b7ccff', transparent: true, opacity: 0.16, depthWrite: false }))
  rain.frustumCulled = false
  scene.add(rain)

  // Beads of water sitting on the pane itself.
  const beads = canvasTexture(1024, 704, (ctx) => {
    const r = rng(31)
    for (let i = 0; i < 1500; i++) {
      const x = r() * 1024
      const y = r() * 704
      const s = 0.5 + r() * r() * 2.6
      ctx.fillStyle = `rgba(190,215,255,${0.08 + r() * 0.2})`
      ctx.beginPath()
      ctx.ellipse(x, y, s, s * (1.1 + r()), 0, 0, Math.PI * 2)
      ctx.fill()
      if (r() > 0.94) ctx.fillRect(x - 0.4, y - 10 - r() * 40, 0.8, 10 + r() * 30)
    }
  })
  const pane = new THREE.Mesh(
    new THREE.PlaneGeometry(glass.x1 - glass.x0, glass.y1 - glass.y0),
    new THREE.MeshBasicMaterial({ map: beads, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false }),
  )
  pane.position.set((glass.x0 + glass.x1) / 2, (glass.y0 + glass.y1) / 2, glass.z - 0.05)
  scene.add(pane)

  /* ---------- screens ---------- */
  function screen(info, w, h, draw) {
    const tex = canvasTexture(w, h, draw)
    const material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
    const m = new THREE.Mesh(new THREE.PlaneGeometry(info.w, info.h), material)
    m.position.copy(v3(info.center))
    scene.add(m)
    return { tex, material }
  }
  const main = screen(layout.screens.main, 1294, 394, (ctx, w, h) => {
    ctx.drawImage(screenMain.image, 0, 0, w, h)
    const g = ctx.createLinearGradient(0, h * 0.3, 0, h)
    g.addColorStop(0, 'rgba(6,10,22,0)')
    g.addColorStop(1, 'rgba(6,10,22,0.88)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#b9c8ee'
    ctx.font = `500 23px ${MONO}`
    ctx.fillText(profile.name.toUpperCase(), w / 2, 192)
    ctx.fillStyle = '#ffffff'
    ctx.font = `600 58px ${SANS}`
    ctx.fillText('I build AI products', w / 2, 258)
    ctx.fillText('and distribute them.', w / 2, 322)
    ctx.fillStyle = '#e8eeff'
    ctx.font = `500 23px ${MONO}`
    ctx.fillText('open projects →', w / 2, 368)
  })
  const side = screen(layout.screens.side, 284, 522)
  function drawChart(t) {
    const { ctx } = side.tex.userData
    ctx.drawImage(screenSide.image, 0, 0, 284, 522)
    const g = ctx.createLinearGradient(0, 235, 0, 370)
    g.addColorStop(0, 'rgba(6,10,22,0)')
    g.addColorStop(1, 'rgba(6,10,22,0.92)')
    ctx.fillStyle = g
    ctx.fillRect(0, 235, 284, 287)
    ctx.fillStyle = '#8fe4ff'
    ctx.font = `500 21px ${MONO}`
    ctx.fillText('BTC cycle', 18, 332)
    ctx.strokeStyle = '#7ee8a8'
    ctx.lineWidth = 3
    ctx.beginPath()
    for (let i = 0; i <= 49; i++) {
      const y = 418 - i * 1.1 - Math.sin(i * 0.34 + t * 0.7) * 17 - Math.sin(i * 0.93 + t * 1.1) * 5
      i ? ctx.lineTo(18 + i * 5, y) : ctx.moveTo(18, y)
    }
    ctx.stroke()
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i === 0 ? '#ffc787' : '#5d8fe0'
      ctx.fillRect(18, 450 + i * 21, 70 + (Math.sin(t * 0.5 + i * 1.9) * 0.5 + 0.5) * 170, 10)
    }
    side.tex.needsUpdate = true
  }

  /* ---------- glass, globe and light ---------- */
  scene.add(new THREE.HemisphereLight('#8fb0ff', '#0d1730', 1.2))
  const lampLight = new THREE.PointLight('#ffd6ae', 1.5, 3.5, 1.6)
  lampLight.position.copy(v3(layout.lamp.bulb))
  const cubeLight = new THREE.PointLight('#5cb0ff', 0.5, 1.4)
  cubeLight.position.copy(v3(layout.cube.center)).add(new THREE.Vector3(0, 0.05, 0.12))
  const front = new THREE.DirectionalLight('#dfe8ff', 2.0)
  front.position.set(-0.4, 0.8, 1)
  scene.add(lampLight, cubeLight, front)

  const globe = createGlobe(layout.globe.r)
  globe.group.position.copy(v3(layout.globe.center))
  scene.add(globe.group)
  const spin = { x: 0.28, y: facingRotation(98), idle: true, rest: 0 }

  const clearGlass = (color, opacity) =>
    new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity, roughness: 0.04, metalness: 0.25, clearcoat: 1, depthWrite: false })
  const cube = new THREE.Group()
  cube.position.copy(v3(layout.cube.center))
  const side3 = layout.cube.size
  const iceGlass = clearGlass('#8cc4ff', 0.11)
  iceGlass.emissive.set('#1a62c4')
  iceGlass.emissiveIntensity = 0.08
  cube.add(new THREE.Mesh(new THREE.BoxGeometry(side3, side3, side3), iceGlass))
  cube.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(side3, side3, side3)), new THREE.LineBasicMaterial({ color: '#9ccdff', transparent: true, opacity: 0.42, toneMapped: false })))
  scene.add(cube)
  const coreGlow = sprite(layout.cube.core, '#47a6ff', 0.16, 0.2)
  // pools of light spilling onto the desk
  const pool = (x, y, z, size, color, opacity) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.55), new THREE.MeshBasicMaterial({ map: dot, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))
    m.rotation.x = -Math.PI / 2
    m.position.set(x, y, z)
    scene.add(m)
    return m
  }
  pool(layout.cube.center[0], 0.766, layout.cube.center[2] + 0.1, 0.5, '#3d9bff', 0.07)
  pool(layout.lamp.bulb[0] - 0.05, 0.766, layout.lamp.bulb[2] + 0.17, 1.0, '#ffd3a4', 0.15)

  // the hello note: a pane of light thrown up from a lens under the portrait
  const noteArt = canvasTexture(520, 372, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h)
    g.addColorStop(0, 'rgba(120,200,255,0.34)')
    g.addColorStop(1, 'rgba(40,90,200,0.16)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(8, 8, w - 16, h - 16, 30)
    ctx.fill()
    ctx.fillStyle = 'rgba(190,230,255,0.07)'
    for (let y = 14; y < h - 14; y += 9) ctx.fillRect(14, y, w - 28, 2)
    ctx.strokeStyle = '#cdeaff'
    ctx.lineWidth = 7
    for (const [x, y, dx, dy] of [[14, 14, 1, 1], [w - 14, 14, -1, 1], [14, h - 14, 1, -1], [w - 14, h - 14, -1, -1]]) {
      ctx.beginPath()
      ctx.moveTo(x, y + dy * 62)
      ctx.lineTo(x, y + dy * 18)
      ctx.quadraticCurveTo(x, y, x + dx * 18, y)
      ctx.lineTo(x + dx * 62, y)
      ctx.stroke()
    }
    ctx.textAlign = 'center'
    ctx.shadowColor = 'rgba(150,215,255,0.95)'
    ctx.shadowBlur = 24
    ctx.fillStyle = '#ffffff'
    ctx.font = `700 168px ${SANS}`
    ctx.fillText('Hi \u{1F44B}', w / 2, 208)
    ctx.shadowBlur = 10
    ctx.fillStyle = '#d6efff'
    ctx.font = `500 46px ${MONO}`
    ctx.fillText('say hello \u2192', w / 2, 304)
  })
  const note = new THREE.Mesh(
    new THREE.PlaneGeometry(layout.note.w, layout.note.h),
    new THREE.MeshBasicMaterial({ map: noteArt, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
  )
  note.position.copy(v3(layout.note.center))
  scene.add(note)
  const noteHome = note.position.y
  const noteGlow = sprite(v3(layout.note.center).add(new THREE.Vector3(0, -layout.note.h * 0.56, 0.012)), '#6fc2ff', 0.2, 0.34)

  const lampGlow = sprite(v3(layout.lamp.bulb).add(new THREE.Vector3(0, -0.02, 0.02)), '#ffdcb4', 0.46, 0.26)
  for (let i = 0; i < 7; i++) sprite([-0.93, 1.5, -1.8 - i * 0.16], '#6fb2ff', 0.15, 0.17)
  const lensPos = layout.hotspots.mind.center
  const lensGlow = sprite([lensPos[0] + 0.1, 0.826, lensPos[2] + 0.02], '#ffe2b0', 0.1, 0.7)
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(0.12, 0.55, 32, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ffe6bd', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
  )
  beam.rotation.z = Math.PI / 2
  beam.position.set(lensGlow.position.x + 0.275, lensGlow.position.y, lensGlow.position.z)
  scene.add(beam)

  /* ---------- air: lamplight you can see, dust drifting in it, screen light on the desk ---------- */
  const lampAt = v3(layout.lamp.bulb)
  const fade = canvasTexture(4, 128, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 128)
    g.addColorStop(0, 'rgba(255,255,255,0.9)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 4, 128)
  })
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.168, 0.36, 0.33, 48, 1, true),
    new THREE.MeshBasicMaterial({ map: fade, color: '#ffdcb8', transparent: true, opacity: 0.032, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }),
  )
  shaft.position.set(lampAt.x, lampAt.y - 0.17, lampAt.z)
  scene.add(shaft)
  pool(0.06, 0.767, -2.38, 1.5, '#6f8fd8', 0.09)

  const motes = 240
  const home = new Float32Array(motes * 3)
  const air = rand
  for (let i = 0; i < motes; i++) {
    const near = i % 3 // some under the lamp, some by the shelf light, the rest across the room
    const x = near === 0 ? lampAt.x + (air() - 0.5) * 0.6 : near === 1 ? -0.95 + (air() - 0.5) * 0.7 : (air() - 0.5) * 3.2
    const y = near === 0 ? 0.8 + air() * 0.5 : 0.8 + air() * 1.2
    home.set([x, y, -2.1 - air() * 0.8], i * 3)
  }
  const dustGeo = new THREE.BufferGeometry()
  dustGeo.setAttribute('position', new THREE.BufferAttribute(home.slice(), 3))
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: dot, color: '#cfe3ff', size: 0.011, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))
  dust.frustumCulled = false
  scene.add(dust)

  /* ---------- motion ---------- */
  const heat = {} // 0..1 per hotspot, eased towards hovered or open
  let chartAt = -1
  let dim = 0
  const spins = { reel: 0, web: 0 }

  return {
    layout,
    globe,
    spin,
    update(t, dt, { hover, open, schematic, calm }) {
      const ease = Math.min(1, dt * 6)
      dim += ((schematic ? 1 : 0) - dim) * Math.min(1, dt * 3.5)
      for (const id of Object.keys(layout.hotspots)) {
        const want = hover === id || (open === id && !schematic) ? 1 : 0
        heat[id] = (heat[id] ?? 0) + (want - (heat[id] ?? 0)) * ease
      }
      for (const { material, id, glow } of dimmable) {
        // hovering lights an object up; once you are close, only a touch
        const lift = 1 + (id ? heat[id] ?? 0 : 0) * (id === open ? 0.06 : glow ? 0.5 : 0.42)
        material.color.copy(material.userData.base).multiplyScalar(lift * (1 - dim * (glow ? 0.45 : 0.6)))
      }
      skyUniforms.time.value = t
      skyUniforms.level.value = 1.04 * (1 - dim * 0.58)
      main.material.color.setScalar(1 - dim * 0.82)
      side.material.color.setScalar((1 - dim * 0.82) * (1 + (heat.btc ?? 0) * 0.25))

      const h = (id) => heat[id] ?? 0
      spins.reel += dt * (0.5 + h('mind') * 7)
      each('reel_a', (o) => (o.rotation.z = -spins.reel))
      each('reel_b', (o) => (o.rotation.z = -spins.reel * 1.3))
      beam.material.opacity = h('mind') * (0.1 + Math.sin(t * 31) * 0.018)
      lensGlow.material.opacity = 0.55 + h('mind') * 0.45
      spins.web += dt * (0.25 + h('nexus') * 1.8)
      each('web', (o) => {
        o.rotation.y = spins.web
        o.position.y = o.userData.home.y + h('nexus') * 0.025
        o.scale.setScalar(1 + h('nexus') * 0.12)
      })
      each('needle', (o) => (o.rotation.z = 0.55 - Math.sin(t * 0.8) * 0.16 - h('jobs') * (1.25 + Math.sin(t * 9) * 0.08)))
      each('days', (o) => (o.position.y = o.userData.home.y + h('days') * 0.035))
      // the clapperboard snaps shut, again and again, while you look at it
      const snap = h('bigstar') * clamp01(Math.sin(t * 3.4) * 3)
      each('clap', (o) => (o.rotation.z = -0.384 * snap))
      each('talks', (o) => (o.position.y = o.userData.home.y + h('talks') * 0.018))

      const pulse = 0.2 + Math.sin(t * 1.7) * 0.05 + h('chain') * 0.3
      coreGlow.material.opacity = pulse * (1 - dim * 0.7)
      coreGlow.scale.setScalar(0.15 + h('chain') * 0.1)
      cubeLight.intensity = pulse * 0.7
      lampGlow.material.opacity = (0.26 + h('plain') * 0.4 * Math.abs(Math.sin(t * 11))) * (1 - dim * 0.7)
      flyer.rotation.z = t * 0.05
      for (const b of boats) b.light.position.x = ((((t * b.speed) / 14 + b.offset) % 1) + 1) % 1 * 30 - 15

      if (spin.idle && open !== 'travel' && !calm) spin.y += dt * (0.06 + h('travel') * 1.2)
      // up close it keeps turning, gently, unless someone has just chosen a place or dragged it
      if (open === 'travel' && !calm) {
        if (spin.rest > 0) spin.rest -= dt
        else {
          spin.to = null
          spin.y += dt * 0.14
          spin.x += (0.3 - spin.x) * Math.min(1, dt * 0.7)
        }
      }
      if (spin.to) {
        // turn the short way round to the chosen place
        const k = calm ? 1 : Math.min(1, dt * 7)
        spin.y += Math.atan2(Math.sin(spin.to.y - spin.y), Math.cos(spin.to.y - spin.y)) * k
        spin.x += (spin.to.x - spin.x) * k
      }
      globe.update(dt)
      globe.group.rotation.set(spin.x, spin.y, 0, 'XYZ')

      if (!calm) {
        for (let i = 0; i < drops; i++) {
          const d = seeds[i]
          const y = 3.6 - ((((3.6 - d.y + t * d.v) % 4) + 4) % 4)
          rainPos.set([d.x, y, d.z, d.x - d.l * 0.18, y - d.l, d.z], i * 6)
        }
        rainGeo.attributes.position.needsUpdate = true
      }
      if (!calm) {
        const p = dustGeo.attributes.position.array
        for (let i = 0; i < motes; i++) {
          p[i * 3] = home[i * 3] + Math.sin(t * 0.17 + i) * 0.035
          p[i * 3 + 1] = home[i * 3 + 1] + Math.sin(t * 0.11 + i * 2.3) * 0.05
          p[i * 3 + 2] = home[i * 3 + 2] + Math.cos(t * 0.13 + i * 1.7) * 0.03
        }
        dustGeo.attributes.position.needsUpdate = true
      }
      dust.material.opacity = 0.5 * (1 - dim * 0.8)
      note.position.y = noteHome + (calm ? 0 : Math.sin(t * 1.3) * 0.004)
      note.rotation.y = 0.1 + (calm ? 0 : Math.sin(t * 0.6) * 0.07)
      note.scale.setScalar(1 + h('contact') * 0.07)
      note.material.opacity = (0.9 + (calm ? 0 : Math.sin(t * 19) * 0.025) + h('contact') * 0.1) * (1 - dim * 0.8)
      noteGlow.material.opacity = (0.34 + h('contact') * 0.3) * (1 - dim * 0.7)
      shaft.material.opacity = 0.032 * (1 - dim * 0.8) * (1 + h('plain') * 0.9)
      pane.material.opacity = 0.5 * (1 - dim * 0.5)
      if (t - chartAt > 0.1) {
        drawChart(t)
        chartAt = t
      }
    },
  }
}
