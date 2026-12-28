import { hiss, noiseBuffer, place, tone, type Desk } from './sound.ts'

interface Note {
  freq: number
  when?: number
  gain?: number
  pan?: number
  room?: number
  out?: AudioNode
}

/** Frequency of a note counted in semitones from A4 (440 Hz). */
export const semitone = (steps: number) => 440 * 2 ** (steps / 12)

/** A note of a scale, where degree 0 is the root and each full turn of the scale is an octave. */
export function degree(root: number, scale: readonly number[], step: number) {
  const octave = Math.floor(step / scale.length)
  return semitone(root + scale[step - octave * scale.length] + octave * 12)
}

/** The five-note scales most Nepali folk tunes sit in. */
export const major5 = [0, 2, 4, 7, 9] as const
export const minor5 = [0, 3, 5, 7, 10] as const

const strings = new Map<string, AudioBuffer>()

/** A plucked string: a burst of noise passed round a loop that smooths it a little each time. */
export function pluck(desk: Desk, { freq, when = 0, gain = 0.3, ...rest }: Note, ring = 0.996, bright = 0.5) {
  const { ctx } = desk
  const period = Math.max(2, Math.round(ctx.sampleRate / freq))
  const key = `${period} ${ring} ${bright}`
  let buffer = strings.get(key)
  if (!buffer) {
    const length = Math.floor(ctx.sampleRate * 2.4)
    buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let low = 0
    let peak = 0
    for (let i = 0; i < period; i++) {
      low += (Math.random() * 2 - 1 - low) * bright
      data[i] = low
      peak = Math.max(peak, Math.abs(low))
    }
    for (let i = 0; i < period; i++) data[i] /= peak
    for (let i = period; i < length; i++) data[i] = (data[i - period] + data[Math.max(0, i - period - 1)]) * 0.5 * ring
    const fade = Math.floor(ctx.sampleRate * 0.3)
    for (let i = 0; i < fade; i++) data[length - 1 - i] *= i / fade
    strings.set(key, buffer)
  }
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.playbackRate.value = (freq * (period + 0.5)) / ctx.sampleRate
  const level = ctx.createGain()
  level.gain.value = gain
  source.connect(level)
  place(desk, level, rest)
  source.start(Math.max(when, ctx.currentTime))
}

/** A bamboo flute: a soft tone, some breath, and vibrato that arrives late. */
export function flute(desk: Desk, { freq, when = 0, gain = 0.1, ...rest }: Note, length = 1.2) {
  const { ctx } = desk
  const at = Math.max(when, ctx.currentTime)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0, at)
  env.gain.linearRampToValueAtTime(gain, at + 0.09)
  env.gain.setTargetAtTime(gain * 0.75, at + 0.12, 0.3)
  env.gain.setTargetAtTime(0, at + length, 0.12)
  const end = at + length + 0.8

  const vibrato = ctx.createOscillator()
  vibrato.frequency.value = 5.1
  const depth = ctx.createGain()
  depth.gain.setValueAtTime(0, at)
  depth.gain.linearRampToValueAtTime(freq * 0.007, at + Math.min(0.8, length))
  vibrato.connect(depth)

  for (const [ratio, level] of [
    [1, 1],
    [2, 0.22],
    [3, 0.07],
  ]) {
    const osc = ctx.createOscillator()
    osc.frequency.setValueAtTime(freq * ratio * 0.985, at)
    osc.frequency.setTargetAtTime(freq * ratio, at, 0.03)
    depth.connect(osc.frequency)
    const part = ctx.createGain()
    part.gain.value = level
    osc.connect(part).connect(env)
    osc.start(at)
    osc.stop(end)
  }

  const breath = ctx.createBufferSource()
  breath.buffer = noiseBuffer(ctx, 'white')
  breath.loop = true
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = freq * 2
  band.Q.value = 1.4
  const air = ctx.createGain()
  air.gain.value = 0.16
  breath.connect(band).connect(air).connect(env)

  place(desk, env, rest)
  vibrato.start(at)
  vibrato.stop(end)
  breath.start(at, Math.random() * 3)
  breath.stop(end)
}

