// The view across the bay, alive: rippling reflections, windows going on and off, traffic on the
// waterfront, a light show over Marina Bay Sands, a passing plane, boats and the turning Flyer.
// Positions are in the pixels of the concept art the skyline was painted from.
import * as THREE from 'three'

const DEPTH = 29.8
// art pixel -> a point just in front of the backdrop
const at = (u, v, d = DEPTH) => [((u - 836) * d) / 1448, 1.35 - ((v - 340) * d) / 1448, -d]

const vertex = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const fragment = /* glsl */ `
  uniform sampler2D map; uniform float time, level, boost; varying vec2 vUv;
  const vec2 SIZE = vec2(3472.0, 1060.0), ORIGIN = vec2(-900.0, -300.0);
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  vec2 toUv(vec2 px) { vec2 n = (px - ORIGIN) / SIZE; return vec2(n.x, 1.0 - n.y); }
  float lum(vec3 c) { return dot(c, vec3(0.3, 0.6, 0.1)); }
  // how much a pixel of the skyline is a lamp or a lit window rather than sky or wall
  float lamp(vec3 c) { return max(smoothstep(0.04, 0.22, c.r - c.b * 0.74), smoothstep(0.62, 0.85, lum(c))); }

  float box(vec2 px, float u0, float u1, float top) { return step(u0, px.x) * step(px.x, u1) * step(top, px.y) * step(px.y, 338.0); }
  // only where there really is a tower, or windows would light up in the sky
  float towers(vec2 px) {
    float t = box(px, 797.0, 840.0, 172.0) + box(px, 872.0, 920.0, 182.0) + box(px, 951.0, 996.0, 192.0);
    t += box(px, 1172.0, 1188.0, 208.0) + box(px, 1204.0, 1230.0, 204.0) + box(px, 1243.0, 1268.0, 200.0);
    t += box(px, 1270.0, 1306.0, 234.0) + box(px, 1343.0, 1363.0, 258.0) + box(px, 1441.0, 1461.0, 286.0);
    return min(t, 1.0);
  }

  // a searchlight from a rooftop, swinging slowly
  float beam(vec2 px, vec2 from, float angle) {
    vec2 dir = vec2(sin(angle), -cos(angle)), q = px - from;
    float along = dot(q, dir), across = abs(q.x * dir.y - q.y * dir.x);
    return step(0.0, along) * exp(-pow(across / (1.6 + along * 0.022), 2.0)) * exp(-along / 330.0);
  }

  void main() {
    vec2 px = ORIGIN + vec2(vUv.x, 1.0 - vUv.y) * SIZE;
    float water = smoothstep(354.0, 362.0, px.y);
    float depth = max(px.y - 356.0, 0.0);
    float near = min(depth / 80.0, 1.0);
    float swell = sin(px.y * 0.52 - time * 2.5 + px.x * 0.021) + 0.6 * sin(px.y * 0.21 + time * 1.6 - px.x * 0.047)
      + (noise(vec2(px.x * 0.05, px.y * 0.16 - time * 1.3)) - 0.5) * 2.4;
    vec2 at = px + vec2(swell * (0.7 + near * 3.4) * water, 0.0);
    vec3 col = texture2D(map, toUv(at)).rgb;

    if (water > 0.0) {
      // the city's lamps, dragged down the water and broken up by the swell
      vec2 m = vec2(at.x + swell * 2.0, 354.0 - depth * 0.62);
      vec3 a = texture2D(map, toUv(m)).rgb, b = texture2D(map, toUv(m - vec2(0.0, 16.0))).rgb, c = texture2D(map, toUv(m - vec2(0.0, 34.0))).rgb;
      vec3 glow = a * lamp(a) + b * lamp(b) * 0.8 + c * lamp(c) * 0.6;
      float bands = smoothstep(0.38, 0.9, noise(vec2(px.x * 0.045 + sin(time * 0.3), px.y * 0.42 - time * 2.2)));
      float fade = 1.0 - smoothstep(30.0, 270.0, depth);
      col += glow * vec3(1.15, 0.98, 0.86) * bands * fade * water * 1.25;
      // small glints catching the light
      vec2 g = floor(vec2(at.x / 5.0, px.y / 2.0));
      float spark = step(0.992, hash(g)) * pow(max(sin(time * (1.5 + hash(g + 3.0) * 2.5) + hash(g + 9.0) * 6.3), 0.0), 8.0);
      col += vec3(0.62, 0.8, 1.0) * spark * 0.5 * water * (1.0 - near * 0.4);
    } else if (px.y > 138.0) {
      // lit windows: whole runs of a floor switch off and flare back
      vec2 floorRun = floor(px / vec2(13.0, 6.0));
      float r = hash(floorRun);
      float cycle = smoothstep(-0.12, 0.12, sin(time * (0.22 + r * 0.55) + r * 61.0));
      float museum = step(695.0, px.x) * step(px.x, 832.0) * step(262.0, px.y); // lit as one white shell, leave it be
      col *= mix(1.0, mix(0.32, 1.75, cycle), lamp(col) * step(0.4, hash(floorRun + 5.0)) * (1.0 - museum));
      // and new ones come on in the dark glass of the towers
      vec2 w = floor(px / vec2(3.0, 4.0));
      vec2 inside = fract(px / vec2(3.0, 4.0));
      float k = hash(w + 17.0);
      float on = step(0.9, k) * smoothstep(0.55, 0.8, sin(time * (0.12 + hash(w) * 0.3) + k * 90.0));
      float dark = 1.0 - smoothstep(0.17, 0.3, lum(col));
      // soft-edged panes, so they stay windows and not squares when a phone enlarges the view
      float pane = smoothstep(0.0, 0.3, inside.x) * (1.0 - smoothstep(0.45, 0.8, inside.x)) * smoothstep(0.0, 0.25, inside.y) * (1.0 - smoothstep(0.3, 0.65, inside.y));
      col += mix(vec3(1.0, 0.76, 0.46), vec3(0.7, 0.86, 1.0), step(0.72, hash(w + 2.0))) * on * dark * towers(px) * pane * 0.58;
    }

    // traffic along the waterfront: white one way, red the other
    for (int i = 0; i < 2; i++) {
      float way = i == 0 ? 1.0 : -1.0;
      float lane = i == 0 ? 346.5 : 351.5;
      float s = (px.x - way * time * (21.0 + float(i) * 6.0)) / 17.0;
      float car = step(0.52, hash(vec2(floor(s), float(i) + 31.0))) * smoothstep(0.34, 0.05, abs(fract(s) - 0.5));
      float road = smoothstep(1.7, 0.4, abs(px.y - lane)) * step(560.0, px.x) * step(px.x, 1575.0);
      col += (i == 0 ? vec3(1.0, 0.9, 0.7) : vec3(1.0, 0.32, 0.22)) * car * road * 0.85;
    }

    // every so often, a light show from the roof of Marina Bay Sands
    float c = mod(time + 38.0, 48.0);
    float show = max(boost, smoothstep(0.0, 2.5, c) * (1.0 - smoothstep(15.0, 18.0, c)));
    if (show > 0.0 && px.y < 182.0) {
      float s1 = beam(px, vec2(790.0, 148.0), -0.55 + sin(time * 0.62) * 0.5);
      float s2 = beam(px, vec2(878.0, 158.0), sin(time * 0.47 + 2.1) * 0.62);
      float s3 = beam(px, vec2(968.0, 170.0), 0.55 + sin(time * 0.55 + 4.2) * 0.5);
      col += (vec3(0.45, 0.85, 1.0) * (s1 + s3) + vec3(0.75, 0.62, 1.0) * s2) * show * 0.42;
    }

    gl_FragColor = vec4(col * pow(level, 2.2), 1.0);
    #include <colorspace_fragment>
  }`

