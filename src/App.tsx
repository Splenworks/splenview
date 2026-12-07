import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { useMediaQuery } from "usehooks-ts"
import DragDropArea from "./DragDropArea"
import FileInfoOverlay from "./FileInfoOverlay"
import Footer from "./Footer"
import Header from "./Header"
import { useFullScreen } from "./hooks/useFullScreen"
import { useSettings } from "./hooks/useSettings"
import ImageViewer from "./ImageViewer"
import { FileList } from "./types/FileList"
import { hashCode } from "./utils/hashCode"
import { isMac } from "./utils/isMac"
import { parseJsonObj } from "./utils/parseJsonObj"
import { closePdfs } from "./utils/pdf"
import { canScroll, isScrollable } from "./utils/scroll"

/** How much of the screen the arrow keys and Space scroll an image taller than it by. */
const KEY_SCROLL_PORTION = 0.8

/** How long the wheel rests between gestures, such as a flick on a trackpad. */
const WHEEL_GESTURE_PAUSE_MS = 300

function App() {
  const [fileList, setFileList] = useState<FileList>([])
  const [exited, setExited] = useState(false)
  const [currentIndex, setCurrentIndex] = useState(-1)
  const [readyToExit, setReadyToExit] = useState(false)
  const { t } = useTranslation()
  const readMode =
    !exited &&
    fileList.length > 0 &&
    currentIndex < fileList.length &&
    currentIndex >= 0
  const isTouchDevice = useMediaQuery("(pointer: coarse)")
  const { toggleFullScreen } = useFullScreen()
  const { readingDirection, wheelNavigation } = useSettings()
  const scrollerRef = useRef<HTMLDivElement>(null)
  // Kept across page turns, which add the wheel handler again.
  const wheelRef = useRef({ lastEventTime: 0, lastTurnTime: 0, scrolled: false, turned: false })

  const currentIndexes = useMemo(
    () => parseJsonObj(localStorage.getItem("currentIndexes")),
    [],
  )

  const initialize = useCallback(() => {
    setFileList([])
    setCurrentIndex(-1)
    setReadyToExit(false)
  }, [])

  const exit = useCallback(() => {
    if (readyToExit) {
      initialize()
    } else {
      setReadyToExit(false)
      setExited(true)
    }
  }, [readyToExit, initialize])

  const goNext = useCallback(() => {
    if (currentIndex < fileList.length - 1) {
      setCurrentIndex((index) => index + 1)
      setReadyToExit(false)
    } else if (!readyToExit) {
      if (fileList.length > 1) {
        alert(t("messages.reachedEnd"))
      }
      setReadyToExit(true)
    } else {
      initialize()
    }
  }, [initialize, currentIndex, fileList, readyToExit, t])

  const goPrevious = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex((index) => index - 1)
      setReadyToExit(false)
    } else if (!readyToExit) {
      if (fileList.length > 1) {
        alert(t("messages.reachedBeginning"))
      }
      setReadyToExit(true)
    } else {
      initialize()
    }
  }, [initialize, currentIndex, fileList, readyToExit, t])

  useEffect(() => {
    const handleContextmenu = (e: MouseEvent) => {
      // Disable right-click context menu on touch devices
      if (isTouchDevice) {
        e.preventDefault()
      }
    }
    document.addEventListener("contextmenu", handleContextmenu)
    return () => {
      document.removeEventListener("contextmenu", handleContextmenu)
    }
  }, [isTouchDevice])

  const hash = useMemo(
    () =>
      hashCode(
        fileList.map((item) => item.displayName + item.file.size).join(""),
      ),
    [fileList],
  )

  useEffect(() => {
    // Pages are read towards the left in right-to-left order.
    const nextKey = readingDirection === "rtl" ? "ArrowLeft" : "ArrowRight"
    const previousKey = readingDirection === "rtl" ? "ArrowRight" : "ArrowLeft"

    /** Scrolls an image taller than the screen, or turns the page at its end. */
    const scrollOrTurn = (forward: boolean) => {
      const scroller = scrollerRef.current
      const direction = forward ? 1 : -1
      if (scroller && canScroll(scroller, true, direction)) {
        const top = direction * scroller.clientHeight * KEY_SCROLL_PORTION
        scroller.scrollBy({ top, behavior: "smooth" })
      } else if (forward) {
        goNext()
      } else {
        goPrevious()
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (fileList.length > 0 && readMode) {
        // The browser would scroll the image too.
        if ([nextKey, previousKey, "ArrowDown", "ArrowUp", " "].includes(event.key)) {
          event.preventDefault()
        }
        if (event.key === nextKey) {
          goNext()
        } else if (event.key === previousKey) {
          goPrevious()
        } else if (event.key === "ArrowDown" || event.key === " ") {
          scrollOrTurn(true)
        } else if (event.key === "ArrowUp") {
          scrollOrTurn(false)
        } else if (event.key === "Escape") {
          exit()
        } else if (event.key === "f" ||
          (isMac && event.metaKey && event.key === "Enter") ||
          (!isMac && event.altKey && event.key === "Enter")) {
          // F
          // Command + Enter (Mac)
          // Alt + Enter (Windows)
          toggleFullScreen()
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [
    fileList,
    currentIndex,
    readMode,
    readingDirection,
    exit,
    goNext,
    goPrevious,
    toggleFullScreen,
  ])

  useEffect(() => () => closePdfs(fileList), [fileList])

  useEffect(() => {
    if (fileList.length === 0) return
    setExited(false)
    const hashedCurrentIndex = currentIndexes[hash]
    if (
      hashedCurrentIndex &&
      typeof hashedCurrentIndex === "number" &&
      hashedCurrentIndex <= fileList.length - 2
    ) {
      setCurrentIndex(hashedCurrentIndex)
    } else {
      setCurrentIndex(0)
    }
  }, [fileList, hash, currentIndexes])

  useEffect(() => {
    if (currentIndex === -1) return
    if (currentIndex === 0 && !currentIndexes[hash]) return
    currentIndexes[hash] = currentIndex
    localStorage.setItem("currentIndexes", JSON.stringify(currentIndexes))
    // If fileList/hash changes, currentIndex will change and this effect will run too.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, currentIndexes])

  useEffect(() => {
    if (!readMode || wheelNavigation === "off") return
    const wheel = wheelRef.current
    const handleWheel = (event: WheelEvent) => {
      const now = Date.now()
      if (now - wheel.lastEventTime > WHEEL_GESTURE_PAUSE_MS) {
        wheel.scrolled = false
        wheel.turned = false
      }
      wheel.lastEventTime = now
      const deltaX = event.deltaX
      const deltaY = event.deltaY
      const vertical = Math.abs(deltaY) >= Math.abs(deltaX)
      const delta = vertical ? deltaY : deltaX
      const scroller = scrollerRef.current
      // An image larger than the screen scrolls, and the next gesture past its end turns the page.
      const scrollable = scroller !== null && isScrollable(scroller, vertical)
      if (scrollable) {
        if (wheel.turned) {
          // The gesture that turned the page doesn't scroll the next one.
          event.preventDefault()
          return
        }
        if (canScroll(scroller, vertical, delta)) {
          wheel.scrolled = true
          return
        }
        if (wheel.scrolled) return
      }
      if (Math.abs(deltaX) < 30 && Math.abs(deltaY) < 30) return
      if (now - wheel.lastTurnTime < 200) return
      wheel.lastTurnTime = now
      wheel.turned = true
      if (scrollable) event.preventDefault()
      let forward = delta > 0
      // Pages are read towards the left in right-to-left order.
      if (!vertical && readingDirection === "rtl") forward = !forward
      // Past the end of an image, the page turns the way it was scrolling.
      if (!scrollable && wheelNavigation === "reversed") forward = !forward
      if (forward) {
        goNext()
      } else {
        goPrevious()
      }
    }

    window.addEventListener("wheel", handleWheel, { passive: false })
    return () => {
      window.removeEventListener("wheel", handleWheel)
    }
  }, [readMode, wheelNavigation, readingDirection, goNext, goPrevious])

  const handleViewerClick = (event: React.MouseEvent) => {
    // Clicking the side pages are read towards turns to the next page.
    const clickedLeft = event.clientX < window.innerWidth / 2
    const forward = readingDirection === "rtl" ? clickedLeft : !clickedLeft
    if (forward) {
      goNext()
    } else {
      goPrevious()
    }
  }

  if (readMode) {
    return (
      <FileInfoOverlay
        item={fileList[currentIndex]}
        pageIndex={currentIndex}
        totalPages={fileList.length}
        keepVisible={readyToExit}
        exit={exit}
      >
        <ImageViewer
          fileList={fileList}
          index={currentIndex}
          scrollerRef={scrollerRef}
          onClick={handleViewerClick}
        />
      </FileInfoOverlay>
    )
  }

  return (
    <>
      <Header exited={exited} goBack={() => setExited(false)} />
      <DragDropArea setFileList={setFileList} />
      <Footer />
    </>
  )
}

export default App
