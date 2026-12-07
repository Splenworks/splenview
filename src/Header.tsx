import { ArrowUturnLeftIcon } from "@heroicons/react/16/solid"
import React, { useState } from "react"
import { useTranslation } from "react-i18next"
import SettingsIcon from "./assets/icons/settings.svg?react"
import SettingsDialog from "./SettingsDialog"
import Tooltip from "./Tooltip"

interface HeaderProps {
  exited: boolean
  goBack: () => void
}

const Header: React.FC<HeaderProps> = ({ exited, goBack }) => {
  const { t } = useTranslation()
  const [settingsOpen, setSettingsOpen] = useState(false)
  return (
    <header className="absolute left-0 right-0 top-0 bg-white dark:bg-neutral-900">
      <div className="mx-8 flex h-16 items-center justify-center md:mx-16">
        <div className="flex flex-1">
          {exited && (
            <div
              className="flex cursor-pointer items-center gap-2"
              onClick={goBack}
            >
              <ArrowUturnLeftIcon className="h-5 w-5 text-black dark:text-white" />
              <span className="text-md font-semibold text-black dark:text-white">
                {t("header.goBack")}
              </span>
            </div>
          )}
        </div>
        <p className="text-xl font-semibold text-black dark:text-white">
          <span className="bg-linear-to-r from-pink-700 to-pink-900 dark:from-pink-700 dark:to-pink-500 text-transparent bg-clip-text">Splen</span>
          View
        </p>
        <div className="flex flex-1 justify-end">
          {/* Beside the button: below it, the drop area would cover it. */}
          <Tooltip text={t("settings.title")} place="left">
            <button
              aria-label={t("settings.title")}
              className="-mr-2 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-black transition-colors duration-300 ease-in-out hover:bg-neutral-200 dark:text-white dark:hover:bg-neutral-700"
              onClick={() => setSettingsOpen(true)}
            >
              <SettingsIcon className="h-6 w-6" />
            </button>
          </Tooltip>
        </div>
      </div>
      {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}
    </header>
  )
}

export default Header
