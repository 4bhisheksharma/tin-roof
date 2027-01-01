import type { ReactNode } from 'react'
import './help.css'
import { Icon } from './Icon.tsx'
import { Sheet } from './Sheet.tsx'

/** What to do, and how, in a few words each. */
export type Step = readonly [what: string, how: ReactNode]

export function Steps({ steps }: { steps: readonly Step[] }) {
  return (
    <dl className="steps">
      {steps.map(([what, how]) => (
        <div key={what}>
          <dt>{what}</dt>
          <dd>{how}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Whose site this is. It opens beside this one, so nothing here is lost. */
export function PartOf() {
  return (
    <p className="part-of">
      <span>
        This is part of{' '}
        <a href="https://usethisweb.com" target="_blank" rel="noopener">
          usethisweb.com
        </a>
      </span>
      <a href="/support">
        <Icon name="momo" />
        Buy me a momo
      </a>
    </p>
  )
}

interface Props {
  open: boolean
  title: string
  onClose: () => void
  steps: readonly Step[]
  /** Only shown where there's likely to be a keyboard. */
  keys?: string
  /** Things that are nice to know, folded away until somebody asks. */
  more?: ReactNode
  children?: ReactNode
}

export function Help({ open, title, onClose, steps, keys, more, children }: Props) {
  return (
    <Sheet open={open} title={title} className="sheet-help" onClose={onClose}>
      <Steps steps={steps} />
      {children}
      {keys && (
        <p className="help-keys">
          <b>Keyboard:</b> {keys}
        </p>
      )}
      {more && (
        <details className="help-more">
          <summary>
            More about this
            <Icon name="more" />
          </summary>
          {more}
        </details>
      )}
      <PartOf />
    </Sheet>
  )
}
