import { between, pick } from './maths.ts'
import { degree, semitone } from './instruments.ts'
import { everyBeat, noiseBuffer, place, type Desk } from './sound.ts'

/**
 * Slow, warm music in which nothing is ever struck. Every sound fades in and out like a breath:
 * chords that melt into each other, a low hum, a little air, and now and then a bamboo flute.
 */

interface Long {
  freq: number
  when?: number
  length?: number
  gain?: number
  pan?: number
  room?: number
  out?: AudioNode
}

const waves = new WeakMap<BaseAudioContext, PeriodicWave>()

/** A round tone, somewhere between a cello and a hum. */
function warm(ctx: BaseAudioContext) {
  let wave = waves.get(ctx)
  if (!wave) {
    const strength = [0, 1, 0.36, 0.17, 0.08, 0.045, 0.024, 0.012]
    wave = ctx.createPeriodicWave(new Float32Array(strength.length), new Float32Array(strength))
    waves.set(ctx, wave)
  }
  return wave
}

const curves = new Map<number, Float32Array>()
/** Up slowly, a rest at the top, and down slowly, without a corner anywhere. */
function swell(up: number) {
  let curve = curves.get(up)
  if (!curve) {
    const down = (1 - up) * 0.82
    curve = Float32Array.from({ length: 65 }, (_, i) => {
      const t = i / 64
      return 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, t / up, (1 - t) / down))
    })
    curves.set(up, curve)
  }
  return curve
}

/** A gain that opens and closes along that curve. `up` is the share of the time it takes to open. */
function lungs(ctx: BaseAudioContext, at: number, length: number, gain: number, up: number) {
  const env = ctx.createGain()
  env.gain.value = 0
  env.gain.setValueCurveAtTime(swell(up), at, length)
  const level = ctx.createGain()
  level.gain.value = gain
  env.connect(level)
  return { env, level }
}

/** One long note of a chord: two voices a hair apart, so it shimmers instead of standing still. */
export function breathe(desk: Desk, { freq, when = 0, length = 12, gain = 0.04, ...rest }: Long, up = 0.45) {
  const { ctx } = desk
  const at = Math.max(when, ctx.currentTime + 0.01)
  const { env, level } = lungs(ctx, at, length, gain, up)
  for (const side of [-1, 1]) {
    const detune = side * between(Math.random, 2, 5)
    const osc = ctx.createOscillator()
    osc.setPeriodicWave(warm(ctx))
    osc.frequency.value = freq
    osc.detune.setValueAtTime(detune, at)
    osc.detune.linearRampToValueAtTime(-detune * 0.6, at + length)
    osc.connect(env)
    osc.start(at)
    osc.stop(at + length + 0.05)
  }
  place(desk, level, rest)
}

/** A note like a wet finger on the rim of a glass. */
export function glow(desk: Desk, { freq, when = 0, length = 5, gain = 0.03, ...rest }: Long, up = 0.3) {
  const { ctx } = desk
  const at = Math.max(when, ctx.currentTime + 0.01)
  const { env, level } = lungs(ctx, at, length, gain, up)
  const shake = ctx.createOscillator()
  shake.frequency.value = between(Math.random, 3.6, 4.4)
  const depth = ctx.createGain()
  depth.gain.setValueAtTime(0, at)
  depth.gain.linearRampToValueAtTime(freq * 0.0022, at + length * 0.6)
  shake.connect(depth)
  const nodes = [shake]
  for (const [ratio, loud] of [
    [1, 1],
    [2.001, 0.14],
    [3.004, 0.035],
  ]) {
    const osc = ctx.createOscillator()
    osc.frequency.value = freq * ratio
    depth.connect(osc.frequency)
    const part = ctx.createGain()
    part.gain.value = loud
    osc.connect(part).connect(env)
    nodes.push(osc)
  }
  for (const node of nodes) {
    node.start(at)
    node.stop(at + length + 0.05)
  }
  place(desk, level, rest)
}

/** A line for the flute, as steps of a five-note scale and how long each is held. */
export type Phrase = ReadonlyArray<readonly [step: number, beats: number]>

const PHRASES: readonly Phrase[] = [
  [[2, 2], [3, 1], [4, 3], [3, 1], [2, 3.5]],
  [[4, 1], [5, 3], [4, 1], [3, 1], [2, 1], [1, 3.5]],
  [[0, 1], [1, 1], [2, 3], [1, 1], [0, 3.5]],
  [[3, 2], [2, 1], [1, 1], [2, 4]],
  [[2, 1], [3, 1], [5, 2.5], [6, 0.5], [5, 3], [4, 1], [3, 3]],
  [[1, 2], [2, 1], [1, 1], [0, 1], [-1, 1], [0, 4]],
  [[5, 3], [4, 0.5], [3, 0.5], [4, 2], [3, 1], [2, 4]],
]

