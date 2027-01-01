import { useEffect, useState } from 'react'
import { Mark } from '../Mark.tsx'
import { type QrMatrix, qrPath } from './qr.ts'

const MOMOS = 10
/** Where the bowl of achar sits, in the ring with the momos. */
const ACHAR = 4
const FLAGGED = 1
const RING = 91

/** Pleats that turn as they reach the middle, the way a momo is pinched shut. */
const pleats = Array.from({ length: 11 }, (_, i) => {
  const at = (r: number, turn: number) => {
    const a = ((i + turn) / 11) * Math.PI * 2
    return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`
  }
  return `M${at(15, 0)}Q${at(10.5, 0.25)} ${at(3.6, 1.3)}`
}).join('')

const seats = Array.from({ length: MOMOS }, (_, i) => {
  const a = (i / MOMOS) * Math.PI * 2 - Math.PI / 2
  return { x: Math.cos(a) * RING, y: Math.sin(a) * RING, turn: i * 47 }
})

const words = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight']

/** A bamboo steamer from above. The code to scan lies on its paper, and the momos round it can be eaten. */
export function Steamer({ qr, address }: { qr: QrMatrix; address: string }) {
  const [eaten, setEaten] = useState<readonly number[]>([])
  const [batch, setBatch] = useState(0)
  const left = MOMOS - 1 - eaten.length

  useEffect(() => {
    if (left) return
    const timer = setTimeout(() => {
      setEaten([])
      setBatch((n) => n + 1)
    }, 1700)
    return () => clearTimeout(timer)
  }, [left])

  const said = left === 0 ? 'All gone! Here comes another plate.' : eaten.length ? `Yum. ${words[left - 1]} left.`.replace(/ [a-z]/, (c) => c.toUpperCase()) : batch ? 'Fresh ones. Go on.' : 'The momos in this picture are free. Tap one.'
  const quiet = qr.size + 8

  return (
    <div className="steamer">
      <svg viewBox="-122 -122 244 244" role="img" aria-label={`QR code for ${address}, in a steamer full of momos`}>
        <defs>
          <radialGradient id="momo-skin" cx="0.4" cy="0.35" r="0.75">
            <stop offset="0" stopColor="#fffdf7" />
            <stop offset="0.65" stopColor="#fbeed6" />
            <stop offset="1" stopColor="#e6cb9f" />
          </radialGradient>
          <linearGradient id="steamer-rim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f0c88a" />
            <stop offset="1" stopColor="#c48a47" />
          </linearGradient>
          <pattern id="steamer-floor" width="15" height="15" patternUnits="userSpaceOnUse">
            <rect width="15" height="15" fill="#a8733a" />
            <rect width="13" height="15" fill="#c99656" />
            <rect width="3" height="15" fill="#d6a769" />
          </pattern>
          <pattern id="steamer-weave" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="20" height="20" fill="#b27a3c" />
            <path fill="#e3b273" d="M0 1h10v8H0zM10 11h10v8H10z" />
            <path fill="#d19c5a" d="M11 0h8v10h-8zM1 10h8v10H1z" />
          </pattern>
          <g id="momo">
            <ellipse cx="2" cy="3" rx="18" ry="17.5" fill="#5b3413" opacity="0.35" />
            <circle r="17.5" fill="url(#momo-skin)" />
            <path d={pleats} fill="none" stroke="#cda670" strokeWidth="1.5" strokeLinecap="round" />
            <circle r="3.4" fill="#f4dfba" stroke="#cda670" strokeWidth="1.2" />
          </g>
        </defs>

        <circle r="120" fill="url(#steamer-rim)" />
        <circle r="120" fill="none" stroke="#8f5d28" strokeWidth="1.5" />
        <circle r="114.500" fill="none" stroke="#a8713a" strokeWidth="1.2" />
        {[20, 110, 200, 290].map((turn) => (
          <path key={turn} d="M-5-120V-110M0-120.500V-110M5-120V-110" transform={`rotate(${turn})`} stroke="#8a5826" strokeWidth="2.4" />
        ))}
        <circle r="110" fill="url(#steamer-floor)" />
        <circle r="109" fill="none" stroke="#5b3413" strokeWidth="3" opacity="0.3" />

        <g transform="rotate(-2)">
          <rect x="-51" y="-50" width="104" height="104" rx="6" fill="#5b3413" opacity="0.3" />
        </g>
        <rect x="-52" y="-52" width="104" height="104" rx="6" fill="#fffdf8" />
        <svg x="-52" y="-52" width="104" height="104" viewBox={`-4 -4 ${quiet} ${quiet}`}>
          <path d={qrPath(qr)} fill="#24150b" shapeRendering="crispEdges" />
        </svg>

        {seats.map(({ x, y, turn }, i) =>
          i === ACHAR ? (
            <g key="achar" transform={`translate(${x} ${y})`}>
              <ellipse cx="2" cy="3" rx="18" ry="17.5" fill="#5b3413" opacity="0.35" />
              <circle r="17.500" fill="#f7efe2" />
              <circle r="13.500" fill="#d8431f" />
              <path d="M-8-3a9 9 0 0 1 7-6" fill="none" stroke="#f58a5c" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M3 4h.1M-4 5h.1M6-3h.1M-1-1h.1" stroke="#ffd27a" strokeWidth="2.6" strokeLinecap="round" />
            </g>
          ) : (
            <g key={`${batch} ${i}`} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn})`}>
              <use
                href="#momo"
                className="momo"
                data-eaten={eaten.includes(i) || undefined}
                style={{ animationDelay: `${500 + i * 45}ms` }}
                onClick={() => setEaten((before) => (before.includes(i) ? before : [...before, i]))}
              />
            </g>
          ),
        )}

        <g className="steamer-lid" key={`lid ${batch}`}>
          <circle r="120" fill="url(#steamer-weave)" />
          <circle r="115" fill="none" stroke="#c48a47" strokeWidth="10" />
          <circle r="119.500" fill="none" stroke="#8f5d28" strokeWidth="1.5" />
          <circle r="110" fill="none" stroke="#8f5d28" strokeWidth="1.5" />
          <path d="M-20 0Q0-16 20 0" fill="none" stroke="#7c4c1d" strokeWidth="8" strokeLinecap="round" />
        </g>
      </svg>

      <span className="steamer-flag" data-eaten={eaten.includes(FLAGGED) || undefined} key={`flag ${batch}`} aria-hidden="true">
        <span>
          <Mark />
        </span>
      </span>

      <svg className="steamer-steam" viewBox="0 0 120 60" aria-hidden="true">
        <path d="M25 58c-9-14 9-20 0-34s5-16 2-22" />
        <path d="M60 58c-9-14 9-20 0-34s5-16 2-22" />
        <path d="M95 58c-9-14 9-20 0-34s5-16 2-22" />
      </svg>

      <p className="steamer-said" role="status">
        {said}
      </p>
    </div>
  )
}
