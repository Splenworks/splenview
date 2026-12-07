/** How far the element scrolls along the axis, in CSS pixels. */
const scrollRange = (element: Element, vertical: boolean) =>
  vertical ? element.scrollHeight - element.clientHeight : element.scrollWidth - element.clientWidth

// High-density screens scroll by fractions of a pixel, so the ends are a pixel wide.

/** Whether the element's content overflows it along the axis. */
export const isScrollable = (element: Element, vertical: boolean) =>
  scrollRange(element, vertical) > 1

/** Whether the element can scroll further along the axis, forwards for a positive delta. */
export const canScroll = (element: Element, vertical: boolean, delta: number) => {
  const position = vertical ? element.scrollTop : element.scrollLeft
  if (delta > 0) return position < scrollRange(element, vertical) - 1
  return delta < 0 && position > 1
}
