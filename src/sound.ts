import { between, clamp, lerp, portion, smooth } from './kit/maths.ts'
import { glow, soothe, type Player } from './kit/music.ts'
import { place, setUpSound, whenSoundStarts, type Desk } from './kit/sound.ts'
import type { Clip, Recipe } from './dsp.ts'
import Workshop from './dsp.worker.ts?worker'
import { parts, silence, type Mix, type Part } from './parts.ts'

// This page is only sound, so it plays with the phone on silent and while you're in another tab.
setUpSound({ background: true, session: 'playback', tail: 5, brightness: 0.18 })

/** Something that happens now and then: thunder, the owl, the bell. */
export interface Happening {
  part: Part
  at: number
  /** For thunder, how long the sound takes to arrive. */
  size: number
}

let desk: Desk | null = null
let mix: Mix = { ...silence }

// One clock for sound and picture. It carries on, without a jump, when sound starts or stops.
let live = false
let shift = 0
let last = 0
export function clock() {
  const playing = desk?.ctx.state === 'running'
  const raw = playing ? desk!.ctx.currentTime : performance.now() / 1000
  if (playing !== live) {
    shift = last - raw
    live = playing
    // Loops slipped behind while they were paused.
    if (playing) for (const part of parts) if (loops[part]) restart(part)
  }
  return (last = Math.max(last, raw + shift))
}

// The clips are worked out by a helper, one at a time, the first time each is wanted.
let workshop: Worker | null = null
const wanted = new Map<Recipe, { clip: Promise<Clip>; done: (clip: Clip) => void }>()
const buffers = new Map<Recipe, AudioBuffer>()
function clip(name: Recipe) {
  let order = wanted.get(name)
  if (!order) {
    if (!workshop) {
      workshop = new Workshop()
      workshop.onmessage = ({ data }: MessageEvent<Clip & { name: Recipe }>) => wanted.get(data.name)?.done(data)
    }
    let done: (clip: Clip) => void = () => {}
    order = { clip: new Promise<Clip>((resolve) => (done = resolve)), done: (ready) => done(ready) }
    wanted.set(name, order)
    workshop.postMessage(name)
  }
  return order.clip
}

async function buffer({ ctx }: Desk, name: Recipe) {
  let ready = buffers.get(name)
  if (!ready) {
    const { rate, channels } = await clip(name)
    ready = buffers.get(name) ?? ctx.createBuffer(channels.length, channels[0].length, rate)
    channels.forEach((data, i) => ready!.copyToChannel(data, i))
    buffers.set(name, ready)
    wanted.delete(name)
  }
  return ready
}

/** What a part plays, how loud each clip is at a given level, and where it stands. */
interface Loop {
  clips: Array<[Recipe, (level: number) => number]>
  pan?: number
  room?: number
}
const looping: Partial<Record<Part, Loop>> = {
  rain: {
    clips: [
      ['drizzle', (v) => 0.95 * v ** 0.7 * (1 - 0.5 * smooth(portion(v, 0.4, 1)))],
      ['downpour', (v) => 0.85 * smooth(portion(v, 0.22, 1)) ** 1.3],
    ],
  },
  gutter: { clips: [['gutter', (v) => 0.62 * v ** 1.5]], pan: 0.45 },
  wind: { clips: [['wind', (v) => 0.9 * v ** 1.6]] },
  frogs: { clips: [['frogs', (v) => 0.62 * v ** 1.5]], room: 0.12 },
  crickets: { clips: [['crickets', (v) => 0.75 * v ** 1.6]] },
  fire: { clips: [['fire', (v) => 1.25 * v ** 1.4]], pan: 0.22 },
  pot: { clips: [['pot', (v) => 0.8 * v ** 1.4]], pan: 0.26, room: 0.05 },
  snore: { clips: [['snore', (v) => 0.6 * v ** 1.5]], pan: -0.3, room: 0.06 },
}

const loops: Partial<Record<Part, { sources: AudioBufferSourceNode[]; gains: GainNode[]; out: GainNode }>> = {}

function strength(part: Part, now: number) {
  looping[part]!.clips.forEach(([, loudness], i) => loops[part]?.gains[i]?.gain.setTargetAtTime(mix[part] ? loudness(mix[part]) : 0, now, 0.18))
}

