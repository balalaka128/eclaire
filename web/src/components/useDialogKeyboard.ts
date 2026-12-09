import { useEffect, useRef, type Dispatch, type SetStateAction } from 'react'

/** Keep both glossary entry points keyboard-dismissable and restore their opener. */
export function useDialogKeyboard(open: boolean, setOpen: Dispatch<SetStateAction<boolean>>) {
  const dialog = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialog.current?.querySelector<HTMLButtonElement>('button')?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      if (opener?.isConnected) opener.focus()
    }
  }, [open, setOpen])
  return dialog
}
