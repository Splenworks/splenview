/** Thrown when an archive or a PDF can't be opened. */
export class OpenFileError extends Error {
  readonly displayName: string
  readonly reason: "tooLarge" | "cannotOpen"
  readonly cause: unknown

  constructor(displayName: string, reason: OpenFileError["reason"], cause?: unknown) {
    super(`Cannot open ${displayName} (${reason})`)
    this.name = "OpenFileError"
    this.displayName = displayName
    this.reason = reason
    this.cause = cause
  }
}
