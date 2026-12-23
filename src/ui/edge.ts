/** Where words may go: the margin of the page, on top of whatever the glass takes. docs/DESIGN.md, "The edge". */
import { glass, rem } from "./window.ts";

interface Edge {
  right: number;
  bottom: number;
  left: number;
}

let known: Edge | null = null;
addEventListener("resize", () => {
  known = null;
});
/** How much of each side of the window is kept clear, in pixels. The top is another matter: things hang there. The page is only asked again when its shape changes. */
export function edge(): Edge {
  if (known) return known;
  const page = getComputedStyle(document.documentElement);
  const margin = rem(parseFloat(page.getPropertyValue("--edge")));
  const beside = (side: "--left" | "--right"): number => margin + (parseFloat(page.getPropertyValue(side)) || 0);
  return (known = { left: beside("--left"), right: beside("--right"), bottom: margin + glass("bottom") });
}
