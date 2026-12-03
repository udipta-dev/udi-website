// Turns the bake output into what the web downloads: compressed geometry, WebP textures,
// and half-size textures for phones. Run after every bake: npm run optimize
import sharp from 'sharp'
import { mkdirSync, copyFileSync, statSync, readdirSync } from 'node:fs'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { weld, reorder, quantize } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'

const src = 'public/room'
const out = `${src}/web`
mkdirSync(`${out}/m`, { recursive: true })

const images = ['atlas_desk', 'atlas_shell', 'atlas_props', 'atlas_plant', 'atlas_far', 'sky', 'screen_main', 'screen_side']
for (const name of images) {
  const input = `${src}/${name}.jpg`
  const { width } = await sharp(input).metadata()
  const quality = name === 'sky' ? 80 : 84
  await sharp(input).webp({ quality, effort: 6 }).toFile(`${out}/${name}.webp`)
  await sharp(input).resize(Math.round(width / 2)).webp({ quality: quality - 2, effort: 6 }).toFile(`${out}/m/${name}.webp`)
}

await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const doc = await io.read(`${src}/room.glb`)
// Only texture coordinates are quantised: touching positions would move the pivots the site animates.
// No de-duplication: the atlas materials look identical and would be merged into one.
await doc.transform(weld(), reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^TEXCOORD/, quantizeTexcoord: 14 }))
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
await io.write(`${out}/room.glb`, doc)
copyFileSync(`${src}/layout.json`, `${out}/layout.json`)

// icons and portrait-derived marks
await sharp('public/me.jpg').extract({ left: 190, top: 40, width: 420, height: 420 }).resize(64).png().toFile('public/favicon.png')
await sharp('public/me.jpg').extract({ left: 190, top: 40, width: 420, height: 420 }).resize(180).png().toFile('public/apple-touch-icon.png')

const kb = (f) => Math.round(statSync(f).size / 1024)
const total = (dir, list) => list.reduce((s, f) => s + kb(`${dir}/${f}`), 0)
const before = total(src, [...images.map((n) => `${n}.jpg`), 'room.glb'])
const desktop = total(out, [...images.map((n) => `${n}.webp`), 'room.glb'])
const phone = total(out, [...images.map((n) => `m/${n}.webp`), 'room.glb'])
console.log(`room files: ${before} KB baked -> ${desktop} KB on desktop, ${phone} KB on phones (glb ${kb(`${src}/room.glb`)} -> ${kb(`${out}/room.glb`)} KB)`)
// the optimised model must still carry every material and mesh by name
const check = await io.read(`${out}/room.glb`)
const names = (d, list) => d.getRoot()[list]().map((x) => x.getName()).sort().join()
const original = await io.read(`${src}/room.glb`)
for (const list of ['listMaterials', 'listNodes']) if (names(check, list) !== names(original, list)) throw new Error(`optimising changed ${list}`)
console.log('materials and nodes unchanged:', check.getRoot().listMaterials().length, check.getRoot().listNodes().length)
