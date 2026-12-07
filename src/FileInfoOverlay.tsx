import React, { PropsWithChildren, useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { twJoin } from "tailwind-merge"
import ExitFullscreenIcon from "./assets/icons/compress.svg?react"
import ExitIcon from "./assets/icons/exit.svg?react"
import FullscreenIcon from "./assets/icons/expand.svg?react"
import DarkModeSwitchIcon from "./DarkModeSwitchIcon"
import { useDarkmode } from "./hooks/useDarkmode"
import { useFullScreen } from "./hooks/useFullScreen"
import IconButton from "./IconButton"
import Tooltip from "./Tooltip"
import { fileSizeString } from "./utils/number"

const HIDE_DELAY_MS = 1000

interface FileInfoOverlayProps {
  fileName: string
  file: File
  pageIndex: number
  totalPages: number
  keepVisible: boolean
  exit: () => void
}

const FileInfoOverlay: React.FC<PropsWithChildren<FileInfoOverlayProps>> = ({
  children,
  fileName,
  file,
  pageIndex,
  totalPages,
  keepVisible,
  exit,
}) => {
  const { t } = useTranslation()
  const { darkMode, toggleDarkMode } = useDarkmode()
  const { isFullScreen, toggleFullScreen } = useFullScreen()
  const [isRevealed, setIsRevealed] = useState(false)
  const hideTimeoutRef = useRef<number>(undefined)
  const [dimensions, setDimensions] = useState<{
    width: number
    height: number
    sourceFile: File
  } | null>(null)
  const visible = isRevealed || keepVisible

  const show = () => {
    clearTimeout(hideTimeoutRef.current)
    setIsRevealed(true)
    hideTimeoutRef.current = window.setTimeout(() => setIsRevealed(false), HIDE_DELAY_MS)
  }

  useEffect(() => () => clearTimeout(hideTimeoutRef.current), [])

  useEffect(() => {
    if (!file.type.startsWith("image/")) return
    let isActive = true
    const objectUrl = URL.createObjectURL(file)
    const image = new Image()

    image.onload = () => {
      if (!isActive) return
      setDimensions({
        width: image.naturalWidth,
        height: image.naturalHeight,
        sourceFile: file,
      })
      URL.revokeObjectURL(objectUrl)
    }

    image.onerror = () => {
      if (!isActive) return
      setDimensions(null)
      URL.revokeObjectURL(objectUrl)
    }

    image.src = objectUrl

    return () => {
      isActive = false
      image.onload = null
      image.onerror = null
      URL.revokeObjectURL(objectUrl)
    }
  }, [file])

  return (
    <div
      className={twJoin("fixed inset-0", !visible && "cursor-none")}
      onMouseMove={show}
      onClickCapture={() => {
        if (visible) show()
      }}
    >
      {children}
      <div
        className={twJoin(
          "pointer-events-none absolute inset-0 text-white transition-[opacity,visibility] duration-300 ease-in-out",
          visible ? "visible opacity-100" : "invisible opacity-0",
        )}
        style={{
          background:
            "linear-gradient(to bottom, rgba(0,0,0,0.75), transparent 10rem, transparent calc(100% - 8rem), rgba(0,0,0,0.75))",
        }}
      >
        <div className="absolute top-0 right-1 left-0 flex justify-between md:right-4">
          <div className="pointer-events-auto flex flex-col pt-2 pl-4 md:pt-4 md:pl-6">
            <span className="text-xl font-semibold">{fileName}</span>
            <span className="mt-2 font-semibold">
              {new Date(file.lastModified).toLocaleString()}
            </span>
            {dimensions?.sourceFile === file && (
              <span className="font-semibold">
                {dimensions.width} x {dimensions.height}
              </span>
            )}
            <span className="font-semibold">{fileSizeString(file.size)}</span>
          </div>
          <div className="pointer-events-auto flex gap-2 pt-2 md:pt-4">
            <div>
              <Tooltip text={t("others.toggleDarkMode")} place="bottom">
                <IconButton
                  svgIcon={() => <DarkModeSwitchIcon darkMode={darkMode} size={20} />}
                  onClick={toggleDarkMode}
                />
              </Tooltip>
            </div>
            <div>
              <Tooltip text={t("others.exit")} place="bottom">
                <IconButton svgIcon={ExitIcon} onClick={exit} className="rotate-180 transform" />
              </Tooltip>
            </div>
          </div>
        </div>
        <div className="absolute right-1 bottom-2 left-4 flex items-center justify-between md:right-4 md:bottom-4 md:left-6">
          <span className="text-lg font-semibold select-none md:text-xl">
            {totalPages > 1 ? `${pageIndex + 1} / ${totalPages}` : ""}
          </span>
          <div className="pointer-events-auto">
            <Tooltip
              text={isFullScreen ? t("others.exitFullscreen") : t("others.fullscreen")}
              place="top"
              align="right"
            >
              <IconButton
                svgIcon={isFullScreen ? ExitFullscreenIcon : FullscreenIcon}
                onClick={toggleFullScreen}
              />
            </Tooltip>
          </div>
        </div>
      </div>
    </div>
  )
}

export default FileInfoOverlay
