import { useSyncExternalStore, type ReactNode } from 'react'
import { Mark } from '../Mark.tsx'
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

interface Props {
  name: ReactNode
  /** The name of the site to go back to, on a page beside the site itself. */
  back?: string
  /** A page that makes no sound has no need of the sound button. */
  quiet?: boolean
  children?: ReactNode
}

/** The strip along the top of every site: its mark, which leads to Use This Web, its name, and a few tools. */
export function Bar({ name, back, quiet, children }: Props) {
  return (
    <header className="bar">
      <a className="home" href="https://usethisweb.com" aria-label="Use This Web, home of this and other small sites" title="Use This Web">
        <Mark />
      </a>
      <h1 className="bar-name">{name}</h1>
      <div className="bar-tools">
        {children}
        {back ? (
          <a className="bar-back" href="/" aria-label={`Back to ${back}`}>
            <Icon name="left" />
            Back
          </a>
        ) : (
          <a className="tool momo-link" href="/support" aria-label="Buy me a momo" title="Buy me a momo">
            <Icon name="momo" />
          </a>
        )}
        {!back && !quiet && <SoundButton />}
      </div>
    </header>
  )
}
