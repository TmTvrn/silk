/** Where words may go: the margin of the page, on top of whatever the glass takes. docs/DESIGN.md, "The edge". */
import { rem } from "./window.ts";

interface Edge {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

let known: Edge | null = null;
addEventListener("resize", () => {
  known = null;
});
/** How much of each side of the window is kept clear, in pixels. The page is only asked again when its shape changes. */
export function edge(): Edge {
  if (known) return known;
  const page = getComputedStyle(document.documentElement);
  const margin = rem(parseFloat(page.getPropertyValue("--edge")));
  const side = (k: keyof Edge): number => margin + (parseFloat(page.getPropertyValue(`--${k}`)) || 0);
  return (known = { top: side("top"), right: side("right"), bottom: side("bottom"), left: side("left") });
}
