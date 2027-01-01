/** Minimal zero-dependency QR Code generator (Byte mode, ECC M, Versions 1–10). */

type VersionSpec = readonly [
  dataTotal: number,
  ecPerBlock: number,
  g1Blocks: number,
  g1Data: number,
  g2Blocks: number,
  g2Data: number,
  align: readonly number[],
]

const VERSIONS: readonly VersionSpec[] = [
  [16, 10, 1, 16, 0, 0, []],
  [28, 16, 1, 28, 0, 0, [6, 18]],
  [44, 26, 1, 44, 0, 0, [6, 22]],
  [64, 18, 2, 32, 0, 0, [6, 26]],
  [86, 24, 2, 43, 0, 0, [6, 30]],
  [108, 16, 4, 27, 0, 0, [6, 34]],
  [124, 18, 4, 31, 0, 0, [6, 22, 38]],
  [154, 22, 2, 38, 2, 39, [6, 24, 42]],
  [182, 22, 3, 36, 2, 37, [6, 26, 46]],
  [216, 26, 4, 43, 1, 44, [6, 28, 50]],
]

const GF_EXP = new Uint8Array(512)
const GF_LOG = new Uint8Array(256)
{
  let x = 1
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x
    GF_LOG[x] = i
    x = x & 0x80 ? (x << 1) ^ 0x11d : x << 1
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]
}

const gfMul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]])

function rsGenerator(degree: number): Uint8Array {
  let poly = new Uint8Array([1])
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1)
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j]
      next[j + 1] ^= gfMul(poly[j], GF_EXP[i])
    }
    poly = next
  }
  return poly
}

function rsRemainder(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGenerator(ecCount)
  const buf = new Uint8Array(data.length + ecCount)
  buf.set(data)
  for (let i = 0; i < data.length; i++) {
    const coef = buf[i]
    if (!coef) continue
    for (let j = 0; j < gen.length; j++) buf[i + j] ^= gfMul(gen[j], coef)
  }
  return buf.slice(data.length)
}

const maskBit = (m: number, r: number, c: number): boolean => {
  switch (m) {
    case 0:
      return ((r + c) & 1) === 0
    case 1:
      return (r & 1) === 0
    case 2:
      return c % 3 === 0
    case 3:
      return (r + c) % 3 === 0
    case 4:
      return ((Math.floor(r / 2) + Math.floor(c / 3)) & 1) === 0
    case 5:
      return ((r * c) & 1) + ((r * c) % 3) === 0
    case 6:
      return ((((r * c) & 1) + ((r * c) % 3)) & 1) === 0
    default:
      return ((((r + c) & 1) + ((r * c) % 3)) & 1) === 0
  }
}

function formatBits(mask: number): number {
  // ECC level M = 0b00
  const data = mask & 7
  let rem = data << 10
  for (let bit = 14; bit >= 10; bit--) {
    if ((rem >> bit) & 1) rem ^= 0x537 << (bit - 10)
  }
  return ((data << 10) | rem) ^ 0x5412
}

function versionBits(version: number): number {
  let rem = version << 12
  for (let bit = 17; bit >= 12; bit--) {
    if ((rem >> bit) & 1) rem ^= 0x1f25 << (bit - 12)
  }
  return (version << 12) | rem
}

