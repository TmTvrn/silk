/** What goes over the last words, one way and the other. */
import { paint, print } from "../art.ts";
import { drawing, path, svg } from "./svg.ts";

/** Six mornings, and each of them comes up. */
export function sixDays(): SVGSVGElement {
  const days = Array.from({ length: 6 }, (_, i) => {
    const x = 20 + i * 36;
    const rays = [-68, -34, 0, 34, 68].map((a) => {
      const [s, c] = [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)];
      return `M${(x + s * 10).toFixed(1)} ${(22 - c * 10).toFixed(1)}L${(x + s * 14.5).toFixed(1)} ${(22 - c * 14.5).toFixed(1)}`;
    });
    return svg("g", { class: "day", style: `--n:${i}` },
      svg("circle", { cx: x, cy: 20, r: 17, class: "halo" }), path(`M${x - 6.5} 22a6.5 6.5 0 0 1 13 0Z`, { class: "sun" }), path(rays.join(""), { class: "rays" }));
  });
  const n = drawing("days", 220, 30, ...days, path("M0 25.5H220", { pathLength: 1, class: "laid" }));
  paint(n, ["sun-bar", ...days.map((_, i) => `sun-${i}`)], () => {
    days.forEach((day, i) => day.append(print(`sun-${i}`, 2 + i * 36, 4.9, 36, 17.6)));
    n.append(print("sun-bar", -0.6, 22.5, 221, 5.8, "laid-across"));
  });
  return n;
}

/** Round and round, and tied. */
export function wound(): SVGSVGElement {
  const n = drawing("wound", 220, 34, path("M0 18C40 12 74 20 98 18 110 17 121 13 121 9 121 3 99 3 99 11 99 19 123 19 123 25 123 32 97 32 97 25 97 18 112 18 124 17 150 15 182 22 220 16", { pathLength: 1, class: "laid" }));
  paint(n, ["knot"], () => n.append(print("knot", 0, 2.9, 220, 30.7, "laid-across")));
  return n;
}
