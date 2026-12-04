// Turns the originals into web copies: two WebP sizes with all metadata (including GPS) left behind,
// and an index the site reads. Run: node scripts/photos.mjs <folder with the originals>
import sharp from 'sharp'
import { mkdirSync, writeFileSync, existsSync, statSync } from 'node:fs'

const from = process.argv[2]
if (!from) throw new Error('say where the originals are')

// file name in the folder, caption. The order here is the order on the wall.
const LIST = [
  ['bromo.jpg', 'Mount Bromo, Indonesia'],
  ['namibia.jpg', 'Namibia'],
  ['nepal.jpg', 'Nepal'],
  ['bagan.jpg', 'Bagan, Myanmar'],
  ['angkor.jpg', 'Angkor, Cambodia'],
  ['wadi rum.jpg', 'Wadi Rum, Jordan'],
  ['norway.jpg', 'Norway'],
  ['lencois.jpeg', 'Lençóis, Brazil'],
  ['iran.jpeg', 'Iran'],
  ['machu pichu.jpg', 'Machu Picchu, Peru'],
  ['tokyo.jpg', 'Tokyo, Japan'],
  ['iceland.jpg', 'Iceland'],
  ['patagonia.jpg', 'Patagonia'],
  ['kotor.jpeg', 'Kotor, Montenegro'],
  ['shatili.jpg', 'Shatili, Georgia'],
  ['whitsunday.jpg', 'Whitsundays, Australia'],
  ['atacama.jpg', 'Atacama, Chile'],
  ['seoul.jpg', 'Seoul, South Korea'],
  ['ladakh.jpg', 'Ladakh, India'],
  ['la paz.jpg', 'La Paz, Bolivia'],
  ['rotorua.jpg', 'Rotorua, New Zealand'],
  ['el nido.jpg', 'El Nido, Philippines'],
  ['mexico.jpg', 'Mexico'],
  ['taiwan.jpg', 'Taipei, Taiwan'],
  ['cape town.jpg', 'Cape Town, South Africa'],
  ['tioman.jpg', 'Tioman, Malaysia'],
  ['croatia.jpeg', 'Croatia'],
  ['tayrona.jpg', 'Tayrona, Colombia'],
  ['hawaii.jpg', 'Hawaii'],
]
const VIDEO = { file: 'fiji.mp4', caption: 'Fiji', after: 7 }

const out = 'public/photos'
mkdirSync(`${out}/s`, { recursive: true })
const slug = (f) => f.replace(/\.\w+$/, '').replace(/\s+/g, '-')
const items = []
for (const [file, caption] of LIST) {
  const input = `${from}/${file}`
  if (!existsSync(input)) throw new Error(`missing ${input}`)
  const id = slug(file)
  // rotate() applies the camera's orientation before the metadata is dropped
  const large = await sharp(input).rotate().resize(2200, 2200, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80, effort: 5 }).toFile(`${out}/${id}.webp`)
  await sharp(input).rotate().resize(900, 900, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 74, effort: 5 }).toFile(`${out}/s/${id}.webp`)
  items.push({ id, caption, w: large.width, h: large.height })
}
if (existsSync(`${out}/fiji.mp4`)) items.splice(VIDEO.after, 0, { id: 'fiji', caption: VIDEO.caption, w: 1280, h: 720, video: true })
writeFileSync('src/photos.json', JSON.stringify(items, null, 1) + '\n')

let bytes = 0
for (const p of items) {
  const big = `${out}/${p.id}.webp`
  bytes += statSync(big).size + statSync(`${out}/s/${p.id}.webp`).size
  if (p.video) continue
  for (const f of [big, `${out}/s/${p.id}.webp`]) {
    const m = await sharp(f).metadata()
    if (m.exif || m.xmp || m.iptc) throw new Error(`metadata left in ${f}`)
  }
}
console.log(`${items.length} items, ${(bytes / 1e6).toFixed(1)} MB of web images, no metadata left`)
