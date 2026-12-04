import * as THREE from 'three'
import { geoEquirectangular, geoPath, geoContains, geoGraticule10 } from 'd3-geo'
import { feature } from 'topojson-client'
import { canvasTexture, mesh, glow } from './util.js'
import { travel } from './content.js'

const W = 2048
const H = 1024

export function latLonToVec(lat, lon, r) {
  const phi = ((lon + 180) / 360) * Math.PI * 2
  const theta = ((90 - lat) / 180) * Math.PI
  return new THREE.Vector3(-r * Math.cos(phi) * Math.sin(theta), r * Math.cos(theta), r * Math.sin(phi) * Math.sin(theta))
}

// Y rotation that turns a longitude towards the viewer (+z).
export function facingRotation(lon) {
  const v = latLonToVec(0, lon, 1)
  return -Math.atan2(v.x, v.z)
}

export function createGlobe(radius) {
  const visited = new Set(travel.visited.map((v) => v.key))
  let countries = []
  let selected = null

  const tex = canvasTexture(W, H)
  const { ctx } = tex.userData
  const projection = geoEquirectangular().fitExtent([[0, 0], [W, H]], { type: 'Sphere' })
  const path = geoPath(projection, ctx)

  function paint() {
    ctx.fillStyle = '#081430'
    ctx.fillRect(0, 0, W, H)
    ctx.beginPath()
    path(geoGraticule10())
    ctx.strokeStyle = 'rgba(110,180,255,0.3)'
    ctx.lineWidth = 1.5
    ctx.stroke()
    for (const c of countries) {
      const name = c.properties.name
      ctx.beginPath()
      path(c)
      ctx.fillStyle = name === selected ? '#35c8ff' : visited.has(name) ? '#d9c9a3' : '#2d4a7d'
      ctx.fill()
      ctx.strokeStyle = 'rgba(130,196,255,0.6)'
      ctx.lineWidth = 1.2
      ctx.stroke()
    }
    tex.needsUpdate = true
  }
  paint()

  const group = new THREE.Group()
  const ball = mesh(
    new THREE.SphereGeometry(radius, 64, 48),
    new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.46, roughness: 0.72, metalness: 0.05 }),
    0, 0, 0, group,
  )
  // only places too small to read as a shape get a dot
  for (const v of travel.visited.filter((v) => v.dot)) {
    const pin = mesh(new THREE.SphereGeometry(radius * (v.note ? 0.02 : 0.011), 10, 10), glow('#f3e6c4', 1.4), 0, 0, 0, group)
    pin.position.copy(latLonToVec(v.lat, v.lon, radius * 1.008))
  }
  // a ping: a ring that opens on the surface and fades
  const ringShape = new THREE.RingGeometry(radius * 0.034, radius * 0.046, 40)
  const rings = []
  function ping(v) {
    const ring = new THREE.Mesh(ringShape, new THREE.MeshBasicMaterial({ color: '#bfe8ff', transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }))
    ring.position.copy(latLonToVec(v.lat, v.lon, radius * 1.022))
    ring.lookAt(ring.position.clone().multiplyScalar(2))
    // lookAt works in world space, so set it before joining the turning globe
    group.add(ring)
    rings.push({ ring, age: 0 })
  }
  function update(dt) {
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]
      r.age += dt
      const k = r.age / 1.5
      r.ring.scale.setScalar(1 + k * 3.2)
      r.ring.material.opacity = Math.max(0, 1 - k)
      if (k >= 1) {
        group.remove(r.ring)
        r.ring.material.dispose()
        rings.splice(i, 1)
      }
    }
  }

  // Map data is large, so a coarse map arrives when the browser is idle,
  // and the detailed one only when someone opens the globe.
  const apply = (m) => {
    countries = feature(m.default, m.default.objects.countries).features
    paint()
  }
  let detailed = null
  const detail = () => (detailed ??= import('world-atlas/countries-50m.json').then(apply))
  const idle = window.requestIdleCallback ?? ((f) => setTimeout(f, 600))
  idle(() => import('world-atlas/countries-110m.json').then((m) => !detailed && apply(m)))

  return {
    group,
    ball,
    detail,
    ping,
    update,
    countryAt(uv) {
      const point = [uv.x * 360 - 180, uv.y * 180 - 90]
      const small = travel.visited.find((v) => v.dot && Math.hypot((v.lon - point[0]) * Math.cos((v.lat * Math.PI) / 180), v.lat - point[1]) < 1.6)
      if (small) return small.key
      return countries.find((c) => geoContains(c, point))?.properties.name ?? null
    },
    select(name) {
      selected = name
      paint()
    },
  }
}
