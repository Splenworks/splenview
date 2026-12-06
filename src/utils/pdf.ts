import type { PDFPageProxy } from "pdfjs-dist/legacy/build/pdf.mjs"
// The legacy build polyfills the newest JavaScript features, which the modern build requires.
import workerSrc from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"
import { FileList } from "../types/FileList"
import { OpenFileError } from "./OpenFileError"

// Fonts, color profiles and image decoders pdf.js loads on demand, copied there by vite.config.ts.
const PDFJS_DATA_URL = `${import.meta.env.BASE_URL}pdfjs/`

export const isPdf = (fileName: string) => fileName.toLowerCase().endsWith(".pdf")

/** The scale at which the page fills the screen in either orientation, at full pixel density. */
const getRenderScale = (page: PDFPageProxy) => {
  const { width, height } = page.getViewport({ scale: 1 })
  const long = Math.max(screen.width, screen.height) * devicePixelRatio
  const short = Math.min(screen.width, screen.height) * devicePixelRatio
  return Math.max(Math.min(short / width, long / height), Math.min(long / width, short / height))
}

/** Renders every page of a PDF to a JPEG image, named by page number. */
export const renderPdfPages = async (file: File, displayName: string): Promise<FileList> => {
  // pdf.js is large, so it's only downloaded when a PDF is opened.
  const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist/legacy/build/pdf.mjs")
  GlobalWorkerOptions.workerSrc = workerSrc
  const loadingTask = getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: `${PDFJS_DATA_URL}cmaps/`,
    iccUrl: `${PDFJS_DATA_URL}iccs/`,
    standardFontDataUrl: `${PDFJS_DATA_URL}standard_fonts/`,
    wasmUrl: `${PDFJS_DATA_URL}wasm/`,
  })
  const canvas = document.createElement("canvas")
  try {
    const pdf = await loadingTask.promise
    const digits = String(pdf.numPages).length
    const pages: FileList = []
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber)
      const viewport = page.getViewport({ scale: getRenderScale(page) })
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      await page.render({ canvas, viewport }).promise
      page.cleanup()
      const image = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg"),
      )
      if (!image) throw new Error(`Cannot encode page ${pageNumber} of ${displayName}`)
      // Zero-padded, so the pages sort in order.
      const name = `${String(pageNumber).padStart(digits, "0")}.jpg`
      pages.push({
        file: new File([image], name, { type: "image/jpeg", lastModified: file.lastModified }),
        displayName: `${displayName}/${name}`,
      })
    }
    return pages
  } catch (error) {
    throw new OpenFileError(displayName, "cannotOpen", error)
  } finally {
    // Stops the worker, which frees its copy of the PDF, and releases the canvas memory now.
    await loadingTask.destroy()
    canvas.width = canvas.height = 0
  }
}
