// One camera model for every view: where it stands, what it looks at,
// its focal length in screen pixels, and where on screen the target lands.
import * as THREE from 'three'

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const KEYS = ['px', 'py', 'pz', 'tx', 'ty', 'tz', 'f', 'ox', 'oy']
const PIVOT = new THREE.Vector3(0, 1.0, -2.7)
const NEAR = 0.05

// Screen pixels per concept-art pixel. Wide screens see the whole desk (the room
// carries on above and below); tall phones stand back a little and look around.
export const scaleFor = (screen, art) =>
  screen.w < screen.h ? (screen.h / art.h) * 0.84 : Math.min(screen.w / art.w, screen.h / art.h) * 0.975

export function createRig(layout) {
  const { f: F, cu, hv, eye } = layout.camera
  const camera = new THREE.PerspectiveCamera()
  const pose = {}
  const q = new THREE.Quaternion()
  const euler = new THREE.Euler(0, 0, 0, 'YXZ')

  const make = (p, t, f, ox, oy) => ({ px: p.x, py: p.y, pz: p.z, tx: t.x, ty: t.y, tz: t.z, f, ox, oy })

  return {
    camera,
    pose,
    // The establishing shot matches the concept art, then looks around from there.
    home(screen, { yaw, pitch, pan, zoom, pointer }) {
      const cover = scaleFor(screen, layout.camera)
      const portrait = screen.w < screen.h
      const p = new THREE.Vector3(portrait ? pan : 0, eye, 0)
      const t = new THREE.Vector3(portrait ? pan : 0, eye, -2.7)
      const pivot = PIVOT.clone().setX(portrait ? pan : 0)
      q.setFromEuler(euler.set(-pitch, yaw, 0))
      p.sub(pivot).applyQuaternion(q).add(pivot)
      t.sub(pivot).applyQuaternion(q).add(pivot)
      p.x += pointer.x * 0.085
      p.y -= pointer.y * 0.05
      t.x += pointer.x * 0.012
      t.y -= pointer.y * 0.008
      const ox = screen.w / 2 - (836 - cu) * cover
      const oy = screen.h / 2 - (482 - hv) * cover * zoom
      return make(p, t, F * cover * zoom, ox, oy)
    },
    // Fly to an object and frame it in the free part of the screen.
    object(screen, area, spot, direction, back = 1) {
      const cover = scaleFor(screen, layout.camera)
      const f = F * cover
      const centre = new THREE.Vector3(...spot.center)
      const [w, h] = spot.size
      const distance = clamp(Math.max((w * f) / (area.w * 0.62), (h * f) / (area.h * 0.62)) * back, 0.5, 2.6)
      const p = new THREE.Vector3(...direction).normalize().multiplyScalar(distance).add(centre)
      return make(p, centre, f, area.x + area.w / 2, area.y + area.h / 2)
    },
    // Face a flat thing head on and fill the free area with it.
    flat(area, centre, w, h) {
      const distance = 2.65
      const f = Math.min((area.w * 0.95) / w, (area.h * 0.92) / h) * distance
      const p = new THREE.Vector3(centre.x, centre.y, centre.z + distance)
      return make(p, centre, f, area.x + area.w / 2, area.y + area.h / 2)
    },
    update(target, k, screen) {
      for (const key of KEYS) pose[key] = pose[key] === undefined ? target[key] : pose[key] + (target[key] - pose[key]) * k
      camera.position.set(pose.px, pose.py, pose.pz)
      camera.lookAt(pose.tx, pose.ty, pose.tz)
      camera.updateMatrixWorld()
      const s = NEAR / pose.f
      camera.projectionMatrix.makePerspective(-pose.ox * s, (screen.w - pose.ox) * s, pose.oy * s, -(screen.h - pose.oy) * s, NEAR, 80)
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    },
    snap(target) {
      Object.assign(pose, target)
    },
  }
}