/**
 * A bamboo flute playing a whole line in one breath. It glides from note to note,
 * leans on the long ones, and the player's air can be heard in it. Returns how long the line lasts.
 */
export function bansuri(desk: Desk, notes: ReadonlyArray<readonly [freq: number, seconds: number]>, { when = 0, gain = 0.04, ...rest }: Omit<Long, 'freq' | 'length'> = {}) {
  const { ctx } = desk
  const at = Math.max(when, ctx.currentTime + 0.02)
  const total = notes.reduce((sum, [, seconds]) => sum + seconds, 0)
  const end = at + total + 1.6

  const line = ctx.createConstantSource()
  const env = ctx.createGain()
  env.gain.setValueAtTime(0, at)
  const depth = ctx.createGain()
  depth.gain.setValueAtTime(0, at)
  let t = at
  notes.forEach(([freq, seconds], i) => {
    // Into each note from the one before, slower across a wide gap.
    if (i) line.offset.setTargetAtTime(freq, t, 0.03 + Math.min(0.05, Math.abs(freq / notes[i - 1][0] - 1) * 0.16))
    else {
      line.offset.setValueAtTime(freq * 0.982, t)
      line.offset.setTargetAtTime(freq, t + 0.02, 0.09)
    }
    const long = seconds > 1.4
    env.gain.setTargetAtTime(gain * (long ? 1 : 0.8), t, i ? 0.12 : 0.22)
    if (long) {
      env.gain.setTargetAtTime(gain * 0.72, t + 0.7, 0.7)
      depth.gain.setTargetAtTime(freq * 0.0058, t + 0.45, 0.4)
    }
    t += seconds
    if (i < notes.length - 1) depth.gain.setTargetAtTime(0, t - 0.12, 0.05)
    else env.gain.setTargetAtTime(0, t - 0.55, 0.38)
  })

  const vibrato = ctx.createOscillator()
  vibrato.frequency.setValueAtTime(4.5, at)
  vibrato.frequency.linearRampToValueAtTime(5.2, at + total)
  vibrato.connect(depth)
  const soft = ctx.createBiquadFilter()
  soft.type = 'lowpass'
  soft.frequency.value = 2100
  soft.connect(env)
  const nodes: AudioScheduledSourceNode[] = [line, vibrato]
  for (const [ratio, loud] of [
    [1, 1],
    [2, 0.16],
    [3, 0.05],
    [4, 0.014],
  ]) {
    const osc = ctx.createOscillator()
    osc.frequency.value = 0
    const times = ctx.createGain()
    times.gain.value = ratio
    line.connect(times)
    depth.connect(times)
    times.connect(osc.frequency)
    const part = ctx.createGain()
    part.gain.value = loud
    osc.connect(part).connect(soft)
    nodes.push(osc)
  }
  const air = ctx.createBufferSource()
  air.buffer = noiseBuffer(ctx, 'pink')
  air.loop = true
  const pipe = ctx.createBiquadFilter()
  pipe.type = 'bandpass'
  pipe.Q.value = 3.2
  pipe.frequency.value = 0
  line.connect(pipe.frequency)
  const much = ctx.createGain()
  much.gain.value = 0.34
  air.connect(pipe).connect(much).connect(soft)
  nodes.push(air)
  for (const node of nodes) {
    node.start(at)
    node.stop(end)
  }
  place(desk, env, rest)
  return total + 1
}

export interface Music {
  /** Home, in semitones from A4. The chords sit around it. */
  root: number
  /** Chords, in semitones from home. Neighbours should share notes, because they overlap. */
  chords: ReadonlyArray<readonly number[]>
  /** Seconds between chords. Ten is about the pace of a calm breath. */
  slow?: number
  gain?: number
  /** Loudness of the low hum on the home note and its fifth. */
  hum?: number
  /** Loudness of the air around it all. */
  air?: number
  /** Five notes for the flute to wander over. */
  scale?: readonly number[]
  flute?: { gain?: number; /** Seconds of quiet between lines. */ rest?: readonly [number, number]; beat?: number; /** Semitones above home. */ lift?: number; phrases?: readonly Phrase[] }
  glow?: { gain?: number; rest?: readonly [number, number]; /** Semitones above the chord. */ lift?: number }
  /** 0 is muffled, 1 is open. */
  open?: number
}

export interface Player {
  /** Everything passes through here. */
  level: GainNode
  /** Opens or muffles the music, from 0 to 1. */
  open: (amount: number, seconds?: number) => void
  /** Turns the whole of it up or down. */
  loud: (amount: number, seconds?: number) => void
  /** Moves home up or down by semitones, from the next chord on. */
  shift: (semitones: number) => void
  stop: () => void
}

const hertz = (open: number) => 380 * 6 ** open

