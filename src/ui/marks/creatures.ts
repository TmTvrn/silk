/** The little ones: wrapped, and out. */
import { paint, print } from "../art.ts";
import { drawing, path, svg } from "./svg.ts";

const HALF = "M7.2 1.4C3.4 1.4 1.5 6 1.5 10.6s2.2 8 5.7 8z";
const WRAPS = "M2.5 6.9 11 3.9M1.7 11l10.5-3.5M2.3 15.2l10-3.5M4.4 18l7-2.5";

/** One of the wrapped. When it is `free` the two halves have come apart, and there is light where it slept. */
export function cocoon(free: boolean): SVGSVGElement {
  const light = svg("circle", { class: "light", cx: 7, cy: 9.6, r: 3 });
  const left = svg("g", { class: "left" }, path(HALF));
  const right = svg("g", { class: "right" }, path(HALF, { transform: "matrix(-1 0 0 1 14 0)" }));
  const n = drawing(free ? "cocoon free" : "cocoon", 14, 20, light, left, right, path(WRAPS, { class: "wraps" }));
  if (free) {
    paint(n, ["cocoon-left", "cocoon-right", "cocoon-orb"], () => {
      const half = (name: string): SVGImageElement => print(name, -3.7, 0.2, 21.4, 19.5);
      left.append(half("cocoon-left"));
      // Behind the halves, so that it is inside while they are shut.
      n.prepend(print("cocoon-orb", -3.7, 0.2, 21.4, 19.5, "glow"));
      right.append(half("cocoon-right"));
    });
  } else paint(n, ["cocoon"], () => n.append(print("cocoon", 0.55, 0.2, 12.9, 19.5)));
  return n;
}

const WING = "M10 8.2C8.6 4.3 5 1.6 1.2 1.8c-.4 3.2 1 6.2 4.3 7.4C3.6 10 3 12 3.8 14.2 7 14 9.2 12 10 9.2z";
/** A moth no bigger than a letter. Its wings beat in the style sheet. */
export function moth(): SVGSVGElement {
  const left = svg("g", { class: "left" }, path(WING));
  const right = svg("g", { class: "right" }, path(WING, { transform: "matrix(-1 0 0 1 20 0)" }));
  const n = drawing("moth", 20, 16, left, right, path("M10 5.6v6.8M10 5.6 8.3 3.2M10 5.6l1.7-2.4", { class: "body" }));
  paint(n, ["moth-left", "moth-right", "moth-body"], () => {
    const part = (name: string): SVGImageElement => print(name, 0, 1, 20, 13.9);
    left.append(part("moth-left"));
    right.append(part("moth-right"));
    n.append(part("moth-body"));
  });
  return n;
}

/** One of the staff, about its business. */
export const spiderling = (): SVGSVGElement => drawing(
  "staff", 18, 11,
  svg("g", { class: "legs" }, path("M7 6 3.6 3.4 1.6 9.8M7.6 6.4 5.6 4.6 4.6 10M10.6 6.4 12.2 4.4 13 10M11 6 14.6 3.2 16.2 9.8")),
  svg("ellipse", { cx: 7, cy: 5.4, rx: 3.6, ry: 3 }), svg("circle", { cx: 11.4, cy: 6.4, r: 2 }),
  svg("circle", { cx: 12.3, cy: 6, r: 0.55, class: "eye" }), svg("circle", { cx: 11.1, cy: 6.1, r: 0.45, class: "eye" })
);
