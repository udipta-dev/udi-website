// The desk top is polished: what stands on it, and the city behind, shows softly in it.
// The room is drawn a second time from below the surface into a small picture, then laid over the desk.
import * as THREE from 'three'

// the flat of the desk top, as built in blender/room.py (it sits just under the desk mat, which stays matte)
const TOP = { x0: -1.538, x1: 2.038, y: 0.7608, front: -2.087, back: -2.99 }
const SCALE = 0.6 // the reflection is soft anyway, so it is drawn small

const vertex = /* glsl */ `varying vec2 vUv; varying vec3 vWorld; varying vec4 vClip;
  void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vClip = projectionMatrix * viewMatrix * w; gl_Position = vClip; }`

const fragment = /* glsl */ `
  uniform sampler2D map; uniform vec2 spread; uniform float strength;
  varying vec2 vUv; varying vec3 vWorld; varying vec4 vClip;
  void main() {
    vec2 screen = vClip.xy / vClip.w * 0.5 + 0.5;
    vec2 uv = vec2(screen.x, 1.0 - screen.y);
    // smeared more up and down than sideways, as a satin finish does, and more the further it travels:
    // what lands near the front edge comes from high up on the wall, so it blurs away
    float far = 1.0 - vUv.y; // 0 at the window, 1 at the front edge
    vec2 reach = spread * mix(0.75, 2.1, far);
    vec3 col = vec3(0.0);
    for (int i = 0; i < 24; i++) {
      float r = sqrt((float(i) + 0.5) / 24.0), a = float(i) * 2.39996;
      col += texture2D(map, uv + vec2(cos(a), sin(a)) * r * reach).rgb;
    }
    col = max(col / 24.0 - 0.012, 0.0); // only what is lit shows; the dark stays the desk's own
    float up = abs(normalize(cameraPosition - vWorld).y);
    float shine = 0.25 + 0.75 * pow(1.0 - up, 2.5); // glancing views reflect most
    float edge = smoothstep(0.0, 0.006, vUv.x) * smoothstep(1.0, 0.994, vUv.x) * smoothstep(0.0, 0.015, vUv.y);
    gl_FragColor = vec4(col * shine * edge * strength * mix(1.0, 0.72, far), 1.0);
    #include <colorspace_fragment>
  }`

export function createReflection(renderer, scene) {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
  const uniforms = { map: { value: target.texture }, spread: { value: new THREE.Vector2() }, strength: { value: 0.62 } }
  const desk = new THREE.Mesh(
    new THREE.PlaneGeometry(TOP.x1 - TOP.x0, TOP.front - TOP.back),
    new THREE.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  )
  desk.rotation.x = -Math.PI / 2
  desk.position.set((TOP.x0 + TOP.x1) / 2, TOP.y, (TOP.front + TOP.back) / 2)
  scene.add(desk)

  const below = new THREE.PerspectiveCamera()
  below.matrixAutoUpdate = false
  below.matrixWorldAutoUpdate = false
  const mirror = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * TOP.y, 0, 0, 1, 0, 0, 0, 0, 1)
  const flip = new THREE.Matrix4().makeScale(1, -1, 1) // keeps the mirrored camera right handed
  const surface = new THREE.Plane()
  const clip = new THREE.Vector4()
  const corner = new THREE.Vector4()
  const size = new THREE.Vector2()

  return {
    render(camera) {
      renderer.getSize(size)
      const w = Math.round(size.x * SCALE), h = Math.round(size.y * SCALE)
      if (target.width !== w || target.height !== h) target.setSize(w, h)
      uniforms.spread.value.set(2.6 / size.x, 8.5 / size.y)

      below.matrixWorld.copy(mirror).multiply(camera.matrixWorld).multiply(flip)
      below.matrixWorldInverse.copy(below.matrixWorld).invert()
      below.projectionMatrix.copy(camera.projectionMatrix)
      const p = below.projectionMatrix.elements
      p[9] *= -1
      // tilt the near plane onto the desk top, so nothing under the desk gets into the picture
      surface.set(new THREE.Vector3(0, 1, 0), -TOP.y).applyMatrix4(below.matrixWorldInverse)
      clip.set(surface.normal.x, surface.normal.y, surface.normal.z, surface.constant)
      corner.set((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14])
      clip.multiplyScalar(2 / clip.dot(corner))
      p[2] = clip.x
      p[6] = clip.y
      p[10] = clip.z + 1
      p[14] = clip.w
      below.projectionMatrixInverse.copy(below.projectionMatrix).invert()

      const before = renderer.getRenderTarget()
      // fine things such as rain, dust and far lamps would be lost in the blur, so they are not drawn twice
      const hidden = scene.children.filter((o) => o.visible && o.userData.faint)
      hidden.push(desk)
      for (const o of hidden) o.visible = false
      renderer.setRenderTarget(target)
      renderer.render(scene, below)
      renderer.setRenderTarget(before)
      for (const o of hidden) o.visible = true
    },
  }
}