function bchPenalty(grid: Uint8Array, size: number): number {
  let score = 0
  const at = (r: number, c: number) => grid[r * size + c]

  // N1: 5+ consecutive same-color modules
  for (let r = 0; r < size; r++) {
    let runR = 1
    let runC = 1
    for (let c = 1; c < size; c++) {
      runR = at(r, c) === at(r, c - 1) ? runR + 1 : (score += runR >= 5 ? runR - 2 : 0, 1)
      runC = at(c, r) === at(c - 1, r) ? runC + 1 : (score += runC >= 5 ? runC - 2 : 0, 1)
    }
    if (runR >= 5) score += runR - 2
    if (runC >= 5) score += runC - 2
  }

  // N2: 2x2 uniform blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = at(r, c)
      if (v === at(r, c + 1) && v === at(r + 1, c) && v === at(r + 1, c + 1)) score += 3
    }
  }

  // N3: Finder-like 1:1:3:1:1 patterns (with 4 light modules on either side)
  const isPattern = (line: (i: number) => number, start: number) => {
    const a = line(start) === 1 && line(start + 1) === 0 && line(start + 2) === 1 && line(start + 3) === 1 && line(start + 4) === 1 && line(start + 5) === 0 && line(start + 6) === 1
    if (!a) return false
    const left = start >= 4 && line(start - 1) === 0 && line(start - 2) === 0 && line(start - 3) === 0 && line(start - 4) === 0
    const right = start + 10 < size && line(start + 7) === 0 && line(start + 8) === 0 && line(start + 9) === 0 && line(start + 10) === 0
    return left || right
  }
  for (let i = 0; i < size; i++) {
    const row = (k: number) => at(i, k)
    const col = (k: number) => at(k, i)
    for (let j = 0; j <= size - 7; j++) {
      if (isPattern(row, j)) score += 40
      if (isPattern(col, j)) score += 40
    }
  }

  // N4: Dark module ratio balance around 50%
  let dark = 0
  for (let i = 0; i < grid.length; i++) dark += grid[i]
  const pct = (dark * 100) / grid.length
  const steps = Math.min(Math.floor(Math.abs(pct - 50) / 5), 10)
  return score + steps * 10
}

export interface QrMatrix {
  size: number
  /** Row-major 0 (light) or 1 (dark) modules, without quiet zone. */
  modules: Uint8Array
}

