import { FileList } from "../types/FileList"
import { extractArchive, isArchive } from "./archive"
import { getAllFileEntries } from "./getAllFileEntries"
import { closePdfs, isPdf, openPdf } from "./pdf"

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

const isMacMetadata = (path: string) =>
  path.startsWith("__MACOSX") || path.slice(path.lastIndexOf("/") + 1).startsWith("._")

const isArchiveOrPdf = (fileName: string) => isArchive(fileName) || isPdf(fileName)

const extractImageFiles = async (
  file: File,
  displayName: string,
  imageFiles: FileList,
  fromArchive = false,
) => {
  if (isPdf(file.name)) {
    const pages = await openPdf(file, displayName)
    imageFiles.push(...pages.map((page) => ({ ...page, fromArchive })))
    return
  }
  const entries = await extractArchive(file, displayName)
  for (const entry of entries) {
    const path = entry.path.replace(/^(\.?\/)+/, "")
    if (isMacMetadata(path)) continue
    if (isArchiveOrPdf(path)) {
      const innerFile = new File([entry.file], path)
      await extractImageFiles(innerFile, `${displayName}/${path}`, imageFiles, true)
      continue
    }
    const type = getImageType(path)
    if (type) {
      // libarchive.js doesn't know the type, and SVGs only render with the right one.
      const image = new File([entry.file], path, { type })
      imageFiles.push({ file: image, displayName: `${displayName}/${path}`, fromArchive: true })
    }
  }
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
  try {
    for (const fileListItem of filteredFileList) {
      if (isArchiveOrPdf(fileListItem.file.name)) {
        await extractImageFiles(fileListItem.file, fileListItem.displayName, imageFileList)
      } else {
        imageFileList.push(fileListItem)
      }
    }
  } catch (error) {
    closePdfs(imageFileList)
    throw error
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
