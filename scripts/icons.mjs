// The site icons, cut from the portrait and centred on the face.
import sharp from 'sharp'

// the head sits around (400, 285) in the 800 px portrait
const face = () => sharp('public/me.jpg').extract({ left: 170, top: 55, width: 460, height: 460 })
const SIZE = 192
const circle = Buffer.from(`<svg width="${SIZE}" height="${SIZE}"><circle cx="${SIZE / 2}" cy="${SIZE / 2}" r="${SIZE / 2}"/></svg>`)

const square = await face().resize(SIZE).png().toBuffer()
const round = await sharp(square).composite([{ input: circle, blend: 'dest-in' }]).png().toBuffer()
// a tab icon is tiny: 96 px and a small palette keep it light
await sharp(round).resize(96).png({ palette: true, quality: 90, effort: 10 }).toFile('public/favicon.png')
// phones round this one themselves and would paint a transparent corner black
await face().resize(180).png().toFile('public/apple-touch-icon.png')
