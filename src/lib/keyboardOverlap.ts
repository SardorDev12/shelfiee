/** How far the bottom of a box reaches below the visible part of the page (what the keyboard covers of it). */
export function overlapOf(boxBottom: number, viewportTop: number, viewportHeight: number): number {
  return Math.max(0, Math.round(boxBottom - (viewportTop + viewportHeight)));
}
