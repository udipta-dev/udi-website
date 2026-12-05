// A distant city hum, made in the browser, and a short recording for each thing you can touch.
// No rain and no music: the owner prefers the hum on its own.
// The recordings are one small file cut by scripts/sfx.mjs; if it is not there, simple tones stand in.
import sheet from './sfx.json'

const STORE = 'sound' // 'off' once somebody has switched it off
const FILE = `/sfx/room.mp3?v=${sheet.v}`
const FULL = 0.5
// how loud each recording plays, so the loud ones and the soft ones sit together
const MIX = {
  enter: 0.35, hover: 0.12, open: 0.22, close: 0.09, click: 0.35, switch: 0.8, power: 0.9, draw: 0.14,
  screen: 0.25, gauge: 0.11, cards: 0.9, shuffle: 0.6, clap: 0.8, ticker: 0.25, lock: 0.8, spark: 0.25, film: 0.22,
  globe: 0.28, shutter: 0.7, print: 0.6, mic: 0.45, clock: 0.6, hello: 0.35, paper: 0.7, page: 0.22, key: 0.8, chair: 0.6,
  fireworks: 0.8, jet: 0.18, secret: 0.4, pop: 0.14, right: 0.3, wrong: 0.09,
  begin: 0.45, place: 0.35, perfect: 0.6, slice: 0.3, miss: 0.3, milestone: 0.55, record: 0.55, saved: 0.9,
}
// the tone that stands in when there is no recording
const STAND_IN = { film: 'mind', cards: 'days', shuffle: 'days', print: 'days', begin: 'open', screen: 'open' }

let ctx
let master
let bytes // the file, fetched ahead of the first click
let bank // the file, decoded
let failed = false
let waiting // a sound asked for while the file was still arriving
let away = false // on the plain page
let lastHover = 0
let muted = false
try {
  muted = localStorage.getItem(STORE) === 'off'
} catch {}
const listeners = new Set()

export const isOn = () => Boolean(ctx) && !muted
export function onSound(fn) {
  listeners.add(fn)
  fn(isOn())
  return () => listeners.delete(fn)
}
const tell = () => listeners.forEach((fn) => fn(isOn()))

function level(over = 0.05) {
  if (!ctx) return
  const now = ctx.currentTime
  master.gain.cancelScheduledValues(now)
  master.gain.setValueAtTime(master.gain.value, now)
  master.gain.linearRampToValueAtTime(muted || away ? 0 : FULL, now + over)
}

// soft low noise, looped: the city far below the window
function cityHum() {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let last = 0
  for (let i = 0; i < data.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
    data[i] = last * 3.2
  }
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.loop = true
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 420
  filter.Q.value = 0.5
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, ctx.currentTime)
  gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 2.5)
  source.connect(filter).connect(gain).connect(master)
  source.start()
}

export function fetchSounds() {
  if (muted) return
  bytes ??= fetch(FILE).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`sounds: ${r.status}`))))
  bytes.catch(() => {})
  return bytes
}

async function load() {
  try {
    bytes ??= fetch(FILE).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`sounds: ${r.status}`))))
    const data = await bytes
    bank = await ctx.decodeAudioData(data.slice(0))
  } catch {
    failed = true
  }
  // the click that switched sound on should still be heard, if the file was quick
  if (waiting && performance.now() - waiting.asked < 900) play(...waiting.sound)
  waiting = null
}

// Must be called from a click or a key, which browsers require before any audio.
export function startSound() {
  if (ctx || muted) return
  const Audio = window.AudioContext || window.webkitAudioContext
  if (!Audio) return
  ctx = new Audio()
  master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  level()
  cityHum()
  load()
  document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : ctx.resume()))
  // after the click is over, so a sound button under that click still reads as it looked
  setTimeout(tell)
}

export function setSound(on) {
  muted = !on
  try {
    if (on) localStorage.removeItem(STORE)
    else localStorage.setItem(STORE, 'off')
  } catch {}
  if (on) {
    startSound()
    ctx?.resume()
  }
  level(0.3)
  tell()
}

export function setAway(on) {
  away = on
  level(0.4)
}

