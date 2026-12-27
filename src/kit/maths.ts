export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value))

export const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount

/** Where `value` sits between `from` and `to`, held to 0..1. */
export const portion = (value: number, from: number, to: number) => clamp((value - from) / (to - from))

/** 0..1 in, 0..1 out, slow at both ends. */
export const smooth = (t: number) => t * t * (3 - 2 * t)

/** Moves `value` towards `target` at the same pace on any frame rate. `rate` is roughly "per second". */
export const ease = (value: number, target: number, rate: number, dt: number) =>
  target + (value - target) * Math.exp(-rate * dt)

export type Random = () => number

/** A repeatable random source: the same seed always gives the same numbers. */
export function seeded(seed: number | string): Random {
  let state = 0
  if (typeof seed === 'number') state = seed >>> 0
  else for (const letter of seed) state = Math.imul(state ^ letter.charCodeAt(0), 2654435761) >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const between = (random: Random, low: number, high: number) => low + random() * (high - low)

export const pick = <T>(random: Random, list: readonly T[]): T => list[Math.floor(random() * list.length)]

export function shuffle<T>(random: Random, list: readonly T[]): T[] {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}
