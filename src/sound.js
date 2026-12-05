// A distant city hum and little object sounds, synthesised in the browser so there is nothing to download.
// No rain and no music: the owner prefers the hum on its own.
let ctx
let master
let muted = false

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
  const level = ctx.createGain()
  level.gain.value = 0.2
  source.connect(filter).connect(level).connect(master)
  source.start()
}

// Must be called from a click, which browsers require before any audio.
export function startSound() {
  if (ctx) return
  const Audio = window.AudioContext || window.webkitAudioContext
  if (!Audio) return
  ctx = new Audio()
  master = ctx.createGain()
  master.gain.setValueAtTime(0, ctx.currentTime)
  master.gain.linearRampToValueAtTime(muted ? 0 : 0.5, ctx.currentTime + 2.5)
  master.connect(ctx.destination)
  cityHum()
  document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : ctx.resume()))
}

function tone(from, to, length, gain, type = 'sine', delay = 0) {
  const osc = ctx.createOscillator()
  const level = ctx.createGain()
  const at = ctx.currentTime + delay
  osc.type = type
  osc.frequency.setValueAtTime(from, at)
  osc.frequency.exponentialRampToValueAtTime(to, at + length)
  level.gain.setValueAtTime(gain, at)
  level.gain.exponentialRampToValueAtTime(0.001, at + length)
  osc.connect(level).connect(master)
  osc.start(at)
  osc.stop(at + length)
}

export function play(name, step = 0) {
  if (!ctx || muted) return
  if (name === 'hover') tone(1500, 1900, 0.06, 0.025)
  if (name === 'open') {
    tone(330, 660, 0.22, 0.09, 'triangle')
    tone(660, 990, 0.3, 0.05, 'sine', 0.07)
  }
  if (name === 'close') tone(520, 260, 0.18, 0.07, 'triangle')
  if (name === 'place') tone(210, 110, 0.13, 0.12, 'triangle')
  if (name === 'perfect') {
    // each clean drop in a row rings a note higher
    const base = 520 * 2 ** (step / 12 * 2)
    tone(base, base * 1.01, 0.24, 0.09, 'sine')
    tone(base * 1.5, base * 1.51, 0.3, 0.045, 'sine', 0.05)
    tone(180, 100, 0.12, 0.1, 'triangle')
  }
  if (name === 'miss') {
    tone(320, 60, 0.6, 0.13, 'sawtooth')
    tone(160, 40, 0.7, 0.12, 'triangle', 0.08)
  }
  if (name === 'mind') for (let i = 0; i < 14; i++) tone(190, 90, 0.025, 0.1, 'square', i * 0.07)
  if (name === 'clap') {
    tone(2100, 180, 0.07, 0.16, 'square', 0.35)
    tone(900, 90, 0.09, 0.14, 'sawtooth', 0.35)
  }
  if (name === 'days') for (let i = 0; i < 5; i++) tone(2400, 500, 0.035, 0.05, 'sawtooth', i * 0.055)
  if (name === 'draw') for (let i = 0; i < 6; i++) tone(720 + i * 130, 740 + i * 130, 0.09, 0.035, 'sine', i * 0.19)
}

export function toggleSound() {
  muted = !muted
  if (ctx) master.gain.linearRampToValueAtTime(muted ? 0 : 0.5, ctx.currentTime + 0.3)
  return !muted
}
