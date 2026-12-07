import React, { PropsWithChildren, useEffect, useId, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import CloseIcon from "./assets/icons/xmark.svg?react"
import { FileList } from "./types/FileList"
import { fileSizeString } from "./utils/number"

interface FileInfoDialogProps {
  item: FileList[number]
  onClose: () => void
}

/** The file's format, e.g. "JPEG" for image/jpeg or "SVG" for image/svg+xml, or else its extension. */
const formatOf = (file: File, name: string) => {
  const subtype = file.type.split("/")[1]?.replace(/^x-|\+xml$/g, "")
  if (subtype) return subtype.toUpperCase()
  const extensionIndex = name.lastIndexOf(".")
  return extensionIndex === -1 ? "" : name.slice(extensionIndex + 1).toUpperCase()
}

/** The image's size in pixels once it has loaded, or undefined for other files. */
const useImageDimensions = (file: File) => {
  const [dimensions, setDimensions] = useState<{ width: number; height: number; file: File }>()

  useEffect(() => {
    if (!file.type.startsWith("image/")) return
    let active = true
    const objectUrl = URL.createObjectURL(file)
    const image = new Image()
    // Revoked once the image is done with it: revoking it sooner fails the load.
    image.onerror = () => URL.revokeObjectURL(objectUrl)
    image.onload = () => {
      URL.revokeObjectURL(objectUrl)
      // SVGs without a width and height have none.
      if (active && image.naturalWidth && image.naturalHeight) {
        setDimensions({ width: image.naturalWidth, height: image.naturalHeight, file })
      }
    }
    image.src = objectUrl
    return () => {
      active = false
    }
  }, [file])

  return dimensions?.file === file ? dimensions : undefined
}

const InfoRow: React.FC<PropsWithChildren<{ label: string }>> = ({ label, children }) => (
  <>
    <dt className="text-sm text-zinc-400">{label}</dt>
    <dd className="min-w-0 text-sm font-medium wrap-anywhere">{children}</dd>
  </>
)

/** A modal listing the details of the file shown, open while it's mounted. */
const FileInfoDialog: React.FC<FileInfoDialogProps> = ({ item, onClose }) => {
  const { t } = useTranslation()
  const titleId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const pressedOnBackdrop = useRef(false)
  const dimensions = useImageDimensions(item.file)
  const { file, pdfPage } = item

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  useEffect(() => {
    // Keeps the viewer's keyboard shortcuts from acting behind the dialog. Escape still closes it.
    const stopShortcuts = (event: KeyboardEvent) => event.stopPropagation()
    window.addEventListener("keydown", stopShortcuts, true)
    return () => window.removeEventListener("keydown", stopShortcuts, true)
  }, [])

  // A PDF page is named after the PDF, followed by the page number.
  const path = pdfPage
    ? item.displayName.slice(0, item.displayName.lastIndexOf("/"))
    : item.displayName
  const separatorIndex = path.lastIndexOf("/")
  const name = path.slice(separatorIndex + 1)
  const location = separatorIndex === -1 ? "" : path.slice(0, separatorIndex)
  const format = formatOf(file, name)

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl bg-zinc-900/70 dark:bg-zinc-900/90 text-white shadow-2xl ring-1 ring-white/10 backdrop-blur-md backdrop:bg-black/50"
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
            {t("fileInfo.title")}
          </h2>
          <button
            aria-label={t("others.close")}
            className="-mr-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors duration-300 ease-in-out hover:bg-white/10"
            onClick={() => dialogRef.current?.close()}
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3">
          <InfoRow label={t("fileInfo.name")}>{name}</InfoRow>
          {location && <InfoRow label={t("fileInfo.location")}>{location}</InfoRow>}
          {pdfPage && (
            <InfoRow label={t("fileInfo.page")}>
              {pdfPage.pageNumber} / {pdfPage.pdf.numPages}
            </InfoRow>
          )}
          {format && <InfoRow label={t("fileInfo.type")}>{format}</InfoRow>}
          {dimensions && (
            <InfoRow label={t("fileInfo.dimensions")}>
              {dimensions.width} × {dimensions.height}
            </InfoRow>
          )}
          <InfoRow label={t("fileInfo.size")}>
            {fileSizeString(file.size)}
            {file.size >= 1024 && (
              <span className="font-normal text-zinc-400">
                {" "}
                ({t("fileInfo.bytes", { bytes: file.size.toLocaleString() })})
              </span>
            )}
          </InfoRow>
          {!item.fromArchive && (
            <InfoRow label={t("fileInfo.lastModified")}>
              {new Date(file.lastModified).toLocaleString()}
            </InfoRow>
          )}
        </dl>
      </div>
    </dialog>
  )
}

export default FileInfoDialog
