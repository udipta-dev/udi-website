// Cuts the site's sounds out of the Sonniss #GameAudioGDC bundle on this machine and packs them into
// one small file. Run with: npm run sfx
// The licence allows them inside a site or a game but not handing out the recordings themselves, and this
// repo is public: so public/sfx/ is not committed. Without it the site falls back to synthesised sounds.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const LIB = process.env.SFX_LIB || new URL('../../Video_Channel/assets/sfx/sonniss-gdc-2026', import.meta.url).pathname
const RATE = 44100
const GAP = 0.2

// name: layers of [part of a file name, from (s), length (s), { db: level against the other layers, at: delay (s) }]
const CLIPS = {
  // the room
  enter: [['Button Arp Twinkle', 0, 1.1]],
  hover: [['Mode Select Wheel', 0.545, 0.09]],
  open: [['Accept Glassy Snap', 0, 0.3]],
  close: [['Sci-Fi Ping Down', 0, 0.5]],
  click: [['Double Click Neutral', 0, 0.17]],
  switch: [['USALightSwitch', 0, 0.2]],
  power: [['SBvr_Power Button', 0.04, 0.5]],
  draw: [['Readout Thin Long', 0, 1.3]],
  // one for each thing on the desk and the walls
  screen: [['Interface Plucks Happy', 0, 0.55]],
  gauge: [['Thermometer_Beep11', 0, 0.24], ['Thermometer_Beep11', 0, 0.24, { at: 0.17, db: -3 }]],
  cards: [['Dealing 3', 0.32, 1.15]],
  shuffle: [['Automatic Shuffler', 0.6, 1.9]],
  clap: [['Spear And Stick Impact', 0.04, 0.2]],
  ticker: [['Ting Coins', 0.09, 0.7]],
  lock: [['Tinkering Antique Lock', 3.17, 0.6]],
  spark: [['ArcDesign15', 0, 1.04]],
  film: [['Rotary Dial Number  9', 0.75, 1.6]],
  globe: [['Wind, Rush, Whoosh', 0.04, 1.0]],
  shutter: [['Latch Button Nearfield', 0, 0.13], ['USALightSwitch', 0, 0.12, { at: 0.11, db: -2 }]],
  print: [['Paper Movements, Typewriter', 1.6, 1.5]],
  mic: [['SinglePats04', 0.09, 0.2], ['SinglePats04', 0.09, 0.2, { at: 0.24, db: -2 }]],
  clock: [['Antique Clocks', 0.98, 0.2], ['Antique Clocks', 2.01, 0.2, { at: 0.34, db: -3 }], ['Antique Clocks', 3.02, 0.2, { at: 0.68 }]],
  hello: [['Kalimba 3 Up', 0, 0.55]],
  paper: [['Printing Paper Rattle', 0.04, 1.2]],
  page: [['Cards Dry Show Flip', 0, 0.17]],
  key: [['Space Key, Typewriter', 0.02, 0.35]],
  chair: [['Sitting Down, Creaky', 0.22, 0.85]],
  // outside the window, and the hidden things
  fireworks: [['Fireworks_powerful', 2.62, 4.4]],
  jet: [['Blast Off Clean', 3.2, 3.4]],
  secret: [['Magic Creation 23', 0.2, 1.8]],
  pop: [['Pop High Short', 0, 0.2]],
  right: [['Game Entry Happy', 0, 0.6]],
  wrong: [['Deny Muted', 0, 0.45]],
  // Ship the Stack
  begin: [['Tape Measure Pull', 1.35, 0.75]],
  place: [['Tower Deploy Hitech', 0.1, 0.65]],
  perfect: [['Kalimba 3 Up', 0, 0.5], ['Collect Scifi', 0, 0.31, { db: -8 }]],
  slice: [['Sharp Shards', 0.7, 0.9]],
  miss: [['Drop & Downer Fast 16', 0.09, 1.75], ['Data Error', 1.45, 0.8, { db: -9 }]],
  milestone: [['Power Up Bright', 0.06, 1.1]],
  record: [['Cofetti', 0.08, 1.2], ['Button Arp Twinkle', 0, 1.1, { at: 0.2, db: -6 }]],
  saved: [['Foley Coin Flip', 0, 0.9]],
}
// long ones fade away instead of stopping
const TAIL = { draw: 0.4, cards: 0.25, shuffle: 0.35, film: 0.2, paper: 0.25, print: 0.25, fireworks: 1.2, jet: 1.4, secret: 0.4, slice: 0.35, globe: 0.2 }
const HEAD = { jet: 0.9, globe: 0.05, shuffle: 0.08 }

// file names may carry commas, so take each path from the index up to ".wav"
const paths = readFileSync(`${LIB}/index.csv`, 'utf8').match(/wav\/.*?\.wav/gi)
function find(part) {
  const hit = paths.find((p) => p.includes(part))
  if (!hit) throw new Error(`no sound called "${part}" among ${paths.length} files`)
  return `${LIB}/${hit}`
}

function cut(part, from, length) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(from), '-t', String(length), '-i', find(part), '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 })
  if (!raw.length) throw new Error(`nothing at ${from}s in "${part}"`)
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length))
}

const peak = (a) => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0)

function build(name, layers) {
  const parts = layers.map(([part, from, length, o = {}]) => {
    const a = cut(part, from, length)
    const gain = 10 ** ((o.db || 0) / 20) / peak(a)
    const head = Math.round((HEAD[name] ?? 0.003) * RATE)
    const tail = Math.round(Math.min(TAIL[name] ?? 0.05, length * 0.4) * RATE)
    for (let i = 0; i < a.length; i++) a[i] *= gain * Math.min(1, i / head) * Math.min(1, (a.length - 1 - i) / tail)
    return { a, at: Math.round((o.at || 0) * RATE) }
  })
  const out = new Float32Array(Math.max(...parts.map((p) => p.at + p.a.length)))
  for (const { a, at } of parts) for (let i = 0; i < a.length; i++) out[at + i] += a[i]
  const level = 0.7 / peak(out)
  return out.map((v) => v * level)
}

const gap = Math.round(GAP * RATE)
const pieces = []
const where = {}
let at = gap
for (const [name, layers] of Object.entries(CLIPS)) {
  const a = build(name, layers)
  where[name] = [+(at / RATE).toFixed(4), +(a.length / RATE).toFixed(4)]
  pieces.push([at, a])
  at += a.length + gap
  const rms = Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length)
  console.log(name.padEnd(10), `${(a.length / RATE).toFixed(2)}s`.padStart(6), `rms ${(20 * Math.log10(rms)).toFixed(1)}dB`)
}
const sheet = new Float32Array(at)
for (const [start, a] of pieces) sheet.set(a, start)

mkdirSync('public/sfx', { recursive: true })
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-codec:a', 'libmp3lame', '-b:a', '112k', 'public/sfx/room.mp3'], { input: Buffer.from(sheet.buffer) })
const mp3 = readFileSync('public/sfx/room.mp3')
const v = createHash('sha1').update(mp3).digest('hex').slice(0, 8)
writeFileSync('src/sfx.json', JSON.stringify({ v, clips: where }) + '\n')
console.log(`${Object.keys(where).length} sounds, ${(at / RATE).toFixed(1)}s, ${(mp3.length / 1024).toFixed(0)} KB`)
