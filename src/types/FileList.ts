import type { PdfDocument } from "../utils/pdf"

export type FileList = Array<{
  displayName: string
  file: File
  pdfPage?: { pdf: PdfDocument; pageNumber: number }
  fromArchive?: boolean
}>
