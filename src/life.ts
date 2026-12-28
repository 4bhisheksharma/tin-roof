import { clamp, lerp, seeded } from './kit/maths.ts'
import { box, dot, FLOOR, glow, HEARTH, line, puddles, RIDGE, shade, shape, type Ink } from './house.ts'

/** Grandfather on his cot. `breath` is how full his lungs are, from 0 to 1. */
export const COT = [-20.5, FLOOR] as const
export function drawSleeper(c: Ink, breath: number) {
  c.save()
  c.translate(...COT)
  // The cot: a wooden frame strung with rope.
  for (const x of [-7.4, 6.6]) {
    box(c, x, -2.9, 0.95, 2.95, '#5a3525', 0.2)
    box(c, x, -2.9, 0.3, 2.95, 'rgb(255 255 255 / 0.12)', 0.1)
  }
  box(c, -8, -3.2, 16.1, 0.95, '#7a4d33', 0.4)
  for (let x = -7; x < 7; x += 0.8) line(c, [[x, -3.1], [x + 0.45, -2.35]], 0.18, '#d8c48c')
  box(c, -7.5, -4.2, 15.1, 1.15, '#ddd0ad', 0.5)
  box(c, -7.3, -5.7, 4.6, 1.9, '#efe8d6', 0.9)
  box(c, -7.3, -4.5, 4.6, 0.7, 'rgb(120 96 60 / 0.2)', 0.4)

  // His head on the pillow, facing us, with the top of it pointing left.
  const skin = '#bd855a'
  c.save()
  c.translate(-4.55, -6.6)
  c.rotate(-1.28)
  for (const side of [-1, 1]) dot(c, side * 1.72, 0.15, 0.4, 0.55, '#a9744c')
  dot(c, 0, 0, 1.78, 1.95, skin)
  for (const side of [-1, 1]) {
    dot(c, side * 1.05, 0.62, 0.42, 0.3, 'rgb(196 92 70 / 0.35)')
    line(c, [[side * 1.05, -0.05], [side * 0.72, 0.14], [side * 0.36, 0]], 0.17, '#5a3825')
    line(c, [[side * 1.12, -0.58], [side * 0.72, -0.74], [side * 0.34, -0.55]], 0.3, '#efece4')
  }
  dot(c, 0, 1.36, 0.26, 0.12 + breath * 0.24, '#6b2f28')
  for (const side of [-1, 1]) dot(c, side * 0.55, 0.92, 0.68, 0.27, '#f4f1ea', side * 0.32)
  dot(c, 0, 0.5, 0.34, 0.4, '#a9744c')
  // A Dhaka topi.
  c.beginPath()
  c.moveTo(-1.72, -0.72)
  c.lineTo(-1.42, -2.3)
  c.quadraticCurveTo(0, -3.3, 1.5, -2.45)
  c.lineTo(1.72, -0.72)
  c.quadraticCurveTo(0, -1.35, -1.72, -0.72)
  c.fillStyle = '#b8304a'
  c.fill()
  c.clip()
  for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) {
    const [px, py] = [-1.75 + x * 0.7 + (y % 2) * 0.35, -2.9 + y * 0.52]
    shape(c, (x + y * 2) % 3 ? '#f0dfb6' : '#2f7a82', [[px, py - 0.2], [px + 0.2, py], [px, py + 0.2], [px - 0.2, py]])
  }
  c.restore()

  // The quilt, going up and down.
  const up = breath * 0.95
  c.beginPath()
  c.moveTo(-2.9, -4)
  c.bezierCurveTo(-2.9, -6.2 - up * 0.4, -1.6, -7.1 - up, 0.4, -7.1 - up)
  c.bezierCurveTo(2.2, -7.1 - up, 2.8, -5.9 - up * 0.3, 4.2, -5.9)
  c.bezierCurveTo(5.4, -5.9, 5.8, -6.9, 6.8, -6.8)
  c.bezierCurveTo(7.9, -6.6, 7.8, -4.8, 7.7, -3.3)
  c.lineTo(-2.7, -3.3)
  c.closePath()
  c.save()
  c.fillStyle = shade(c, [0, -8], [0, -3.3], [0, '#d95f6e'], [1, '#a63a52'])
  c.fill()
  c.clip()
  const random = seeded('quilt')
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 9; x++) {
      const [px, py] = [-2.4 + x * 1.32 + (y % 2) * 0.66, -6.6 + y * 1.15 - up * clamp(1 - Math.abs(x * 1.32 - 2.8) / 3.4) * (1 - y * 0.2)]
      const tone = random() < 0.5 ? '#f3c9a2' : '#7f2743'
      for (let k = 0; k < 4; k++) dot(c, px + Math.cos(k * 1.57) * 0.24, py + Math.sin(k * 1.57) * 0.24, 0.17, 0.17, tone)
    }
  c.restore()
  line(c, [[-2.75, -4.9], [-2.9, -4.1], [-2.7, -3.35]], 0.42, '#f1e6cd')
  // One hand on top of it all.
  c.save()
  c.translate(-0.3, -6.5 - up)
  c.rotate(0.12)
  box(c, -1.9, -0.66, 2.9, 1.15, '#f0ede2', 0.55)
  dot(c, 1.35, -0.1, 0.78, 0.58, skin)
  c.restore()
  c.restore()
}

