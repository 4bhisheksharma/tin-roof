import { between, lerp, pick, type Random } from './maths.ts'

/**
 * Trees, grass and stones, built up from many small marks the way a painter would:
 * dark ones first, then the middle tones, then the few that catch the sun from the upper left.
 * Everything grows up from the point (0, 0). Each picture is meant to be drawn once and copied.
 */
export type Ink = CanvasRenderingContext2D
type Tones = readonly [dark: string, middle: string, light: string]

function leaf(path: Path2D, x: number, y: number, long: number, wide: number, turn: number) {
  path.moveTo(x + Math.cos(turn) * long, y + Math.sin(turn) * long)
  path.ellipse(x, y, long, wide, turn, 0, Math.PI * 2)
}

/** One clump of leaves. */
function clump(c: Ink, random: Random, x: number, y: number, r: number, tones: Tones, size: number) {
  const passes = [
    { many: 1.5, reach: 1, dx: 0.06, dy: 0.08, size: 1.15 },
    { many: 1.1, reach: 0.88, dx: -0.12, dy: -0.12, size: 1 },
    { many: 0.42, reach: 0.62, dx: -0.3, dy: -0.36, size: 0.86 },
  ]
  passes.forEach(({ many, reach, dx, dy, size: grow }, i) => {
    const path = new Path2D()
    const count = Math.max(6, Math.round(((r * r) / (size * size)) * many * 1.5))
    for (let k = 0; k < count; k++) {
      const turn = random() * Math.PI * 2
      const far = Math.sqrt(random()) * r * reach
      leaf(path, x + dx * r + Math.cos(turn) * far, y + dy * r + Math.sin(turn) * far * 0.86, size * grow * between(random, 0.7, 1.25), size * grow * between(random, 0.42, 0.66), random() * Math.PI)
    }
    c.fillStyle = tones[i]
    c.fill(path)
  })
}

function trunk(c: Ink, random: Random, width: number, height: number, bark: readonly [string, string], limbs = 3) {
  const lean = between(random, -0.06, 0.06) * height
  const side = c.createLinearGradient(-width, 0, width, 0)
  side.addColorStop(0.1, bark[0])
  side.addColorStop(0.8, bark[1])
  c.fillStyle = side
  c.strokeStyle = side
  c.beginPath()
  c.moveTo(-width * 0.95, 1)
  c.quadraticCurveTo(-width * 0.42, -height * 0.12, -width * 0.36 + lean * 0.5, -height * 0.5)
  c.lineTo(-width * 0.2 + lean, -height)
  c.lineTo(width * 0.2 + lean, -height)
  c.lineTo(width * 0.4 + lean * 0.5, -height * 0.5)
  c.quadraticCurveTo(width * 0.46, -height * 0.12, width * 1.05, 1)
  c.fill()
  c.lineCap = 'round'
  for (let i = 0; i < limbs; i++) {
    const from = -height * between(random, 0.5, 0.86)
    const out = (i % 2 ? 1 : -1) * height * between(random, 0.22, 0.42)
    c.lineWidth = width * between(random, 0.28, 0.42)
    c.beginPath()
    c.moveTo(lean * 0.6, from)
    c.quadraticCurveTo(out * 0.4, from - height * 0.1, out, from - height * between(random, 0.26, 0.42))
    c.stroke()
  }
}

export interface Tree {
  /** Height and width of the whole tree. */
  tall: number
  wide: number
  tones: Tones
  bark?: readonly [string, string]
  /** How much of the height is bare trunk. */
  stem?: number
  leaf?: number
  /** Blossom: its colours, dark to light, and how much of it. */
  bloom?: { tones: Tones; many: number; size: number }
}

