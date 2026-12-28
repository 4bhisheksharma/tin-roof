import { between, lerp, pick, seeded, smooth, type Random } from './kit/maths.ts'
import { banana, bush, conifer, tree } from './kit/plants.ts'

/**
 * A house in the hills, in units of about a hand's width. The origin is in the yard in front of
 * the door and up is negative. The house is 74 units wide with its roof, and 50 high.
 */
export type Ink = CanvasRenderingContext2D
type Point = readonly [number, number]

export const FLOOR = -13
export const EAVE = -35
export const RIDGE = -50
/** The far ends of the gutter. */
export const EDGE = 36.5

export function shape(c: Ink, colour: string | CanvasGradient, points: Point[]) {
  c.fillStyle = colour
  c.beginPath()
  for (const [x, y] of points) c.lineTo(x, y)
  c.closePath()
  c.fill()
}

export function box(c: Ink, x: number, y: number, w: number, h: number, colour: string | CanvasGradient, round = 0) {
  c.fillStyle = colour
  c.beginPath()
  if (round) c.roundRect(x, y, w, h, round)
  else c.rect(x, y, w, h)
  c.fill()
}

export function dot(c: Ink, x: number, y: number, rx: number, ry: number, colour: string | CanvasGradient, turn = 0) {
  c.fillStyle = colour
  c.beginPath()
  c.ellipse(x, y, rx, ry, turn, 0, 7)
  c.fill()
}

export function line(c: Ink, points: Point[], width: number, colour: string) {
  c.strokeStyle = colour
  c.lineWidth = width
  c.lineCap = c.lineJoin = 'round'
  c.beginPath()
  for (const [x, y] of points) c.lineTo(x, y)
  c.stroke()
}

export function shade(c: Ink, from: Point, to: Point, ...stops: Array<[number, string]>) {
  const fill = c.createLinearGradient(...from, ...to)
  for (const [at, colour] of stops) fill.addColorStop(at, colour)
  return fill
}

export function glow(c: Ink, x: number, y: number, r: number, colour: string, strength: number) {
  const fill = c.createRadialGradient(x, y, 0, x, y, r)
  fill.addColorStop(0, `rgb(${colour} / ${strength})`)
  fill.addColorStop(0.35, `rgb(${colour} / ${strength * 0.42})`)
  fill.addColorStop(1, `rgb(${colour} / 0)`)
  c.fillStyle = fill
  c.fillRect(x - r, y - r, r * 2, r * 2)
}

/** A line that wanders like a skyline, from about -1 to 1. */
function skyline(seed: string, sharp: number) {
  const random = seeded(seed)
  const heights = Array.from({ length: 256 }, () => random() * 2 - 1)
  const at = (x: number) => {
    const i = Math.floor(x)
    return lerp(heights[i & 255], heights[(i + 1) & 255], smooth(x - i))
  }
  return (x: number) => {
    let [sum, share, size] = [0, 0.6, 1]
    for (let i = 0; i < 6; i++) {
      const n = at(x * size + i * 37.3)
      sum += lerp(n, 1 - 2 * Math.abs(n), sharp) * share
      share *= 0.46
      size *= 2.1
    }
    return sum
  }
}

interface Range {
  seed: string
  /** Where it stands, how tall it is, and how wide its humps are. */
  base: number
  size: number
  wave: number
  colour: string
  mist: string
  sharp?: number
  /** Height of the trees along the top, if it has any. */
  trees?: number
}
/** A range of hills, going pale towards the foot where the mist lies. Returns its skyline. */
function range(c: Ink, wide: number, { seed, base, size, wave, colour, mist, sharp = 0.3, trees = 0 }: Range) {
  const rise = skyline(seed, sharp)
  const random = seeded(`${seed} trees`)
  const top = (x: number) => base - size * rise(x / wave + 60)
  c.fillStyle = shade(c, [0, base - size], [0, base + size * 1.5], [0, colour], [1, mist])
  c.beginPath()
  c.moveTo(-wide - 4, base + 60)
  for (let x = -wide - 4; x <= wide + 4; x += trees ? trees * 0.32 : 0.6) c.lineTo(x, top(x) - (trees ? trees * random() ** 1.5 : 0))
  c.lineTo(wide + 4, base + 60)
  c.fill()
  return top
}