// glow(position, colour, size, opacity, parent) makes a soft additive dot
export function createCity(scene, map, back, glow) {
  const uniforms = { map: { value: map }, time: { value: 0 }, level: { value: 1.04 }, boost: { value: 0 } }
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(back.w, back.h), new THREE.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: fragment }))
  sheet.position.set(...back.center)
  scene.add(sheet)

  const lights = [] // everything additive, so it can all fade when a diagram takes the window
  const dot = (position, color, size, opacity = 1, parent = scene) => {
    const s = glow(position, color, size, opacity, parent)
    s.userData.faint = true // too small to show in the desk top
    const light = { s, base: opacity, k: 1 }
    lights.push(light)
    return light
  }

  // red warning lights on the tall roofs, each blinking in its own time
  const beacons = [[746, 138], [1004, 179], [1180, 198], [1218, 195], [1256, 190], [1296, 225], [1354, 249], [1450, 277]]
    .map(([u, v], i) => ({ light: dot(at(u, v), '#ff4a3d', 0.15, 0.9), rate: 1.6 + (i % 3) * 0.45, off: i * 1.7 }))

  // the Flyer turns: lamps travel round its painted rim (seen at an angle, so an ellipse) with a chase
  const RIM = 28
  const rim = Array.from({ length: RIM }, (_, i) => dot(at(1621, 301), i % 4 ? '#9dc4ff' : '#ffe1b0', i % 4 ? 0.1 : 0.15, 0.9))

  // boats crossing the bay, each with its light smeared on the water beneath
  const boats = [[372, 0.2, 0.0, '#ffd29a'], [379, -0.13, 0.42, '#bcd6ff'], [366, 0.1, 0.75, '#ff9d8a'], [384, 0.31, 0.2, '#ffffff'], [370, -0.24, 0.9, '#ffd29a']].map(([v, speed, offset, color]) => {
    const hull = dot(at(0, v), color, 0.19, 1)
    const wake = dot(at(0, v + 9), color, 0.19, 0.38)
    wake.s.scale.set(0.1, 0.55, 1)
    return { hull, wake, speed, offset }
  })

  // a plane on its way in to Changi
  const plane = [dot(at(0, 100), '#ffffff', 0.24, 0), dot(at(0, 100), '#ff5a4a', 0.17, 0), dot(at(0, 100), '#cfe0ff', 0.13, 0)]

  // fireworks, only when someone asks for them
  const spark = boats[0].hull.s.material.map
  const bursts = []
  const queue = []
  let party = 0
  function burst(u, v, color) {
    const n = 90
    const centre = at(u, v, 29.7)
    const position = new Float32Array(n * 3)
    const speed = Array.from({ length: n }, () => {
      const a = Math.random() * Math.PI * 2
      const k = 0.2 + Math.sqrt(Math.random()) * 0.75
      return [Math.cos(a) * k, Math.sin(a) * k]
    })
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({ map: spark, color, size: 7 * Math.min(devicePixelRatio, 2), sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))
    points.frustumCulled = false
    scene.add(points)
    bursts.push({ points, centre, speed, age: 0 })
  }
  function fireworks(dt, dim) {
    for (let i = queue.length - 1; i >= 0; i--) if ((queue[i].in -= dt) <= 0) burst(...queue.splice(i, 1)[0].args)
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i]
      b.age += dt
      const reach = 1 - Math.exp(-b.age * 2.6)
      const p = b.points.geometry.attributes.position.array
      b.speed.forEach(([x, y], j) => p.set([b.centre[0] + x * reach * 1.5, b.centre[1] + y * reach * 1.5 - b.age * b.age * 0.16, b.centre[2]], j * 3))
      b.points.geometry.attributes.position.needsUpdate = true
      b.points.material.opacity = Math.max(0, 1 - b.age / 2.1) * (1 - dim * 0.8)
      if (b.age > 2.1) {
        scene.remove(b.points)
        b.points.geometry.dispose()
        b.points.material.dispose()
        bursts.splice(i, 1)
      }
    }
  }

  const probe = new THREE.Vector3()
  const onScreen = (p, camera, w, h) => {
    probe.copy(p).project(camera)
    return [((probe.x + 1) / 2) * w, ((1 - probe.y) / 2) * h]
  }
  let flying = false

  const between = (a, b, k) => a + (b - a) * k
  return {
    uniforms,
    // what is under the finger out there
    hit(x, y, camera, w, h) {
      if (flying) {
        const [px, py] = onScreen(plane[0].s.position, camera, w, h)
        if (Math.hypot(px - x, py - y) < 44) return 'plane'
      }
      const [ax, ay] = onScreen(probe.clone().set(...at(740, 135)), camera, w, h)
      const [bx, by] = onScreen(probe.clone().set(...at(1005, 340)), camera, w, h)
      return x > ax && x < bx && y > ay && y < by ? 'sands' : null
    },
    party() {
      party = 14
      const colours = ['#ffd27a', '#7ee8ff', '#ff8fb0', '#c4a8ff', '#ffffff', '#9dffb4']
      const sky = [[860, 70], [700, 110], [1000, 90], [780, 120], [1420, 110], [930, 55], [1500, 160], [660, 70], [880, 100]]
      sky.forEach(([u, v], i) => queue.push({ in: 0.15 + i * 0.55, args: [u, v, colours[i % colours.length]] }))
    },
    update(t, dim, dt = 0.016) {
      party = Math.max(0, party - dt)
      uniforms.boost.value = Math.max(0, Math.min(1, (14 - party) * 2, party / 2))
      fireworks(dt, dim)
      uniforms.time.value = t
      uniforms.level.value = 1.04 * (1 - dim * 0.58)
      for (const b of beacons) b.light.k = Math.pow(Math.max(Math.sin(t * b.rate + b.off), 0), 6)
      rim.forEach((l, i) => {
        const a = (i / RIM) * Math.PI * 2 + t * 0.09
        l.s.position.set(...at(1621 + Math.cos(a) * 33.5, 301 - Math.sin(a) * 50))
        l.k = 0.15 + 0.85 * Math.pow(0.5 + 0.5 * Math.sin((i / RIM) * Math.PI * 6 - t * 3.2), 3)
      })
      for (const b of boats) {
        const k = (((t * b.speed) / 14 + b.offset) % 1 + 1) % 1
        const x = between(-12, 14, k)
        b.hull.s.position.x = x
        b.wake.s.position.x = x + Math.sin(t * 5 + b.offset * 9) * 0.02
        b.wake.k = 0.7 + 0.3 * Math.sin(t * 7 + b.offset * 20)
      }
      const flight = (((t + 30) % 38) / 22) // 22 s crossing, then a quiet spell
      const u = between(1760, 240, flight)
      const v = between(98, 158, flight) // low enough to clear the menu, so it can be tapped
      const seen = flight <= 1 ? 1 : 0
      flying = Boolean(seen)
      plane.forEach((l, i) => l.s.position.set(...at(u + i * 11, v - i * 1.2)))
      plane[0].k = seen * (Math.sin(t * 9) > 0.55 ? 1 : 0.12)
      plane[1].k = seen * 0.9
      plane[2].k = seen * 0.7
      for (const l of plane) l.base = 1
      for (const l of lights) l.s.material.opacity = l.base * l.k * (1 - dim * 0.7)
    },
  }
}
