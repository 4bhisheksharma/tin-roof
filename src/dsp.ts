import { between, clamp, lerp, seeded, smooth, type Random } from './kit/maths.ts'
import { FROG_LOOP, frogCalls, SNORE, SNORES } from './parts.ts'

/**
 * Every sound on the page, worked out sample by sample. This runs in a worker, away from the picture.
 * Loops wrap around, so there's no seam where the end meets the beginning.
 */
export interface Clip {
  rate: number
  channels: Array<Float32Array<ArrayBuffer>>
}

const TAU = Math.PI * 2
const blank = (n: number) => new Float32Array(Math.round(n))
const hush = (random: Random) => random() * 2 - 1

/** Brings a clip to a given loudness, without letting any peak clip. */
function level(channels: Clip['channels'], rms: number) {
  let sum = 0
  let peak = 0
  for (const data of channels) for (const v of data) {
    sum += v * v
    peak = Math.max(peak, Math.abs(v))
  }
  const now = Math.sqrt(sum / channels.length / channels[0].length) || 1
  const gain = Math.min(rms / now, 0.98 / peak)
  for (const data of channels) for (let i = 0; i < data.length; i++) data[i] *= gain
  return channels
}

/** A slow random curve that ends where it started. */
function drift(random: Random, points: number) {
  const values = Array.from({ length: points }, () => random())
  return (t: number) => {
    const x = (((t % 1) + 1) % 1) * points
    const i = Math.floor(x)
    return lerp(values[i % points], values[(i + 1) % points], smooth(x - i))
  }
}

/** Something that rings when it's hit: `out` gets the ringing for whatever is in `hits`. */
function ring(hits: Float32Array, out: Float32Array, rate: number, freq: number, decay: number, gain: number) {
  if (freq > rate * 0.46) return
  const r = Math.exp(-1 / (decay * rate))
  const [a, b, g] = [2 * r * Math.cos((TAU * freq) / rate), r * r, gain * Math.sin((TAU * freq) / rate)]
  const n = hits.length
  let [y1, y2] = [0, 0]
  // Start a little before the beginning, so what was ringing at the end carries over.
  for (let i = n - Math.min(n, Math.ceil(decay * 7 * rate)); i < n; i++) {
    const y = hits[i] + a * y1 - b * y2
    y2 = y1
    y1 = y
  }
  for (let i = 0; i < n; i++) {
    const y = hits[i] + a * y1 - b * y2
    y2 = y1
    y1 = y
    out[i] += y * g
  }
}

/** Noise with the bass and treble rolled off. The start is faded into the end. */
function wash(random: Random, n: number, rate: number, low: number, high: number) {
  const fade = Math.round(rate * 0.4)
  const data = blank(n + fade)
  const [h, l] = [1 - Math.exp((-TAU * high) / rate), 1 - Math.exp((-TAU * low) / rate)]
  let [top, more, bottom] = [0, 0, 0]
  for (let i = 0; i < data.length; i++) {
    top += h * (hush(random) - top)
    more += h * (top - more)
    bottom += l * (more - bottom)
    data[i] = more - bottom
  }
  for (let i = 0; i < fade; i++) {
    const t = i / fade
    data[i] = data[i] * Math.sqrt(t) + data[n + i] * Math.sqrt(1 - t)
  }
  return data.subarray(0, n) as Float32Array<ArrayBuffer>
}

/**
 * Rain on corrugated tin. Each drop is a tiny push on one of a dozen spots, and each spot of
 * sheet metal rings at its own set of pitches, high ones dying first.
 */
