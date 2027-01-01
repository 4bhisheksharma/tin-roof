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

/** The strip along the top of every site: its mark, which leads to Use This Web, its name, and a few tools. */
export function Bar({
  name,
  supportCurrent,
  backTo,
  children,
}: {
  name: ReactNode
  supportCurrent?: boolean
  backTo?: { href: string; label: string }
  children?: ReactNode
}) {
  return (
    <header className="bar">
      <a className="home" href="https://usethisweb.com" aria-label="Use This Web, home of this and other small sites" title="Use This Web">
        <Mark />
      </a>
      <h1 className="bar-name">{name}</h1>
      <div className="bar-tools">
        {children}
        {backTo && (
          <a className="tool" href={backTo.href} aria-label={backTo.label} title={backTo.label}>
            <Icon name="left" />
          </a>
        )}
        <a
          className="tool"
          href="/support"
          aria-current={supportCurrent ? 'page' : undefined}
          aria-label="Buy me a momo · Support Use This Web"
          title="Buy me a momo"
        >
          <Icon name="momo" />
        </a>
        <SoundButton />
      </div>
    </header>
  )
}
