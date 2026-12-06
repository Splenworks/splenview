import { Archive } from "libarchive.js"

/** Archive formats we open, followed by their comic book counterparts. */
export const ARCHIVE_EXTENSIONS = [".zip", ".rar", ".7z", ".tar", ".cbz", ".cbr", ".cb7", ".cbt"]

/**
 * libarchive.js copies the whole archive into WebAssembly memory, which is capped at 2 GiB,
 * so archives this large can never be opened.
 */
export const MAX_ARCHIVE_SIZE = 2 * 1024 ** 3

export const isArchive = (fileName: string) => {
  const lowerCaseFileName = fileName.toLowerCase()
  return ARCHIVE_EXTENSIONS.some((extension) => lowerCaseFileName.endsWith(extension))
}

export class ArchiveError extends Error {
  readonly displayName: string
  readonly reason: "tooLarge" | "cannotOpen"
  readonly cause: unknown

  constructor(displayName: string, reason: ArchiveError["reason"], cause?: unknown) {
    super(`Cannot open ${displayName} (${reason})`)
    this.name = "ArchiveError"
    this.displayName = displayName
    this.reason = reason
    this.cause = cause
  }
}

export type ArchiveEntry = {
  /** Path of the entry inside the archive, e.g. "chapter 1/001.jpg" */
  path: string
  file: File
}

/** Extracts every file of a zip, rar, 7z or tar archive in a web worker running libarchive (WebAssembly). */
export const extractArchive = async (file: File, displayName: string): Promise<ArchiveEntry[]> => {
  if (file.size >= MAX_ARCHIVE_SIZE) throw new ArchiveError(displayName, "tooLarge")

  const worker = new Worker(new URL("../workers/libarchive.worker.ts", import.meta.url), {
    type: "module",
  })
  // libarchive.js doesn't notice when its worker fails, so race every call against this.
  const workerFailed = new Promise<never>((_, reject) => {
    worker.addEventListener("error", (event) => {
      event.preventDefault()
      reject(new Error(event.message || "The archive worker failed to start."))
    })
  })
  try {
    // Archive.open() asks for its worker synchronously, so it picks up this one.
    Archive.init({ getWorker: () => worker })
    const archive = await Promise.race([Archive.open(file), workerFailed])
    // Extract everything in a single pass: extracting entries one by one would decompress solid
    // 7z and rar archives again for every entry.
    await Promise.race([archive.extractFiles(), workerFailed])
    const files: Array<{ file: File; path: string }> = await archive.getFilesArray()
    return files.map(({ file, path }) => ({ path: path + file.name, file }))
  } catch (error) {
    throw new ArchiveError(displayName, "cannotOpen", error)
  } finally {
    // Frees the worker's copy of the archive.
    worker.terminate()
  }
}
