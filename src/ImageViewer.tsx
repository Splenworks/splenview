import React, { useEffect, useState } from "react"
import Spinner from "./Spinner"
import { FileList } from "./types/FileList"

const PRELOADED_PAGES = 3

interface ImageViewerProps {
  fileList: FileList
  index: number
}

const ImageViewer: React.FC<ImageViewerProps> = ({ fileList, index }) => {
  const item = fileList[index]
  const [image, setImage] = useState<{ item: FileList[number]; url?: string }>()

  useEffect(() => {
    let active = true
    const { file, pdfPage } = item
    const loading = pdfPage ? pdfPage.pdf.getPage(pdfPage.pageNumber) : Promise.resolve(file)
    loading.then(
      (blob) => {
        if (active) setImage({ item, url: URL.createObjectURL(blob) })
      },
      (error) => {
        if (!active) return
        console.error(error)
        setImage({ item })
      },
    )
    return () => {
      active = false
    }
  }, [item])

  useEffect(() => {
    for (const { pdfPage } of fileList.slice(index + 1, index + 1 + PRELOADED_PAGES)) {
      pdfPage?.pdf.preload(pdfPage.pageNumber)
    }
  }, [fileList, index])

  useEffect(() => {
    const url = image?.url
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [image])

  return (
    <div className="fixed top-0 right-0 bottom-0 left-0 flex items-center justify-center">
      {image?.url && (
        <img
          src={image.url}
          alt={image.item.displayName}
          className="max-h-full min-h-full max-w-full min-w-full object-contain"
        />
      )}
      {image?.item !== item && (
        <div className="animate-delayed-fade-in absolute">
          <Spinner />
        </div>
      )}
    </div>
  )
}

export default ImageViewer
