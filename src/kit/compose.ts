import { clamp, pick, type Random } from './maths.ts'

export type Tune = Array<number | null>

/**
 * Writes a short tune as scale degrees, one per step, with null for rests.
 * It has the shape of a folk song: a phrase, an answer, something new, and the answer again.
 */
export function compose(random: Random, steps: number, busy = 0.7, low = 0, high = 9): Tune {
  const middle = Math.round((low + high) / 2)
  const phrase = (start: number): Tune => {
    let at = start
    return Array.from({ length: steps }, (_, i) => {
      // Strong beats nearly always sound, the ones between them less often.
      if (i && random() > busy * (i % 2 ? 0.7 : 1.2)) return null
      if (i) at = clamp(at + pick(random, [-2, -1, -1, 1, 1, 2, 0]), low, high)
      return at
    })
  }
  const settle = (tune: Tune, home: number): Tune => {
    const ending = tune.slice()
    const from = Math.ceil(steps * 0.6)
    for (let i = from; i < steps; i++) ending[i] = null
    ending[from] = home + 1
    ending[Math.min(steps - 1, from + 1)] = home
    return ending
  }
  const first = phrase(middle)
  const home = low + 5 <= high ? low + 5 : low
  return [...first, ...settle(first, home), ...phrase(clamp(middle + 2, low, high)), ...settle(first, low)]
}
