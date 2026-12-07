import { createContext } from "react"
import { DEFAULT_SETTINGS, Settings } from "../types/Settings"

export const SettingsContext = createContext<{
  settings: Settings
  /** Whether the page is dark, as the theme setting or else the system's theme has it. */
  darkMode: boolean
  updateSettings: (changes: Partial<Settings>) => void
}>({
  settings: DEFAULT_SETTINGS,
  darkMode: false,
  updateSettings: () => {},
})