// Somebody who arrives by a link, past the welcome screen, gets sound with their first click or key,
// unless they have switched it off before.
export function soundOnFirstTouch(ready) {
  const wake = (e) => {
    if (muted || away || !ready()) return
    if (e.type === 'keydown' && (e.key === 'Escape' || e.key === 'Tab' || e.metaKey || e.ctrlKey || e.altKey)) return
    if (e.target.closest?.('a[href="#plain"]')) return
    if (!ctx) startSound()
    else if (ctx.state !== 'running' && !document.hidden) ctx.resume()
  }
  for (const type of ['click', 'keydown']) addEventListener(type, wake, true)
}

function tone(from, to, length, gain, type = 'sine', delay = 0) {
  const osc = ctx.createOscillator()
  const amp = ctx.createGain()
  const at = ctx.currentTime + delay
  osc.type = type
  osc.frequency.setValueAtTime(from, at)
  osc.frequency.exponentialRampToValueAtTime(to, at + length)
  amp.gain.setValueAtTime(gain, at)
  amp.gain.exponentialRampToValueAtTime(0.001, at + length)
  osc.connect(amp).connect(master)
  osc.start(at)
  osc.stop(at + length)
}

function synth(name, step, wait) {
  const t = (from, to, length, gain, type, delay = 0) => tone(from, to, length, gain, type, wait + delay)
  if (name === 'hover') t(1500, 1900, 0.06, 0.025)
  if (name === 'open') {
    t(330, 660, 0.22, 0.09, 'triangle')
    t(660, 990, 0.3, 0.05, 'sine', 0.07)
  }
  if (name === 'close') t(520, 260, 0.18, 0.07, 'triangle')
  if (name === 'place') t(210, 110, 0.13, 0.12, 'triangle')
  if (name === 'perfect') {
    // each clean drop in a row rings a note higher
    const base = 520 * 2 ** ((step / 12) * 2)
    t(base, base * 1.01, 0.24, 0.09)
    t(base * 1.5, base * 1.51, 0.3, 0.045, 'sine', 0.05)
    t(180, 100, 0.12, 0.1, 'triangle')
  }
  if (name === 'miss') {
    t(320, 60, 0.6, 0.13, 'sawtooth')
    t(160, 40, 0.7, 0.12, 'triangle', 0.08)
  }
  if (name === 'mind') for (let i = 0; i < 14; i++) t(190, 90, 0.025, 0.1, 'square', i * 0.07)
  if (name === 'clap') {
    t(2100, 180, 0.07, 0.16, 'square')
    t(900, 90, 0.09, 0.14, 'sawtooth')
  }
  if (name === 'days') for (let i = 0; i < 5; i++) t(2400, 500, 0.035, 0.05, 'sawtooth', i * 0.055)
  if (name === 'draw') for (let i = 0; i < 6; i++) t(720 + i * 130, 740 + i * 130, 0.09, 0.035, 'sine', i * 0.19)
}

function sample(name, wait, rate = 1, loud = 1) {
  const clip = sheet.clips[name]
  if (!clip) return
  const source = ctx.createBufferSource()
  source.buffer = bank
  source.playbackRate.value = rate
  const amp = ctx.createGain()
  amp.gain.value = (MIX[name] ?? 0.3) * loud
  source.connect(amp).connect(master)
  source.start(ctx.currentTime + wait, clip[0], clip[1])
}

// step: how many clean drops in a row. wait: seconds from now.
export function play(name, step = 0, wait = 0) {
  if (!ctx || muted || away) return
  if (name === 'hover') {
    const now = performance.now()
    if (now - lastHover < 70) return
    lastHover = now
  }
  if (failed) return synth(STAND_IN[name] ?? name, step, wait)
  if (!bank) {
    if (name !== 'hover') waiting = { sound: [name, step, wait], asked: performance.now() }
    return
  }
  if (name === 'perfect') {
    sample('place', wait, 1, 0.6)
    return sample(name, wait, 2 ** (step / 12))
  }
  // no two ticks quite alike
  sample(name, wait, name === 'hover' || name === 'pop' ? 0.94 + Math.random() * 0.12 : 1)
}
