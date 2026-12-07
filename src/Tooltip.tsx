import React, { PropsWithChildren } from "react"
import { twJoin } from "tailwind-merge"

interface TooltipProps {
  text: string
  place?: "bottom" | "top" | "left"
  /** How a tooltip above or below lines up with its target. */
  align?: "left" | "right" | "center"
}

const Tooltip: React.FC<PropsWithChildren<TooltipProps>> = ({
  children,
  text,
  place = "top",
  align = "center",
}) => {
  if (!text) {
    return <>{children}</>
  }

  return (
    <div className="relative cursor-pointer">
      <div className="peer">{children}</div>
      <div
        className={twJoin(
          "absolute transform opacity-0 transition-opacity duration-300 ease-in-out peer-hover:opacity-100",
          place === "left"
            ? "top-1/2 right-full -translate-x-2 -translate-y-1/2"
            : twJoin(
                place === "top" ? "bottom-full -translate-y-2" : "top-full translate-y-2",
                align === "left"
                  ? "left-0"
                  : align === "right"
                    ? "right-0"
                    : "left-1/2 -translate-x-1/2",
              ),
        )}
        style={{ width: "max-content" }}
      >
        <div className="bg-opacity-50 rounded-sm bg-zinc-400 px-2 py-1 dark:bg-zinc-500">
          <p className="text-xs font-normal text-white">{text}</p>
        </div>
      </div>
      <div
        className={twJoin(
          "border-opacity-50 absolute transform border-solid opacity-0 transition-opacity duration-300 ease-in-out peer-hover:opacity-100",
          place === "left"
            ? "top-1/2 right-full -translate-x-[2px] -translate-y-1/2 border-y-[6px] border-r-0 border-l-[6px] border-y-transparent border-l-zinc-400 dark:border-l-zinc-500"
            : twJoin(
                "left-1/2 -translate-x-1/2 border-x-[6px] border-x-transparent",
                place === "bottom"
                  ? "top-full translate-y-[2px] border-t-0 border-b-[6px] border-b-zinc-400 dark:border-b-zinc-500"
                  : "bottom-full -translate-y-[2px] border-t-[6px] border-b-0 border-t-zinc-400 dark:border-t-zinc-500",
              ),
        )}
      ></div>
    </div>
  )
}

export default Tooltip
