import React, { PropsWithChildren, useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import Dialog from "./Dialog"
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
  const dimensions = useImageDimensions(item.file)
  const { file, pdfPage } = item

  // A PDF page is named after the PDF, followed by the page number.
  const path = pdfPage
    ? item.displayName.slice(0, item.displayName.lastIndexOf("/"))
    : item.displayName
  const separatorIndex = path.lastIndexOf("/")
  const name = path.slice(separatorIndex + 1)
  const location = separatorIndex === -1 ? "" : path.slice(0, separatorIndex)
  const format = formatOf(file, name)

  return (
    <Dialog title={t("fileInfo.title")} onClose={onClose}>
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
    </Dialog>
  )
}

export default FileInfoDialog