/** Rice terraces: narrow fields that follow the hill, some green, some flooded and full of sky. */
function terraces(c: Ink, wide: number, top: (x: number) => number) {
  const random = seeded('fields')
  const greens = ['#4d7b66', '#578768', '#446f60', '#5f8f6b', '#3f6a5d']
  const waters = ['#9fb0ad', '#b9b7a4', '#8ba3a6']
  const edges = Array.from({ length: 11 }, (_, row) => {
    const wobble = skyline(`edge ${row}`, 0)
    return (x: number) => lerp(top(x), -43, row * 0.045) + 2.4 + row * 1.5 + row * row * 0.13 + wobble(x / 15 + 60) * (0.5 + row * 0.07)
  })
  for (let row = 0; row < edges.length - 1; row++) {
    const [above, below] = [edges[row], edges[row + 1]]
    for (let x = -wide - 6; x < wide + 6; ) {
      const long = between(random, 4, 13)
      const strip = (from: (x: number) => number, to: (x: number) => number) => {
        c.beginPath()
        for (let k = 0; k <= 8; k++) c.lineTo(x + (long * k) / 8 + (k === 8 ? 0.1 : 0), from(x + (long * k) / 8))
        for (let k = 8; k >= 0; k--) c.lineTo(x + (long * k) / 8 + (k === 8 ? 0.1 : 0), to(x + (long * k) / 8))
        c.fill()
      }
      const flooded = random() < 0.26
      c.fillStyle = pick(random, flooded ? waters : greens)
      strip(above, below)
      // The bank that holds the water in.
      c.fillStyle = flooded ? '#3a6156' : 'rgb(24 56 52 / 0.55)'
      strip((at) => lerp(above(at), below(at), 0.74), below)
      x += long
    }
  }
}

/** Where the temple stands: beside the house if there's room, or else above the roof. */
export const templeAt = (wide: number, clear: number): Point => (wide > 56 ? [-51, -45] : [-24, -Math.max(53, Math.min(61, clear - 14))])

/** A temple with three roofs, small and far away. */
function temple(c: Ink) {
  box(c, -4.4, 0, 8.8, 1.2, '#4c5c55')
  box(c, -3.6, -1.1, 7.2, 1.2, '#5a6a60')
  for (const [y, w, roof] of [[-1, 2.5, 5.4], [-4.3, 1.9, 4.1], [-7.2, 1.3, 2.9]]) {
    box(c, -w, y - 2.4, w * 2, 2.5, '#6b4136')
    shape(c, '#3b3a3c', [[-roof, y - 2.1], [-w * 0.85, y - 4.1], [w * 0.85, y - 4.1], [roof, y - 2.1], [roof - 0.5, y - 1.9], [-roof + 0.5, y - 1.9]])
    line(c, [[-roof, y - 2.15], [roof, y - 2.15]], 0.24, '#8a5f43')
  }
  line(c, [[0, -11.2], [0, -13.4]], 0.4, '#c7a04a')
  dot(c, 0, -11.6, 0.6, 0.5, '#c7a04a')
  box(c, -0.6, -2.9, 1.2, 1.9, '#ffce7d')
}

/** Trees are drawn ten times as large and scaled down, because their leaves are measured in pixels. */
function small(c: Ink, x: number, y: number, draw: () => void) {
  c.save()
  c.translate(x, y)
  c.scale(0.1, 0.1)
  draw()
  c.restore()
}

const PINE = ['#1c3a40', '#2a4f4d', '#48705f'] as const
export const LEAVES = ['#1b3d3c', '#2c5a4a', '#5c8a5c'] as const
const DEEP = ['#17333a', '#234a48', '#3a6654'] as const