/** The radio on its stool. `beat` makes the speaker jump. */
export const RADIO = [-6.4, FLOOR] as const
export function drawRadio(c: Ink, on: number, beat: number) {
  c.save()
  c.translate(...RADIO)
  for (const x of [-1.75, 1.2]) box(c, x, -3.1, 0.55, 3.1, '#5a3525')
  box(c, -2.2, -3.7, 4.4, 0.75, '#7a4d33', 0.2)
  line(c, [[1.35, -6.6], [2.5, -11.2]], 0.17, '#cfd6d4')
  dot(c, 2.5, -11.2, 0.22, 0.22, '#e8ecea')
  box(c, -2.05, -6.8, 4.1, 3.1, '#c23f35', 0.45)
  box(c, -2.05, -6.8, 4.1, 0.9, '#dc5b4b', 0.45)
  box(c, -1.75, -5.95, 3.5, 1.95, '#efe3c6', 0.25)
  dot(c, -0.75, -4.98, 0.82 + beat * 0.07, 0.82 + beat * 0.07, '#5b4638')
  dot(c, -0.75, -4.98, 0.5 + beat * 0.09, 0.5 + beat * 0.09, '#8a7460')
  box(c, 0.4, -5.65, 1.1, 0.46, on ? '#ffd873' : '#8d8369', 0.1)
  line(c, [[0.72 + on * 0.4, -5.62], [0.72 + on * 0.4, -5.22]], 0.12, '#c23f35')
  for (const x of [0.62, 1.3]) dot(c, x, -4.55, 0.26, 0.26, '#5b4638')
  line(c, [[-1.4, -6.8], [-1.2, -7.5], [1, -7.5], [1.2, -6.8]], 0.24, '#8e2c26')
  c.restore()
}

/** A flame that never holds still. */
export function drawFire(c: Ink, size: number, time: number) {
  const [x, y] = HEARTH
  // Two sticks, fed in from the front.
  for (const [dx, lean] of [[-1.5, 0.5], [1.4, -0.4]]) line(c, [[x + dx * 2, y + 0.9], [x + dx * 0.4 + lean * 0.3, y - 0.5]], 0.62, '#5a3525')
  if (size <= 0) return
  for (const [colour, width, height, off] of [['#e8622a', 1, 1, 0], ['#f79a33', 0.72, 0.76, 2], ['#ffe08a', 0.4, 0.46, 4]] as const) {
    c.fillStyle = colour
    c.beginPath()
    for (let i = -1; i <= 1; i++) {
      const tall = (2.5 - Math.abs(i) * 0.75) * height * (0.55 + size * 0.45) * (0.84 + 0.22 * Math.sin(time * (9 + i * 2.3) + off + i * 2))
      const lean = Math.sin(time * 5.3 + i * 1.7 + off) * 0.3
      const [bx, w] = [x + i * 1.05, 0.95 * width]
      c.moveTo(bx - w, y)
      c.bezierCurveTo(bx - w * 1.05, y - tall * 0.5, bx + lean - w * 0.2, y - tall * 0.6, bx + lean, y - tall)
      c.bezierCurveTo(bx + lean + w * 0.25, y - tall * 0.6, bx + w * 1.05, y - tall * 0.5, bx + w, y)
    }
    c.fill()
  }
}

