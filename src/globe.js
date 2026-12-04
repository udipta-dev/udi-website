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
  const visited = new Set(travel.visited.map((v) => v.name))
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
    new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.46, roughness: 0.38, metalness: 0.15 }),
    0, 0, 0, group,
  )
  for (const v of travel.visited) {
    const pin = mesh(new THREE.SphereGeometry(radius * 0.022, 10, 10), glow('#f3e6c4', 1.5), 0, 0, 0, group)
    pin.position.copy(latLonToVec(v.lat, v.lon, radius * 1.015))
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
    countryAt(uv) {
      const point = [uv.x * 360 - 180, uv.y * 180 - 90]
      return countries.find((c) => geoContains(c, point))?.properties.name ?? null
    },
    select(name) {
      selected = name
      paint()
    },
  }
}