/** Sky, hills and mist, at the end of a wet afternoon. `clear` is how far up the picture goes before the toolbar. */
export function drawHills(c: Ink, wide: number, high: number, clear: number) {
  c.fillStyle = shade(c, [0, -Math.max(high, 84)], [0, -57], [0, '#2b3f5c'], [0.36, '#5b7690'], [0.62, '#a9aca6'], [0.82, '#efc090'], [1, '#ffd9a0'])
  c.fillRect(-wide - 1, -high - 1, wide * 2 + 2, high + 40)
  range(c, wide, { seed: 'far', base: -56, size: 8, wave: 26, colour: '#8c96a6', mist: '#e6c9a4', sharp: 0.85 })
  range(c, wide, { seed: 'middle', base: -50.5, size: 6, wave: 30, colour: '#5f7f90', mist: '#b9b9a8', sharp: 0.4, trees: 0.35 })
  const near = range(c, wide, { seed: 'near 5', base: -46, size: 8, wave: 38, colour: '#416a68', mist: '#7d9a8c', sharp: 0.1, trees: 1 })
  terraces(c, wide, near)
  const random = seeded('pines')
  // A few farmhouses, with somebody home.
  for (let x = -wide; x < wide; x += between(random, 15, 34)) {
    if (Math.abs(x) < 30) continue
    const y = near(x) + between(random, 5, 11)
    box(c, x - 1.1, y - 1.3, 2.2, 1.4, '#a8856a')
    shape(c, '#3b444f', [[x - 1.5, y - 1.2], [x - 0.8, y - 2.1], [x + 0.8, y - 2.1], [x + 1.5, y - 1.2]])
    box(c, x - 0.25, y - 0.9, 0.5, 0.55, '#ffd58a')
  }
  // The temple has a hill to itself.
  const [tx, ty] = templeAt(wide, clear)
  const foot = -26 - ty
  c.save()
  c.translate(tx, ty)
  c.fillStyle = shade(c, [0, 0], [0, foot], [0, '#2f5753'], [1, '#4f7a6a'])
  c.beginPath()
  c.moveTo(-27, foot)
  c.bezierCurveTo(-17, foot * 0.55, -11, 0.8, -3.5, 0.8)
  c.lineTo(3.5, 0.8)
  c.bezierCurveTo(11, 0.9, 17, foot * 0.5, 30, foot)
  c.fill()
  for (const [t, size] of [[-0.86, 7.4], [0.84, 7], [-0.72, 6.6], [0.7, 7.6], [-0.56, 8], [0.53, 7.2], [-0.42, 7], [0.4, 6.4], [-0.29, 5.6], [0.28, 5.2]]) {
    small(c, t * 23, Math.abs(t) ** 1.9 * foot + 1.4, () => conifer(c, random, { tall: size * between(random, 10, 13), wide: size * 4.6, tones: PINE, tiers: 9 }))
  }
  temple(c)
  c.restore()
  // The wood behind the house.
  range(c, wide, { seed: 'close', base: -33, size: 3, wave: 24, colour: '#2f5a55', mist: '#2a5049', trees: 1.5 })
  for (let x = -wide - 4; x < wide + 6; x += between(random, 5, 9)) {
    if (Math.abs(x) < 27) continue
    const tall = between(random, 90, 150)
    small(c, x, -17 + random() * 3, () => tree(c, random, { tall, wide: tall * between(random, 0.7, 0.95), tones: random() < 0.6 ? DEEP : LEAVES, stem: 0.12, leaf: 5 }))
  }
}

