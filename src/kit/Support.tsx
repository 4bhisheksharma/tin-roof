import { useEffect, useState } from 'react'
import { Bar } from './Bar.tsx'
import { Icon } from './Icon.tsx'
import { encodeQr, qrPath } from './qr.ts'
import { copy } from './share.ts'
import { Steamer } from './Steamer.tsx'
import './support.css'

export const BUYMEMOMO_URL = 'https://buymemomo.com/usethisweb'
const shown = 'buymemomo.com/usethisweb'
const qr = encodeQr(BUYMEMOMO_URL)

/** A picture that any phone can keep, with the address written under the code. */
function savePicture(): Promise<boolean> {
  const unit = 32
  const side = (qr.size + 8) * unit
  const canvas = document.createElement('canvas')
  canvas.width = side
  canvas.height = side + unit * 3
  const pen = canvas.getContext('2d')
  if (!pen) return Promise.resolve(false)
  pen.fillStyle = '#fffdf8'
  pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.fillStyle = '#24150b'
  pen.font = `700 ${unit * 1.7}px system-ui, sans-serif`
  pen.textAlign = 'center'
  pen.fillText(shown, side / 2, side + unit * 0.6)
  pen.scale(unit, unit)
  pen.translate(4, 4)
  pen.fill(new Path2D(qrPath(qr)))
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) return resolve(false)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'buy-me-a-momo.png'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
      resolve(true)
    }, 'image/png')
  })
}

export function Support({ siteName, line }: { siteName: string; line: string }) {
  const [done, setDone] = useState<'copied' | 'saved' | null>(null)

  useEffect(() => {
    if (!done) return
    const timer = setTimeout(() => setDone(null), 2200)
    return () => clearTimeout(timer)
  }, [done])

  return (
    <div className="utw-standalone">
      <Bar name={siteName} back={siteName} />

      <div className="utw-give" role="main">
        <div className="utw-give-words">
          <h2>Buy me a momo</h2>
          <p>{line}</p>
          <p>All my small sites are free, with no ads. A plate of momo helps me keep making them.</p>
          <div className="utw-give-do">
            <a className="utw-key" href={BUYMEMOMO_URL} target="_blank" rel="noopener noreferrer">
              <Icon name="momo" />
              Buy me a momo
            </a>
            <button type="button" className="utw-plain" onClick={async () => (await copy(BUYMEMOMO_URL)) && setDone('copied')}>
              <Icon name={done === 'copied' ? 'check' : 'copy'} />
              <span aria-live="polite">{done === 'copied' ? 'Link copied' : 'Copy link'}</span>
            </button>
          </div>
        </div>

        <div className="utw-give-plate">
          <Steamer qr={qr} address={shown} />
          <p className="utw-give-scan">
            <b>Scan it with your phone</b>
            <span>{shown}</span>
            <button type="button" onClick={async () => (await savePicture()) && setDone('saved')}>
              {done === 'saved' ? 'Saved' : 'Save the QR code'}
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}
