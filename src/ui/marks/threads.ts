/** Lengths of silk, and what can be strung on one. */
import { paint, print } from "../art.ts";
import { drawing, path, svg } from "./svg.ts";

/** Two plies wound round each other, straight down from one height to another. */
export function plies(x: number, from: number, to: number, wide = 1.1, turn = 3.4): string {
  const one = (side: number): string => {
    let d = `M${x} ${from}`;
    let s = side;
    for (let y = from; y < to - 0.01; y += turn) {
      const end = Math.min(to, y + turn);
      d += `Q${x + s * wide * 2} ${((y + end) / 2).toFixed(1)} ${x} ${end.toFixed(1)}`;
      s = -s;
    }
    return d;
  };
  return one(1) + one(-1);
}

const [W, DIP] = [236, 7];
/** The eight floors on a thread. The light goes from the last one you were on to the one you are at. */
export function strung(count: number, here: number): SVGSVGElement {
  const beads = Array.from({ length: count }, (_, i) => {
    const u = (i + 1) / (count + 1);
    const at = { cx: (W * u).toFixed(1), cy: (6 + 4 * DIP * u * (1 - u)).toFixed(1) };
    const cls = i === here ? "here" : i === here - 1 ? "past last" : i < here ? "past" : "";
    const bead = svg("g", { class: `bead ${cls}`, style: `--n:${i}` }, svg("circle", { ...at, r: 9, class: "halo" }), svg("circle", { ...at, r: 3.1, class: "glass" }));
    return { bead, x: Number(at.cx), y: Number(at.cy) };
  });
  const line = path(`M0 6Q${W / 2} ${6 + DIP * 2} ${W} 6`, { pathLength: 1, class: "laid" });
  const n = drawing("strung", W, 26, line, ...beads.map((b) => b.bead));
  paint(n, ["bead-dark", "bead-past", "bead-lit"], () => {
    for (const { bead, x, y } of beads) {
      // All three are strung in one place: which of them shows is the style sheet's business.
      bead.append(
        print("bead-dark", x - 4.2, y - 3.8, 8.4, 7.6, "off"),
        print("bead-past", x - 4.2, y - 3.8, 8.4, 7.6, "was"),
        print("bead-lit", x - 4.6, y - 4.6, 9.2, 9.2, "lit")
      );
    }
  });
  return n;
}

/** A thread laid across under something, with one loose turn in the middle of it. */
export const flourish = (): SVGSVGElement => drawing(
  "flourish", 180, 26,
  path("M2 14C34 6 56 20 78 15 96 11 104 2 94 2 84 2 84 20 98 18 122 15 142 8 178 13", { pathLength: 1, class: "laid" })
);
