import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Icon } from './Icon.tsx'

/** A dialog. The browser handles focus, the Escape key and keeping the page behind it still. */
export function Sheet({ open, title, className, onClose, children }: { open: boolean; title: string; className?: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      // A long list opens where the visitor is in it.
      const current = dialog.querySelector('[aria-current="true"]')
      if (current && current.getBoundingClientRect().bottom > dialog.getBoundingClientRect().bottom - 16) current.scrollIntoView({ block: 'center' })
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className={className ? `sheet ${className}` : 'sheet'}
      aria-labelledby={id}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="sheet-body">
        <button type="button" className="tool sheet-close" aria-label="Close" onClick={onClose}>
          <Icon name="close" />
        </button>
        <h2 id={id}>{title}</h2>
        {children}
      </div>
    </dialog>
  )
}
