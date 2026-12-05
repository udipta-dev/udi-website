// Rain on the pane itself: drops that cling, drops that run and leave beads behind,
// each one a tiny lens showing the city upside down. All drawn by the shader, nothing to download.
import * as THREE from 'three'

const vertex = /* glsl */ `varying vec2 vUv; varying vec3 vWorld;
  void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`

const fragment = /* glsl */ `
  uniform sampler2D map; uniform float time, level, fade; uniform vec2 size, backSize; uniform vec3 backAt;
  varying vec2 vUv; varying vec3 vWorld;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  // a running drop never falls straight: its path wanders, and its trail follows the same path
  float path(float x, float y, float r) { return x + sin(y * 17.0 + r * 40.0) * 0.007 + sin(y * 6.5 + r * 13.0) * 0.011; }
  // keep whichever drop covers this point most: xy is the place inside it, z how solid it is
  void drop(vec2 d, float r, float solid, inout vec3 best) {
    float m = (1.0 - smoothstep(0.76, 1.0, length(d) / r)) * solid;
    if (m > best.z) best = vec3(d / r, m);
  }

  void main() {
    vec2 p = vUv * size; // metres across the pane
    vec3 best = vec3(0.0);
    float streak = 0.0;

    // clinging drops: they land, sit a while and dry up
    vec2 id = floor(p / 0.075);
    float h = hash(id + 3.1);
    if (h > 0.7) {
      vec2 at = (id + 0.25 + 0.5 * vec2(hash(id + 11.0), hash(id + 23.0))) * 0.075;
      float s = hash(id + 31.0);
      float life = fract(time * (0.016 + 0.022 * hash(id + 41.0)) + s);
      float solid = smoothstep(0.0, 0.012, life) * (1.0 - smoothstep(0.7, 1.0, life));
      drop((p - at) * vec2(1.0, 0.9), 0.0036 + 0.0062 * s * s, solid, best);
    }

    // running drops, in two sets of lanes so they never fall in step
    for (int i = 0; i < 2; i++) {
      float lane = i == 0 ? 0.13 : 0.21, shift = float(i) * 0.057;
      float col = floor((p.x + shift) / lane);
      float r = hash(vec2(col, float(i) * 7.0 + 1.0));
      if (r < 0.45) continue;
      float phase = fract(time / (6.0 + hash(vec2(col, 5.0 + float(i))) * 11.0) + r * 7.3);
      float slip = phase + 0.028 * sin(phase * 31.4 + r * 20.0); // sticks, then slides
      float y = size.y + 0.1 - slip * (size.y + 0.5);
      float x = (col + 0.3 + 0.4 * hash(vec2(col, 9.0 + float(i)))) * lane - shift;
      float radius = 0.0095 + 0.005 * hash(vec2(col, 13.0));
      vec2 d = p - vec2(path(x, y, r), y);
      if (d.y > 0.0) d.y *= 0.66;
      drop(d, radius, 1.0, best);
      float above = p.y - y;
      if (above > 0.0 && above < 0.34) {
        float left = 1.0 - above / 0.34;
        float row = floor(p.y / 0.025), k = hash(vec2(row, col + float(i) * 31.0));
        float by = (row + 0.5) * 0.025;
        if (by > y + radius * 1.7) drop(p - vec2(path(x, by, r), by), radius * (0.2 + 0.3 * k) * (0.4 + 0.6 * left), 1.0, best);
        streak = max(streak, (1.0 - smoothstep(radius * 0.2, radius * 0.62, abs(p.x - path(x, p.y, r)))) * left);
      }
    }

    if (best.z < 0.01 && streak < 0.01) discard;

    // where the eye would land on the skyline if the glass were dry
    vec3 ray = vWorld - cameraPosition;
    vec3 hit = cameraPosition + ray * ((backAt.z - cameraPosition.z) / ray.z);
    vec2 uv = (hit.xy - backAt.xy) / backSize + 0.5;
    vec2 n = best.xy;
    float solid = best.z;
    vec3 col;
    if (solid >= streak * 0.4) {
      vec2 bend = n * vec2(2.2, 1.9) * (0.45 + 0.55 * dot(n, n)) / backSize;
      col = texture2D(map, clamp(uv - bend, 0.002, 0.998)).rgb * 1.4 + vec3(0.01, 0.018, 0.034);
      float rim = smoothstep(0.5, 1.0, length(n));
      col *= 1.0 - 0.7 * rim * clamp(0.55 + n.y, 0.0, 1.0); // dark along the top edge
      col += vec3(0.3, 0.45, 0.7) * rim * max(-n.y, 0.0) * 0.55; // light gathered along the bottom
      col += vec3(0.85, 0.93, 1.0) * pow(max(0.0, 1.0 - length(n - vec2(-0.3, 0.4)) * 3.0), 2.0) * 0.8;
    } else {
      // the wet track is clearer and a little brighter than the misted glass around it
      col = texture2D(map, clamp(uv + vec2(0.0025, 0.0), 0.002, 0.998)).rgb * 1.22 + vec3(0.012, 0.02, 0.036);
      solid = streak * 0.5;
    }
    gl_FragColor = vec4(col * pow(level, 2.2), solid * fade);
    #include <colorspace_fragment>
  }`

// glass: the window opening; back: the skyline behind it; city: the skyline's own uniforms
export function createDrops(scene, glass, back, city) {
  const size = new THREE.Vector2(glass.x1 - glass.x0, glass.y1 - glass.y0)
  const uniforms = {
    map: city.map, level: city.level, time: { value: 0 }, fade: { value: 1 },
    size: { value: size }, backSize: { value: new THREE.Vector2(back.w, back.h) }, backAt: { value: new THREE.Vector3(...back.center) },
  }
  const pane = new THREE.Mesh(
    new THREE.PlaneGeometry(size.x, size.y),
    new THREE.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false }),
  )
  pane.position.set((glass.x0 + glass.x1) / 2, (glass.y0 + glass.y1) / 2, glass.z - 0.048)
  pane.userData.faint = true
  scene.add(pane)
  return {
    update(t, dim) {
      uniforms.time.value = t
      uniforms.fade.value = 1 - dim * 0.75
    },
  }
}