/** Rice on the stove. `lift` is how hard it is boiling, from 0 to 1. */
export const SPOUT = [HEARTH[0] - 0.2, HEARTH[1] - 7.4] as const
export function drawPot(c: Ink, lift: number, time: number) {
  const rattle = lift * Math.max(0, Math.sin(time * 5.3) * Math.sin(time * 1.7))
  c.save()
  c.translate(HEARTH[0], HEARTH[1] - 3.2)
  c.fillStyle = shade(c, [-3, 0], [3, 0], [0, '#6d5a4c'], [0.22, '#e9d3ae'], [0.5, '#b08d66'], [1, '#54423a'])
  c.beginPath()
  c.moveTo(-2.3, -3.2)
  c.bezierCurveTo(-3.9, -2.4, -3.5, 0, -1.7, 0)
  c.lineTo(1.7, 0)
  c.bezierCurveTo(3.5, 0, 3.9, -2.4, 2.3, -3.2)
  c.fill()
  // Soot where the flames lick it.
  c.fillStyle = shade(c, [0, -1.4], [0, 0], [0, 'rgb(30 20 18 / 0)'], [1, 'rgb(30 20 18 / 0.7)'])
  c.fillRect(-3.1, -1.4, 6.2, 1.4)
  box(c, -2.75, -3.6, 5.5, 0.55, '#d9bf96', 0.27)
  c.translate(0, -rattle * 0.24)
  c.rotate(rattle * 0.035)
  c.fillStyle = shade(c, [-2.4, 0], [2.4, 0], [0, '#8d7a68'], [0.3, '#f1e2c4'], [1, '#7d6350'])
  c.beginPath()
  c.moveTo(-2.45, -3.6)
  c.quadraticCurveTo(0, -5.1, 2.45, -3.6)
  c.fill()
  dot(c, 0, -4.6, 0.46, 0.38, '#5a4030')
  c.restore()
}

/** An owl keeping dry under nothing at all, on the ridge. `hoot` puffs up its chest, `turn` is where it looks. */
export const OWL = [-19.5, RIDGE - 0.7] as const
export function drawOwl(c: Ink, hoot: number, turn: number, shut: number) {
  c.save()
  c.translate(...OWL)
  c.scale(1.12, 1.12)
  const [coat, dark, pale] = ['#8a6b52', '#5f4738', '#d9bf98']
  shape(c, dark, [[-0.7, -0.4], [0.7, -0.4], [0.45, 1.3], [-0.45, 1.3]])
  dot(c, 0, -1.7, 1.4 + hoot * 0.16, 1.95, coat)
  for (const side of [-1, 1]) dot(c, side * (1.12 + hoot * 0.12), -1.6, 0.44, 1.5, dark, side * -0.12)
  dot(c, 0, -1.45, 0.86 + hoot * 0.22, 1.45, pale)
  for (let y = 0; y < 4; y++) for (let x = -1; x < 2; x++) dot(c, x * 0.42 + (y % 2 ? 0.2 : 0), -2.15 + y * 0.42, 0.09, 0.15, coat)
  for (const side of [-0.45, 0.45]) dot(c, side, 0.16, 0.28, 0.17, '#d99a3e')
  c.translate(turn * 0.24, -3.55 - hoot * 0.1)
  c.rotate(turn * 0.08)
  dot(c, 0, 0, 1.38, 1.14, coat)
  for (const side of [-1, 1]) {
    shape(c, dark, [[side * 0.5, -0.9], [side * 1.28, -1.65], [side * 1.24, -0.4]])
    const x = side * 0.52 + turn * 0.16
    dot(c, x, 0.02, 0.6, 0.62, pale)
    if (shut) line(c, [[x - 0.32, 0.06], [x, 0.2], [x + 0.32, 0.06]], 0.13, dark)
    else {
      dot(c, x, 0, 0.4, 0.4, '#f0b23c')
      dot(c, x + turn * 0.08, 0, 0.23, 0.23, '#1d1512')
      dot(c, x + turn * 0.08 - 0.08, -0.09, 0.07, 0.07, '#fff')
    }
  }
  shape(c, '#4a3a2e', [[turn * 0.2 - 0.17, 0.2], [turn * 0.2 + 0.17, 0.2], [turn * 0.2, 0.62]])
  c.restore()
}