export function tree(c: Ink, random: Random, { tall, wide, tones, bark = ['#8a6a4a', '#4d3a2c'], stem = 0.36, leaf: size = 2.6, bloom }: Tree) {
  trunk(c, random, wide * 0.055 + 0.8, tall * (stem + 0.28), bark)
  const middle = -tall * (stem + (1 - stem) * 0.5)
  const crown = tall * (1 - stem) * 0.5
  const clumps: Array<[number, number, number]> = [[0, middle, Math.min(wide * 0.34, crown * 0.8)]]
  const many = 8
  for (let i = 0; i < many; i++) {
    const turn = (i / many) * Math.PI * 2 + between(random, -0.25, 0.25)
    const r = Math.min(wide, crown * 2) * between(random, 0.16, 0.25)
    clumps.push([Math.cos(turn) * (wide * 0.5 - r), middle + Math.sin(turn) * (crown - r * 0.9), r])
  }
  // The back of the crown first, then what hangs low and in front.
  clumps.sort((a, b) => a[1] - b[1])
  for (const [x, y, r] of clumps) clump(c, random, x, y, r, tones, size)
  if (!bloom) return
  for (let i = 0; i < bloom.many; i++) {
    const [x, y, r] = pick(random, clumps)
    const turn = random() * Math.PI * 2
    const far = Math.sqrt(random()) * r * 0.9
    const [bx, by] = [x + Math.cos(turn) * far, y + Math.sin(turn) * far * 0.86]
    bloom.tones.forEach((tone, k) => {
      const path = new Path2D()
      for (let p = 0; p < 6 - k; p++) {
        const a = (p / (6 - k)) * Math.PI * 2 + i
        const out = bloom.size * (0.66 - k * 0.2)
        leaf(path, bx + Math.cos(a) * out - k * bloom.size * 0.16, by + Math.sin(a) * out * 0.9 - k * bloom.size * 0.2, bloom.size * (0.52 - k * 0.12), bloom.size * (0.38 - k * 0.09), a)
      }
      c.fillStyle = tone
      c.fill(path)
    })
  }
}

/** A fir or a pine: tiers of drooping boughs round a straight stem. */
export function conifer(c: Ink, random: Random, { tall, wide, tones, bark = ['#7b5c44', '#43332a'], tiers = 13 }: { tall: number; wide: number; tones: Tones; bark?: readonly [string, string]; tiers?: number }) {
  trunk(c, random, wide * 0.045 + 0.6, tall * 0.9, bark, 0)
  for (let tier = tiers; tier >= 0; tier--) {
    const t = tier / tiers
    const y = -tall * lerp(1, 0.13, t ** 0.92)
    const reach = wide * 0.5 * (0.05 + 0.95 * t ** 0.86) * between(random, 0.86, 1.1)
    const boughs = 3 + Math.round(t * 8)
    for (const [pass, tone] of tones.entries()) {
      const path = new Path2D()
      for (let i = 0; i < boughs; i++) {
        const across = boughs === 1 ? 0 : (i / (boughs - 1)) * 2 - 1
        if (pass === 2 && (across > 0.35 || random() < 0.3)) continue
        const x = across * reach * between(random, 0.82, 1.08)
        const drop = tall * (0.05 + 0.055 * Math.abs(across)) * between(random, 0.8, 1.25)
        const lift = pass * tall * 0.008
        const half = (reach / boughs) * between(random, 0.95, 1.5) * (1 - pass * 0.24) + 0.8
        // Each bough hangs from the stem and ends in a ragged tip.
        path.moveTo(x * 0.12, y - tall * 0.045 - lift)
        path.quadraticCurveTo(x * 0.62 - half, y - tall * 0.012 - lift, x - half * 0.7, y + drop * 0.72 - lift)
        path.lineTo(x - half * 0.2, y + drop * 0.62 - lift)
        path.lineTo(x + half * 0.06, y + drop - lift)
        path.lineTo(x + half * 0.34, y + drop * 0.6 - lift)
        path.lineTo(x + half * 0.76, y + drop * 0.7 - lift)
        path.quadraticCurveTo(x * 0.62 + half, y - tall * 0.012 - lift, x * 0.12, y - tall * 0.045 - lift)
      }
      c.fillStyle = tone
      c.fill(path)
    }
  }
}

