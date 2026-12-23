/** The shape of the window. The stylesheets ask the same two questions in the same words: docs/DESIGN.md, "Windows". */

const broad = matchMedia("(min-aspect-ratio: 3/2)");
const short = matchMedia("(max-height: 479px)");

/** There is a dark room on either side of the shaft to put things in. */
export const wide = (): boolean => broad.matches;
/** A phone on its side: everything has to be a step smaller. */
export const low = (): boolean => short.matches;

let unit = 0;
const taken = new Map<string, number>();
addEventListener("resize", () => {
  unit = 0;
  taken.clear();
});
/** `n` steps of sixteen pixels, or of whatever the page is counted in, in pixels. */
export function rem(n: number): number {
  unit ||= parseFloat(getComputedStyle(document.documentElement).fontSize);
  return n * unit;
}
/** How much of that side of the window is the notch's or the bar's, in pixels. */
export function glass(side: "top" | "bottom"): number {
  let px = taken.get(side);
  if (px === undefined) taken.set(side, (px = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(`--${side}`)) || 0));
  return px;
}
