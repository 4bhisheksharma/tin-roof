import { between, lerp, pick, seeded, type Random } from './kit/maths.ts'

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

function ridge(c: Ink, colour: string, wide: number, base: number, size: number, rough: number, seed: string, deep: number, mist?: string) {
  const random = seeded(seed)
  const waves = Array.from({ length: 5 }, (_, i) => [rough * (i + 1) ** 1.25 * between(random, 0.8, 1.2), random() * 7, 1 / (i + 1) ** 1.1])
  const top = (x: number) => base - size * waves.reduce((sum, [f, p, a]) => sum + Math.sin(x * f + p) * a, 0) * 0.42
  c.fillStyle = mist ? shade(c, [0, base - size], [0, base + deep * 0.72], [0, colour], [1, mist]) : colour
  c.beginPath()
  c.moveTo(-wide - 4, base + deep)
  for (let x = -wide - 4; x <= wide + 4; x += 1.5) c.lineTo(x, top(x))
  c.lineTo(wide + 4, base + deep)
  c.fill()
  return top
}

/** Rice terraces: each step is a ledge of green over a strip of water with the sky in it. */
function terraces(c: Ink, wide: number, top: (x: number) => number) {
  for (let row = 0; row < 7; row++) {
    const drop = 2.8 + row * 2.3 + row * row * 0.12
    for (const [width, colour, down] of [[0.85, 'rgb(196 214 199 / 0.34)', 0], [0.5, 'rgb(28 66 48 / 0.42)', 0.72]] as const) {
      c.strokeStyle = colour
      c.lineWidth = width
      c.beginPath()
      for (let x = -wide - 4; x <= wide + 4; x += 2) c.lineTo(x, top(x) * (1 - row * 0.035) - 43 * row * 0.035 + drop + down + Math.sin(x * 0.19 + row * 1.9) * 0.55)
      c.stroke()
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

function conifer(c: Ink, x: number, y: number, size: number, colour: string) {
  for (let i = 0; i < 4; i++) {
    const w = size * (0.17 + i * 0.075)
    const top = y - size + i * size * 0.2
    shape(c, colour, [[x, top], [x + w, top + size * 0.36], [x + w * 0.4, top + size * 0.32], [x, top + size * 0.38], [x - w * 0.4, top + size * 0.32], [x - w, top + size * 0.36]])
  }
}

/** Sky, hills and mist. `clear` is how far up the picture goes before the toolbar. */
export function drawHills(c: Ink, wide: number, high: number, clear: number) {
  c.fillStyle = shade(c, [0, -high], [0, -34], [0, '#4c626f'], [0.42, '#7b9095'], [0.78, '#b9c0b1'], [1, '#e2d6b6'])
  c.fillRect(-wide - 1, -high - 1, wide * 2 + 2, high + 40)
  ridge(c, '#8fa3a5', wide, -57, 9, 0.034, 'far', 40, '#c9cebd')
  ridge(c, '#6f8e8a', wide, -51, 8, 0.045, 'middle', 34, '#b4c3b4')
  const near = ridge(c, '#4f7a67', wide, -44, 9, 0.036, 'near 3', 44, '#7d9c86')
  terraces(c, wide, near)
  // The temple has a hill to itself.
  const [tx, ty] = templeAt(wide, clear)
  const foot = -26 - ty
  c.save()
  c.translate(tx, ty)
  c.fillStyle = shade(c, [0, 0], [0, foot], [0, '#3e6755'], [1, '#5f8570'])
  c.beginPath()
  c.moveTo(-27, foot)
  c.bezierCurveTo(-17, foot * 0.55, -11, 0.8, -3.5, 0.8)
  c.lineTo(3.5, 0.8)
  c.bezierCurveTo(11, 0.9, 17, foot * 0.5, 30, foot)
  c.fill()
  const random = seeded('pines')
  for (const [t, size] of [[-0.42, 7], [-0.56, 6.2], [0.4, 6.4], [0.53, 7.2], [-0.72, 6.6], [0.7, 5.6]]) {
    const down = Math.abs(t) ** 1.9
    conifer(c, t * 23, down * foot + 1.4, size * between(random, 0.9, 1.1), '#2f5747')
  }
  temple(c)
  c.restore()
  ridge(c, '#3f6b55', wide, -33, 4, 0.06, 'close', 40)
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
const GROUND = '#16312a'

/** The yard, down to the bottom of the page, where it's dark enough to put controls on. */
export function drawYard(c: Ink, wide: number, deep: number) {
  const random = seeded('yard')
  box(c, -wide - 1, -11.4, wide * 2 + 2, deep + 12.4, shade(c, [0, -11.4], [0, 1.4], [0, '#4f7450'], [0.28, '#3b5f45'], [0.72, '#24483a'], [1, GROUND]))
  // Bare earth in front of the step, worn by feet.
  c.fillStyle = shade(c, [0, -9], [0, 0], [0, '#7d4e38'], [0.6, '#573c30'], [1, 'rgb(40 52 42 / 0)'])
  c.beginPath()
  c.moveTo(-36, -8.6)
  c.lineTo(36, -8.6)
  c.bezierCurveTo(46, -4.4, 30, -0.4, 12, -0.6)
  c.bezierCurveTo(-8, 0, -30, 0.4, -40, -3)
  c.bezierCurveTo(-44, -5, -40, -7.6, -36, -8.6)
  c.fill()
  for (const [x, y, rx, ry] of puddles) {
    for (const [grow, down, colour] of [[1.05, 0.14, 'rgb(24 20 16 / 0.34)'], [1, 0, shade(c, [0, y - ry], [0, y + ry], [0, '#9cafa8'], [0.55, '#728d8a'], [1, '#4d6c69'])]] as const) {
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
  const greens = ['#4f7f4a', '#3f6e42', '#5d8f52', '#356040'] as const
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

/** A banana plant. `sway` runs from about -1 to 1. */
export function drawBanana(c: Ink, x: number, y: number, size: number, sway: number, dark = false) {
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  const [stalk, leaf, light] = dark ? ['#3f5b3f', '#2f5f42', '#417a50'] : ['#7c8f55', '#3f8248', '#62a65a']
  c.fillStyle = stalk
  c.beginPath()
  c.moveTo(-0.9, 0)
  c.quadraticCurveTo(-0.5, -7, sway * 0.8 - 0.35, -13)
  c.lineTo(sway * 0.8 + 0.4, -13)
  c.quadraticCurveTo(0.6, -7, 1, 0)
  c.fill()
  c.translate(sway * 0.8, -13)
  for (const [turn, length, i] of [[-1.35, 9, 0], [1.42, 9.4, 1], [-0.78, 11, 2], [0.86, 11.4, 3], [-0.16, 12, 4], [0.32, 10.4, 5]]) {
    c.save()
    c.rotate(turn + sway * (0.13 + i * 0.012))
    // Each leaf arches over under its own weight, and the rain has split its edges.
    const bend = Math.sign(turn || 1) * (3 + Math.abs(turn) * 1.3) + sway * 1.1
    c.fillStyle = leaf
    c.beginPath()
    c.moveTo(0, 0)
    c.bezierCurveTo(-2.3, -length * 0.4, bend * 0.4 - 2.1, -length * 0.8, bend, -length)
    c.bezierCurveTo(bend * 0.5 + 2, -length * 0.72, 2.3, -length * 0.34, 0, 0)
    c.fill()
    c.fillStyle = light
    c.beginPath()
    c.moveTo(0, 0)
    c.bezierCurveTo(-2.3, -length * 0.4, bend * 0.4 - 2.1, -length * 0.8, bend, -length)
    c.bezierCurveTo(bend * 0.34, -length * 0.74, 0.1, -length * 0.4, 0, 0)
    c.fill()
    c.strokeStyle = dark ? 'rgb(190 215 180 / 0.24)' : 'rgb(225 240 190 / 0.6)'
    c.lineWidth = 0.18
    c.beginPath()
    c.moveTo(0, 0)
    c.bezierCurveTo(0, -length * 0.4, bend * 0.4, -length * 0.78, bend, -length)
    c.stroke()
    c.restore()
  }
  c.restore()
}

/** A clump of bamboo, bowing over. */
export function drawBamboo(c: Ink, x: number, y: number, size: number, sway: number) {
  const random = seeded('bamboo')
  for (let i = 0; i < 9; i++) {
    const [foot, lean, tall] = [x + (i - 4) * 0.8 * size, (i - 4) * 0.17 + between(random, -0.14, 0.14) + sway * 0.12, between(random, 25, 36) * size]
    const at = (t: number): Point => [foot + lean * tall * 0.75 * t ** 2.4, y - tall * t * (1 - 0.1 * Math.abs(lean) * t * t)]
    const cane = i % 2 ? '#6b8f52' : '#54794a'
    line(c, Array.from({ length: 10 }, (_, k) => at(k / 9)), 0.62 * size, cane)
    for (let k = 1; k < 9; k++) dot(c, ...at(k / 9), 0.42 * size, 0.13 * size, 'rgb(230 240 200 / 0.4)')
    for (let k = 0; k < 11; k++) {
      // Leaves grow in fans at the joints, out and then down.
      const [lx, ly] = at(0.42 + (k / 11) * 0.58)
      const side = random() < 0.5 + lean * 0.4 ? 1 : -1
      for (let n = 0; n < 4; n++) {
        c.save()
        c.translate(lx, ly)
        c.rotate(-side * (0.55 + n * 0.32 + between(random, -0.1, 0.1)) + sway * 0.1)
        const length = between(random, 1.5, 2.3) * size
        dot(c, 0, length, 0.3 * size, length, pick(random, ['#3f6f44', '#558a50', '#6a9c58', '#35603d']))
        c.restore()
      }
    }
  }
}