/** Corrugated tin, sheet by sheet, as old as the day each was nailed on. */
function roof(c: Ink) {
  const random = seeded('tin')
  const strips = 60
  const at = (t: number, down: number): Point => [lerp(lerp(-28.5, 28.5, t), lerp(-EDGE, EDGE, t), down), lerp(RIDGE, EAVE, down)]
  const tins = ['#8d9fa4', '#7f949b', '#98a8a9', '#6f8890', '#a3aea9', '#86705f']
  let tin = tins[0]
  for (const [from, to] of [[0, 0.53], [0.5, 1]]) {
    for (let i = 0; i < strips; i++) {
      if (i % 6 === 0) tin = pick(random, tins)
      const [a, b, m] = [i / strips, (i + 1) / strips, (i + 0.5) / strips]
      shape(c, tin, [at(a, from), at(b + 0.0008, from), at(b + 0.0008, to), at(a, to)])
      // One side of every ridge catches the light.
      shape(c, 'rgb(255 255 255 / 0.2)', [at(a, from), at(m, from), at(m, to), at(a, to)])
      shape(c, 'rgb(18 34 42 / 0.2)', [at(m + 0.0025, from), at(b, from), at(b, to), at(m + 0.0025, to)])
      const rust = random() ** 2.2 * 0.75
      if (rust > 0.12) {
        const start = lerp(to, from, rust)
        c.fillStyle = shade(c, at(m, to), at(m, start), [0, 'rgb(148 78 42 / 0.74)'], [0.5, 'rgb(158 88 48 / 0.4)'], [1, 'rgb(158 88 48 / 0)'])
        c.beginPath()
        for (const point of [at(a, start), at(b, start), at(b, to), at(a, to)]) c.lineTo(...point)
        c.fill()
      }
      if (random() < 0.24) dot(c, ...at(m, lerp(from, to, random() < 0.5 ? 0.12 : 0.9)), 0.2, 0.17, '#3b444a')
    }
    // The upper row laps over the lower one.
    if (from) line(c, [at(0, from + 0.028), at(1, from + 0.028)], 0.42, 'rgb(20 32 38 / 0.34)')
  }
  // The cap along the top, and stones to keep it all down.
  shape(c, '#6f8088', [[-29.2, RIDGE - 0.8], [29.2, RIDGE - 0.8], [29.8, RIDGE + 1.1], [-29.8, RIDGE + 1.1]])
  shape(c, '#c2ccc8', [[-29.2, RIDGE - 0.8], [29.2, RIDGE - 0.8], [29.4, RIDGE - 0.25], [-29.4, RIDGE - 0.25]])
  shape(c, 'rgb(20 32 38 / 0.3)', [[-29.8, RIDGE + 1.1], [29.8, RIDGE + 1.1], [29.9, RIDGE + 1.5], [-29.9, RIDGE + 1.5]])
  for (const [t, down, size] of [[0.09, 0.42, 1.3], [0.235, 0.62, 1.05], [0.9, 0.36, 1.25], [0.52, 0.3, 1.1]]) {
    const [x, y] = at(t, down)
    dot(c, x + 0.25, y + 0.35, size * 1.15, size * 0.5, 'rgb(20 32 38 / 0.35)')
    dot(c, x, y - size * 0.35, size, size * 0.68, '#6d6f69')
    dot(c, x - size * 0.22, y - size * 0.6, size * 0.55, size * 0.26, '#8d8f86')
  }
  // A pumpkin vine that climbed up and stayed.
  line(c, [at(0.71, 1), at(0.725, 0.75), at(0.69, 0.5), at(0.74, 0.32), at(0.71, 0.14)], 0.34, '#4d7a3a')
  for (const [t, down, size, turn] of [[0.735, 0.83, 1.5, 0.4], [0.7, 0.68, 1.7, -0.5], [0.665, 0.52, 1.5, -0.2], [0.745, 0.47, 1.35, 0.6], [0.765, 0.3, 1.6, 0.3], [0.7, 0.24, 1.3, -0.4], [0.72, 0.1, 1.2, 0.2]]) {
    const [x, y] = at(t, down)
    dot(c, x, y, size, size * 0.72, '#3f7a3c', turn)
    dot(c, x - 0.2, y - 0.16, size * 0.68, size * 0.42, '#5b9650', turn)
  }
  for (const [t, down, size] of [[0.655, 0.72, 2.5], [0.79, 0.62, 2]]) {
    const [x, y] = at(t, down)
    dot(c, x + 0.3, y + 0.5, size * 1.12, size * 0.44, 'rgb(20 32 38 / 0.35)')
    dot(c, x, y - size * 0.42, size, size * 0.76, '#d9822b')
    for (const k of [-0.62, 0, 0.62]) dot(c, x + k * size * 0.62, y - size * 0.42, size * (0.4 - Math.abs(k) * 0.12), size * 0.75, k ? 'rgb(150 74 20 / 0.24)' : 'rgb(255 198 110 / 0.42)')
    line(c, [[x, y - size * 1.12], [x + 0.35, y - size * 1.42]], 0.42, '#5c7a3a')
  }
}

/** Cobs of maize, tied in bunches and hung up to dry. */
function maize(c: Ink, x: number, y: number, random: Random) {
  line(c, [[x, y - 1.6], [x, y]], 0.25, '#4a2c20')
  for (let i = 0; i < 13; i++) {
    const turn = (i - 6) * 0.105 + between(random, -0.05, 0.05)
    c.save()
    c.translate(x, y)
    c.rotate(-turn)
    const length = between(random, 2.7, 3.5)
    box(c, -0.42, 0.7, 0.84, length, pick(random, ['#e6a228', '#f0b53a', '#d98f1f', '#eeae33']), 0.4)
    box(c, -0.36, 0.9, 0.26, length - 0.5, 'rgb(255 232 160 / 0.45)', 0.12)
    c.restore()
  }
  dot(c, x, y + 0.35, 1.25, 0.8, '#d8c48c')
  dot(c, x, y + 0.2, 0.8, 0.45, '#eadba8')
}

function plank(c: Ink, x: number, y: number, w: number, h: number, colour: string) {
  box(c, x, y, w, h, colour)
  box(c, x, y, w * 0.28, h, 'rgb(255 255 255 / 0.12)')
  box(c, x + w * 0.72, y, w * 0.28, h, 'rgb(0 0 0 / 0.2)')
}

