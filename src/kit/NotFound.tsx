import { useState, type ReactNode } from 'react'
import { Bar } from './Bar.tsx'
import { Icon } from './Icon.tsx'
import './notFound.css'

interface Props {
  siteName: string
  headline: string
  note: string
  /** The nought in 404, drawn as something from this site. */
  zero: ReactNode
  /** What a tap on it does. */
  act: string
  /** Drawn behind, along the bottom of the page. */
  scene?: ReactNode
  four?: ReactNode
}

export function NotFound({ siteName, headline, note, zero, act, scene, four = '4' }: Props) {
  const [on, setOn] = useState(false)

  return (
    <div className="utw-standalone lost" data-on={on || undefined}>
      {scene && (
        <div className="lost-scene" aria-hidden="true">
          {scene}
        </div>
      )}
      <Bar name={siteName} quiet />

      <div className="lost-page" role="main">
        <div className="lost-code">
          <span aria-hidden="true">{four}</span>
          <button type="button" className="lost-zero" aria-pressed={on} aria-label={act} title={act} onClick={() => setOn(!on)}>
            {zero}
          </button>
          <span aria-hidden="true">{four}</span>
        </div>
        <h2>{headline}</h2>
        <p>{note}</p>
        <div className="lost-ways">
          <a className="lost-key" href="/">
            <Icon name="left" />
            Back to {siteName}
          </a>
          <a className="lost-more" href="https://usethisweb.com">
            See my other small sites
          </a>
        </div>
      </div>
    </div>
  )
}