/** The dog, who minds nothing. Wakes for a moment if someone says hello. */
export const DOG = [0.9, FLOOR] as const
export function drawDog(c: Ink, breath: number, awake: number, time: number) {
  const [coat, dark, pale] = ['#b98350', '#8f5f38', '#e6cfa8']
  c.save()
  c.translate(...DOG)
  dot(c, 0.6, 0, 5.4, 0.42, 'rgb(40 14 8 / 0.4)')
  // Tail first, then a body curled up out of the wet.
  c.save()
  c.translate(4.6, -1.6)
  c.rotate(Math.sin(time * 9) * 0.22 * awake)
  line(c, [[0, 0.6], [1.3, 0.1], [1.7, -1.2], [0.9, -1.9]], 0.95, coat)
  dot(c, 0.9, -1.9, 0.5, 0.5, pale)
  c.restore()
  dot(c, 1.4, -1.5 - breath * 0.1, 4, 1.62 + breath * 0.12, coat)
  dot(c, 3.4, -1.45, 2, 1.5, coat)
  dot(c, 1.2, -0.7, 3, 0.7, pale)
  dot(c, 2.8, -0.42, 1.8, 0.46, coat)
  c.save()
  // The head lies on its paws until there's something to say.
  c.translate(-2.3, lerp(-1.4, -3, awake))
  c.rotate(lerp(0.1, -0.24, awake))
  line(c, [[1.6, 0.8], [0.2, 0.1]], 1.7, coat)
  dot(c, 0, 0, 1.55, 1.32, coat)
  dot(c, -1.35, 0.42, 1.15, 0.62, pale)
  dot(c, -2.32, 0.08, 0.36, 0.3, '#2a1c16')
  if (awake > 0.4) dot(c, -0.62, -0.32, 0.22, 0.27, '#2a1c16')
  else line(c, [[-0.95, -0.26], [-0.6, -0.16], [-0.3, -0.3]], 0.17, '#3a261b')
  shape(c, dark, [[0.1, -1], [1.3, -1.9], [1.75, 0.3], [0.9, 0.2]])
  c.restore()
  dot(c, -2.6, -0.34, 1.6, 0.42, pale)
  c.restore()
}

/** A frog. `puff` blows up its throat. */
export const FROGS = [[-27, -3.6, 1.25, 1], [21.4, -2.5, 1.05, -1], [6.6, -5.9, 0.85, 1]] as const
export function drawFrog(c: Ink, x: number, y: number, size: number, facing: number, puff: number) {
  c.save()
  c.translate(x, y)
  c.scale(size * facing, size)
  const [skin, dark] = ['#7d9b3c', '#5c7829']
  dot(c, 0, 0.1, 2.1, 0.4, 'rgb(16 26 20 / 0.42)')
  dot(c, -1.25, -0.55, 0.85, 0.62, dark, 0.4)
  dot(c, -0.1, -1, 1.65, 1.02, skin, -0.22)
  if (puff > 0.02) {
    dot(c, 1.1, -0.5 + puff * 0.1, 0.5 + puff * 0.75, 0.4 + puff * 0.62, '#e6dc9a')
    dot(c, 1.35, -0.7 + puff * 0.1, 0.2 + puff * 0.26, 0.12 + puff * 0.2, 'rgb(255 255 240 / 0.6)')
  }
  dot(c, 0.2, -0.45, 1.25, 0.5, '#cfd08a')
  dot(c, 1, -1.35, 0.98, 0.64, skin, -0.12)
  line(c, [[0.5, -1.02], [1.3, -0.98], [1.88, -1.2]], 0.13, '#3f5320')
  dot(c, 0.95, -1.95, 0.46, 0.46, skin)
  dot(c, 1.05, -2, 0.33, 0.33, '#f2d25c')
  dot(c, 1.1, -2, 0.2, 0.13, '#1d2412')
  line(c, [[0.7, -0.5], [0.95, 0], [1.5, 0.02]], 0.36, dark)
  line(c, [[-1.6, -0.2], [-0.7, 0.02], [-0.1, 0]], 0.42, dark)
  c.restore()
}

