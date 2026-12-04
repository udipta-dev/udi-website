// A soft bloom on the lamps, screens and city lights. Skipped on small or touch devices.
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

export function createEffects(renderer, scene, camera) {
  const worthIt = matchMedia('(pointer: fine)').matches && innerWidth >= 900
  if (!worthIt) return { render: () => renderer.render(scene, camera), resize: () => {} }
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
  const composer = new EffectComposer(renderer, target)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.21, 0.42, 0.86)
  composer.addPass(bloom)
  composer.addPass(new OutputPass())
  const resize = () => {
    composer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    composer.setSize(innerWidth, innerHeight)
  }
  resize()
  return { render: () => composer.render(), resize }
}
