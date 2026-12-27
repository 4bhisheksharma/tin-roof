import { between, seeded } from './kit/maths.ts'

/** Everything that can be heard, in the order it's shown. */
export const parts = ['rain', 'gutter', 'wind', 'thunder', 'frogs', 'crickets', 'dog', 'bell', 'cooker', 'radio', 'fire', 'snore'] as const
export type Part = (typeof parts)[number]
/** How much of each part there is, from 0 to 1. */
export type Mix = Record<Part, number>

export const silence = Object.fromEntries(parts.map((part) => [part, 0])) as Mix
export const mix = (some: Partial<Mix>): Mix => ({ ...silence, ...some })

export interface Call {
  at: number
  who: number
  length: number
}

// The picture and the sound share these, so a frog's throat moves when it croaks.
export const FROG_LOOP = 19
export const SNORE = 4.8
export const SNORES = 3

/** Three frogs near the porch, each with its own habits. */
export const frogCalls: Call[] = (() => {
  const random = seeded('frogs')
  const calls: Call[] = []
  for (const [who, rest, set, length] of [[0, 3.1, 1, 0.52], [1, 4.3, 4, 0.2], [2, 5.9, 2, 0.3]]) {
    let at = between(random, 0.2, 1.6)
    while (at < FROG_LOOP - 1.6) {
      const times = set === 1 ? 1 : set - Math.floor(random() * 2)
      for (let i = 0; i < times; i++) calls.push({ at: at + i * (length + 0.11), who, length: length * between(random, 0.9, 1.1) })
      at += times * (length + 0.11) + rest * between(random, 0.5, 1.2)
    }
  }
  return calls.sort((a, b) => a.at - b.at)
})()
