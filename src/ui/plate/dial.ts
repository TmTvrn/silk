/** The half-moon dial over every door of the hotel, and in its arch over the menu. Its rays are a web. */
import { FLOORS } from "../../sim/floors.ts";
import { path, svg } from "../marks/svg.ts";
import type { PlateShape } from "./shape.ts";

const TOP = FLOORS.length - 1;
/** Degrees clockwise from straight up: ground on the left, sky on the right, as they are painted over the doors. */
const angleOf = (floor: number): number => ((floor + 0.6) / 8.2) * 180 - 90;

export class Dial {
  readonly el = svg("svg", { class: "dial", "aria-hidden": "true", focusable: "false" });
  private needle: SVGElement | null = null;
  private lamps: SVGElement[] = [];
  private at = 0;
  private known = 0;

  fit({ w, cx, cy, r, rim }: PlateShape): void {
    const out = (degrees: number, far: number): string => {
      const a = (degrees * Math.PI) / 180;
      return `${(cx + Math.sin(a) * far).toFixed(1)} ${(cy - Math.cos(a) * far).toFixed(1)}`;
    };
    const lampsAt = r - rim - 32;
    const edge = lampsAt - 11;
    const rays = [-90, ...FLOORS.map((_, i) => angleOf(i)), 90];
    const web = rays.map((a) => `M${out(a, 9)}L${out(a, edge)}`).join("")
      + [0.34, 0.52, 0.71, 0.9].map((k) => rays.slice(1).map((a, i) => {
        const from = rays[i] as number;
        return `M${out(from, edge * k)}Q${out((from + a) / 2, edge * k * 0.88)} ${out(a, edge * k)}`;
      }).join("")).join("");
    this.lamps = FLOORS.map((_, i) => {
      const [x, y] = out(angleOf(i), lampsAt).split(" ") as [string, string];
      return svg("g", { class: "lamp" },
        svg("circle", { cx: x, cy: y, r: 13, class: "halo" }), svg("circle", { cx: x, cy: y, r: 4.9, class: "ring" }), svg("circle", { cx: x, cy: y, r: 3.2, class: "glass" }));
    });
    // A clock hand, with a ring behind it for balance.
    const tip = lampsAt - 13;
    const needle = svg("g", { class: "needle", style: `transform-origin:${cx}px ${cy}px` },
      path(`M${cx} ${cy - tip}L${cx + 1.9} ${cy - tip * 0.42}Q${cx + 4.4} ${cy - tip * 0.3} ${cx + 1.5} ${cy - 6}L${cx + 0.9} ${cy + 9}H${cx - 0.9}L${cx - 1.5} ${cy - 6}Q${cx - 4.4} ${cy - tip * 0.3} ${cx - 1.9} ${cy - tip * 0.42}Z`),
      svg("circle", { cx, cy: cy + 11.5, r: 2.7, class: "ring" }));
    this.needle = needle;
    const letters = r - rim - 17.5;
    const words = svg("text", { class: "arch" }, svg("textPath", { href: "#arch", startOffset: "50%" }));
    (words.firstChild as Element).textContent = "Hotel Mori";
    this.el.replaceChildren(
      svg("defs", {}, path(`M${out(-90, letters)}A${letters} ${letters} 0 0 1 ${out(90, letters)}`, { id: "arch" })),
      path(web, { class: "web" }), path(`M${cx - edge - 4} ${cy + 0.5}H${cx + edge + 4}`, { class: "sill" }),
      ...this.lamps, words, needle, svg("circle", { cx, cy, r: 4, class: "hub" })
    );
    this.el.setAttribute("viewBox", `0 0 ${w} ${cy + 24}`);
    this.show();
  }

  /** Swings the hand to a floor, or anywhere between two. `known` is the highest there is a lamp for. */
  point(floor: number, known = this.known): void {
    this.at = floor;
    this.known = known;
    this.show();
  }

  private show(): void {
    if (this.needle) this.needle.style.transform = `rotate(${angleOf(Math.max(0, Math.min(TOP, this.at))).toFixed(2)}deg)`;
    this.lamps.forEach((n, i) => {
      n.classList.toggle("known", i <= this.known);
      n.classList.toggle("lit", i === Math.round(this.at));
    });
  }
}
