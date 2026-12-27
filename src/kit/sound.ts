import { recall, remember } from './memory.ts'

/**
 * Every sound is made in the browser, so there are no audio files to download.
 * Browsers only allow sound after a touch, click or key press, so the desk opens on the first one.
 */
export interface Desk {
  ctx: AudioContext
  /** Short sounds. */
  fx: GainNode
  /** Music and ambience. */
  bed: GainNode
  /** Anything sent here comes back as reverb. */
  room: GainNode
}

const settings = {
  /** Keep playing when the tab is in the background. */
  background: false,
  /** Length of the reverb, in seconds. */
  tail: 2.2,
  /** Reverb tone, from 0 (dark) to 1 (bright). */
  brightness: 0.4,
  /** 'playback' ignores the silent switch on iPhones. Only for pages that are about sound. */
  session: 'ambient' as 'ambient' | 'playback',
}

let desk: Desk | null = null
let master: GainNode | null = null
let off = recall('sound-off', false)
const watchers = new Set<() => void>()
const waiting = new Set<(desk: Desk) => void>()

export function setUpSound(changes: Partial<typeof settings>) {
  Object.assign(settings, changes)
}

function impulse(ctx: AudioContext) {
  const length = Math.floor(ctx.sampleRate * settings.tail)
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    let low = 0
    for (let i = 0; i < length; i++) {
      const t = i / length
      // Walls soak up treble first, so the tail gets darker as it fades.
      low += (Math.random() * 2 - 1 - low) * (0.04 + settings.brightness * (1 - t) ** 2)
      data[i] = low * Math.exp(-6 * t) * Math.min(1, i / 300)
    }
  }
  return buffer
}

function open(): Desk {
  const ctx = new AudioContext()
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -9
  limiter.knee.value = 8
  limiter.ratio.value = 14
  limiter.attack.value = 0.002
  limiter.release.value = 0.22

  master = ctx.createGain()
  master.connect(limiter).connect(ctx.destination)

  const fx = ctx.createGain()
  const bed = ctx.createGain()
  const room = ctx.createGain()
  const reverb = ctx.createConvolver()
  reverb.buffer = impulse(ctx)
  fx.connect(master)
  bed.connect(master)
  room.connect(reverb).connect(master)
  return { ctx, fx, bed, room }
}

function start() {
  if (off || typeof AudioContext === 'undefined') return
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return
  if (!desk) {
    const { audioSession } = navigator as { audioSession?: { type: string } }
    if (audioSession) audioSession.type = settings.session
    desk = open()
    for (const begin of waiting) begin(desk)
    waiting.clear()
  }
  if (desk.ctx.state !== 'running' && (settings.background || !document.hidden)) void desk.ctx.resume()
}

for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) {
  window.addEventListener(type, start, { capture: true, passive: true })
}

document.addEventListener('visibilitychange', () => {
  if (!desk || settings.background) return
  if (document.hidden) void desk.ctx.suspend()
  else if (!off) void desk.ctx.resume()
})

export const isSoundOff = () => off

export function setSoundOff(next: boolean) {
  off = next
  remember('sound-off', next)
  if (!next) start()
  if (desk && master) {
    const { ctx } = desk
    master.gain.cancelScheduledValues(ctx.currentTime)
    master.gain.setTargetAtTime(next ? 0 : 1, ctx.currentTime, 0.05)
    // Once silent, stop the audio thread as well, so a muted page costs nothing.
    if (next) setTimeout(() => off && void ctx.suspend(), 400)
  }
  for (const tell of watchers) tell()
}

export function watchSound(tell: () => void) {
  watchers.add(tell)
  return () => {
    watchers.delete(tell)
  }
}

/** Runs `make` if sound is on. Safe to call at any time. */
export function play(make: (desk: Desk) => void) {
  if (desk && !off && (settings.background || !document.hidden)) make(desk)
}

/** Starts music or ambience as soon as sound is allowed. `begin` may return a way to stop it. */
export function whenSoundStarts(begin: (desk: Desk) => (() => void) | void): () => void {
  let stop: (() => void) | void
  const run = (ready: Desk) => {
    stop = begin(ready)
  }
  if (desk) run(desk)
  else waiting.add(run)
  return () => {
    waiting.delete(run)
    stop?.()
  }
}

export type NoiseColour = 'white' | 'pink' | 'brown'
const noises = new Map<NoiseColour, AudioBuffer>()