/** The kitchen, seen through its wide window. */
export const HEARTH = [17.6, -16.4] as const
function kitchen(c: Ink) {
  const [x, y, w, h] = KITCHEN
  box(c, x - 1, y - 1, w + 2, h + 2, '#4a2c20')
  box(c, x, y, w, h, shade(c, [0, y], [0, y + h], [0, '#5d3420'], [0.6, '#8f5128'], [1, '#6b3a20']))
  // Shelves of steel, polished every morning.
  for (const [sy, plates] of [[-26.2, true], [-21.4, false]] as const) {
    if (plates) for (let i = 0; i < 5; i++) {
      dot(c, 11.6 + i * 2.35, sy - 1.45, 1.22, 1.42, '#aebabd')
      dot(c, 11.45 + i * 2.35, sy - 1.55, 0.92, 1.1, '#dfe6e4')
      dot(c, 11.7 + i * 2.35, sy - 1.35, 0.7, 0.85, '#bcc7c8')
    }
    else for (const [px, pw, ph, colour] of [[11.2, 1.7, 2.3, '#c98f3c'], [23.2, 1.9, 2.5, '#b8c4c6']] as const) {
      box(c, px - pw / 2, sy - ph, pw, ph, colour, 0.3)
      box(c, px - pw / 2 + 0.2, sy - ph + 0.2, pw * 0.25, ph - 0.4, 'rgb(255 255 255 / 0.4)', 0.15)
    }
    if (plates) box(c, x, sy, w, 0.55, '#3b2116')
    else for (const sx of [x, 21.6]) box(c, sx, sy, sx === x ? 3.6 : 4.4, 0.55, '#3b2116')
  }
  for (const ly of [23.6, 24.6]) line(c, [[ly, -30.8], [ly, -28.6]], 0.16, '#3b2116')
  dot(c, 24.1, -28, 1.15, 0.72, '#d9a441')
  // The clay stove.
  const [hx, hy] = HEARTH
  c.fillStyle = shade(c, [hx, hy - 3.4], [hx, hy + 0.4], [0, '#b5613d'], [1, '#7c3a24'])
  c.beginPath()
  c.moveTo(hx - 6, hy + 0.3)
  c.bezierCurveTo(hx - 5.8, hy - 2.6, hx - 4.6, hy - 3.4, hx - 3.4, hy - 3.4)
  c.lineTo(hx + 3.4, hy - 3.4)
  c.bezierCurveTo(hx + 4.6, hy - 3.4, hx + 5.8, hy - 2.6, hx + 6, hy + 0.3)
  c.fill()
  c.fillStyle = '#2a120b'
  c.beginPath()
  c.ellipse(hx, hy + 0.3, 2.5, 2.7, 0, Math.PI, 0)
  c.fill()
  // The sill.
  box(c, x - 1.4, y + h, w + 2.8, 1.1, '#6b4029')
  box(c, x - 1.4, y + h, w + 2.8, 0.35, '#8a5638')
}

function door(c: Ink) {
  const [x, y, w, h] = [-2.6, -30.2, 9.2, 17.2]
  box(c, x - 1.2, y - 1.4, w + 2.4, h + 1.4, '#4a2c20')
  box(c, x - 2.2, y - 2.2, w + 4.4, 1.2, '#5c3828')
  const random = seeded('door')
  for (const side of [0, 1]) {
    const px = x + side * (w / 2)
    box(c, px + 0.08, y, w / 2 - 0.16, h, side ? '#2a7078' : '#2f7a82')
    for (const [py, ph] of [[1.1, 5.1], [7.2, 4.1], [12.3, 3.9]]) {
      box(c, px + 0.8, y + py, w / 2 - 1.6, ph, '#23626a')
      box(c, px + 0.8, y + py, w / 2 - 1.6, 0.3, 'rgb(0 20 24 / 0.35)')
      box(c, px + 0.8, y + py + ph - 0.25, w / 2 - 1.6, 0.25, 'rgb(190 235 235 / 0.28)')
    }
    for (let i = 0; i < 9; i++) box(c, px + between(random, 0.2, w / 2 - 0.5), y + between(random, 8, h - 0.8), between(random, 0.15, 0.4), between(random, 0.4, 1.5), 'rgb(120 80 54 / 0.6)', 0.1)
  }
  dot(c, x + w / 2 - 0.75, y + 9, 0.34, 0.34, '#d6a84a')
  dot(c, x + w / 2 + 0.75, y + 9, 0.34, 0.34, '#d6a84a')
}

/** The two openings with light in them, as x, y, width and height. */
export const WINDOW = [-22.6, -31, 9.4, 8.2] as const
export const KITCHEN = [9.6, -31, 16.4, 14.8] as const

/** A carved window with a lamp behind it. */
function carved(c: Ink) {
  const [x, y, w, h] = WINDOW
  box(c, x - 2.1, y - 1.3, w + 4.2, 1.5, '#4a2c20')
  box(c, x - 1.1, y - 0.6, w + 2.2, h + 1.4, '#4a2c20')
  box(c, x - 2.1, y + h + 0.6, w + 4.2, 1.1, '#5c3828')
  box(c, x, y, w, h, shade(c, [0, y], [0, y + h], [0, '#ffdf9a'], [1, '#f0a850']))
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  for (let i = -8; i < 18; i++) {
    line(c, [[x + i, y], [x + i + h, y + h]], 0.3, '#5c3828')
    line(c, [[x + i, y + h], [x + i + h, y]], 0.3, '#5c3828')
  }
  c.restore()
  box(c, x + w / 2 - 0.4, y, 0.8, h, '#4a2c20')
}

