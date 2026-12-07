import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist/legacy/build/pdf.mjs"
// The legacy build polyfills the newest JavaScript features, which the modern build requires.
import workerSrc from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"
import type { FileList } from "../types/FileList"
import { OpenFileError } from "./OpenFileError"

// Fonts, color profiles and image decoders pdf.js loads on demand, copied there by vite.config.ts.
const PDFJS_DATA_URL = `${import.meta.env.BASE_URL}pdfjs/`

/** Rendered pages each PDF keeps, so going back a few pages is instant. */
const CACHED_PAGES = 10

export const isPdf = (fileName: string) => fileName.toLowerCase().endsWith(".pdf")

/** The scale at which the page fills the screen in either orientation, at full pixel density. */
const getRenderScale = (page: PDFPageProxy) => {
  const { width, height } = page.getViewport({ scale: 1 })
  const long = Math.max(screen.width, screen.height) * devicePixelRatio
  const short = Math.min(screen.width, screen.height) * devicePixelRatio
  return Math.max(Math.min(short / width, long / height), Math.min(long / width, short / height))
}

type RenderJob = {
  pageNumber: number
  resolve: (image: Blob) => void
  reject: (error: unknown) => void
}

/** An open PDF, whose pages are rendered to JPEG images one at a time, when they're needed. */
export class PdfDocument {
  readonly #pdf: PDFDocumentProxy
  readonly #canvas = document.createElement("canvas")
  /** Images of the pages rendered or waiting to be, the most recently requested last. */
  readonly #images = new Map<number, Promise<Blob>>()
  /** Pages waiting to be rendered, the next one first. */
  #queue: RenderJob[] = []
  #rendering = false

  constructor(pdf: PDFDocumentProxy) {
    this.#pdf = pdf
  }

  get numPages() {
    return this.#pdf.numPages
  }

  /** The page's image, rendered before the pages that are only preloaded. */
  getPage(pageNumber: number) {
    return this.#request(pageNumber, true)
  }

  /** Renders the page in the background, after the pages requested before it. */
  preload(pageNumber: number) {
    void this.#request(pageNumber, false)
  }

  /** Stops the worker, which frees its copy of the PDF. */
  destroy() {
    this.#queue = []
    this.#images.clear()
    void this.#pdf.loadingTask.destroy()
    this.#canvas.width = this.#canvas.height = 0
  }

  #request(pageNumber: number, urgent: boolean) {
    let image = this.#images.get(pageNumber)
    if (!image) {
      image = new Promise<Blob>((resolve, reject) => {
        const job = { pageNumber, resolve, reject }
        if (urgent) this.#queue.unshift(job)
        else this.#queue.push(job)
      })
      // Nobody may be waiting for a preloaded page, and its failure is reported when it's shown.
      image.catch(() => {})
    } else if (urgent) {
      // Moves the page to the front of the queue, if it's still waiting.
      const index = this.#queue.findIndex((job) => job.pageNumber === pageNumber)
      if (index > 0) this.#queue.unshift(...this.#queue.splice(index, 1))
    }
    this.#images.delete(pageNumber)
    this.#images.set(pageNumber, image)
    while (this.#images.size > CACHED_PAGES) {
      const [oldestPageNumber] = this.#images.keys()
      this.#images.delete(oldestPageNumber)
      this.#queue = this.#queue.filter((job) => job.pageNumber !== oldestPageNumber)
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
      job.resolve(await this.#render(job.pageNumber))
    } catch (error) {
      job.reject(error)
    } finally {
      this.#rendering = false
      void this.#renderNext()
    }
  }

  async #render(pageNumber: number) {
    const page = await this.#pdf.getPage(pageNumber)
    const viewport = page.getViewport({ scale: getRenderScale(page) })
    this.#canvas.width = Math.floor(viewport.width)
    this.#canvas.height = Math.floor(viewport.height)
    await page.render({ canvas: this.#canvas, viewport }).promise
    page.cleanup()
    const image = await new Promise<Blob | null>((resolve) =>
      this.#canvas.toBlob(resolve, "image/jpeg"),
    )
    if (!image) throw new Error(`Cannot encode page ${pageNumber}`)
    return image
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
