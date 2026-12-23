/** What the freed say: once, small, on the way up. */
import { retain } from "../../shared/lists.ts";
import { confine } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import { node, standAt } from "../dom.ts";

interface Murmur {
  el: HTMLElement;
  t: number;
  /** Where it began, in fractions of the window. */
  x: number;
  y: number;
  /** Its width, in pixels. */
  w: number;
  phase: number;
}

/** They all rise at one pace, so lines that start apart stay apart. In windows a second. */
const RISE = 0.055;
const LIFE = 3.6;
const heightOf = (m: Murmur): number => m.y - m.t * RISE;

export class Murmurs {
  private readonly box: HTMLElement;
  private readonly items: Murmur[] = [];

  constructor(box: HTMLElement) {
    this.box = box;
  }

  /** `at` is where they were hanging, in fractions of the window. */
  add(text: string, at: Point): void {
    const el = node("p", "freed", text);
    this.box.append(el);
    let { y } = at;
    for (const m of [...this.items].sort((a, b) => heightOf(a) - heightOf(b))) {
      if (Math.abs(heightOf(m) - y) * innerHeight < 30) y = heightOf(m) + 30 / innerHeight;
    }
    this.items.push({ el, t: 0, x: at.x, y, w: el.offsetWidth, phase: at.x * 9 });
  }

  clear(): void {
    for (const m of this.items) m.el.remove();
    this.items.length = 0;
  }

  /** `top` is how much of the window's top is taken, in pixels. */
  update(dt: number, top: number): void {
    const W = innerWidth;
    const H = innerHeight;
    for (const m of this.items) {
      m.t += dt;
      const x = confine(m.x * W + Math.sin(m.t * 1.3 + m.phase) * 7, m.w / 2 + 14, W - m.w / 2 - 14);
      const y = m.y * H - 26 - m.t * H * RISE;
      standAt(m.el, x, Math.max(top + 12, y));
      m.el.style.opacity = String(Math.min(1, m.t * 4) * Math.min(1, Math.max(0, (LIFE - m.t) / 1.1)));
      if (m.t > LIFE) m.el.remove();
    }
    retain(this.items, (m) => m.t <= LIFE);
  }
}
