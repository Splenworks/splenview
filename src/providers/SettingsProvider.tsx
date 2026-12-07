import React, { PropsWithChildren, useEffect, useState } from "react"
import { useMediaQuery } from "usehooks-ts"
import { SettingsContext } from "../contexts/SettingsContext"
import {
  DEFAULT_SETTINGS,
  FIT_MODES,
  READING_DIRECTIONS,
  Settings,
  THEMES,
  WHEEL_NAVIGATIONS,
} from "../types/Settings"
import { parseJsonObj } from "../utils/parseJsonObj"

/** Where the theme is stored, apart from the other settings: index.html reads it before rendering. */
const THEME_KEY = "theme"
const SETTINGS_KEY = "settings"

const oneOf = <T,>(options: readonly T[], value: unknown, fallback: T) =>
  options.includes(value as T) ? (value as T) : fallback

const loadSettings = (): Settings => {
  const stored = parseJsonObj(localStorage.getItem(SETTINGS_KEY))
  return {
    theme: oneOf(THEMES, localStorage.getItem(THEME_KEY), DEFAULT_SETTINGS.theme),
    readingDirection: oneOf(
      READING_DIRECTIONS,
      stored.readingDirection,
      DEFAULT_SETTINGS.readingDirection,
    ),
    fitMode: oneOf(FIT_MODES, stored.fitMode, DEFAULT_SETTINGS.fitMode),
    enlargeSmallImages: oneOf(
      [true, false],
      stored.enlargeSmallImages,
      DEFAULT_SETTINGS.enlargeSmallImages,
    ),
    wheelNavigation: oneOf(
      WHEEL_NAVIGATIONS,
      stored.wheelNavigation,
      DEFAULT_SETTINGS.wheelNavigation,
    ),
  }
}

/** Stores only the settings changed, so the others keep following their defaults. */
const saveSettings = ({ theme, ...changes }: Partial<Settings>) => {
  // No stored theme follows the system's, as index.html expects.
  if (theme === "system") localStorage.removeItem(THEME_KEY)
  else if (theme) localStorage.setItem(THEME_KEY, theme)
  if (Object.keys(changes).length === 0) return
  const stored = parseJsonObj(localStorage.getItem(SETTINGS_KEY))
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...stored, ...changes }))
}

export const SettingsProvider: React.FC<PropsWithChildren> = ({ children }) => {
  const [settings, setSettings] = useState(loadSettings)
  const systemDarkMode = useMediaQuery("(prefers-color-scheme: dark)")
  const darkMode = settings.theme === "dark" || (settings.theme === "system" && systemDarkMode)

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode)
  }, [darkMode])

  const updateSettings = (changes: Partial<Settings>) => {
    saveSettings(changes)
    setSettings((settings) => ({ ...settings, ...changes }))
  }

  return (
    <SettingsContext.Provider value={{ settings, darkMode, updateSettings }}>
      {children}
    </SettingsContext.Provider>
  )
}
