import * as THREE from 'three'

export const SANS = '"Space Grotesk", system-ui, sans-serif'
export const MONO = '"JetBrains Mono", ui-monospace, monospace'

export function canvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  draw?.(ctx, w, h)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  tex.userData = { canvas, ctx }
  return tex
}

// Deterministic random so the city and textures look the same on every visit.
export function rng(seed = 1) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function mesh(geometry, material, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geometry, material)
  m.position.set(x, y, z)
  parent?.add(m)
  return m
}

export const std = (color, roughness = 0.7, metalness = 0, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra })

export const glow = (color, intensity = 1) => {
  const m = new THREE.MeshBasicMaterial({ color, toneMapped: false })
  m.color.multiplyScalar(intensity)
  return m
}
