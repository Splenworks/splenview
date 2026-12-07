import { ChevronDownIcon } from "@heroicons/react/16/solid"
import React, { useId } from "react"
import { useTranslation } from "react-i18next"
import { twJoin } from "tailwind-merge"
import Dialog from "./Dialog"
import { useSettings } from "./hooks/useSettings"
import { FIT_MODES, READING_DIRECTIONS, THEMES, WHEEL_NAVIGATIONS } from "./types/Settings"

const LANGUAGE_OPTIONS = [
  { value: "en", label: "English" },
  { value: "ko", label: "한국어" },
  { value: "ja", label: "日本語" },
  { value: "es", label: "Español" },
  { value: "cn", label: "中文" },
]

const LABEL_CLASS_NAME = "mb-1.5 block text-sm text-zinc-400"

interface ChoiceProps<T extends string> {
  label: string
  options: readonly T[]
  value: T
  optionLabel: (option: T) => string
  onChange: (value: T) => void
}

/** A setting with a few options, shown side by side. */
const Choice = <T extends string>({
  label,
  options,
  value,
  optionLabel,
  onChange,
}: ChoiceProps<T>) => {
  const labelId = useId()
  return (
    <div>
      <p id={labelId} className={LABEL_CLASS_NAME}>
        {label}
      </p>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className="grid auto-cols-fr grid-flow-col gap-1 rounded-lg bg-white/10 p-1"
      >
        {options.map((option) => (
          <label
            key={option}
            className={twJoin(
              "flex cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-center text-sm leading-tight font-medium transition-colors duration-300 ease-in-out has-focus-visible:outline-2 has-focus-visible:outline-white",
              option === value ? "bg-white text-zinc-900" : "hover:bg-white/10",
            )}
          >
            <input
              type="radio"
              name={labelId}
              className="sr-only"
              checked={option === value}
              onChange={() => onChange(option)}
            />
            {optionLabel(option)}
          </label>
        ))}
      </div>
    </div>
  )
}

interface SettingsDialogProps {
  onClose: () => void
}

/** A modal with the app's settings, which apply as they're changed. Open while it's mounted. */
const SettingsDialog: React.FC<SettingsDialogProps> = ({ onClose }) => {
  const { t, i18n } = useTranslation()
  const languageId = useId()
  const settings = useSettings()
  const { updateSettings } = settings
  const normalizedLanguage = (i18n.resolvedLanguage || i18n.language || "en").split("-")[0]
  const language = LANGUAGE_OPTIONS.some((option) => option.value === normalizedLanguage)
    ? normalizedLanguage
    : "en"

  return (
    <Dialog title={t("settings.title")} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <Choice
          label={t("settings.theme")}
          options={THEMES}
          value={settings.theme}
          optionLabel={(theme) => t(`settings.themes.${theme}`)}
          onChange={(theme) => updateSettings({ theme })}
        />
        <div>
          <label htmlFor={languageId} className={LABEL_CLASS_NAME}>
            {t("settings.language")}
          </label>
          <div className="relative">
            <select
              id={languageId}
              className="w-full cursor-pointer appearance-none rounded-lg bg-white/10 py-2 pr-9 pl-3 text-sm font-medium outline-white focus-visible:outline-2"
              value={language}
              onChange={(event) => i18n.changeLanguage(event.target.value)}
            >
              {LANGUAGE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value} className="bg-zinc-800">
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          </div>
        </div>
        <hr className="border-white/10" />
        <Choice
          label={t("settings.readingDirection")}
          options={READING_DIRECTIONS}
          value={settings.readingDirection}
          optionLabel={(direction) => t(`settings.readingDirections.${direction}`)}
          onChange={(readingDirection) => updateSettings({ readingDirection })}
        />
        <div>
          <Choice
            label={t("settings.fitMode")}
            options={FIT_MODES}
            value={settings.fitMode}
            optionLabel={(fitMode) => t(`settings.fitModes.${fitMode}`)}
            onChange={(fitMode) => updateSettings({ fitMode })}
          />
          {/* Images are never resized at their original size. */}
          <label
            className={twJoin(
              "mt-2.5 flex w-fit items-center gap-2 text-sm",
              settings.fitMode === "original" ? "opacity-50" : "cursor-pointer",
            )}
          >
            <input
              type="checkbox"
              className="h-4 w-4 cursor-pointer accent-white disabled:cursor-default"
              checked={settings.enlargeSmallImages}
              disabled={settings.fitMode === "original"}
              onChange={(event) => updateSettings({ enlargeSmallImages: event.target.checked })}
            />
            {t("settings.enlargeSmallImages")}
          </label>
        </div>
        <Choice
          label={t("settings.wheelNavigation")}
          options={WHEEL_NAVIGATIONS}
          value={settings.wheelNavigation}
          optionLabel={(wheelNavigation) => t(`settings.wheelNavigations.${wheelNavigation}`)}
          onChange={(wheelNavigation) => updateSettings({ wheelNavigation })}
        />
      </div>
    </Dialog>
  )
}

export default SettingsDialog