/** A low bush, or a mat of juniper if it is much wider than it is tall. */
export function bush(c: Ink, random: Random, { tall, wide, tones, leaf: size = 2.1 }: { tall: number; wide: number; tones: Tones; leaf?: number }) {
  const many = 5
  for (let i = 0; i < many; i++) {
    const x = ((i + 0.5) / many - 0.5) * wide * 0.8
    const r = tall * between(random, 0.36, 0.52) * (1 - Math.abs(x / wide) * 0.5)
    clump(c, random, x, -r * 0.8 - (i % 2) * tall * 0.2, r, tones, size)
  }
}

/** A tuft of grass, or a clump of rice. */
export function grass(c: Ink, random: Random, { tall, wide, tones, blades = 18 }: { tall: number; wide: number; tones: Tones; blades?: number }) {
  for (const [pass, tone] of tones.entries()) {
    const path = new Path2D()
    for (let i = 0; i < blades * (1 - pass * 0.25); i++) {
      const x = between(random, -0.24, 0.24) * wide
      const tipX = x + between(random, -0.42, 0.42) * wide
      const tipY = -tall * between(random, 0.5, 1) * (1 - Math.abs(tipX - x) / wide / 1.6)
      const thick = between(random, 0.5, 0.95)
      path.moveTo(x - thick, 0)
      path.quadraticCurveTo(x - thick * 0.6, tipY * 0.6, tipX, tipY)
      path.quadraticCurveTo(x + thick * 1.2, tipY * 0.55, x + thick, 0)
    }
    c.fillStyle = tone
    c.fill(path)
  }
}

/** A banana plant: tall paddles that arch over under their own weight, torn here and there by the wind. */
export function banana(c: Ink, random: Random, { tall, tones }: { tall: number; tones: Tones }) {
  const neck = -tall * 0.34
  const stalk = c.createLinearGradient(-tall * 0.05, 0, tall * 0.05, 0)
  stalk.addColorStop(0, '#a3ab5c')
  stalk.addColorStop(1, '#5d6b34')
  c.fillStyle = stalk
  c.beginPath()
  c.moveTo(-tall * 0.055, 0)
  c.quadraticCurveTo(-tall * 0.03, neck * 0.5, -tall * 0.024, neck)
  c.lineTo(tall * 0.024, neck)
  c.quadraticCurveTo(tall * 0.032, neck * 0.5, tall * 0.06, 0)
  c.fill()
  // How far each leaf leans, from the ones behind to the ones in front.
  const leaves = [-0.12, 0.2, -0.5, 0.56, -0.86, 0.92, -0.3, 0.36]
  leaves.forEach((tilt, i) => {
    const lean = tilt + between(random, -0.09, 0.09)
    const long = tall * between(random, 0.6, 0.74) * (i > 5 ? 0.8 : 1)
    const [bx, by] = [lean * long * 0.36, neck - long * (0.86 - Math.abs(lean) * 0.18)]
    const [tx, ty] = [lean * long * 0.98, neck - long * (0.94 - lean * lean * 1.05)]
    const at = (t: number): [number, number] => [2 * t * (1 - t) * bx + t * t * tx, (1 - t) ** 2 * neck + 2 * t * (1 - t) * by + t * t * ty]
    for (const side of [1, -1]) {
      const upper = side > 0 === lean < 0
      c.fillStyle = tones[upper ? (i > 3 ? 2 : 1) : i > 3 ? 1 : 0]
      c.beginPath()
      for (let k = 0; k <= 12; k++) c.lineTo(...at(k / 12))
      for (let k = 12; k >= 0; k--) {
        const t = k / 12
        const [x, y] = at(t)
        const [nx, ny] = at(Math.min(1, t + 0.02))
        const [px, py] = at(Math.max(0, t - 0.02))
        const turn = Math.atan2(ny - py, nx - px)
        const torn = k > 3 && k < 11 && roughly(i, k, side) ? 0.66 : 1
        const wide = Math.sin(Math.PI * Math.min(1, Math.max(0, t * 0.88 + 0.03))) ** 0.62 * long * 0.105 * torn
        c.lineTo(x - Math.sin(turn) * wide * side, y + Math.cos(turn) * wide * side)
      }
      c.fill()
    }
    c.strokeStyle = tones[2]
    c.globalAlpha = 0.75
    c.lineWidth = tall * 0.01
    c.beginPath()
    c.moveTo(0, neck)
    c.quadraticCurveTo(bx, by, tx, ty)
    c.stroke()
    c.globalAlpha = 1
  })
}
const roughly = (a: number, b: number, d: number) => (Math.imul(a * 31 + b * 17 + d * 7 + 90, 2654435761) >>> 29) === 1

