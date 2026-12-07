import { useContext } from "react"
import { SettingsContext } from "../contexts/SettingsContext"

export const useSettings = () => {
  const { settings, darkMode, updateSettings } = useContext(SettingsContext)
  return { ...settings, darkMode, updateSettings }
}
