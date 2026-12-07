import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist/legacy/build/pdf.mjs"
// The legacy build polyfills the newest JavaScript features, which the modern build requires.
import workerSrc from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"
import type { FileList } from "../types/FileList"
import type { FitMode } from "../types/Settings"
import { OpenFileError } from "./OpenFileError"

// Fonts, color profiles and image decoders pdf.js loads on demand, copied there by vite.config.ts.
const PDFJS_DATA_URL = `${import.meta.env.BASE_URL}pdfjs/`

/** Rendered pages each PDF keeps, so going back a few pages is instant. */
const CACHED_PAGES = 10

/** CSS pixels per PDF point, for a page at 100% zoom, as pdf.js's own viewer shows it. */
const CSS_PIXELS_PER_POINT = 96 / 72

/** The most pixels a page is rendered with: the largest canvas iOS Safari can draw. */
const MAX_RENDER_AREA = 4096 * 4096

export const isPdf = (fileName: string) => fileName.toLowerCase().endsWith(".pdf")

/** The scale at which the page is shown at full pixel density, at its largest in the fit mode. */
const getRenderScale = (page: PDFPageProxy, fitMode: FitMode) => {
  const { width, height } = page.getViewport({ scale: 1 })
  const long = Math.max(screen.width, screen.height) * devicePixelRatio
  const short = Math.min(screen.width, screen.height) * devicePixelRatio
  const scale =
    fitMode === "original"
      ? CSS_PIXELS_PER_POINT * devicePixelRatio
      : fitMode === "width"
        ? // Fills the screen's width in either orientation.
          long / width
        : // Fits the screen in either orientation.
          Math.max(Math.min(short / width, long / height), Math.min(long / width, short / height))
  return Math.min(scale, Math.sqrt(MAX_RENDER_AREA / (width * height)))
}

/** A rendered page, and the page's size in CSS pixels at 100% zoom. */
export type PdfPageImage = { image: Blob; width: number; height: number }

type RenderJob = {
  pageNumber: number
  fitMode: FitMode
  /** The page's key in the cache: each fit mode renders pages at its own scale. */
  key: string
  resolve: (image: PdfPageImage) => void
  reject: (error: unknown) => void
}

/** An open PDF, whose pages are rendered to JPEG images one at a time, when they're needed. */
export class PdfDocument {
  readonly #pdf: PDFDocumentProxy
  readonly #canvas = document.createElement("canvas")
  /** Images of the pages rendered or waiting to be, the most recently requested last. */
  readonly #images = new Map<string, Promise<PdfPageImage>>()
  /** Pages waiting to be rendered, the next one first. */
  #queue: RenderJob[] = []
  #rendering = false

  constructor(pdf: PDFDocumentProxy) {
    this.#pdf = pdf
  }

  get numPages() {
    return this.#pdf.numPages
  }

  /** The page's image for the fit mode, rendered before the pages that are only preloaded. */
  getPage(pageNumber: number, fitMode: FitMode) {
    return this.#request(pageNumber, fitMode, true)
  }

  /** Renders the page for the fit mode in the background, after the pages requested before it. */
  preload(pageNumber: number, fitMode: FitMode) {
    void this.#request(pageNumber, fitMode, false)
  }

  /** Stops the worker, which frees its copy of the PDF. */
  destroy() {
    this.#queue = []
    this.#images.clear()
    void this.#pdf.loadingTask.destroy()
    this.#canvas.width = this.#canvas.height = 0
  }

  #request(pageNumber: number, fitMode: FitMode, urgent: boolean) {
    const key = `${fitMode} ${pageNumber}`
    let image = this.#images.get(key)
    if (!image) {
      image = new Promise<PdfPageImage>((resolve, reject) => {
        const job = { pageNumber, fitMode, key, resolve, reject }
        if (urgent) this.#queue.unshift(job)
        else this.#queue.push(job)
      })
      // Nobody may be waiting for a preloaded page, and its failure is reported when it's shown.
      image.catch(() => {})
    } else if (urgent) {
      // Moves the page to the front of the queue, if it's still waiting.
      const index = this.#queue.findIndex((job) => job.key === key)
      if (index > 0) this.#queue.unshift(...this.#queue.splice(index, 1))
    }
    this.#images.delete(key)
    this.#images.set(key, image)
    while (this.#images.size > CACHED_PAGES) {
      const [oldestKey] = this.#images.keys()
      this.#images.delete(oldestKey)
      this.#queue = this.#queue.filter((job) => job.key !== oldestKey)
    }
    void this.#renderNext()
    return image
  }

  async #renderNext() {
    if (this.#rendering) return
    const job = this.#queue.shift()
    if (!job) return
    this.#rendering = true
    try {
      job.resolve(await this.#render(job.pageNumber, job.fitMode))
    } catch (error) {
      job.reject(error)
    } finally {
      this.#rendering = false
      void this.#renderNext()
    }
  }

  async #render(pageNumber: number, fitMode: FitMode): Promise<PdfPageImage> {
    const page = await this.#pdf.getPage(pageNumber)
    const { width, height } = page.getViewport({ scale: CSS_PIXELS_PER_POINT })
    const viewport = page.getViewport({ scale: getRenderScale(page, fitMode) })
    this.#canvas.width = Math.floor(viewport.width)
    this.#canvas.height = Math.floor(viewport.height)
    await page.render({ canvas: this.#canvas, viewport }).promise
    page.cleanup()
    const image = await new Promise<Blob | null>((resolve) =>
      this.#canvas.toBlob(resolve, "image/jpeg"),
    )
    if (!image) throw new Error(`Cannot encode page ${pageNumber}`)
    return { image, width, height }
  }
}

/** Opens a PDF, with an entry for each page. Pages are rendered when they're shown. */
export const openPdf = async (file: File, displayName: string): Promise<FileList> => {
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
  let pdf: PDFDocumentProxy
  try {
    pdf = await loadingTask.promise
  } catch (error) {
    void loadingTask.destroy()
    throw new OpenFileError(displayName, "cannotOpen", error)
  }
  const pdfDocument = new PdfDocument(pdf)
  const digits = String(pdf.numPages).length
  return Array.from({ length: pdf.numPages }, (_, index) => ({
    // Zero-padded, so the pages sort in order.
    displayName: `${displayName}/${String(index + 1).padStart(digits, "0")}`,
    file,
    pdfPage: { pdf: pdfDocument, pageNumber: index + 1 },
  }))
}

/** Closes the PDFs that pages in the list come from. */
export const closePdfs = (fileList: FileList) => {
  for (const pdf of new Set(fileList.map((item) => item.pdfPage?.pdf))) pdf?.destroy()
}
