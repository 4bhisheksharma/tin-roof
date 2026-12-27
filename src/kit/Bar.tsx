import { useSyncExternalStore, type ReactNode } from 'react'
import { Icon } from './Icon.tsx'
import { isSoundOff, setSoundOff, watchSound } from './sound.ts'

export function SoundButton() {
  const off = useSyncExternalStore(watchSound, isSoundOff)
  return (
    <button type="button" className="tool" aria-pressed={!off} aria-label="Sound" title={off ? 'Turn sound on' : 'Turn sound off'} onClick={() => setSoundOff(!off)}>
      <Icon name={off ? 'soundOff' : 'soundOn'} />
    </button>
  )
}

/** The strip along the top of every site: the way home, the name, and a few tools. */
export function Bar({ name, children }: { name: ReactNode; children?: ReactNode }) {
  return (
    <header className="bar">
      <a className="home" href="https://usethisweb.com" aria-label="Use This Web, home of this and other small sites" title="Use This Web">
        <svg viewBox="0 0 48 30" aria-hidden="true">
          <path
            className="home-tag"
            fillRule="evenodd"
            d="M10 0H45a3 3 0 0 1 3 3V27a3 3 0 0 1-3 3H10L0 21V9ZM11 11a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"
          />
          <path className="home-letter" d="M22 7h5v9a3 3 0 0 0 6 0V7h5v9a8 8 0 0 1-16 0Z" />
        </svg>
      </a>
      <h1 className="bar-name">{name}</h1>
      <div className="bar-tools">
        {children}
        <SoundButton />
      </div>
    </header>
  )
}
