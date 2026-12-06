import React, { useRef, useState } from "react"
import { Trans, useTranslation } from "react-i18next"
import { twJoin, twMerge } from "tailwind-merge"
import { useMediaQuery } from "usehooks-ts"
import PictureIcon from "./PictureIcon"
import Spinner from "./Spinner"
import { FileList } from "./types/FileList"
import { ARCHIVE_EXTENSIONS } from "./utils/archive"
import { getImageFiles, getImageFilesFromDataTransfer } from "./utils/getImageFiles"
import { OpenFileError } from "./utils/OpenFileError"

const ACCEPTED_FILES = ["image/*", ...ARCHIVE_EXTENSIONS, ".pdf"].join(",")

interface DragDropAreaProps {
  setFileList: React.Dispatch<React.SetStateAction<FileList>>
}

const DragDropArea: React.FC<DragDropAreaProps> = ({ setFileList }) => {
  const [dragging, setDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [loading, setLoading] = useState(false)
  const { t } = useTranslation()
  const smallScreen = useMediaQuery("(max-width: 640px), (max-height: 640px)")

  const showError = (error: unknown) => {
    console.error(error)
    if (error instanceof OpenFileError) {
      const message =
        error.reason === "tooLarge" ? "dragDropArea.archiveTooLarge" : "dragDropArea.cannotOpenFile"
      alert(t(message, { name: error.displayName }))
    } else {
      alert(error instanceof Error ? error.message : error)
    }
  }

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
  }

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    if (loading) return
    setLoading(true)
    const items = e.dataTransfer.items
    try {
      const imageFileList = await getImageFilesFromDataTransfer(items)
      if (imageFileList.length === 0) throw new Error(t("dragDropArea.noImageFilesFound"))
      setFileList(imageFileList)
    } catch (error) {
      showError(error)
    } finally {
      setLoading(false)
    }
  }

  const handleClick = () => {
    if (loading) return
    fileInputRef.current?.click()
  }

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    setLoading(true)
    try {
      const imageFileList = await getImageFiles(files)
      if (imageFileList.length === 0) throw new Error(t("dragDropArea.noImageFilesFound"))
      setFileList(imageFileList)
    } catch (error) {
      showError(error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed top-16 right-0 bottom-16 left-0 bg-white dark:bg-neutral-900">
      <div
        className={twJoin(
          "ff:border-3 absolute inset-x-8 inset-y-0 flex cursor-pointer items-center justify-center rounded-xl border-4 border-dashed border-gray-300 transition-colors duration-300 ease-in-out md:inset-x-16",
          "hover:animate-shimmer hover:bg-linear-to-r hover:bg-size-[200%_100%]",
          "hover:from-pink-200/0 hover:via-pink-200/50 hover:to-pink-200/0",
          "dark:hover:from-pink-950/0 dark:hover:via-pink-950/30 dark:hover:to-pink-950/0",
          (dragging || loading) &&
            "border-pink-800 bg-gray-300 dark:border-pink-600 dark:bg-neutral-600",
        )}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={handleClick}
      >
        <input
          type="file"
          multiple
          accept={ACCEPTED_FILES}
          hidden
          ref={fileInputRef}
          onChange={handleFileInputChange}
        />
        {loading ? (
          <Spinner className="border-white border-r-transparent" />
        ) : (
          <div
            className={twMerge(
              "pointer-events-none px-4 text-black dark:text-white",
              !smallScreen && "pb-12",
            )}
          >
            {dragging ? (
              <p className="text-center text-xl font-bold text-white shadow-gray-700 [text-shadow:_0_5px_5px_var(--tw-shadow-color,0.5)] dark:shadow-black">
                <Trans i18nKey="dragDropArea.dropHere" />
              </p>
            ) : (
              <div className="flex flex-col items-center justify-center">
                <PictureIcon className="mb-8 h-24 w-24" />
                <p className="mb-4 text-center text-xl font-bold">
                  <Trans
                    i18nKey="dragDropArea.mainMessage"
                    components={{
                      u: <span className="text-pink-800 dark:text-pink-600" />,
                    }}
                  />
                </p>
                <p className="mb-4 text-center text-lg font-semibold">
                  <Trans
                    i18nKey="dragDropArea.subMessage"
                    components={{
                      u: <span className="text-pink-800 dark:text-pink-600" />,
                    }}
                  />
                </p>
                {!smallScreen && (
                  <p className="text-center text-gray-800 dark:text-gray-300">
                    <Trans i18nKey="dragDropArea.neverStoreYourData" />
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default DragDropArea