/** Four seconds of noise that loops without a click. */
export function noiseBuffer(ctx: BaseAudioContext, colour: NoiseColour): AudioBuffer {
  const known = noises.get(colour)
  if (known) return known
  const length = Math.floor(ctx.sampleRate * 4)
  const overlap = Math.floor(ctx.sampleRate * 0.25)
  const raw = new Float32Array(length + overlap)
  let a = 0
  let b = 0
  let c = 0
  for (let i = 0; i < raw.length; i++) {
    const white = Math.random() * 2 - 1
    if (colour === 'white') raw[i] = white * 0.5
    else if (colour === 'pink') {
      a = 0.99765 * a + white * 0.099046
      b = 0.963 * b + white * 0.2965164
      c = 0.57 * c + white * 1.0526913
      raw[i] = (a + b + c + white * 0.1848) * 0.12
    } else {
      a = (a + 0.02 * white) / 1.02
      raw[i] = a * 2.6
    }
  }
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  data.set(raw.subarray(0, length))
  for (let i = 0; i < overlap; i++) {
    const t = i / overlap
    data[i] = raw[i] * Math.sqrt(t) + raw[length + i] * Math.sqrt(1 - t)
  }
  noises.set(colour, buffer)
  return buffer
}

export function loopNoise({ ctx }: Desk, colour: NoiseColour): AudioBufferSourceNode {
  const source = ctx.createBufferSource()
  source.buffer = noiseBuffer(ctx, colour)
  source.loop = true
  source.start(0, Math.random() * 4)
  return source
}

interface Placement {
  /** When to play, in the audio clock's seconds. Defaults to now. */
  when?: number
  gain?: number
  /** -1 is left, 1 is right. */
  pan?: number
  /** How much goes to the reverb, from 0 to 1. */
  room?: number
  /** Where to send it. Defaults to the short sounds. */
  out?: AudioNode
}

/** Connects a voice to the desk, with its place in the stereo field and its share of reverb. */
export function place(desk: Desk, voice: AudioNode, { pan = 0, room = 0, out = desk.fx }: Placement) {
  let last = voice
  if (pan) {
    const panner = desk.ctx.createStereoPanner()
    panner.pan.value = Math.max(-1, Math.min(1, pan))
    last = last.connect(panner)
  }
  last.connect(out)
  if (room) {
    const send = desk.ctx.createGain()
    send.gain.value = room
    last.connect(send).connect(desk.room)
  }
}

export interface Tone extends Placement {
  freq: number
  /** Slides to this frequency by the end. */
  to?: number
  type?: OscillatorType
  attack?: number
  decay?: number
}

export function tone(desk: Desk, options: Tone) {
  const { ctx } = desk
  const { freq, to, type = 'sine', attack = 0.004, decay = 0.25, gain = 0.2 } = options
  const when = Math.max(options.when ?? 0, ctx.currentTime)
  const end = when + attack + decay
  const osc = ctx.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(freq, when)
  if (to) osc.frequency.exponentialRampToValueAtTime(to, end)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0, when)
  env.gain.linearRampToValueAtTime(gain, when + attack)
  env.gain.exponentialRampToValueAtTime(0.0001, end)
  osc.connect(env)
  place(desk, env, options)
  osc.start(when)
  osc.stop(end + 0.02)
}

export interface Hiss extends Placement {
  colour?: NoiseColour
  filter?: BiquadFilterType
  freq?: number
  to?: number
  q?: number
  attack?: number
  decay?: number
}

/** A shaped burst of noise: breaths, brushes, splashes, impacts. */
export function hiss(desk: Desk, options: Hiss) {
  const { ctx } = desk
  const { colour = 'white', filter = 'bandpass', freq = 1200, to, q = 0.8, attack = 0.003, decay = 0.15, gain = 0.2 } = options
  const when = Math.max(options.when ?? 0, ctx.currentTime)
  const end = when + attack + decay
  const source = ctx.createBufferSource()
  source.buffer = noiseBuffer(ctx, colour)
  source.loop = true
  const shape = ctx.createBiquadFilter()
  shape.type = filter
  shape.Q.value = q
  shape.frequency.setValueAtTime(freq, when)
  if (to) shape.frequency.exponentialRampToValueAtTime(to, end)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0, when)
  env.gain.linearRampToValueAtTime(gain, when + attack)
  env.gain.exponentialRampToValueAtTime(0.0001, end)
  source.connect(shape).connect(env)
  place(desk, env, options)
  source.start(when, Math.random() * 3.5)
  source.stop(end + 0.02)
}

/**
 * Calls `step` slightly ahead of each beat, so music keeps time even when the page is busy.
 * After a pause it picks up from now instead of rushing to catch up.
 */
export function everyBeat(
  { ctx }: Desk,
  seconds: () => number,
  step: (when: number, count: number) => void,
  ahead = 0.3,
): () => void {
  let next = ctx.currentTime + 0.15
  let count = 0
  const timer = setInterval(() => {
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05
    while (next < ctx.currentTime + ahead) {
      step(next, count++)
      next += seconds()
    }
  }, 70)
  return () => clearInterval(timer)
}