/** A boulder, with its faces lit one by one and snow on top if there is any. */
export function rock(c: Ink, random: Random, { tall, wide, tones, snow }: { tall: number; wide: number; tones: Tones; snow?: readonly [string, string] }) {
  const crest: Array<[number, number]> = []
  const steps = 7
  const summit = between(random, 0.36, 0.6)
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const rise = t < summit ? t / summit : (1 - t) / (1 - summit)
    crest.push([(t - 0.5) * wide, i === 0 || i === steps ? 0 : -tall * Math.min(1, rise ** 0.5) * between(random, 0.72, 1)])
  }
  const outline = new Path2D()
  for (const point of crest) outline.lineTo(...point)
  outline.lineTo(wide * 0.3, tall * 0.05)
  outline.lineTo(-wide * 0.34, tall * 0.05)
  outline.closePath()
  const body = c.createLinearGradient(-wide * 0.4, -tall, wide * 0.42, 0)
  body.addColorStop(0, tones[2])
  body.addColorStop(0.45, tones[1])
  body.addColorStop(1, tones[0])
  c.save()
  c.fillStyle = body
  c.fill(outline)
  c.clip(outline)
  // Faces, each turned its own way, brighter towards the upper left.
  for (let i = 0; i < 16; i++) {
    const x = between(random, -0.5, 0.46) * wide
    const y = -random() * tall
    const lit = 0.5 - x / wide - (y / tall + 0.5) * 0.7 + between(random, -0.32, 0.32)
    c.fillStyle = tones[lit > 0.62 ? 2 : lit > 0.34 ? 1 : 0]
    c.globalAlpha = 0.5
    c.beginPath()
    const corners = 4 + Math.floor(random() * 2)
    for (let k = 0; k < corners; k++) {
      const turn = (k / corners) * Math.PI * 2 + between(random, 0, 0.7)
      const out = between(random, 0.13, 0.24) * wide
      c.lineTo(x + Math.cos(turn) * out, y + Math.sin(turn) * out * 0.8)
    }
    c.fill()
  }
  const grit = new Path2D()
  for (let i = 0; i < wide * 0.5; i++) leaf(grit, between(random, -0.5, 0.5) * wide, -random() * tall, between(random, 0.3, 0.9), 0.4, random() * 3)
  c.globalAlpha = 0.28
  c.fillStyle = tones[0]
  c.fill(grit)
  if (snow) {
    c.globalAlpha = 1
    for (const [k, tone] of [snow[1], snow[0]].entries()) {
      c.fillStyle = tone
      c.beginPath()
      crest.forEach(([x, y]) => c.lineTo(x, y - 2))
      for (let i = steps; i >= 0; i--) {
        const [x, y] = crest[i]
        const deep = tall * between(random, 0.12, i % 2 ? 0.5 : 0.24) * (1 - k * 0.34)
        c.lineTo(x + wide * 0.03, y + deep)
        if (i) c.lineTo(lerp(x, crest[i - 1][0], 0.5), lerp(y, crest[i - 1][1], 0.5) + deep * 0.34)
      }
      c.fill()
    }
  }
  c.restore()
}
