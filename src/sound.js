// Rain and little object sounds, synthesised in the browser so there is nothing to download.
let ctx
let master
let muted = false

function noise(seconds, colour) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let last = 0
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1
    last = (last + colour * white) / (1 + colour)
    data[i] = colour < 1 ? last * 3.2 : white
  }
  return buffer
}

function loop(buffer, type, frequency, gain, q = 0.5) {
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.loop = true
  const filter = ctx.createBiquadFilter()
  filter.type = type
  filter.frequency.value = frequency
  filter.Q.value = q
  const level = ctx.createGain()
  level.gain.value = gain
  source.connect(filter).connect(level).connect(master)
  source.start()
}

function patter() {
  if (!muted && ctx.state === 'running') {
    const source = ctx.createBufferSource()
    source.buffer = noise(0.03, 8)
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 1800 + Math.random() * 4200
    filter.Q.value = 7
    const level = ctx.createGain()
    level.gain.setValueAtTime(0.02 + Math.random() * 0.09, ctx.currentTime)
    level.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.03)
    source.connect(filter).connect(level).connect(master)
    source.start()
  }
  setTimeout(patter, 40 + Math.random() * 190)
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
  loop(noise(4, 0.02), 'lowpass', 420, 0.2) // distant city
  loop(noise(3, 8), 'highpass', 3200, 0.014) // rain on glass
  loop(noise(5, 0.2), 'bandpass', 1100, 0.07) // steady downpour
  patter()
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

export function play(name) {
  if (!ctx || muted) return
  if (name === 'hover') tone(1500, 1900, 0.06, 0.025)
  if (name === 'open') {
    tone(330, 660, 0.22, 0.09, 'triangle')
    tone(660, 990, 0.3, 0.05, 'sine', 0.07)
  }
  if (name === 'close') tone(520, 260, 0.18, 0.07, 'triangle')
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
