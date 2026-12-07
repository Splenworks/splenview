import React, { PropsWithChildren, useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { twJoin } from "tailwind-merge"
import ExitFullscreenIcon from "./assets/icons/compress.svg?react"
import ExitIcon from "./assets/icons/exit.svg?react"
import FullscreenIcon from "./assets/icons/expand.svg?react"
import InfoIcon from "./assets/icons/info.svg?react"
import SettingsIcon from "./assets/icons/settings.svg?react"
import FileInfoDialog from "./FileInfoDialog"
import { useFullScreen } from "./hooks/useFullScreen"
import IconButton from "./IconButton"
import SettingsDialog from "./SettingsDialog"
import Tooltip from "./Tooltip"
import { FileList } from "./types/FileList"

const HIDE_DELAY_MS = 1000

interface FileInfoOverlayProps {
  item: FileList[number]
  pageIndex: number
  totalPages: number
  keepVisible: boolean
  exit: () => void
}

const FileInfoOverlay: React.FC<PropsWithChildren<FileInfoOverlayProps>> = ({
  children,
  item,
  pageIndex,
  totalPages,
  keepVisible,
  exit,
}) => {
  const { t } = useTranslation()
  const { isFullScreen, toggleFullScreen } = useFullScreen()
  const [isRevealed, setIsRevealed] = useState(false)
  const [openDialog, setOpenDialog] = useState<"info" | "settings">()
  const hideTimeoutRef = useRef<number>(undefined)
  const visible = isRevealed || keepVisible || openDialog !== undefined

  const show = () => {
    clearTimeout(hideTimeoutRef.current)
    setIsRevealed(true)
    hideTimeoutRef.current = window.setTimeout(() => setIsRevealed(false), HIDE_DELAY_MS)
  }

  const closeDialog = () => {
    setOpenDialog(undefined)
    show()
    // Closing a dialog focuses its button again, where Space (next page) would reopen it.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }

  useEffect(() => () => clearTimeout(hideTimeoutRef.current), [])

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
            "linear-gradient(to bottom, rgba(0,0,0,0.75), transparent 8rem, transparent calc(100% - 8rem), rgba(0,0,0,0.75))",
        }}
      >
        <div className="absolute top-2 right-1 left-1 flex items-center justify-between md:top-4 md:right-4 md:left-4">
          <div className="pointer-events-auto">
            <Tooltip text={t("others.exit")} place="bottom" align="left">
              <IconButton svgIcon={ExitIcon} onClick={exit} className="rotate-180 transform" />
            </Tooltip>
          </div>
          <div className="pointer-events-auto flex gap-2">
            <div>
              <Tooltip text={t("others.info")} place="bottom">
                <IconButton svgIcon={InfoIcon} onClick={() => setOpenDialog("info")} />
              </Tooltip>
            </div>
            <div>
              <Tooltip text={t("settings.title")} place="bottom" align="right">
                <IconButton svgIcon={SettingsIcon} onClick={() => setOpenDialog("settings")} />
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
      {openDialog === "info" && <FileInfoDialog item={item} onClose={closeDialog} />}
      {openDialog === "settings" && <SettingsDialog onClose={closeDialog} />}
    </div>
  )
}

export default FileInfoOverlay