async function begin(part: Part) {
  if (!desk || loops[part]) return
  const { ctx } = desk
  const { clips, pan = 0, room = 0 } = looping[part]!
  const out = ctx.createGain()
  const loop = (loops[part] = { sources: [] as AudioBufferSourceNode[], gains: [] as GainNode[], out })
  place(desk, out, { pan, room, out: desk.bed })
  const ready = await Promise.all(clips.map(([name]) => buffer(desk!, name)))
  // It may have been turned off again before it was ready.
  if (loops[part] !== loop) return
  ready.forEach((data) => {
    const gain = ctx.createGain()
    gain.gain.value = 0
    gain.connect(out)
    loop.gains.push(gain)
    loop.sources.push(turn(ctx, data, gain))
  })
  strength(part, ctx.currentTime)
}

function turn(ctx: AudioContext, data: AudioBuffer, to: AudioNode) {
  const source = ctx.createBufferSource()
  source.buffer = data
  source.loop = true
  source.connect(to)
  source.start(0, clock() % data.duration)
  return source
}

function restart(part: Part) {
  const loop = loops[part]
  if (!desk || !loop?.sources.length) return
  const { ctx } = desk
  loop.sources = loop.sources.map((old, i) => {
    old.stop()
    old.disconnect()
    return turn(ctx, old.buffer!, loop.gains[i])
  })
}

function end(part: Part) {
  const loop = loops[part]
  if (!loop) return
  delete loops[part]
  for (const source of loop.sources) source.stop()
  loop.out.disconnect()
}

/** Seconds between happenings, from just audible to full. */
const every: Partial<Record<Part, [number, number]>> = { thunder: [44, 18], owl: [38, 14], bell: [56, 28] }
const next: Partial<Record<Part, number>> = { thunder: 5, owl: 11, bell: 17 }
const rare = ['thunder', 'owl', 'bell'] as const
export const happenings: Happening[] = []

function shot(name: Recipe, at: number, gain: number, pan: number, room: number, dark = 20000, speed = 1) {
  if (!desk) return
  const { ctx } = desk
  void buffer(desk, name).then((data) => {
    if (!desk || !live) return
    const source = ctx.createBufferSource()
    source.buffer = data
    source.playbackRate.value = speed
    const soft = ctx.createBiquadFilter()
    soft.type = 'lowpass'
    soft.frequency.value = dark
    const loud = ctx.createGain()
    loud.gain.value = gain
    source.connect(soft).connect(loud)
    place(desk, loud, { pan, room, out: desk.bed })
    source.start(Math.max(ctx.currentTime, at - shift))
    source.onended = () => loud.disconnect()
  })
}

function happen(part: Part, at: number): Happening {
  const v = mix[part]
  const event: Happening = { part, at, size: 1 }
  if (part === 'thunder') {
    // Light first, then sound: about three seconds for every kilometre.
    const near = Math.random() < 0.25 + v * 0.4
    event.size = near ? between(Math.random, 0.5, 1.6) : between(Math.random, 1.8, 4)
    const which = (near ? 0 : 1) + (Math.random() < 0.5 ? 2 : 0)
    shot(`thunder${which}` as Recipe, at + event.size, 1.5 * v ** 1.2 * (near ? 1 : 0.8), between(Math.random, -0.4, 0.4), 0.1, near ? 700 : 420, between(Math.random, 0.86, 1.1))
  } else if (part === 'owl') {
    shot(Math.random() < 0.5 ? 'owl0' : 'owl1', at, 0.5 * v ** 1.3, -0.22, 0.6, 1400, between(Math.random, 0.96, 1.04))
  } else if (desk && live) {
    // Far enough away that the stroke is lost and only the hum of the bronze arrives.
    for (const [wait, soft] of [[0, 1], [3.2, 0.7]])
      for (const [ratio, much] of [[1, 1], [1.004, 0.6], [2.01, 0.3], [2.99, 0.08]]) glow(desk, { freq: 174.6 * ratio, gain: 0.11 * v ** 1.3 * soft * much, when: at - shift + wait, length: 9 / ratio ** 0.5, pan: -0.45, room: 0.7, out: desk.bed }, 0.045)
  }
  return event
}

/** Timers slow to once a second in a background tab, so everything is planned further ahead than that. */
const AHEAD = 1.6

function plan() {
  const now = clock()
  for (const part of rare) {
    if (!mix[part]) {
      next[part] = Math.max(next[part]!, now + 3)
      continue
    }
    if (next[part]! > now + AHEAD) continue
    const at = Math.max(next[part]!, now + 0.15)
    happenings.push(happen(part, at))
    const [slow, fast] = every[part]!
    next[part] = at + lerp(slow, fast, mix[part]) * between(Math.random, 0.6, 1.35)
  }
  while (happenings.length && happenings[0].at < now - 14) happenings.shift()
}

