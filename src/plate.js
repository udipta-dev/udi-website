// The room: a painted plate brought to life with depth, rain, water, screens and a real globe.
import * as THREE from 'three'
import { canvasTexture, SANS, MONO } from './util.js'
import { ART, hotspots, SCREEN, SIDE_SCREEN, GLOBE, panes, occluders, globeDisc } from './hotspots.js'
import { createGlobe, facingRotation } from './globe.js'
import { profile } from './content.js'

const { w: W, h: H } = ART
const REST = 0.45 // depth that stays still while the rest parallaxes

function polygon(ctx, points, k) {
  ctx.beginPath()
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x * k, y * k) : ctx.moveTo(x * k, y * k)))
  ctx.closePath()
  ctx.fill()
}

function dataTexture(k, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(W * k)
  canvas.height = Math.round(H * k)
  draw(canvas.getContext('2d'), k)
  return new THREE.CanvasTexture(canvas) // plain data, no colour space
}

function windowMask() {
  return dataTexture(0.5, (ctx, k) => {
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, W * k, H * k)
    ctx.fillStyle = '#fff'
    panes.forEach((p) => polygon(ctx, p, k))
    ctx.fillStyle = '#000'
    occluders.forEach((p) => polygon(ctx, p, k))
    ctx.beginPath()
    ctx.arc(globeDisc.x * k, globeDisc.y * k, globeDisc.r * k, 0, Math.PI * 2)
    ctx.fill()
  })
}

// Tiny on purpose: linear filtering softens the steps in every browser.
function depthMap() {
  return dataTexture(0.125, (ctx, k) => {
    const grey = (d) => `rgb(${d * 255},${d * 255},${d * 255})`
    const rect = (d, x, y, w, h) => {
      ctx.fillStyle = grey(d)
      ctx.fillRect(x * k, y * k, w * k, h * k)
    }
    rect(REST, 0, 0, W, H)
    ctx.fillStyle = grey(0)
    panes.forEach((p) => polygon(ctx, p, k))
    rect(0.65, 0, 0, 470, 270)
    rect(0.6, 0, 270, 300, 420)
    rect(0.55, 296, 415, 170, 232)
    rect(0.5, 527, 386, 822, 262)
    rect(0.55, 1446, 415, 192, 245)
    const desk = ctx.createLinearGradient(0, 640 * k, 0, 790 * k)
    desk.addColorStop(0, grey(0.52))
    desk.addColorStop(1, grey(0.78))
    ctx.fillStyle = desk
    ctx.fillRect(0, 646 * k, W * k, (H - 646) * k)
    rect(1, 672, 750, 590, 191)
  })
}

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform sampler2D map, mask, depth;
  uniform vec2 par;
  uniform float time, dim;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }

  float streaks(vec2 uv, float cols, float speed, float len) {
    float x = (uv.x + uv.y * 0.035) * cols;
    float h = hash(vec2(floor(x), cols));
    float y = fract(uv.y * (2.0 + h * 2.5) + time * speed * (0.7 + h * 0.6) + h * 17.0);
    float tail = smoothstep(1.0 - len, 1.0, y) * smoothstep(1.0, 0.985, y);
    float thin = smoothstep(0.16, 0.0, abs(fract(x) - 0.5));
    return tail * thin * step(0.45, h);
  }

  float halo(vec2 p, vec2 c, float r) { vec2 d = (p - c) / r; return exp(-dot(d, d) * 2.5); }

  void main() {
    float d = texture2D(depth, vUv).r;
    vec2 uv = vUv + par * (d - ${REST});
    float glass = texture2D(mask, uv).r;
    vec2 px = vec2(uv.x, 1.0 - uv.y) * vec2(${W}.0, ${H}.0);

    float water = glass * smoothstep(352.0, 372.0, px.y);
    uv.x += water * (sin(px.y * 0.9 + time * 2.1) + sin(px.y * 0.37 - time * 1.3 + px.x * 0.02)) * 0.00055;

    vec3 col = texture2D(map, uv).rgb;

    float rain = streaks(vUv, 150.0, 0.85, 0.09) * 0.2 + streaks(vUv, 260.0, 0.6, 0.06) * 0.13;
    col += vec3(0.65, 0.78, 1.0) * rain * glass;

    col += vec3(1.0, 0.55, 0.2) * halo(px, vec2(272.0, 626.0), 95.0) * (0.05 + 0.05 * sin(time * 1.6));
    col += vec3(1.0, 0.68, 0.35) * halo(px, vec2(1542.0, 505.0), 120.0) * (0.015 + 0.012 * sin(time * 7.3) * sin(time * 2.9));

    col *= 1.0 - dim * mix(0.42, 0.62, glass);
    gl_FragColor = vec4(col, 1.0);
  }
