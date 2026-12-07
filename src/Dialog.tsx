import React, { PropsWithChildren, useEffect, useId, useRef } from "react"
import { useTranslation } from "react-i18next"
import CloseIcon from "./assets/icons/xmark.svg?react"

interface DialogProps {
  title: string
  onClose: () => void
}

/** A modal with a title and a close button, open while it's mounted. */
const Dialog: React.FC<PropsWithChildren<DialogProps>> = ({ title, onClose, children }) => {
  const { t } = useTranslation()
  const titleId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const pressedOnBackdrop = useRef(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  useEffect(() => {
    // Keeps the viewer's keyboard and wheel shortcuts from acting behind the dialog. Escape still
    // closes it, and the wheel still scrolls it.
    const stopShortcuts = (event: Event) => event.stopPropagation()
    window.addEventListener("keydown", stopShortcuts, true)
    window.addEventListener("wheel", stopShortcuts, { capture: true, passive: true })
    return () => {
      window.removeEventListener("keydown", stopShortcuts, true)
      window.removeEventListener("wheel", stopShortcuts, true)
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl bg-zinc-900/70 text-white scheme-dark shadow-2xl ring-1 ring-white/10 backdrop-blur-md backdrop:bg-black/50 dark:bg-zinc-900/90"
      onClose={onClose}
      // Closes on a click on the backdrop, but not when selecting text drags out of the dialog.
      onPointerDown={(event) => {
        pressedOnBackdrop.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        if (pressedOnBackdrop.current && event.target === event.currentTarget) {
          event.currentTarget.close()
        }
      }}
    >
      <div className="px-5 pt-3 pb-4 md:px-6 md:pt-4 md:pb-5">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 id={titleId} className="text-lg font-semibold">
            {title}
          </h2>
          <button
            aria-label={t("others.close")}
            className="-mr-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors duration-300 ease-in-out hover:bg-white/10"
            onClick={() => dialogRef.current?.close()}
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export default Dialog