/** Everything about the house that never moves. */
export function drawHouse(c: Ink) {
  const random = seeded('walls')
  // The clay step it all stands on.
  shape(c, '#8c4029', [[-33, FLOOR], [33, FLOOR], [34.6, -8.4], [-34.6, -8.4]])
  shape(c, 'rgb(40 14 8 / 0.28)', [[-34, -10.4], [34, -10.4], [34.6, -8.4], [-34.6, -8.4]])
  box(c, -33, FLOOR, 66, 0.7, '#b9694a')

  // Walls: white lime above, red clay below, put on by hand every autumn.
  box(c, -29, EAVE, 58, 22.2, shade(c, [0, EAVE], [0, FLOOR], [0, '#b9ad92'], [0.35, '#e4d7b8'], [1, '#dccca9']))
  c.fillStyle = shade(c, [0, -22], [0, FLOOR], [0, '#a94f33'], [1, '#8a3d27'])
  c.beginPath()
  c.moveTo(-29, FLOOR)
  for (let x = -29; x <= 29; x += 1) c.lineTo(x, -20.4 + Math.sin(x * 0.7) * 0.16 + Math.sin(x * 0.23) * 0.2)
  c.lineTo(29, FLOOR)
  c.fill()
  for (let i = 0; i < 90; i++) {
    const [x, y] = [between(random, -28.6, 28), between(random, EAVE + 2, FLOOR)]
    box(c, x, y, between(random, 0.3, 1.6), 0.16, y > -20 ? 'rgb(255 190 150 / 0.1)' : 'rgb(120 96 60 / 0.13)', 0.08)
  }
  kitchen(c)
  door(c)
  carved(c)

  // Under the eaves.
  c.fillStyle = shade(c, [0, EAVE], [0, EAVE + 6], [0, 'rgb(24 18 22 / 0.62)'], [1, 'rgb(24 18 22 / 0)'])
  c.fillRect(-33, EAVE, 66, 6)
  for (let x = -31.5; x <= 32; x += 3.5) box(c, x, EAVE - 0.4, 0.85, 1.6, '#3f261b')
  for (const x of [-27.6, -6.4, 28.8]) maize(c, x, EAVE + 2.6, random)
  for (const x of [-31.4, -9.8, 7.2, 30]) {
    plank(c, x, EAVE + 0.6, 1.5, 21.4, '#6b4029')
    box(c, x - 0.4, FLOOR - 0.9, 2.3, 0.95, '#6f706a', 0.2)
    shape(c, '#4a2c20', [[x + 0.2, EAVE + 3.6], [x - 1.7, EAVE + 0.6], [x + 3.2, EAVE + 0.6], [x + 1.3, EAVE + 3.6]])
  }
  roof(c)
  // Half a length of bamboo makes a good gutter.
  shape(c, '#b7a05a', [[-EDGE - 0.4, EAVE - 0.5], [EDGE + 2.4, EAVE + 0.3], [EDGE + 2.4, EAVE + 1.3], [-EDGE - 0.4, EAVE + 0.6]])
  shape(c, 'rgb(60 44 14 / 0.38)', [[-EDGE - 0.4, EAVE + 0.2], [EDGE + 2.4, EAVE + 0.95], [EDGE + 2.4, EAVE + 1.3], [-EDGE - 0.4, EAVE + 0.6]])
  for (let x = -EDGE + 5; x < EDGE; x += 9.2) box(c, x, EAVE - 0.55 + ((x + EDGE) / 73) * 0.8, 0.4, 1.3, 'rgb(90 70 26 / 0.6)')
}

function tuft(c: Ink, x: number, y: number, size: number, random: Random, colours: readonly string[]) {
  for (let i = 0; i < 9; i++) {
    const lean = between(random, -0.75, 0.75)
    const tall = size * between(random, 0.55, 1)
    c.fillStyle = pick(random, colours)
    c.beginPath()
    c.moveTo(x + (i - 4) * size * 0.07 - 0.16, y)
    c.quadraticCurveTo(x + (i - 4) * size * 0.07 + lean * tall * 0.3, y - tall * 0.6, x + (i - 4) * size * 0.09 + lean * tall, y - tall)
    c.quadraticCurveTo(x + (i - 4) * size * 0.07 + lean * tall * 0.42, y - tall * 0.5, x + (i - 4) * size * 0.07 + 0.2, y)
    c.fill()
  }
}

