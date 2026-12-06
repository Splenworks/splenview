import { FileList } from "../types/FileList"
import { extractArchive, isArchive } from "./archive"
import { getAllFileEntries } from "./getAllFileEntries"
import { isPdf, renderPdfPages } from "./pdf"

const IMAGE_TYPES = new Map([
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".png", "image/png"],
  [".gif", "image/gif"],
  [".webp", "image/webp"],
  [".bmp", "image/bmp"],
  [".ico", "image/x-icon"],
  [".svg", "image/svg+xml"],
])

const getImageType = (fileName: string) => {
  const extensionIndex = fileName.lastIndexOf(".")
  if (extensionIndex === -1) return undefined
  return IMAGE_TYPES.get(fileName.slice(extensionIndex).toLowerCase())
}

// Metadata macOS adds to archives: a __MACOSX folder in zips, "._" AppleDouble files in tars.
const isMacMetadata = (path: string) =>
  path.startsWith("__MACOSX") || path.slice(path.lastIndexOf("/") + 1).startsWith("._")

const isArchiveOrPdf = (fileName: string) => isArchive(fileName) || isPdf(fileName)

const extractImageFiles = async (file: File, displayName: string): Promise<FileList> => {
  if (isPdf(file.name)) return renderPdfPages(file, displayName)
  const entries = await extractArchive(file, displayName)
  const imageFiles: FileList = []
  for (const entry of entries) {
    // Tar archives often store paths as "./001.jpg"
    const path = entry.path.replace(/^(\.?\/)+/, "")
    if (isMacMetadata(path)) continue
    if (isArchiveOrPdf(path)) {
      const innerFile = new File([entry.file], path)
      imageFiles.push(...(await extractImageFiles(innerFile, `${displayName}/${path}`)))
      continue
    }
    const type = getImageType(path)
    if (type) {
      // libarchive.js doesn't know the type, and SVGs only render with the right one.
      const image = new File([entry.file], path, { type })
      imageFiles.push({ file: image, displayName: `${displayName}/${path}` })
    }
  }
  return imageFiles
}

export const getImageFiles = async (files: File[], displayNames?: string[]) => {
  if (!displayNames || displayNames.length !== files.length) {
    displayNames = files.map((file) => file.name)
  }
  const fileList = files.map((file, index) => ({
    displayName: displayNames![index],
    file,
  }))
  const filteredFileList = fileList.filter(
    (item) => item.file.type.startsWith("image/") || isArchiveOrPdf(item.file.name),
  )
  const imageFileList: FileList = []
  for (const fileListItem of filteredFileList) {
    if (isArchiveOrPdf(fileListItem.file.name)) {
      const newFileList = await extractImageFiles(fileListItem.file, fileListItem.displayName)
      imageFileList.push(...newFileList)
    } else {
      imageFileList.push(fileListItem)
    }
  }
  return imageFileList.sort((a, b) => a.displayName.localeCompare(b.displayName))
}

export const getImageFilesFromDataTransfer = async (
  items: DataTransferItemList,
) => {
  const entries = await getAllFileEntries(items)
  const fileEntries = entries.filter((entry) => entry.isFile)
  const fileList: FileList = await Promise.all(
    (fileEntries as FileSystemFileEntry[]).map(async (entry) => {
      const displayName = entry.fullPath.startsWith("/")
        ? entry.fullPath.slice(1)
        : entry.fullPath
      const file = await new Promise<File>((resolve, reject) => {
        entry.file(resolve, reject)
      })
      return { file, displayName }
    }),
  )
  const files = fileList.map((item) => item.file)
  const displayNames = fileList.map((item) => item.displayName)
  return getImageFiles(files, displayNames)
}
