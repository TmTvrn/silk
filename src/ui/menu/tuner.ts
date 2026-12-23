/** A length of silk between a pin and a peg. Turn the peg and it tightens; let it down and it hangs. */
import { path, svg } from "../marks/svg.ts";
import { calm } from "../motion.ts";
import { Spring } from "../spring.ts";

/** The peg stands where the knob of a switch would, and level with the word. What hangs from it hangs out of the drawing. */
const [W, H] = [112, 20];
const [LEFT, RIGHT, TOP] = [6, 99.5, 10];
/** How far it hangs when nobody has tightened it. */
const SLACK = 15;

export class Tuner {
  readonly el = svg("svg", { class: "tuner", viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true", focusable: "false" });
  private readonly line = path("", { class: "laid" });
  private readonly shadow = path("", { class: "shadow" });
  private readonly peg: SVGElement;
  private readonly beads: SVGElement[];
  private readonly sag = new Spring(420, 16);
  /** How hard it was plucked, and how long ago. */
  private struck = 0;
  private since = 0;
  private level = 0;
  private frame = 0;
  private last = 0;

  constructor(most: number) {
    this.beads = Array.from({ length: most }, () => svg("circle", { r: 2.5 }));
    this.peg = svg("g", { class: "peg", style: `transform-origin:${RIGHT}px ${TOP}px` },
      svg("circle", { cx: RIGHT, cy: TOP, r: 7.5, class: "rim" }), svg("circle", { cx: RIGHT, cy: TOP, r: 5.4, class: "cap" }),
      path(`M${RIGHT - 4.6} ${TOP}H${RIGHT + 4.6}`, { class: "slot" }));
    this.el.append(this.shadow, this.line, ...this.beads, svg("circle", { cx: LEFT, cy: TOP, r: 2.6, class: "pin" }), this.peg);
  }

  /** As it was when you came. */
  rest(level: number): void {
    this.set(level);
    this.sag.rest();
    this.draw(0);
  }
  /** Turned, and heard to be. */
  tune(level: number): void {
    this.set(level);
    if (calm()) {
      this.sag.rest();
      this.draw(0);
      return;
    }
    this.struck = 0.9 + level * 0.55;
    this.since = 0;
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.step);
  }

  private set(level: number): void {
    this.level = level;
    const k = level / this.beads.length;
    this.sag.want = SLACK * (1 - k) ** 1.4;
    this.peg.style.transform = `rotate(${level * 52 - 20}deg)`;
    this.el.classList.toggle("loose", level === 0);
    this.beads.forEach((n, i) => n.classList.toggle("on", i < level));
  }

  private readonly step = (now: number): void => {
    const dt = Math.min(0.04, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    this.since += dt;
    const ring = this.struck * Math.exp(-7 * this.since);
    // Tighter is higher, to the eye as to the ear.
    this.draw(Math.sin(this.since * (55 + this.level * 14)) * ring);
    this.frame = this.sag.step(dt) || ring > 0.05 ? requestAnimationFrame(this.step) : 0;
  };

  private draw(shake: number): void {
    const dip = this.sag.x + shake;
    const d = `M${LEFT} ${TOP}Q${(LEFT + RIGHT) / 2} ${(TOP + dip * 2).toFixed(2)} ${RIGHT} ${TOP}`;
    this.line.setAttribute("d", d);
    this.shadow.setAttribute("d", d);
    this.beads.forEach((n, i) => {
      const u = (i + 0.9) / (this.beads.length + 1.1);
      n.setAttribute("cx", (LEFT + (RIGHT - LEFT) * u).toFixed(2));
      n.setAttribute("cy", (TOP + 4 * u * (1 - u) * dip).toFixed(2));
    });
  }
}
