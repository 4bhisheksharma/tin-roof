import { Bar } from './Bar.tsx'
import { Icon } from './Icon.tsx'
import './notFound.css'

export interface NotFoundProps {
  siteName: string
  headline?: string
  note?: string
}

export function NotFound({
  siteName,
  headline = 'Nothing at this address',
  note = 'The page you asked for is not here. Head back to play or explore Use This Web.',
}: NotFoundProps) {
  const path = typeof location !== 'undefined' ? location.pathname : ''

  return (
    <div className="utw-standalone">
      <Bar name={siteName} backTo={{ href: '/', label: `Open ${siteName}` }} />

      <div className="utw-404" role="main">
        <section className="utw-404-card" aria-labelledby="utw-404-title">
          <div className="utw-404-badge">
            <span className="utw-404-code">404</span>
            <span className="utw-404-tag">Page not found</span>
          </div>

          <h2 id="utw-404-title">{headline}</h2>
          <p className="utw-404-note">{note}</p>
          {path && path !== '/404' && path !== '/404.html' && (
            <p className="utw-404-path">
              Requested: <code>{path}</code>
            </p>
          )}

          <div className="utw-404-actions">
            <a className="utw-404-btn utw-404-primary" href="/">
              <Icon name="left" />
              <span>Back to {siteName}</span>
            </a>
            <a className="utw-404-btn utw-404-ghost" href="/support">
              <Icon name="momo" />
              <span>Buy me a momo</span>
            </a>
            <a className="utw-404-btn utw-404-link" href="https://usethisweb.com">
              All sites on usethisweb.com
            </a>
          </div>
        </section>
      </div>
    </div>
  )
}