/** Puddles, as x, y, half width and half height. */
export const puddles = [[-20, -3.4, 11, 1.9], [14, -2, 13, 2.1], [1, -6.4, 6, 0.9], [-46, -5, 10, 1.5], [52, -4.4, 11, 1.6]] as const
export const BUCKET = [EDGE + 2.6, -8.2] as const
const GROUND = '#14242d'

/** The yard, down to the bottom of the page, where it's dark enough to put controls on. */
export function drawYard(c: Ink, wide: number, deep: number) {
  const random = seeded('yard')
  box(c, -wide - 1, -11.4, wide * 2 + 2, deep + 12.4, shade(c, [0, -11.4], [0, 1.4], [0, '#41685a'], [0.28, '#30544d'], [0.72, '#1f3b3f'], [1, GROUND]))
  // Bare earth in front of the step, worn by feet.
  c.fillStyle = shade(c, [0, -9], [0, 0], [0, '#7a4c3a'], [0.6, '#4f3a35'], [1, 'rgb(34 46 48 / 0)'])
  c.beginPath()
  c.moveTo(-36, -8.6)
  c.lineTo(36, -8.6)
  c.bezierCurveTo(46, -4.4, 30, -0.4, 12, -0.6)
  c.bezierCurveTo(-8, 0, -30, 0.4, -40, -3)
  c.bezierCurveTo(-44, -5, -40, -7.6, -36, -8.6)
  c.fill()
  for (const [x, y, rx, ry] of puddles) {
    for (const [grow, down, colour] of [[1.05, 0.14, 'rgb(24 20 16 / 0.34)'], [1, 0, shade(c, [0, y - ry], [0, y + ry], [0, '#b3aea0'], [0.5, '#7c939c'], [1, '#48626f'])]] as const) {
      c.fillStyle = colour
      c.beginPath()
      c.ellipse(x, y + down, rx * 0.8 * grow, ry * grow, 0, 0, 7)
      c.ellipse(x - rx * 0.44, y + ry * 0.24 + down, rx * 0.56 * grow, ry * 0.62 * grow, 0, 0, 7)
      c.ellipse(x + rx * 0.5, y - ry * 0.2 + down, rx * 0.5 * grow, ry * 0.6 * grow, 0, 0, 7)
      c.fill()
    }
    dot(c, x - rx * 0.24, y - ry * 0.5, rx * 0.4, ry * 0.13, 'rgb(236 236 214 / 0.3)')
  }
  // Stepping stones to the door.
  for (const [x, y, w] of [[2.4, -7.3, 3.2], [2.9, -4.1, 3], [0.8, -1.2, 3.6]]) {
    dot(c, x, y + 0.36, w, 0.86, 'rgb(20 16 14 / 0.42)')
    dot(c, x, y, w, 0.8, '#8b8d82')
    dot(c, x - 0.3, y - 0.18, w * 0.78, 0.42, '#a5a798')
  }
  const greens = ['#3f6f55', '#33604d', '#558260', '#2a5047'] as const
  for (let i = 0; i < wide * 0.9; i++) {
    const x = between(random, -wide, wide)
    if (Math.abs(x) < 36.5) continue
    tuft(c, x, between(random, -10.6, -3), between(random, 1.6, 3.6), random, greens)
  }
  for (const [x, y, size] of [[-34.6, -7.4, 3.6], [-31, -6.4, 2.6], [32.8, -5.6, 2.8], [-35.8, -2, 4], [30.6, -0.6, 2.6]]) tuft(c, x, y, size, random, greens)

  // The bucket under the spout.
  const [bx, by] = BUCKET
  dot(c, bx, by + 0.1, 3.4, 0.7, 'rgb(16 20 18 / 0.45)')
  shape(c, shade(c, [bx - 2.6, 0], [bx + 2.6, 0], [0, '#2b63a6'], [0.3, '#5f99d6'], [1, '#234f87']), [[bx - 2.7, by - 5], [bx + 2.7, by - 5], [bx + 2.1, by], [bx - 2.1, by]])
  dot(c, bx, by, 2.1, 0.42, '#234f87')
  dot(c, bx, by - 5, 2.7, 0.66, '#1d4478')
  dot(c, bx, by - 4.86, 2.3, 0.48, '#9fc0c4')
}

