export const THEMES = ["system", "light", "dark"] as const
export const READING_DIRECTIONS = ["ltr", "rtl"] as const
/** How an image is sized: to fit the screen, to fill its width, or at 100%. */
export const FIT_MODES = ["screen", "width", "original"] as const
export const WHEEL_NAVIGATIONS = ["on", "reversed", "off"] as const

export type Theme = (typeof THEMES)[number]
export type ReadingDirection = (typeof READING_DIRECTIONS)[number]
export type FitMode = (typeof FIT_MODES)[number]
export type WheelNavigation = (typeof WHEEL_NAVIGATIONS)[number]

export interface Settings {
  theme: Theme
  readingDirection: ReadingDirection
  fitMode: FitMode
  /** Whether images smaller than the space the fit mode gives them are enlarged to fill it. */
  enlargeSmallImages: boolean
  wheelNavigation: WheelNavigation
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "system",
  readingDirection: "ltr",
  fitMode: "screen",
  enlargeSmallImages: true,
  wheelNavigation: "on",
}