function rain(seed: string, secs: number, perSecond: number, big: number, yard: number): Clip {
  const rate = 32000
  const random = seeded(seed)
  const n = secs * rate
  const out = [blank(n), blank(n)]
  const spots = 14
  const gusts = drift(random, 7)
  for (let s = 0; s < spots; s++) {
    const hits = blank(n)
    const splash = blank(n)
    for (let k = (perSecond * secs) / spots; k > 0; k--) {
      const at = Math.floor(random() * n)
      if (random() > 0.55 + 0.45 * gusts(at / n)) continue
      // Most drops are small. A few have gathered on the leaves first.
      const size = random() < big ? between(random, 1.2, 1.9) : 0.3 + random() ** 2.4 * 1.1
      const push = Math.max(9, Math.round(rate * 0.0007 * (0.5 + size)))
      const force = size ** 1.1 * between(random, 0.5, 1)
      for (let i = 0; i < push; i++) hits[(at + i) % n] += (force * Math.sin((Math.PI * (i + 0.5)) / push)) / push ** 0.55
      const wet = Math.round(rate * between(random, 0.008, 0.022))
      for (let i = 0; i < wet; i++) splash[(at + i) % n] += force * 0.05 * hush(random) * Math.sin((Math.PI * i) / wet) ** 2
    }
    const heard = blank(n)
    for (let m = 0; m < 14; m++) {
      const freq = 150 * 9 ** ((m + random()) / 14)
      ring(hits, heard, rate, freq, 0.016 * (700 / freq) ** 0.5 * between(random, 0.5, 1.4), (random() < 0.5 ? -1 : 1) * between(random, 0.4, 1) * Math.min(1, 620 / freq) ** 1.1)
    }
    const pan = (s / (spots - 1)) * 1.7 - 0.85
    const [left, right] = [Math.cos(((pan + 1) * Math.PI) / 4), Math.sin(((pan + 1) * Math.PI) / 4)]
    // The far ear hears it a moment later.
    const late = Math.round(Math.abs(pan) * 0.0005 * rate)
    for (let i = 0; i < n; i++) {
      const v = heard[i] + splash[i]
      out[0][(i + (pan > 0 ? late : 0)) % n] += v * left
      out[1][(i + (pan < 0 ? late : 0)) % n] += v * right
    }
  }
  // Behind it, the same rain falling on mud and leaves.
  level(out, 0.1)
  for (const data of out) {
    const soft = wash(random, n, rate, 180, 850)
    const air = wash(random, n, rate, 500, 1700)
    for (let i = 0; i < n; i++) data[i] += (soft[i] * 1.5 + air[i] * 0.42) * yard * (0.75 + 0.5 * gusts(i / n))
  }
  return { rate, channels: out }
}

/** One bubble. They ring at a pitch set by their size, sliding up as they near the surface. */
function bubble(out: Float32Array, rate: number, at: number, mm: number, gain: number, rise: number) {
  const r = mm / 1000
  const freq = 3 / r
  if (freq > rate * 0.4) return
  const damp = 0.13 / r + 0.0072 * r ** -1.5
  const n = Math.min(rate * 0.25, (6 / damp) * rate)
  let phase = 0
  for (let i = 0; i < n; i++) {
    const t = i / rate
    phase += (TAU * freq * (1 + rise * damp * t)) / rate
    out[(at + i) % out.length] += gain * Math.min(1, i / 20) * Math.exp(-damp * t) * Math.sin(phase)
  }
}

/** Water running off the roof into a bucket that filled up long ago. */
function gutter(): Clip {
  const rate = 32000
  const secs = 13
  const random = seeded('gutter')
  const n = rate * secs
  const flow = drift(random, 9)
  const channels = [0, 1].map(() => {
    const out = blank(n)
    for (let k = secs * 74; k > 0; k--) {
      const at = Math.floor(random() * n)
      if (random() > 0.4 + 0.6 * flow(at / n)) continue
      const mm = 2.1 + random() ** 1.5 * 5.6
      bubble(out, rate, at, mm, mm ** 0.35 * random() ** 1.6 * 0.12, random() < 0.35 ? between(random, 0.05, 0.25) : 0)
    }
    const spray = wash(random, n, rate, 380, 1900)
    for (let i = 0; i < n; i++) out[i] += spray[i] * 0.16 * (0.6 + 0.7 * flow(i / n))
    return out
  })
  // Both ears hear most of the same bubbles.
  for (let i = 0; i < n; i++) {
    const [a, b] = [channels[0][i], channels[1][i]]
    channels[0][i] = a + b * 0.45
    channels[1][i] = b + a * 0.45
  }
  return { rate, channels: level(channels, 0.1) }
}

/** Air moving past a house: a low push, a hollow moan that wanders, and leaves. */
function wind(): Clip {
  const rate = 16000
  const n = rate * 27
  const random = seeded('wind')
  const gust = drift(random, 11)
  const pitch = drift(random, 17)
  const flutter = drift(random, 190)
  const channels = [0, 1].map((side) => {
    const out = blank(n)
    const [air, low, leaves] = [wash(random, n, rate, 60, 5000), wash(random, n, rate, 30, 170), wash(random, n, rate, 700, 2300)]
    // Two filters that follow the wandering pitch. Run once to settle, then for real.
    for (const [times, q, share] of [[1, 3.6, 1], [2.13, 6, 0.07]]) {
      let [band, flat] = [0, 0]
      for (let i = -rate; i < n; i++) {
        const t = (i + side * 1200) / n
        const freq = 230 * 2 ** (1.5 * pitch(t) + 0.5 * gust(t)) * times
        const f = 2 * Math.sin((Math.PI * freq) / rate)
        const x = air[(i + n) % n]
        flat += f * band
        band += f * (x - flat - band / q)
        if (i >= 0) out[i] += band * share * (0.25 + gust(t) ** 1.6) * 0.5
      }
    }
    for (let i = 0; i < n; i++) {
      const g = gust((i + side * 1200) / n)
      out[i] += low[i] * (0.3 + g * g) * 2.4 + leaves[i] * g ** 2.2 * (0.5 + 0.5 * flutter(i / n)) * 0.7
    }
    return out
  })
  return { rate, channels: level(channels, 0.1) }
}