/** A cricket on a blade of grass. */
export const CRICKET = [-33.4, -10.2] as const
export function drawCricket(c: Ink, buzz: number, sway: number) {
  c.save()
  c.translate(...CRICKET)
  c.rotate(sway * 0.05)
  c.fillStyle = '#5d8f52'
  c.beginPath()
  c.moveTo(-0.4, 5)
  c.quadraticCurveTo(-0.6, 1.4, 1.9, -1.1)
  c.quadraticCurveTo(0.6, 1.8, 0.3, 5)
  c.fill()
  c.translate(0.1, -0.1)
  c.rotate(-0.62)
  line(c, [[-0.5, 0.1], [-1.35, -1.25], [-1.75, 0.45]], 0.22, '#4a2c1a')
  line(c, [[0.2, 0.2], [0.35, 0.75]], 0.16, '#4a2c1a')
  line(c, [[0.7, 0.2], [0.95, 0.7]], 0.16, '#4a2c1a')
  dot(c, 0, 0, 1.3, 0.46, '#6e4526')
  c.save()
  c.rotate(-0.1 - buzz * 0.22)
  dot(c, -0.3, -0.24, 1.1, 0.24, '#a87a48')
  c.restore()
  dot(c, 1.3, -0.1, 0.46, 0.42, '#4a2c1a')
  line(c, [[1.55, -0.35], [2.5, -1.25]], 0.09, '#4a2c1a')
  line(c, [[1.6, -0.25], [2.85, -0.8]], 0.09, '#4a2c1a')
  c.restore()
}

/** Light from the windows and the fire: on the wall, out over the step, and lying in the wet. */
export function drawLamps(c: Ink, fire: number, lamp: number, flicker: number) {
  c.save()
  c.globalCompositeOperation = 'lighter'
  if (lamp > 0) {
    glow(c, -17.9, -26.8, 19, '255 186 100', 0.34 * lamp)
    pool(c, -18, -7.4, 17, 3.4, '255 176 92', 0.3 * lamp)
  }
  if (fire > 0) {
    glow(c, HEARTH[0], HEARTH[1] - 1.2, 9 + flicker, '255 150 60', 0.62 * fire)
    glow(c, HEARTH[0], HEARTH[1] + 1, 27 + flicker * 2, '255 136 54', 0.25 * fire)
    pool(c, HEARTH[0], -7.2, 20, 3.8, '255 150 66', 0.4 * fire)
  }
  // Each puddle holds a broken piece of the window above it.
  c.beginPath()
  for (const [x, y, rx, ry] of puddles) c.ellipse(x, y, rx * 0.8, ry * 0.95, 0, 0, 7)
  c.clip()
  for (const [x, much, colour] of [[-18, lamp, '255 196 116'], [HEARTH[0], fire, '255 160 80']] as const) {
    if (much <= 0) continue
    for (let i = 0; i < 7; i++) {
      const y = -5.2 + i * 0.78
      dot(c, x + Math.sin(i * 2.4 + flicker * 0.5) * 0.9, y, 3.6 - i * 0.2, 0.22, `rgb(${colour} / ${0.34 * Math.min(1, much)})`)
    }
  }
  c.restore()
}

function pool(c: Ink, x: number, y: number, rx: number, ry: number, colour: string, strength: number) {
  c.save()
  c.translate(x, y)
  c.scale(1, ry / rx)
  glow(c, 0, 0, rx, colour, strength)
  c.restore()
}
