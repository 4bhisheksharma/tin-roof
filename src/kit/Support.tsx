import { useEffect, useMemo, useRef, useState } from 'react'
import { Bar } from './Bar.tsx'
import { Icon } from './Icon.tsx'
import { encodeQr, qrPath } from './qr.ts'
import { copy } from './share.ts'
import './support.css'

export const BUYMEMOMO_URL = 'https://buymemomo.com/usethisweb'

interface PlateOption {
  id: 'steam' | 'jhol' | 'chilli'
  label: string
  badge: string
  note: string
  plates: number
}

const PLATES: readonly PlateOption[] = [
  { id: 'steam', label: 'Steam Momo', badge: '1 plate', note: 'Six warm pleated dumplings & house tomato achar.', plates: 1 },
  { id: 'jhol', label: 'Jhol Momo', badge: '2 plates', note: 'Steaming roasted-sesame broth for late-night builds.', plates: 2 },
  { id: 'chilli', label: 'C-Momo + Chiya', badge: '3 plates', note: 'Wok-tossed chilli momo & hot clay-cup tea to fuel the next site.', plates: 3 },
]

function SteamerScene({ kind, steamKey }: { kind: PlateOption['id']; steamKey: number }) {
  return (
    <svg className={`utw-steamer utw-steamer-${kind}`} viewBox="0 0 220 132" aria-hidden="true" key={steamKey}>
      {/* Rising steam plumes */}
      <g className="utw-steam-group" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <path className="utw-steam s1" d="M72 44c-6-9 6-16 0-26" />
        <path className="utw-steam s2" d="M110 40c-6-10 7-17 0-28" />
        <path className="utw-steam s3" d="M148 44c-5-9 6-16 0-25" />
      </g>

      {/* Steamer tray / broth bowl base */}
      <ellipse cx="110" cy="103" rx="76" ry="20" fill="#c98942" />
      <ellipse cx="110" cy="96" rx="76" ry="18" fill="#e6ae65" stroke="#8b5520" strokeWidth="2" />
      {kind === 'jhol' ? (
        <ellipse cx="110" cy="95" rx="64" ry="13.5" fill="#e07a32" />
      ) : (
        <ellipse cx="110" cy="95" rx="64" ry="13.5" fill="#3a523c" opacity="0.22" />
      )}

      {/* Five plump pleated momos */}
      {[
        { x: 74, y: 84, s: 0.94 },
        { x: 146, y: 84, s: 0.94 },
        { x: 92, y: 92, s: 1 },
        { x: 128, y: 92, s: 1 },
        { x: 110, y: 80, s: 1.04 },
      ].map(({ x, y, s }, i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`} className="utw-dumpling">
          <path
            d="M-16 2c0-10 7-17 16-17s16 7 16 17c0 6-7 9-16 9s-16-3-16-9Z"
            fill={kind === 'chilli' ? '#fce5d2' : '#fff8e8'}
            stroke="#c49456"
            strokeWidth="1.6"
          />
          <path d="M-9 -6c3 2.5 5 5.5 9 8.5M0 -13v14M9 -6c-3 2.5-5 5.5-9 8.5" fill="none" stroke="#cfa066" strokeWidth="1.35" strokeLinecap="round" />
          {kind === 'chilli' && <circle cx="5" cy="-4" r="2.2" fill="#d43f26" />}
        </g>
      ))}

      {/* Achar / Chiya companion cup */}
      {kind === 'chilli' ? (
        <g transform="translate(184 96)">
          <path d="M-14 -8h28l-3.5 18a11 11 0 0 1-21 0Z" fill="#b8542f" stroke="#752d14" strokeWidth="1.6" />
          <ellipse cx="0" cy="-8" rx="14" ry="4" fill="#d7874b" stroke="#752d14" strokeWidth="1.5" />
          <path d="M-4 -14c-2-5 3-8 1-13M3 -13c-2-5 3-8 1-12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
        </g>
      ) : (
        <g transform="translate(183 101)">
          <ellipse cx="0" cy="4" rx="15" ry="6.5" fill="#9c2a1b" />
          <ellipse cx="0" cy="0" rx="14" ry="5" fill="#df4b2b" stroke="#7a1d11" strokeWidth="1.5" />
        </g>
      )}
    </svg>
  )
}

export function Support({ siteName }: { siteName: string }) {
  const [selected, setSelected] = useState<PlateOption['id']>('steam')
  const [batches, setBatches] = useState(1)
  const [copied, setCopied] = useState(false)
  const [savedQr, setSavedQr] = useState(false)
  const ticketRef = useRef<HTMLDivElement>(null)

  const qr = useMemo(() => encodeQr(BUYMEMOMO_URL), [])
  const path = useMemo(() => qrPath(qr), [qr])
  const plate = PLATES.find((item) => item.id === selected) ?? PLATES[0]

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2200)
    return () => clearTimeout(timer)
  }, [copied])

  useEffect(() => {
    if (!savedQr) return
    const timer = setTimeout(() => setSavedQr(false), 2200)
    return () => clearTimeout(timer)
  }, [savedQr])

  async function copyLink() {
    if (await copy(BUYMEMOMO_URL)) setCopied(true)
  }

  function downloadQr() {
    const viewSize = qr.size + 8
    const svg = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewSize} ${viewSize + 5}" width="560" height="635">`,
      `<rect width="${viewSize}" height="${viewSize + 5}" fill="#fffdf8"/>`,
      `<g transform="translate(4 4)">`,
      `<path d="${path}" fill="#14201b"/>`,
      `</g>`,
      `<text x="${viewSize / 2}" y="${viewSize + 2.5}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="1.55" font-weight="700" fill="#14201b">buymemomo.com/usethisweb</text>`,
      `</svg>`,
    ].join('')
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'buymemomo-usethisweb-qr.svg'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 10000)
    setSavedQr(true)
  }

  function tiltTicket(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse') return
    const el = ticketRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width - 0.5
    const y = (event.clientY - rect.top) / rect.height - 0.5
    el.style.setProperty('--rx', `${(-y * 6).toFixed(2)}deg`)
    el.style.setProperty('--ry', `${(x * 6).toFixed(2)}deg`)
  }

  function resetTilt() {
    const el = ticketRef.current
    if (!el) return
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
  }

  return (
    <div className="utw-standalone">
      <Bar name={`${siteName} · Support`} supportCurrent backTo={{ href: '/', label: `Back to ${siteName}` }} />

      <div className="utw-support" role="main">
        <section className="utw-card utw-intro" aria-labelledby="utw-support-heading">
          <div className="utw-kicker">
            <Icon name="momo" />
            <span>Support Use This Web</span>
          </div>
          <h2 id="utw-support-heading">Buy me a plate of momo</h2>
          <p className="utw-lead">
            <strong>{siteName}</strong> and every site on Use This Web stay free, fast, and free of ads. If this corner made you smile or saved you a minute, you can treat the maker on BuyMeMomo.
          </p>

          <div className="utw-steamer-stage">
            <button
              type="button"
              className="utw-steamer-btn"
              onClick={() => setBatches((n) => n + 1)}
              aria-label={`Steamer showing ${plate.label}. Tap to steam another batch.`}
              title="Tap for extra steam"
            >
              <SteamerScene kind={selected} steamKey={batches} />
              <span className="utw-steamer-tip">Tap steamer to warm up</span>
            </button>

            <div className="utw-tiers" role="radiogroup" aria-label="Choose a momo treat">
              {PLATES.map((option) => {
                const active = option.id === selected
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={active ? 'utw-tier active' : 'utw-tier'}
                    onClick={() => {
                      setSelected(option.id)
                      setBatches((n) => n + 1)
                    }}
                  >
                    <span className="utw-tier-name">{option.label}</span>
                    <span className="utw-tier-badge">{option.badge}</span>
                  </button>
                )
              })}
            </div>
            <p className="utw-plate-note" role="status">
              {plate.note}
            </p>
          </div>

          <div className="utw-actions">
            <a className="utw-btn utw-btn-primary" href={BUYMEMOMO_URL} target="_blank" rel="noopener noreferrer">
              <Icon name="momo" />
              <span>Open BuyMeMomo</span>
            </a>
            <button type="button" className="utw-btn utw-btn-ghost" onClick={copyLink}>
              <Icon name={copied ? 'check' : 'copy'} />
              <span>{copied ? 'Link copied' : 'Copy link'}</span>
            </button>
            <a className="utw-btn utw-btn-link" href="/">
              <Icon name="left" />
              <span>Back to {siteName}</span>
            </a>
          </div>
        </section>

        <section className="utw-ticket-wrap" aria-label="BuyMeMomo QR code">
          <div
            ref={ticketRef}
            className="utw-ticket"
            onPointerMove={tiltTicket}
            onPointerLeave={resetTilt}
          >
            <div className="utw-ticket-head">
              <span className="utw-eyelet" aria-hidden="true" />
              <div className="utw-ticket-meta">
                <span className="utw-ticket-brand">USE THIS WEB × BUYMEMOMO</span>
                <span className="utw-ticket-serial">
                  #{String(batches).padStart(2, '0')} · {plate.label.toUpperCase()}
                </span>
              </div>
              <span className="utw-ticket-swatches" aria-hidden="true">
                <i style={{ background: '#c53023' }} />
                <i style={{ background: '#1f6e58' }} />
                <i style={{ background: '#14201b' }} />
              </span>
            </div>

            <div className="utw-qr-frame">
              <svg
                className="utw-qr-svg"
                viewBox={`-4 -4 ${qr.size + 8} ${qr.size + 8}`}
                role="img"
                aria-label={`QR code linking to ${BUYMEMOMO_URL}`}
              >
                <rect x={-4} y={-4} width={qr.size + 8} height={qr.size + 8} fill="#fffdf8" />
                <path d={path} fill="#14201b" shapeRendering="crispEdges" />
              </svg>
            </div>

            <p className="utw-scan-note">Scan with your phone camera to support on BuyMeMomo</p>

            <div className="utw-ticket-foot">
              <button type="button" className="utw-url-pill" onClick={copyLink} title="Copy BuyMeMomo URL">
                <span>{copied ? 'Copied URL!' : 'buymemomo.com/usethisweb'}</span>
                <Icon name={copied ? 'check' : 'copy'} />
              </button>
              <button type="button" className="utw-qr-save" onClick={downloadQr}>
                {savedQr ? 'Saved SVG' : 'Save QR'}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