/** A roll of thunder: many claps from different parts of the same bolt, arriving one after another. */
function thunder(seed: number): Clip {
  const rate = 16000
  const random = seeded(`thunder ${seed}`)
  const near = seed % 2 === 0
  const n = rate * (near ? 8 : 9)
  const channels = [0, 1].map(() => blank(n))
  const claps = near ? 13 : 9
  for (let k = 0; k < claps; k++) {
    const start = k ? random() ** 1.5 * (near ? 3.6 : 5) : 0.3
    const loud = (k ? between(random, 0.25, 0.8) : 1) * Math.exp(-start / 2.4)
    const cut = (near ? 330 : 190) * Math.exp(-start / 0.8) + between(random, 70, 130)
    const [attack, decay] = [between(random, 0.22, 0.6), between(random, 0.7, 1.7)]
    const pan = between(random, -0.6, 0.6)
    let [a, b] = [0, 0]
    const c = 1 - Math.exp((-TAU * cut) / rate)
    for (let i = Math.floor(start * rate); i < n; i++) {
      const t = i / rate - start
      a += c * (hush(random) - a)
      b += c * (a - b)
      const v = b * loud * Math.min(1, t / attack) * Math.exp(-t / decay) * (300 / cut) ** 0.42
      channels[0][i] += v * (1 - pan)
      channels[1][i] += v * (1 + pan)
    }
  }
  // It keeps muttering in the hills.
  const mutter = drift(random, 60)
  let [a, b] = [0, 0]
  for (let i = 0; i < n; i++) {
    const t = i / rate
    a += 0.035 * (hush(random) - a)
    b += 0.035 * (a - b)
    const v = b * 5 * mutter(i / n) ** 2 * smooth(clamp(t / 0.9)) * Math.exp(-t / 2.7)
    channels[0][i] += v
    channels[1][i] += v
  }
  const end = rate * 1.5
  for (const data of channels) for (let i = 0; i < end; i++) data[n - 1 - i] *= smooth(i / end)
  return { rate, channels: level(channels, 0.12) }
}

/** A croak is a run of clicks, each making the throat ring. */
function croak(out: Clip['channels'], rate: number, at: number, length: number, clicks: number, tones: Array<[number, number, number]>, loud: number, pan: number, random: Random) {
  const count = Math.round(length * clicks)
  for (let k = 0; k < count; k++) {
    const t = k / count
    const start = Math.round((at + (k / clicks) * (1 - 0.06 * t) + random() * 0.0012) * rate)
    const force = loud * Math.min(1, (k + 1) / 4) * (1 - 0.45 * t) * between(random, 0.75, 1)
    for (const [freq, decay, share] of tones) {
      const pitch = freq * (1 + 0.09 * Math.sin(t * Math.PI)) * between(random, 0.985, 1.015)
      const n = decay * 6 * rate
      for (let i = 0; i < n; i++) {
        const v = force * share * Math.min(1, i / 46) * Math.exp(-i / rate / decay) * Math.sin((TAU * pitch * i) / rate)
        const j = (start + i) % out[0].length
        out[0][j] += v * (1 - pan)
        out[1][j] += v * (1 + pan)
      }
    }
  }
}

const throats: Array<[number, Array<[number, number, number]>, number, number]> = [
  [30, [[260, 0.016, 1], [520, 0.011, 0.42]], 0.6, -0.4],
  [42, [[610, 0.012, 1], [1220, 0.007, 0.16]], 0.42, 0.3],
  [36, [[430, 0.014, 1], [860, 0.009, 0.24]], 0.55, 0.05],
]