/** Encodes UTF-8 text into a scannable QR Code module matrix (ECC M). */
export function encodeQr(text: string): QrMatrix {
  const bytes = new TextEncoder().encode(text)
  const versionIndex = VERSIONS.findIndex(([dataTotal], idx) => {
    const countBits = idx + 1 >= 10 ? 16 : 8
    return dataTotal * 8 >= 4 + countBits + bytes.length * 8
  })
  if (versionIndex === -1) throw new Error('QR payload too long')

  const version = versionIndex + 1
  const [dataTotal, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data, align] = VERSIONS[versionIndex]
  const size = version * 4 + 17
  const countBits = version >= 10 ? 16 : 8

  // Build data bit stream
  const bits: number[] = []
  const push = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1)
  }
  push(0b0100, 4)
  push(bytes.length, countBits)
  for (const b of bytes) push(b, 8)
  const capacityBits = dataTotal * 8
  push(0, Math.min(4, capacityBits - bits.length))
  while (bits.length % 8 !== 0) bits.push(0)
  for (let pad = 0; bits.length < capacityBits; pad ^= 1) push(pad ? 0x11 : 0xec, 8)

  const data = new Uint8Array(dataTotal)
  for (let i = 0; i < dataTotal; i++) {
    let v = 0
    for (let b = 0; b < 8; b++) v = (v << 1) | bits[i * 8 + b]
    data[i] = v
  }

  // Split into RS blocks and interleave
  const blocks: { data: Uint8Array; ec: Uint8Array }[] = []
  let offset = 0
  for (let i = 0; i < g1Blocks; i++) {
    const slice = data.slice(offset, offset + g1Data)
    offset += g1Data
    blocks.push({ data: slice, ec: rsRemainder(slice, ecPerBlock) })
  }
  for (let i = 0; i < g2Blocks; i++) {
    const slice = data.slice(offset, offset + g2Data)
    offset += g2Data
    blocks.push({ data: slice, ec: rsRemainder(slice, ecPerBlock) })
  }

  const stream: number[] = []
  const maxDataLen = Math.max(g1Data, g2Data)
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of blocks) if (i < block.data.length) stream.push(block.data[i])
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const block of blocks) stream.push(block.ec[i])
  }

  const base = new Uint8Array(size * size)
  const reserved = new Uint8Array(size * size)
  const setFunc = (r: number, c: number, dark: number) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return
    base[r * size + c] = dark
    reserved[r * size + c] = 1
  }

  const finder = (r0: number, c0: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const edge = dr === -1 || dr === 7 || dc === -1 || dc === 7
        const ring = dr === 0 || dr === 6 || dc === 0 || dc === 6
        const center = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4
        setFunc(r0 + dr, c0 + dc, !edge && (ring || center) ? 1 : 0)
      }
    }
  }
  finder(0, 0)
  finder(0, size - 7)
  finder(size - 7, 0)

  for (const ar of align) {
    for (const ac of align) {
      if (reserved[ar * size + ac]) continue
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0) ? 1 : 0
          setFunc(ar + dr, ac + dc, dark)
        }
      }
    }
  }

  for (let i = 8; i < size - 8; i++) {
    setFunc(6, i, i % 2 === 0 ? 1 : 0)
    setFunc(i, 6, i % 2 === 0 ? 1 : 0)
  }
  setFunc(size - 8, 8, 1)

  // Reserve format slots
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      reserved[8 * size + i] = 1
      reserved[i * size + 8] = 1
    }
  }
  for (let i = size - 8; i < size; i++) reserved[8 * size + i] = 1
  for (let i = size - 7; i < size; i++) reserved[i * size + 8] = 1

  // Version info for v >= 7
  if (version >= 7) {
    const vBits = versionBits(version)
    for (let i = 0; i < 18; i++) {
      const bit = (vBits >> i) & 1
      const r = Math.floor(i / 3)
      const c = size - 11 + (i % 3)
      setFunc(r, c, bit)
      setFunc(c, r, bit)
    }
  }

  // Place data+EC bits zig-zag
  const totalBits = stream.length * 8
  let bitIdx = 0
  let up = true
  for (let c = size - 1; c >= 1; c -= 2) {
    if (c === 6) c = 5
    for (let step = 0; step < size; step++) {
      const r = up ? size - 1 - step : step
      for (let dc = 0; dc < 2; dc++) {
        const col = c - dc
        if (reserved[r * size + col]) continue
        const byte = stream[bitIdx >> 3] ?? 0
        const bit = bitIdx < totalBits ? (byte >> (7 - (bitIdx & 7))) & 1 : 0
        base[r * size + col] = bit
        bitIdx++
      }
    }
    up = !up
  }

  // Pick lowest-penalty mask
  let bestMask = 0
  let bestScore = Number.POSITIVE_INFINITY
  let bestGrid = base

  for (let mask = 0; mask < 8; mask++) {
    const cand = base.slice()
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!reserved[r * size + c] && maskBit(mask, r, c)) cand[r * size + c] ^= 1
      }
    }
    const fmt = formatBits(mask)
    for (let i = 0; i < 15; i++) {
      const b = (fmt >> i) & 1
      if (i < 6) cand[i * size + 8] = b
      else if (i < 8) cand[(i + 1) * size + 8] = b
      else cand[(size - 15 + i) * size + 8] = b

      if (i < 8) cand[8 * size + (size - 1 - i)] = b
      else if (i < 9) cand[8 * size + 7] = b
      else cand[8 * size + (14 - i)] = b
    }
    const score = bchPenalty(cand, size)
    if (score < bestScore) {
      bestScore = score
      bestMask = mask
      bestGrid = cand
    }
  }
  void bestMask

  return { size, modules: bestGrid }
}

/** Converts QR modules into compact SVG path data (quiet zone margin is caller's viewBox padding). */
export function qrPath({ size, modules }: QrMatrix): string {
  const parts: string[] = []
  for (let r = 0; r < size; r++) {
    let c = 0
    while (c < size) {
      if (!modules[r * size + c]) {
        c++
        continue
      }
      const start = c
      while (c < size && modules[r * size + c]) c++
      parts.push(`M${start} ${r}h${c - start}v1h${start - c}Z`)
    }
  }
  return parts.join('')
}
