import React, { useCallback, useEffect, useLayoutEffect, useState } from "react"
import { twJoin } from "tailwind-merge"
import { useSettings } from "./hooks/useSettings"
import Spinner from "./Spinner"
import { FileList } from "./types/FileList"
import { FitMode } from "./types/Settings"

const PRELOADED_PAGES = 3

/**
 * How the image is sized for the fit mode. Its own size is its size in pixels, or for a PDF page,
 * its width and height attributes: its size at 100%.
 */
const fitClassName = (fitMode: FitMode, enlarge: boolean) => {
  if (fitMode === "screen") {
    return enlarge ? "size-full object-contain" : "max-h-full max-w-full object-contain"
  }
  if (fitMode === "width") return enlarge ? "h-auto w-full" : "h-auto max-w-full"
  // Tailwind's base styles keep images within their container.
  return "max-w-none"
}

interface ImageViewerProps {
  fileList: FileList
  index: number
  /** The element that scrolls images larger than the screen. */
  scrollerRef: React.RefObject<HTMLDivElement | null>
  onClick: React.MouseEventHandler<HTMLDivElement>
}

type LoadedImage = {
  image: Blob
  /** The image's size at 100% in CSS pixels, if it isn't its size in pixels. */
  width?: number
  height?: number
}

const ImageViewer: React.FC<ImageViewerProps> = ({ fileList, index, scrollerRef, onClick }) => {
  const item = fileList[index]
  const { fitMode, enlargeSmallImages, readingDirection } = useSettings()
  const [image, setImage] = useState<{
    item: FileList[number]
    url?: string
    width?: number
    height?: number
  }>()
  // PDF pages are rendered at the size the fit mode shows them, but images don't depend on it.
  const pdfFitMode = item.pdfPage && fitMode

  useEffect(() => {
    let active = true
    const { file, pdfPage } = item
    const loading: Promise<LoadedImage> =
      pdfPage && pdfFitMode
        ? pdfPage.pdf.getPage(pdfPage.pageNumber, pdfFitMode)
        : Promise.resolve({ image: file })
    loading.then(
      ({ image, width, height }) => {
        if (active) setImage({ item, url: URL.createObjectURL(image), width, height })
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
  }, [item, pdfFitMode])

  useEffect(() => {
    for (const { pdfPage } of fileList.slice(index + 1, index + 1 + PRELOADED_PAGES)) {
      pdfPage?.pdf.preload(pdfPage.pageNumber, fitMode)
    }
  }, [fileList, index, fitMode])

  useEffect(() => {
    const url = image?.url
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [image])

  /** Shows an image larger than the screen from its top, on the side pages are read from. */
  const scrollToStart = useCallback(() => {
    const scroller = scrollerRef.current
    scroller?.scrollTo({ top: 0, left: readingDirection === "rtl" ? scroller.scrollWidth : 0 })
  }, [scrollerRef, readingDirection])

  // Changing how the image is laid out shows it from its start, as a new image is.
  useLayoutEffect(() => {
    scrollToStart()
  }, [scrollToStart, fitMode, enlargeSmallImages])

  return (
    <>
      <div
        ref={scrollerRef}
        className="absolute inset-0 flex [scrollbar-width:none] overflow-auto [&::-webkit-scrollbar]:hidden"
        onClick={onClick}
      >
        {image?.url && (
          <img
            src={image.url}
            alt={image.item.displayName}
            width={image.width}
            height={image.height}
            // Clicks go to the scroller, and long presses don't open the image's menu.
            className={twJoin(
              "pointer-events-none m-auto shrink-0",
              fitClassName(fitMode, enlargeSmallImages),
            )}
            onLoad={scrollToStart}
          />
        )}
      </div>
      {image?.item !== item && (
        <div className="animate-delayed-fade-in pointer-events-none absolute inset-0 flex items-center justify-center">
          <Spinner />
        </div>
      )}
    </>
  )
}

export default ImageViewer