function frogs(): Clip {
  const rate = 22050
  const random = seeded('chorus')
  const out = [blank(rate * FROG_LOOP), blank(rate * FROG_LOOP)]
  for (const { at, who, length } of frogCalls) {
    const [clicks, tones, loud, pan] = throats[who]
    croak(out, rate, at, length, clicks, tones, loud, pan, random)
  }
  // Dozens more, down in the rice fields.
  for (let k = 0; k < 150; k++) {
    const [clicks, tones] = throats[1 + (k % 2)]
    const scale = between(random, 0.85, 1.35)
    croak(out, rate, random() * FROG_LOOP, between(random, 0.12, 0.3), clicks * scale, tones.map(([f, d, s]) => [f * scale, d, s]), 0.05 + random() ** 3 * 0.12, between(random, -0.9, 0.9), random)
  }
  return { rate, channels: level(out, 0.085) }
}

function crickets(): Clip {
  const rate = 24000
  const secs = 12
  const n = rate * secs
  const random = seeded('crickets')
  const out = [blank(n), blank(n)]
  // Trills per loop, pulses in each, pitch, loudness and side. Slow ones, as on a cool wet night.
  for (const [chirps, pulses, freq, loud, pan] of [[8, 7, 2380, 0.8, -0.6], [10, 5, 2610, 0.45, 0.7], [7, 8, 2190, 0.55, 0.2], [11, 6, 2820, 0.16, -0.2]]) {
    const wander = drift(random, 9)
    for (let k = 0; k < chirps; k++) {
      // Now and then one stops to listen.
      if (random() < 0.1) continue
      const at = ((k + between(random, -0.05, 0.05) + 1) / chirps) * secs
      for (let p = 0; p < pulses; p++) {
        const length = Math.round(rate * 0.034)
        const start = Math.round((at + p * 0.042) * rate)
        const force = loud * Math.sin((Math.PI * (p + 0.6)) / (pulses + 0.2)) * (0.6 + 0.4 * wander(k / chirps))
        for (let i = 0; i < length; i++) {
          const v = force * Math.sin((Math.PI * i) / length) ** 2 * Math.sin((TAU * freq * i) / rate)
          const j = (start + i) % n
          out[0][j] += v * (1 - pan)
          out[1][j] += v * (1 + pan)
        }
      }
    }
  }
  // One that never stops, further off.
  const swell = drift(random, 6)
  for (let i = 0; i < n; i++) {
    const t = i / rate
    const v = 0.045 * (0.3 + 0.7 * swell(i / n)) * (0.5 + 0.5 * Math.sin(TAU * 21 * t)) * Math.sin(TAU * 2000 * t)
    out[0][i] += v
    out[1][i] += v * 0.7
  }
  return { rate, channels: level(out, 0.05) }
}

/** Wood in a clay stove: snaps of every size over a low flutter. */
function fire(): Clip {
  const rate = 32000
  const secs = 17
  const n = rate * secs
  const random = seeded('fire')
  const mood = drift(random, 13)
  const channels = [0, 1].map(() => {
    const out = blank(n)
    const [low, hiss] = [wash(random, n, rate, 45, 300), wash(random, n, rate, 500, 1900)]
    const lick = drift(random, secs * 7)
    for (let i = 0; i < n; i++) out[i] = low[i] * (0.3 + lick(i / n) ** 2) * 1.1 + hiss[i] * 0.05 * (0.5 + mood(i / n))
    return out
  })
  for (let k = secs * 13; k > 0; k--) {
    const at = Math.floor(random() * n)
    if (random() > 0.25 + 0.75 * mood(at / n)) continue
    const big = random() ** 5 * 0.6
    const pan = between(random, -0.6, 0.6)
    const snaps = big > 0.35 ? 1 + Math.floor(random() * 4) : 1
    for (let s = 0, when = at; s < snaps; s++, when += Math.floor(rate * between(random, 0.006, 0.045))) {
      const [freq, decay] = [between(random, 380, 1500) * (1 - big * 0.5), between(random, 0.003, 0.009) * (1 + big)]
      const force = (0.03 + big * 0.42) * between(random, 0.5, 1)
      const length = decay * 7 * rate
      for (let i = 0; i < length; i++) {
        const v = force * Math.min(1, i / 40) * Math.exp(-i / rate / decay) * (Math.sin((TAU * freq * i) / rate) + 0.12 * hush(random))
        const j = (when + i) % n
        channels[0][j] += v * (1 - pan)
        channels[1][j] += v * (1 + pan)
      }
    }
  }
  return { rate, channels: level(channels, 0.05) }
}