/** A struck bell. The ratios are what separate metal from a string. */
export function bell(desk: Desk, { freq, gain = 0.12, ...rest }: Note, ring = 2.4, ratios = [1, 2.76, 5.4, 8.9]) {
  ratios.forEach((ratio, i) => {
    // Overtones too high to hear are left out.
    if (freq * ratio < 17000) tone(desk, { ...rest, freq: freq * ratio, gain: gain / (1 + i * 1.6), attack: 0.002, decay: ring / (1 + i * 0.9) })
  })
}

/** The madal, a two-headed hand drum: a deep side, a high side and a slap. */
export function madal(desk: Desk, stroke: 'low' | 'high' | 'slap', note: Omit<Note, 'freq'> = {}) {
  const { gain = 0.3, ...rest } = note
  if (stroke === 'low') {
    tone(desk, { ...rest, freq: 128, to: 74, gain, attack: 0.003, decay: 0.34 })
    tone(desk, { ...rest, freq: 255, to: 180, gain: gain * 0.22, decay: 0.1 })
    hiss(desk, { ...rest, freq: 420, q: 0.6, gain: gain * 0.3, decay: 0.03 })
  } else if (stroke === 'high') {
    tone(desk, { ...rest, freq: 402, to: 384, gain: gain * 0.55, attack: 0.002, decay: 0.16 })
    tone(desk, { ...rest, freq: 811, gain: gain * 0.16, decay: 0.07 })
    hiss(desk, { ...rest, freq: 1900, gain: gain * 0.22, decay: 0.022 })
  } else {
    hiss(desk, { ...rest, freq: 1500, q: 0.7, gain: gain * 0.6, decay: 0.05 })
    tone(desk, { ...rest, freq: 520, to: 330, gain: gain * 0.2, decay: 0.05 })
  }
}

/** A slow chord that swells and fades. */
export function pad(desk: Desk, freqs: number[], note: Omit<Note, 'freq'> & { length?: number; dark?: number } = {}) {
  const { ctx } = desk
  const { gain = 0.05, length = 8, dark = 700, when = 0, ...rest } = note
  const at = Math.max(when, ctx.currentTime)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0, at)
  env.gain.linearRampToValueAtTime(gain, at + length * 0.4)
  env.gain.linearRampToValueAtTime(0, at + length)
  const soft = ctx.createBiquadFilter()
  soft.type = 'lowpass'
  soft.frequency.setValueAtTime(dark * 0.6, at)
  soft.frequency.linearRampToValueAtTime(dark, at + length * 0.5)
  soft.frequency.linearRampToValueAtTime(dark * 0.5, at + length)
  soft.connect(env)
  for (const freq of freqs) {
    for (const detune of [-5, 6]) {
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.value = freq
      osc.detune.value = detune
      osc.connect(soft)
      osc.start(at)
      osc.stop(at + length + 0.05)
    }
  }
  place(desk, env, rest)
}

/** A round note with a soft start, like a felt mallet on wood in a big quiet room. */
export function mellow(desk: Desk, { freq, gain = 0.12, ...rest }: Note, ring = 1.6) {
  tone(desk, { ...rest, freq, gain, attack: 0.03, decay: ring })
  tone(desk, { ...rest, freq: freq * 2.003, gain: gain * 0.1, attack: 0.024, decay: ring * 0.4 })
}

/** The small sound behind buttons: a fingertip on wood. */
export function tick(desk: Desk, bright = 1) {
  tone(desk, { freq: 440 * bright, to: 310 * bright, gain: 0.07, attack: 0.004, decay: 0.07 })
  hiss(desk, { colour: 'pink', filter: 'lowpass', freq: 1100 * bright, gain: 0.05, attack: 0.002, decay: 0.03 })
}
