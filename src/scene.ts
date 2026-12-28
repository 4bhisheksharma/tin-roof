import { calm, eachFrame, fitCanvas } from './kit/frame.ts'
import { between, clamp, ease, lerp, portion, seeded, smooth } from './kit/maths.ts'
import { BUCKET, dot, drawBamboo, drawBanana, drawFront, drawHills, drawMarigolds, drawTree, drawHouse, drawYard, EAVE, EDGE, HEARTH, KITCHEN, puddles, RIDGE, templeAt, WINDOW, type Ink } from './house.ts'
import { COT, CRICKET, DOG, drawCricket, drawDog, drawFire, drawFrog, drawLamps, drawOwl, drawPot, drawRadio, drawSleeper, FROGS, OWL, RADIO, SPOUT } from './life.ts'
import { FROG_LOOP, frogCalls, parts, silence, SNORE, type Mix, type Part } from './parts.ts'
import { clock, happenings, radioPulse } from './sound.ts'

export interface Scene {
  set: (mix: Mix) => void
  /** Puts the lamps out, from 0 to 1. */
  darken: (night: number) => void
  dispose: () => void
}

interface Drop {
  x: number
  y: number
  near: boolean
  speed: number
}
interface Mark {
  x: number
  y: number
  age: number
  life: number
  size: number
}

/** What can be tapped, smallest first: [part, x, y, how far away still counts]. */
type Spot = [Part | 'hello', number, number, number]

