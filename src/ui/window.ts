/** The shape of the window. The stylesheets ask the same two questions in the same words: docs/DESIGN.md, "Windows". */

const broad = matchMedia("(min-aspect-ratio: 3/2)");
const short = matchMedia("(max-height: 479px)");

/** There is a dark room on either side of the shaft to put things in. */
export const wide = (): boolean => broad.matches;
/** A phone on its side: everything has to be a step smaller. */
export const low = (): boolean => short.matches;

let unit = 0;
addEventListener("resize", () => {
  unit = 0;
});
/** `n` steps of sixteen pixels, or of whatever the page is counted in, in pixels. */
export function rem(n: number): number {
  unit ||= parseFloat(getComputedStyle(document.documentElement).fontSize);
  return n * unit;
}