/** Slow evening music on a small speaker, coming and going a little with the weather. */
let radio: { stop: () => void; loud: AudioParam; since: number } | null = null
const SLOW = 9
function radioOn(desk: Desk) {
  const { ctx } = desk
  const [high, low, loud] = [ctx.createBiquadFilter(), ctx.createBiquadFilter(), ctx.createGain()]
  high.type = 'highpass'
  high.frequency.value = 130
  low.type = 'lowpass'
  low.frequency.value = 1900
  loud.gain.value = 0
  high.connect(low).connect(loud)
  place(desk, loud, { pan: -0.1, room: 0.5, out: desk.bed })
  const player: Player = soothe({ ...desk, bed: high, room: high }, {
    root: -12,
    chords: [[0, 7, 14, 16], [-3, 4, 12, 19], [-7, 5, 12, 16], [-5, 2, 11, 14]],
    slow: SLOW,
    gain: 0.05,
    hum: 0.04,
    air: 0.012,
    open: 0.62,
    flute: { gain: 0.05, rest: [7, 15], beat: 1.05 },
    glow: { gain: 0.012, rest: [5, 10] },
  })
  radio = {
    loud: loud.gain,
    since: clock(),
    stop() {
      player.stop()
      setTimeout(() => loud.disconnect(), 2500)
      radio = null
    },
  }
}
/** Swells and fades with the chords, from 0 to 1. */
export const radioPulse = (now: number) => 0.5 - 0.5 * Math.cos(((now - (radio?.since ?? 0)) / SLOW) * Math.PI * 4)

const stopping: Partial<Record<Part, ReturnType<typeof setTimeout>>> = {}
export function setMix(wantedMix: Mix) {
  const before = mix
  mix = wantedMix
  for (const part of parts) {
    // Turn something up and you hear it at once.
    if (every[part] && mix[part] && !before[part]) next[part] = clock() + 0.3
    if (looping[part] || part === 'radio') apply(part)
  }
}

function apply(part: Part) {
  clearTimeout(stopping[part])
  if (!desk) return
  const now = desk.ctx.currentTime
  if (part === 'radio') {
    if (mix.radio && !radio) radioOn(desk)
    radio?.loud.setTargetAtTime(mix.radio ? 1.45 * mix.radio ** 1.3 : 0, now, 0.4)
  } else {
    if (mix[part]) void begin(part)
    strength(part, now)
  }
  // Silent parts are switched off, not just turned down.
  if (!mix[part]) stopping[part] = setTimeout(() => (part === 'radio' ? radio?.stop() : end(part)), 1200)
}

/** Gets the sounds in this mix ready, so there's no wait after the first tap. */
export function prepare(some: Mix) {
  for (const part of parts) if (some[part]) for (const [name] of looping[part]?.clips ?? []) if (!buffers.has(name)) void clip(name)
}

export function startSound(onStart: () => void) {
  const timer = setInterval(plan, 400)
  const cancel = whenSoundStarts((ready) => {
    desk = ready
    const { ctx, bed, room } = ready
    for (const bus of [bed, room]) {
      bus.gain.setValueAtTime(0, ctx.currentTime)
      bus.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.2)
    }
    for (const part of parts) if (looping[part] || part === 'radio') apply(part)
    // Whatever is on should be heard soon, not after the usual long gap.
    let soon = clock() + 2.4
    for (const part of rare) {
      if (!mix[part]) continue
      next[part] = soon
      soon += between(Math.random, 2, 3.4)
    }
    onStart()
    return () => {
      for (const part of parts) end(part)
      radio?.stop()
      desk = null
      live = false
    }
  })
  return () => {
    clearInterval(timer)
    cancel()
  }
}

/** Fades everything out over the last stretch, `secs` from now. Null keeps it playing. */
export function sleepAfter(secs: number | null) {
  if (!desk) return
  const { ctx, bed, room } = desk
  const now = ctx.currentTime
  for (const { gain } of [bed, room]) {
    gain.cancelScheduledValues(now)
    gain.setTargetAtTime(1, now, 0.3)
    if (secs === null) continue
    const long = clamp(secs * 0.2, 4, 150)
    gain.setValueAtTime(1, now + secs - long)
    gain.linearRampToValueAtTime(0, now + secs)
  }
}

/** Stops the sound engine once everything has faded. The next tap starts it again. */
export const rest = () => void desk?.ctx.suspend()