`

// Image pixels (y down) to world units (y up).
export const wx = (x) => x
export const wy = (y) => H - y

function overlay(scene, [x, y, w, h], texture, z = 1) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }),
  )
  m.position.set(wx(x + w / 2), wy(y + h / 2), z)
  m.userData.home = m.position.clone()
  scene.add(m)
  return m
}

export async function buildPlate(scene) {
  const map = await new THREE.TextureLoader().loadAsync(ART.url)
  map.anisotropy = 8

  const uniforms = {
    map: { value: map },
    mask: { value: windowMask() },
    depth: { value: depthMap() },
    par: { value: new THREE.Vector2() },
    time: { value: 0 },
    dim: { value: 0 },
  }
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader }))
  plate.position.set(W / 2, H / 2, 0)
  scene.add(plate)

  /* main screen: the greeting */
  const screenTex = canvasTexture(1294, 390, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, h * 0.35, 0, h)
    g.addColorStop(0, 'rgba(6,10,22,0)')
    g.addColorStop(1, 'rgba(6,10,22,0.86)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    // Centred, so it still reads when a phone only shows the middle of the screen.
    ctx.textAlign = 'center'
    ctx.fillStyle = '#8fe4ff'
    ctx.font = `500 23px ${MONO}`
    ctx.fillText(profile.name.toUpperCase(), w / 2, 190)
    ctx.fillStyle = '#ffffff'
    ctx.font = `600 56px ${SANS}`
    ctx.fillText('I build AI products', w / 2, 254)
    ctx.fillText('end to end.', w / 2, 316)
    ctx.fillStyle = '#ffc787'
    ctx.font = `500 23px ${MONO}`
    ctx.fillText('open projects →', w / 2, 362)
  })
  const screen = overlay(scene, SCREEN, screenTex)

  /* side screen: market tools, alive */
  const chartTex = canvasTexture(282, 530)
  const side = overlay(scene, SIDE_SCREEN, chartTex)
  function drawChart(t) {
    const { ctx } = chartTex.userData
    ctx.clearRect(0, 0, 282, 530)
    const g = ctx.createLinearGradient(0, 250, 0, 380)
    g.addColorStop(0, 'rgba(6,10,22,0)')
    g.addColorStop(1, 'rgba(6,10,22,0.9)')
    ctx.fillStyle = g
    ctx.fillRect(0, 250, 282, 280)
    ctx.fillStyle = '#8fe4ff'
    ctx.font = `500 21px ${MONO}`
    ctx.fillText('BTC cycle', 18, 340)
    ctx.strokeStyle = '#7ee8a8'
    ctx.lineWidth = 3
    ctx.beginPath()
    for (let i = 0; i <= 49; i++) {
      const y = 425 - i * 1.1 - Math.sin(i * 0.34 + t * 0.7) * 17 - Math.sin(i * 0.93 + t * 1.1) * 5
      i ? ctx.lineTo(18 + i * 5, y) : ctx.moveTo(18, y)
    }
    ctx.stroke()
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i === 0 ? '#ffc787' : '#5d8fe0'
      ctx.fillRect(18, 458 + i * 21, 70 + (Math.sin(t * 0.5 + i * 1.9) * 0.5 + 0.5) * 170, 10)
    }
    chartTex.needsUpdate = true
  }

  /* the globe lifts off its stand when you open it */
  const globe = createGlobe(GLOBE.r)
  globe.group.visible = false
  scene.add(globe.group)
  scene.add(new THREE.HemisphereLight('#cfe0ff', '#4a2a16', 1.5))
  const sun = new THREE.DirectionalLight('#ffc48a', 2.2)
  sun.position.set(-1, 0.4, 0.8)
  scene.add(sun)

  const layers = [
    [screen, hotspots.index.depth],
    [side, hotspots.btc.depth],
  ]

  let chartAt = -1
  let lift = 0
  const spin = { x: 0.32, y: facingRotation(92) }

  return {
    globe,
    spin,
    uniforms,
    // World offset of something sitting at a given depth, matching the shader.
    shift(depth) {
      const p = uniforms.par.value
      return [-p.x * (depth - REST) * W, -p.y * (depth - REST) * H]
    },
    update(t, dt, state) {
      uniforms.time.value = t
      uniforms.dim.value += ((state.dim ? 1 : 0) - uniforms.dim.value) * Math.min(1, dt * 5)
      for (const [m, depth] of layers) {
        const [dx, dy] = this.shift(depth)
        m.position.set(m.userData.home.x + dx, m.userData.home.y + dy, 1)
        m.material.opacity = 1 - uniforms.dim.value * 0.9 // get out of the schematic's way
      }
      if (t - chartAt > 0.1) {
        drawChart(t)
        chartAt = t
      }
      lift += ((state.globe ? 1 : 0) - lift) * Math.min(1, dt * (state.instant ? 60 : 4.5))
      globe.group.visible = lift > 0.02
      const y = GLOBE.y + (GLOBE.liftedY - GLOBE.y) * lift
      globe.group.position.set(wx(GLOBE.x), wy(y), 200)
      globe.group.scale.setScalar(1 + (GLOBE.liftedScale - 1) * lift)
      globe.group.rotation.set(spin.x, spin.y, 0, 'XYZ')
    },
  }
}