/** What stands in front of the step. */
export function drawFront(c: Ink) {
  const random = seeded('tulsi')
  // A tulsi plant on its own small pillar.
  const [tx, ty] = [-11.4, -5.6]
  dot(c, tx, ty + 0.2, 3.1, 0.6, 'rgb(20 14 12 / 0.4)')
  shape(c, '#a94f33', [[tx - 2.4, ty], [tx - 1.9, ty - 1.2], [tx + 1.9, ty - 1.2], [tx + 2.4, ty]])
  shape(c, '#c4694a', [[tx - 1.5, ty - 1.2], [tx - 1.2, ty - 4.6], [tx + 1.2, ty - 4.6], [tx + 1.5, ty - 1.2]])
  shape(c, 'rgb(60 18 10 / 0.24)', [[tx + 0.4, ty - 1.2], [tx + 0.4, ty - 4.6], [tx + 1.2, ty - 4.6], [tx + 1.5, ty - 1.2]])
  box(c, tx - 1.8, ty - 5.4, 3.6, 0.9, '#d98261', 0.2)
  box(c, tx - 0.42, ty - 3.4, 0.84, 1.3, '#4a2016', 0.42)
  for (let i = 0; i < 26; i++) dot(c, tx + between(random, -1.7, 1.7) * (0.6 + 0.4 * random()), ty - 5.9 - random() ** 0.8 * 3.4, 0.62, 0.42, pick(random, ['#4c8a45', '#3b7440', '#67a356', '#7a5a78']), random() * 3)
}

/** Plants beside the house, each growing up from (0, 0). */
export const drawBanana = (c: Ink, seed: number, tall: number) => small(c, 0, 0, () => banana(c, seeded(`banana ${seed}`), { tall: tall * 10, tones: ['#245046', '#3a7354', '#74a468'] }))

export const drawTree = (c: Ink, seed: number, tall: number, wide: number) => small(c, 0, 0, () => tree(c, seeded(`tree ${seed}`), { tall: tall * 10, wide: wide * 10, tones: LEAVES, stem: 0.3, leaf: 5.4 }))

/** Marigolds, planted along the step for the festival. */
export const drawMarigolds = (c: Ink, seed: number, wide: number) =>
  small(c, 0, 0, () => {
    const random = seeded(`marigolds ${seed}`)
    bush(c, random, { tall: 38, wide: wide * 10, tones: ['#214a3f', '#336650', '#5a8b57'], leaf: 3 })
    for (let i = 0; i < wide * 2.6; i++) {
      const [x, y, r] = [between(random, -0.42, 0.42) * wide * 10, -between(random, 10, 42), between(random, 3.2, 4.6)]
      for (const [size, colour] of [[1, '#b9540f'], [0.78, '#e88420'], [0.42, '#ffb53c']] as const) dot(c, x - (1 - size) * r * 0.3, y - (1 - size) * r * 0.4, r * size, r * size * 0.82, colour)
    }
  })

/** A clump of bamboo, bowing over under the wet. */
export function drawBamboo(c: Ink, tall: number) {
  const random = seeded('bamboo')
  const canes = Array.from({ length: 13 }, (_, i) => ({ foot: (i - 6) * 0.55, lean: (i - 6) * 0.115 + between(random, -0.1, 0.1), tall: tall * between(random, 0.68, 1), back: random() < 0.45 }))
  for (const { foot, lean, tall, back } of [...canes].sort((a, b) => Number(b.back) - Number(a.back))) {
    const at = (t: number): Point => [foot + lean * tall * 0.62 * t ** 2.3, -tall * (t - 0.13 * Math.abs(lean) * t ** 4 * 2.2)]
    for (let k = 0; k < 14; k++) line(c, [at(k / 14), at((k + 0.93) / 14)], 0.62 - k * 0.032, back ? '#3f6650' : k % 2 ? '#7f9a5c' : '#73905a')
    for (let k = 0; k < 26; k++) {
      const [x, y] = at(0.3 + (k / 26) * 0.7)
      const side = random() < 0.5 + lean * 0.5 ? 1 : -1
      const [reach, drop] = [between(random, 1.2, 3.4) * side, between(random, -0.6, 1.4)]
      line(c, [[x, y], [x + reach * 0.6, y - 0.3 + drop * 0.4], [x + reach, y + drop]], 0.09, '#4d7352')
      for (let n = 0; n < 6; n++) {
        const t = 0.35 + (n / 5) * 0.65
        const long = between(random, 0.75, 1.35)
        const turn = Math.PI / 2 - side * between(random, 0.2, 0.95)
        dot(c, x + reach * t + Math.cos(turn) * long, y + drop * t + Math.sin(turn) * long, long, 0.17, back ? pick(random, ['#1f443f', '#295148']) : pick(random, ['#2f5f4a', '#467a54', '#6a9a5e', '#38694e']), turn)
      }
    }
  }
}