/** Grandfather, asleep on the porch. */
function snore(): Clip {
  const rate = 16000
  const n = Math.round(rate * SNORE * SNORES)
  const random = seeded('snore')
  const [throat, breath] = [blank(n), blank(n)]
  for (let k = 0; k < SNORES; k++) {
    const begin = k * SNORE
    const [length, deep] = [between(random, 1.45, 1.75), between(random, 0.92, 1.1)]
    // In: the soft palate flaps, faster as the breath pulls harder.
    for (let t = 0; t < length; ) {
      const part = t / length
      const force = Math.sin(Math.PI * part ** 0.8) ** 0.9 * between(random, 0.55, 1)
      const at = Math.round((begin + t) * rate)
      for (let i = 0; i < rate * 0.011; i++) throat[(at + i) % n] += force * 0.5 * hush(random) * Math.sin((Math.PI * i) / (rate * 0.011)) ** 2
      t += 1 / ((25 + 17 * Math.sin(Math.PI * part)) * deep * between(random, 0.93, 1.07))
    }
    // Out: a sigh through the lips.
    for (let i = 0; i < rate * 1.7; i++) {
      const part = i / rate / 1.7
      breath[(Math.round((begin + length + 0.35) * rate) + i) % n] += hush(random) * Math.sin(Math.PI * part ** 0.55) ** 2 * 0.085
    }
  }
  const out = blank(n)
  for (const [freq, decay, gain] of [[150, 0.009, 1], [330, 0.006, 0.6], [640, 0.003, 0.16]]) ring(throat, out, rate, freq, decay, gain)
  for (const [freq, decay, gain] of [[380, 0.0022, 1.5], [760, 0.003, 0.5]]) ring(breath, out, rate, freq, decay, gain)
  return { rate, channels: level([out], 0.07) }
}

/** An owl on the ridge: two round notes, the second one longer. */
function owl(seed: number): Clip {
  const rate = 16000
  const random = seeded(`owl ${seed}`)
  const n = Math.round(rate * 2.4)
  const out = blank(n)
  const top = between(random, 372, 398)
  const breath = blank(n)
  for (const [at, length, loud] of [[0.05, 0.3, 0.6], [0.62, 1.15, 1]]) {
    let phase = 0
    for (let i = 0; i < length * rate; i++) {
      const t = i / rate / length
      phase += (TAU * top * (0.94 + 0.06 * Math.sin(Math.PI * Math.min(1, t * 1.3)) - 0.05 * t * t) * (1 + 0.006 * Math.sin(TAU * 5.4 * t * length) * t)) / rate
      const env = loud * smooth(clamp(t / 0.22)) * smooth(clamp((1 - t) / 0.5))
      const j = Math.round(at * rate) + i
      out[j] += env * (Math.sin(phase) + 0.09 * Math.sin(phase * 2) + 0.03 * Math.sin(phase * 3))
      breath[j] += env * hush(random) * 0.05
    }
  }
  ring(breath, out, rate, top, 0.004, 0.5)
  return { rate, channels: level([out], 0.12) }
}

/** Supper simmering: slow, thick bubbles under a loose lid, and steam. */
function pot(): Clip {
  const rate = 16000
  const secs = 14
  const n = rate * secs
  const random = seeded('pot')
  const boil = drift(random, 11)
  const out = blank(n)
  for (let k = secs * 17; k > 0; k--) {
    const at = Math.floor(random() * n)
    if (random() > 0.35 + 0.65 * boil(at / n)) continue
    const [freq, decay, loud] = [between(random, 130, 330), between(random, 0.018, 0.04), 0.3 + random() * 0.4]
    let phase = 0
    for (let i = 0; i < decay * 6 * rate; i++) {
      const t = i / rate
      phase += (TAU * freq * (1 + 5 * t)) / rate
      out[(at + i) % n] += loud * Math.min(1, i / 240) * Math.exp(-t / decay) * Math.sin(phase)
    }
  }
  const steam = wash(random, n, rate, 200, 900)
  for (let i = 0; i < n; i++) out[i] += steam[i] * (0.8 + 0.8 * boil(i / n + 0.03))
  return { rate, channels: level([out], 0.08) }
}

export const recipes = {
  drizzle: () => rain('drizzle', 17, 150, 0.02, 0.62),
  downpour: () => rain('downpour', 15, 1500, 0.004, 1.25),
  gutter,
  wind,
  frogs,
  crickets,
  fire,
  snore,
  thunder0: () => thunder(0),
  thunder1: () => thunder(1),
  thunder2: () => thunder(2),
  thunder3: () => thunder(3),
  owl0: () => owl(0),
  owl1: () => owl(1),
  pot,
}
export type Recipe = keyof typeof recipes