export function createScene(canvas: HTMLCanvasElement, hole: HTMLElement, bar: () => number, tap: (part: Part) => void): Scene {
  const c = canvas.getContext('2d')!
  const still = calm()
  let [width, height, ratio] = [1, 1, 1]
  /** Size of a unit in pixels, and where the yard's origin is on the page. */
  let [u, ox, oy] = [1, 1, 1]
  let [wide, high, deep] = [1, 1, 1]
  let temple: readonly [number, number] = [0, 0]
  /** When someone last said hello to the dog. */
  let petted = -9
  let mix: Mix = { ...silence }
  /** What's on screen follows the mix smoothly. */
  const seen: Mix = { ...silence }
  let night = 0
  let [dark, out] = [0, 0]

  // Things that never change are painted once. Plants are painted once and then leaned.
  const layers = { hills: document.createElement('canvas'), house: document.createElement('canvas') }
  interface Plant {
    x: number
    y: number
    picture: HTMLCanvasElement
    left: number
    top: number
    w: number
    h: number
    /** How easily it bends, and when. */
    give: number
    beat: number
    front: boolean
  }
  let plants: Plant[] = []

  function paint(layer: HTMLCanvasElement, draw: (ink: Ink) => void) {
    layer.width = canvas.width
    layer.height = canvas.height
    const ink = layer.getContext('2d')!
    ink.setTransform(u * ratio, 0, 0, u * ratio, ox * ratio, oy * ratio)
    draw(ink)
  }

  function plant(x: number, y: number, [left, top, w, h]: number[], give: number, front: boolean, draw: (ink: Ink) => void) {
    if (x + left > wide || x + left + w < -wide) return
    const picture = document.createElement('canvas')
    picture.width = Math.ceil(w * u * ratio)
    picture.height = Math.ceil(h * u * ratio)
    const ink = picture.getContext('2d')!
    ink.setTransform(u * ratio, 0, 0, u * ratio, -left * u * ratio, -top * u * ratio)
    draw(ink)
    plants.push({ x, y, picture, left, top, w, h, give, beat: x * 0.31, front })
  }

  let layout = ''
  function arrange() {
    const box = hole.getBoundingClientRect()
    if (!box.width || !box.height) return
    const now = [width, height, ratio, box.left, box.top, box.width, box.height].map(Math.round).join()
    if (now === layout) return
    layout = now
    u = Math.min(box.width / 76, box.height / 66)
    ox = box.left + box.width / 2
    oy = box.bottom - u * 0.4
    ;[wide, high, deep] = [Math.max(ox, width - ox) / u, oy / u, (height - oy) / u]
    const clear = (oy - bar()) / u
    temple = templeAt(wide, clear)
    paint(layers.hills, (ink) => drawHills(ink, wide, high, clear))
    paint(layers.house, (ink) => {
      drawYard(ink, wide, deep)
      drawHouse(ink)
    })
    plants = []
    plant(-58, -10, [-21, -45, 42, 46], 0.8, false, (ink) => drawBamboo(ink, 42))
    plant(-45, -9, [-16, -37, 32, 38], 0.45, false, (ink) => drawTree(ink, 3, 33, 27))
    plant(-88, -9, [-20, -42, 40, 43], 0.45, false, (ink) => drawTree(ink, 8, 38, 34))
    plant(-108, -9, [-21, -45, 42, 46], 0.8, false, (ink) => drawBamboo(ink, 40))
    plant(68, -11, [-19, -40, 38, 41], 0.45, false, (ink) => drawTree(ink, 5, 36, 30))
    plant(108, -10, [-21, -45, 42, 46], 0.8, false, (ink) => drawBamboo(ink, 41))
    for (const [seed, x, y, tall] of [[1, 47, -8.4, 27], [4, 58, -7.4, 22], [6, 84, -8, 25], [9, 97, -7, 20]]) plant(x, y, [-tall * 0.82, -tall * 1.06, tall * 1.64, tall * 1.1], 0.7, true, (ink) => drawBanana(ink, seed, tall))
    for (const [seed, x, y, w] of [[1, -34.5, -5.6, 7], [2, 32.6, -5, 6], [3, -44, -4, 9], [4, 60, -3.4, 10], [5, -70, -4.4, 11], [6, 76, -4, 9]]) plant(x, y, [-w * 0.7, -6.5, w * 1.4, 7.4], 0.25, true, (ink) => drawMarigolds(ink, seed, w))
  }
  const watcher = new ResizeObserver(arrange)
  watcher.observe(hole)
  const unfit = fitCanvas(canvas, (w, h, r) => {
    ;[width, height, ratio] = [w, h, r]
    arrange()
  })

  // A cloud, worked out dot by dot so it stays smooth when it's stretched.
  const cloud = document.createElement('canvas')
  cloud.width = 128
  cloud.height = 64
  {
    const ink = cloud.getContext('2d')!
    const random = seeded('cloud')
    const lumps = Array.from({ length: 22 }, () => [between(random, 26, 102), between(random, 25, 41), between(random, 7, 14), between(random, 0.1, 0.3)])
    const image = ink.createImageData(128, 64)
    for (let y = 0; y < 64; y++)
      for (let x = 0; x < 128; x++) {
        const thick = lumps.reduce((sum, [cx, cy, r, a]) => sum + a * Math.exp(-((x - cx) ** 2 + ((y - cy) * 1.25) ** 2) / (2 * r * r)), 0)
        const edge = smooth(clamp(Math.min(x, 127 - x, y * 1.4, (63 - y) * 1.4) / 16))
        image.data.set([52, 68, 88, 255 * (1 - Math.exp(-thick)) * 0.85 * edge], (y * 128 + x) * 4)
      }
    ink.putImageData(image, 0, 0)
  }
  const puffShape = document.createElement('canvas')
  puffShape.width = puffShape.height = 64
  {
    const ink = puffShape.getContext('2d')!
    const soft = ink.createRadialGradient(32, 32, 0, 32, 32, 32)
    soft.addColorStop(0, 'rgb(236 240 236 / 0.55)')
    soft.addColorStop(1, 'rgb(236 240 236 / 0)')
    ink.fillStyle = soft
    ink.fillRect(0, 0, 64, 64)
  }

  // Loose things: rain, splashes, ripples, smoke, notes and snores.
  const drops: Drop[] = []
  const pats: Mark[] = []
  const rings: Mark[] = []
  const smoke: Mark[] = []
  const notes: Mark[] = []
  const snores: Mark[] = []
  const taps: Mark[] = []
  const drips = Array.from({ length: 46 }, (_, i) => ({ x: lerp(-EDGE + 0.6, EDGE - 0.6, i / 45), fall: Math.random() * 1.2, wait: Math.random() }))
  const age = (list: Mark[], dt: number) => {
    for (let i = list.length - 1; i >= 0; i--) {
      list[i].age += dt
      if (list[i].age > list[i].life) list.splice(i, 1)
    }
  }
  const mark = (list: Mark[], x: number, y: number, life: number, size: number) => void list.push({ x, y, age: 0, life, size })
  /** True about `rate` times a second. */
  const chance = (rate: number, dt: number) => Math.random() < rate * dt

  type Path = Array<[number, number]>
  const strikes = new Map<number, Path[]>()
  /** A bolt of lightning: the trunk, then its branches. */
  function bolt(at: number) {
    let paths = strikes.get(at)
    if (!paths) {
      const random = seeded(at)
      const grow = (x: number, y: number, lean: number, end: number) => {
        const path: Path = [[x, y]]
        while (y < end) {
          x += lean + between(random, -2.4, 2.4)
          y += between(random, 1.3, 3.8)
          path.push([x, y])
        }
        return path
      }
      const trunk = grow(between(random, -0.75, 0.75) * Math.min(wide, 60), -high - 2, between(random, -0.6, 0.6), -51)
      paths = [trunk]
      for (let i = 1; i < trunk.length - 3; i += 2 + Math.floor(random() * 3)) {
        const [x, y] = trunk[i]
        paths.push(grow(x, y, (random() < 0.5 ? -1 : 1) * between(random, 1, 2.4), Math.min(-50, y + between(random, 5, 17))))
      }
      strikes.clear()
      strikes.set(at, paths)
    }
    return paths
  }
  function strokes(paths: Path[], width: number, colour: string) {
    c.strokeStyle = colour
    c.lineWidth = width
    c.beginPath()
    for (const path of paths) path.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
    c.stroke()
  }

  function drawRain(dt: number, slant: number) {
    const area = Math.min(1.7, (wide * 2 * high) / 9000)
    const count = Math.round((50 + 300 * seen.rain + 260 * seen.rain ** 2) * area * portion(seen.rain, 0, 0.08))
    while (drops.length < count) drops.push({ x: between(Math.random, -wide - 14, wide + 14), y: between(Math.random, -high, 0), near: Math.random() < 0.42, speed: between(Math.random, 0.85, 1.15) })
    drops.length = Math.min(drops.length, count)
    for (const near of [false, true]) {
      c.strokeStyle = near ? 'rgb(226 236 244 / 0.4)' : 'rgb(206 220 234 / 0.26)'
      c.lineWidth = near ? 0.2 : 0.13
      c.beginPath()
      for (const drop of drops) {
        if (drop.near !== near) continue
        const speed = (near ? 118 : 84) * drop.speed * (0.8 + seen.rain * 0.3)
        drop.y += still ? 0 : speed * dt
        drop.x += still ? 0 : speed * slant * dt
        if (drop.y > (near ? 5 : -7)) {
          drop.y = -high - Math.random() * 10
          drop.x = between(Math.random, -wide - 14, wide + 14)
        }
        const long = speed * 0.026
        c.moveTo(drop.x, drop.y)
        c.lineTo(drop.x - slant * long, drop.y - long)
      }
      c.stroke()
    }
  }

  function drawWater(dt: number, slant: number, time: number) {
    // Each drop bursts where it hits the tin.
    if (!still) {
      for (let k = seen.rain * 190 * dt; k > Math.random(); k--) {
        const [t, down] = [Math.random(), Math.random() ** 0.8]
        mark(pats, lerp(lerp(-28.5, 28.5, t), lerp(-EDGE, EDGE, t), down), lerp(RIDGE, EAVE, down), 0.2, between(Math.random, 0.5, 1.15))
      }
      for (let k = seen.rain * 26 * dt; k > Math.random(); k--) {
        const [x, y, rx, ry] = puddles[Math.floor(Math.random() * puddles.length)]
        const a = Math.random() * 7
        const r = Math.sqrt(Math.random()) * 0.72
        mark(rings, x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r, 0.85, between(Math.random, 0.8, 1.7))
      }
    }
    age(pats, dt)
    age(rings, dt)
    c.lineCap = 'round'
    c.lineWidth = 0.17
    for (const [from, to, alpha] of [[0, 0.5, 0.75], [0.5, 1.01, 0.35]]) {
      c.strokeStyle = `rgb(240 247 247 / ${alpha})`
      c.beginPath()
      for (const { x, y, age, life, size } of pats) {
        const t = age / life
        if (t < from || t >= to) continue
        const [out, up] = [size * (0.35 + t * 0.9), size * (0.5 + t * 0.7)]
        for (const side of [-1, 1]) {
          c.moveTo(x + side * out * 0.4, y - up * 0.5)
          c.lineTo(x + side * out, y - up)
        }
      }
      c.stroke()
    }
    for (const { x, y, age, life, size } of rings) {
      const t = age / life
      c.strokeStyle = `rgb(232 240 232 / ${(1 - t) * 0.62})`
      c.lineWidth = 0.15
      c.beginPath()
      c.ellipse(x, y, size * (0.2 + t), size * (0.2 + t) * 0.26, 0, 0, 7)
      c.stroke()
    }

    // A curtain of drops along the eaves.
    const flowing = Math.max(seen.rain, seen.gutter * 0.5)
    if (flowing > 0.02 && !still) {
      c.strokeStyle = 'rgb(232 242 244 / 0.66)'
      c.lineWidth = 0.24
      c.beginPath()
      for (const drip of drips) {
        drip.fall += dt
        const t = drip.fall - drip.wait * lerp(2.4, 0.16, flowing)
        if (t < 0) continue
        const y = EAVE + 1.2 + 62 * t * t
        if (y > -9.4) {
          if (Math.random() < 0.5) mark(rings, drip.x, -9 + Math.random(), 0.32, 0.8)
          drip.fall = 0
          drip.wait = Math.random()
          continue
        }
        c.moveTo(drip.x + slant * (y - EAVE) * 0.4, y)
        c.lineTo(drip.x + slant * (y - EAVE) * 0.4, y - 0.4 - t * 2.4)
      }
      c.stroke()
    }

    // The gutter's own small waterfall.
    if (seen.gutter > 0.02) {
      const [x0, y0, y1] = [EDGE + 2.2, EAVE + 0.9, BUCKET[1] - 4.8]
      const w = 0.2 + seen.gutter * 0.5
      const flow = still ? 0 : time * 26
      // It leaves the bamboo sideways, then falls, wobbling more the further it goes.
      const at = (t: number) => [x0 + 0.95 * Math.sqrt(t) + Math.sin(flow - t * 21) * 0.1 * t + Math.sin(flow * 1.7 - t * 37) * 0.05 * t, lerp(y0, y1, t ** 1.6)]
      for (const [grow, shift, colour] of [[1, 0, 'rgb(190 214 218 / 0.5)'], [0.5, 0.12, 'rgb(240 248 249 / 0.62)']] as const) {
        c.fillStyle = colour
        c.beginPath()
        for (const side of [-1, 1])
          for (let k = 0; k <= 16; k++) {
            const t = (side < 0 ? k : 16 - k) / 16
            const [x, y] = at(t)
            c.lineTo(x + shift * w + side * w * grow * (0.62 + 0.3 * Math.sin(flow * 1.3 - t * 29 + side) * t), y)
          }
        c.fill()
      }
      if (!still) {
        c.fillStyle = 'rgb(240 248 248 / 0.8)'
        for (let k = 0; k < 9; k++) {
          const t = (time * 2.1 + k / 9 + Math.sin(k * 7) * 0.2) % 1
          const side = Math.sin(k * 12.9) * 2.5 * (0.5 + seen.gutter * 0.6)
          dot(c, x0 + 0.75 + side * t, y1 - 3.4 * t * (1 - t) * (0.5 + seen.gutter), 0.15, 0.15, 'rgb(240 248 248 / 0.8)')
        }
        if (chance(3 + seen.gutter * 5, dt)) mark(rings, BUCKET[0] + between(Math.random, -1.4, 1.4), BUCKET[1] - 4.9, 0.5, 1.1)
      }
    }
  }

  function floating(list: Mark[], dt: number, draw: (one: Mark, t: number) => void) {
    age(list, dt)
    for (const one of list) draw(one, one.age / one.life)
    c.globalAlpha = 1
  }

  // Tapping something in the picture turns it on or off.
  const spots = (): Spot[] => [
    ...FROGS.map(([x, y, size]): Spot => ['frogs', x, y - 1.2, 2.6 * size]),
    ['crickets', ...CRICKET, 3.2],
    ['pot', HEARTH[0], HEARTH[1] - 5.6, 3.6],
    ['fire', HEARTH[0], HEARTH[1] - 0.6, 4.2],
    ['radio', RADIO[0], RADIO[1] - 5.4, 3.6],
    ['hello', DOG[0] + 0.6, DOG[1] - 1.6, 4.6],
    ['owl', OWL[0], OWL[1] - 2.4, 3.4],
    ['snore', COT[0], COT[1] - 4.8, 6.4],
    ['snore', COT[0] - 5, COT[1] - 5, 4.4],
    ['bell', temple[0], temple[1] - 6, 6.6],
    ['gutter', BUCKET[0], BUCKET[1] - 3, 4.6],
    ['gutter', EDGE + 2.4, EAVE + 8, 3.6],
  ]
  function find(event: MouseEvent): [Part | 'hello', number, number] | null {
    const rect = canvas.getBoundingClientRect()
    const [x, y] = [(event.clientX - rect.left - ox) / u, (event.clientY - rect.top - oy) / u]
    // Fingers need at least this much room.
    const least = 20 / u
    let best: [Part | 'hello', number, number] | null = null
    let closest = 1
    for (const [part, sx, sy, reach] of spots()) {
      const far = Math.hypot(x - sx, y - sy) / Math.max(reach, least)
      if (far < closest) [closest, best] = [far, [part, sx, sy]]
    }
    if (best) return best
    if (y > RIDGE - 1 && y < EAVE + 1.4 && Math.abs(x) < lerp(30, 38, portion(y, RIDGE, EAVE))) return ['rain', x, y]
    if (y < -9 && y > -46 && Math.abs(x) > 37) return ['wind', x, y]
    if (y < RIDGE) return ['thunder', x, y]
    return null
  }
  const onMove = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') canvas.style.cursor = find(event) ? 'pointer' : ''
    lively()
  }
  const onClick = (event: MouseEvent) => {
    const found = find(event)
    if (!found) return
    mark(taps, found[1], found[2], 0.5, 5)
    if (found[0] === 'hello') petted = performance.now() / 1000
    else tap(found[0])
  }
  // Left alone for a while, the picture runs at half speed to go easy on the battery.
  let touched = performance.now()
  const lively = () => void (touched = performance.now())
  canvas.addEventListener('click', onClick)
  canvas.addEventListener('pointermove', onMove)
  addEventListener('pointerdown', lively)

  let odd = false
  let owed = 0
  let breathed = 0
  let looking = 0
  let awake = 0
  let sway = 0
  const stop = eachFrame((passed, time) => {
    owed += passed
    odd = !odd
    if (odd && performance.now() - touched > 30000) return
    const dt = Math.min(owed, 0.06)
    owed = 0
    if (!layout) return
    for (const part of parts) seen[part] = ease(seen[part], mix[part], 3.2, dt)
    // Crickets come out when it gets dark, so here it gets dark when the crickets come out.
    out = ease(out, night, 1.4, dt)
    dark = ease(dark, Math.max(night, portion(mix.crickets, 0, 0.6) * 0.72), 1.1, dt)
    const now = clock()
    const last = (part: Part) => {
      let found = null
      for (const event of happenings) if (event.part === part && event.at <= now) found = event
      return found
    }
    sway += dt * (0.6 + seen.wind * 1.5)
    const gusts = Math.sin(sway * 0.83) * 0.6 + Math.sin(sway * 1.9 + 1) * 0.3 + Math.sin(sway * 3.7) * 0.1
    const slant = 0.05 + seen.wind * (0.26 + gusts * 0.12)
    const blown = still ? 0 : 0.12 + seen.wind

    // Lightning: one flash with a flicker in it.
    const strike = last('thunder')
    const since = strike ? now - strike.at : 9
    const flash = since < 0.9 && mix.thunder ? (still ? 0.3 * Math.exp(-since * 5) : Math.exp(-since * 10) + (since > 0.14 ? 0.8 * Math.exp(-(since - 0.14) * 7) : 0)) * (strike!.size < 1.7 ? 1 : 0.5) * (0.4 + 0.6 * mix.thunder) : 0

    const page = () => c.setTransform(ratio, 0, 0, ratio, 0, 0)
    const yard = () => c.setTransform(u * ratio, 0, 0, u * ratio, ox * ratio, oy * ratio)
    page()
    c.drawImage(layers.hills, 0, 0, width, height)
    yard()
    for (let i = 0; i < 5; i++) {
      const w = 34 + i * 9
      const span = wide * 2 + w
      const x = ((((i * 47 + now * (0.5 + i * 0.16) * (1 + seen.wind * 3)) % span) + span) % span) - wide - w
      c.globalAlpha = 0.9
      c.drawImage(cloud, x, -high * 0.98 + i * 4.4 - 5, w, w * 0.42)
    }
    c.globalAlpha = 1
    if (flash > 0.02) {
      // The whole valley lights up, most of all where it struck.
      const paths = bolt(strike!.at)
      const [x, y] = paths[0][paths[0].length - 1]
      const lit = c.createRadialGradient(x, y - 8, 0, x, y - 8, 90)
      lit.addColorStop(0, `rgb(232 238 255 / ${Math.min(0.9, flash)})`)
      lit.addColorStop(0.3, `rgb(178 198 244 / ${Math.min(0.72, flash * 0.8)})`)
      lit.addColorStop(1, `rgb(120 144 204 / ${Math.min(0.5, flash * 0.55)})`)
      c.globalCompositeOperation = 'screen'
      c.fillStyle = lit
      c.fillRect(-wide - 1, -high - 1, wide * 2 + 2, high + 1)
      c.globalCompositeOperation = 'source-over'
      if (since < 0.4 && strike!.size < 2.6 && !still) {
        c.lineJoin = c.lineCap = 'round'
        c.globalAlpha = 1 - portion(since, 0.22, 0.4)
        strokes(paths, 2.6, 'rgb(190 208 255 / 0.2)')
        strokes(paths, 0.8, 'rgb(222 232 255 / 0.5)')
        strokes(paths, 0.18, '#fff')
        strokes([paths[0]], 0.46, '#fff')
        c.globalAlpha = 1
      }
    }

    // The temple bell, as rings of sound.
    const rung = last('bell')
    for (const wait of [0, 3.2]) {
      const t = rung ? now - rung.at - wait : 9
      if (t < 0 || t > 5 || !mix.bell) continue
      for (let k = 0; k < 3; k++) {
        const r = (t - k * 0.55) * 4
        if (r <= 0) continue
        c.strokeStyle = `rgb(255 226 160 / ${0.42 * (1 - t / 5) * (1 - k * 0.25)})`
        c.lineWidth = 0.32
        c.beginPath()
        c.arc(temple[0], temple[1] - 3, 1.5 + r, 0, 7)
        c.stroke()
      }
    }

    const drawPlant = ({ x, y, picture, left, top, w, h, give, beat }: Plant) => {
      const lean = blown * give * (0.05 + 0.075 * Math.sin(sway * 1.1 + beat) + 0.045 * Math.sin(sway * 2.7 + beat * 2) * (0.4 + seen.wind))
      c.save()
      c.translate(x, y)
      c.transform(1, 0, -lean, 1, 0, 0)
      c.drawImage(picture, left, top, w, h)
      c.restore()
    }
    for (const one of plants) if (!one.front) drawPlant(one)
    page()
    c.drawImage(layers.house, 0, 0, width, height)
    yard()

    // Under the roof
    const burning = Math.max(seen.fire, seen.pot * 0.6)
    drawFire(c, burning > 0.03 ? 0.35 + burning * 0.75 : 0, still ? 0 : time)
    drawPot(c, still ? 0 : seen.pot, time)
    if (!still && seen.pot > 0.05 && chance(1 + seen.pot * 4, dt)) mark(smoke, SPOUT[0] + between(Math.random, -1.6, 1.6), SPOUT[1], 2.2, 1.5)
    if (!still && seen.fire > 0.05 && chance(1.5 + seen.fire * 2, dt)) mark(smoke, between(Math.random, 13, 23), RIDGE + 0.4, 4.4, 2.6)

    const cycle = (now % SNORE) / SNORE
    const breath = cycle < 0.36 ? smooth(cycle / 0.36) : cycle < 0.43 ? 1 : 1 - smooth(clamp((cycle - 0.43) / 0.36))
    drawSleeper(c, breath * (0.4 + seen.snore * 0.75))
    if (cycle > 0.43 && breathed <= 0.43 && mix.snore && !still) for (let i = 0; i < 3; i++) snores.push({ x: COT[0] - 1.6 + i * 1.5, y: COT[1] - 8.4 - i * 1.5, age: -i * 0.32, life: 2.3, size: 1.6 + i * 0.75 })
    breathed = cycle

    const pulse = seen.radio > 0.03 ? radioPulse(now) : 0
    drawRadio(c, seen.radio > 0.03 ? 1 : 0, still ? 0 : pulse)
    if (seen.radio > 0.05 && !still && chance(0.42, dt)) mark(notes, RADIO[0] + between(Math.random, -1, 1.4), RADIO[1] - 8, 4.6, between(Math.random, 0.8, 1.1))

    // The owl looks about, and blinks.
    const hooted = last('owl')
    const h = hooted && mix.owl ? now - hooted.at : 9
    const hoot = h < 0.36 ? Math.sin((h / 0.36) * Math.PI) * 0.6 : h > 0.6 && h < 1.8 ? Math.sin(((h - 0.6) / 1.2) * Math.PI) : 0
    looking = ease(looking, still ? 0 : [0, 1, 0.4, -1, 0, -0.5][Math.floor(time / 3.7) % 6] * (h < 2 ? 0.2 : 1), 7, dt)
    drawOwl(c, hoot, looking, hoot > 0.3 || seen.owl < 0.03 || (!still && time % 4.3 < 0.14) ? 1 : 0)

    const greeted = performance.now() / 1000 - petted
    awake = ease(awake, greeted < 2.6 ? 1 : 0, 6, dt)
    drawDog(c, still ? 0 : Math.sin(time * 1.6), awake, still ? 0 : time)

    floating(smoke, dt, (one, t) => {
      one.y -= dt * (one.life < 1 ? 11 * (1 - t) : 1.7)
      one.x += dt * (slant * 5 + Math.sin(time * 2 + one.life * 9) * 0.3)
      const r = one.size * (0.5 + t * (one.life < 1 ? 1.6 : 1.9))
      c.globalAlpha = Math.sin(Math.min(1, t * 1.02) * Math.PI) * (one.life < 1 ? 0.85 : 0.34)
      c.drawImage(puffShape, one.x - r, one.y - r, r * 2, r * 2)
    })

    drawWater(dt, slant, time)
    c.save()
    drawFront(c)
    c.restore()
    const croaking = now % FROG_LOOP
    FROGS.forEach(([x, y, size, facing], who) => {
      const call = mix.frogs ? frogCalls.find((one) => one.who === who && croaking >= one.at && croaking < one.at + one.length + 0.12) : null
      const t = call ? (croaking - call.at) / (call.length + 0.12) : 0
      drawFrog(c, x, y, size, facing, call ? Math.sin(t * Math.PI) ** 0.6 : 0)
    })
    drawCricket(c, seen.crickets > 0.03 && !still && now % 0.62 < 0.14 ? Math.abs(Math.sin(now * 90)) : 0, blown * Math.sin(sway * 2))
    for (const one of plants) if (one.front) drawPlant(one)
    drawRain(dt, slant)

    floating(notes, dt, ({ x, y, size }, t) => {
      c.globalAlpha = Math.sin(t * Math.PI) * 0.8
      c.save()
      c.translate(x + Math.sin(t * 5 + x) * 0.8, y - t * 7)
      c.rotate(Math.sin(t * 5) * 0.2)
      c.scale(size, size)
      dot(c, 0, 0, 0.72, 0.52, '#fff3cf', -0.35)
      c.fillStyle = '#fff3cf'
      c.fillRect(0.46, -2.7, 0.24, 2.6)
      c.beginPath()
      c.moveTo(0.46, -2.7)
      c.quadraticCurveTo(1.1, -2.1, 1.7, -1.5)
      c.quadraticCurveTo(1.2, -1.7, 0.6, -1.7)
      c.fill()
      c.restore()
    })
    c.font = "700 1px 'Laila', serif"
    c.textAlign = 'center'
    floating(snores, dt, ({ x, y, size }, t) => {
      if (t <= 0) return
      c.globalAlpha = Math.sin(t * Math.PI) * 0.92
      c.save()
      c.translate(x + Math.sin(t * 4 + size) * 0.7 + t, y - t * 4.4)
      c.scale(size, size)
      c.fillStyle = '#fffaf0'
      c.fillText('z', 0, 0)
      c.restore()
    })

    if (flash > 0.02) {
      c.globalCompositeOperation = 'soft-light'
      c.fillStyle = `rgb(230 238 255 / ${Math.min(0.85, flash * 0.85)})`
      c.fillRect(-wide - 1, -high - 1, wide * 2 + 2, high + deep + 2)
      c.globalCompositeOperation = 'source-over'
    }
    // Heavy rain takes some of the light, and night takes most of it. Lit rooms keep theirs.
    const gloom = 1 - 0.86 * (1 - dark) * (1 - 0.24 * portion(seen.rain, 0.5, 1))
    c.globalCompositeOperation = 'multiply'
    for (const [much, rooms] of [[gloom, false], [out, true]] as const) {
      if (much < 0.01) continue
      c.fillStyle = `rgb(${lerp(255, 22, much)} ${lerp(255, 38, much)} ${lerp(255, 62, much)})`
      c.beginPath()
      c.rect(...WINDOW)
      c.rect(...KITCHEN)
      if (!rooms) c.rect(-wide - 1, -high - 1, wide * 2 + 2, high + deep + 2)
      c.fill('evenodd')
    }
    c.globalCompositeOperation = 'source-over'
    drawLamps(c, burning * (1 - out * 0.85), (1 + dark * 0.5) * (1 - out), still ? 0 : Math.sin(time * 11) * 0.5 + Math.sin(time * 17.3) * 0.4)
    floating(taps, dt, ({ x, y, size }, t) => {
      c.strokeStyle = `rgb(255 255 255 / ${(1 - t) * 0.85})`
      c.lineWidth = 0.45 * (1 - t) + 0.08
      c.beginPath()
      c.arc(x, y, size * (0.35 + 0.65 * (1 - (1 - t) ** 3)), 0, 7)
      c.stroke()
    })
  })

  return {
    set(next) {
      mix = next
      lively()
    },
    darken(next) {
      night = next
    },
    dispose() {
      stop()
      unfit()
      watcher.disconnect()
      canvas.removeEventListener('click', onClick)
      canvas.removeEventListener('pointermove', onMove)
      removeEventListener('pointerdown', lively)
    },
  }
}