export function soothe(desk: Desk, music: Music): Player {
  const { ctx } = desk
  const { root, chords, slow = 10, gain = 0.05, hum = 0.05, air = 0.02, scale = [0, 2, 4, 7, 9], flute, glow: glass, open = 0.5 } = music
  let home = root
  const level = ctx.createGain()
  level.gain.setValueAtTime(0, ctx.currentTime)
  level.gain.linearRampToValueAtTime(1, ctx.currentTime + 3)
  const veil = ctx.createBiquadFilter()
  veil.type = 'lowpass'
  veil.Q.value = 0.3
  veil.frequency.value = hertz(open)
  veil.connect(level).connect(desk.bed)
  const send = ctx.createGain()
  send.gain.value = 0.55
  level.connect(send).connect(desk.room)

  /** Lets a level lean slowly in and out on its own. */
  const nodes: AudioScheduledSourceNode[] = []
  const lean = (param: AudioParam, value: number, by: number, freq: number) => {
    param.value = value
    const slowly = ctx.createOscillator()
    slowly.frequency.value = freq
    const depth = ctx.createGain()
    depth.gain.value = value * by
    slowly.connect(depth).connect(param)
    slowly.start()
    nodes.push(slowly)
  }

  const drones = [0, 7].map((step, i) => {
    const osc = ctx.createOscillator()
    osc.setPeriodicWave(warm(ctx))
    osc.frequency.value = semitone(root - 12 + step)
    const part = ctx.createGain()
    lean(part.gain, hum * (i ? 0.5 : 1), i ? 0.5 : 0.38, i ? 0.071 : 0.053)
    osc.connect(part).connect(veil)
    osc.start()
    nodes.push(osc)
    return { osc, step }
  })
  if (air) {
    const wind = ctx.createBufferSource()
    wind.buffer = noiseBuffer(ctx, 'pink')
    wind.loop = true
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = 420
    band.Q.value = 0.5
    const part = ctx.createGain()
    lean(part.gain, air, 0.55, 0.043)
    wind.connect(band).connect(part).connect(veil)
    wind.start(0, Math.random() * 4)
    nodes.push(wind)
  }

  let chord: readonly number[] = chords[0]
  const stops = [
    everyBeat(
      desk,
      () => slow,
      (when, count) => {
        chord = chords[count % chords.length]
        chord.forEach((step, i) =>
          breathe(
            desk,
            {
              freq: semitone(home + step),
              // Voices come in one after another, never as a block.
              when: when + i * (count ? between(Math.random, 0.2, 0.7) : 0.25),
              length: slow * between(Math.random, 1.75, 2.05),
              gain: gain * (i ? 0.9 : 1.1),
              pan: ((i % 2 ? 1 : -1) * (i + 1) * 0.55) / chord.length,
              out: veil,
            },
            count ? 0.45 : 0.2,
          ),
        )
      },
      0.6,
    ),
  ]
  if (flute) {
    const { gain: loud = 0.05, rest = [9, 18], beat = 0.95, lift = 12, phrases = PHRASES } = flute
    let before: Phrase | null = null
    let wait = 6
    stops.push(
      everyBeat(
        desk,
        () => wait,
        (when, count) => {
          if (!count) return
          const line = pick(Math.random, phrases.length > 1 ? phrases.filter((phrase) => phrase !== before) : phrases)
          before = line
          const pace = beat * between(Math.random, 0.92, 1.12)
          const long = bansuri(desk, line.map(([step, beats]) => [degree(home + lift, scale, step), beats * pace] as const), { when, gain: loud, pan: between(Math.random, -0.25, 0.25), room: 0.75, out: level })
          wait = long + between(Math.random, ...rest)
        },
        0.4,
      ),
    )
  }
  if (glass) {
    const { gain: loud = 0.02, rest = [3, 7], lift = 24 } = glass
    stops.push(
      everyBeat(
        desk,
        () => between(Math.random, ...rest),
        (when, count) => {
          if (count) glow(desk, { freq: semitone(home + pick(Math.random, chord) + lift), when, length: between(Math.random, 4, 7), gain: loud, pan: between(Math.random, -0.6, 0.6), room: 0.9, out: level })
        },
        0.4,
      ),
    )
  }

  const slide = (param: AudioParam, value: number, seconds: number) => {
    param.cancelScheduledValues(ctx.currentTime)
    param.setTargetAtTime(value, ctx.currentTime, seconds / 3)
  }
  return {
    level,
    open: (amount, seconds = 2) => slide(veil.frequency, hertz(amount), seconds),
    loud: (amount, seconds = 2) => slide(level.gain, amount, seconds),
    shift(semitones) {
      if (root + semitones === home) return
      home = root + semitones
      for (const { osc, step } of drones) slide(osc.frequency, semitone(home - 12 + step), 3)
    },
    stop() {
      for (const stop of stops) stop()
      const now = ctx.currentTime
      level.gain.cancelScheduledValues(now)
      level.gain.setTargetAtTime(0, now, 0.4)
      for (const node of nodes) node.stop(now + 2)
      setTimeout(() => {
        level.disconnect()
        send.disconnect()
      }, 2400)
    },
  }
}
