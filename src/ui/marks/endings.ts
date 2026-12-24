/** The two ways it can end, one mark each. The one you have not seen is only a place for it. */
import type { Ending } from "../../save/save.ts";
import { paint, print } from "../art.ts";
import { drawing, path, svg } from "./svg.ts";

const MARK: Readonly<Record<Ending, string>> = {
  // Wings, open.
  let: "M8 7.4C6.6 3.8 3.8 2.6 1.6 3c0 3.2 1.4 5 4 5.4C4 9.4 3.6 11 4.2 12.8 6.4 12.4 7.6 11 8 9c.4 2 1.6 3.4 3.8 3.8.6-1.8.2-3.4-1.4-4.4 2.6-.4 4-2.2 4-5.4C12.2 2.6 9.4 3.8 8 7.4z",
  // Wrapped up, and hung by a thread.
  kept: "M8 .6v3M8 3.6c-2.4 0-3.6 2.4-3.6 5.2S5.8 14.6 8 14.6s3.6-3 3.6-5.8S10.4 3.6 8 3.6zM4.6 8l6.4-2M4.7 11l6.7-2.2"
};

/** The painted badge for each, and where it sits on a grid of 16. */
const BADGE: Readonly<Record<Ending, readonly [name: string, x: number, y: number, w: number, h: number]>> = {
  let: ["moth-badge", -0.5, 1.4, 17, 13.3],
  kept: ["cocoon-badge", 3.3, 0, 9.4, 16]
};

export function ending(which: Ending, seen: boolean): SVGSVGElement {
  const n = drawing(seen ? "ending seen" : "ending", 16, 16, seen ? path(MARK[which], { class: which }) : svg("circle", { cx: 8, cy: 8, r: 3.4 }));
  const [name, x, y, w, h] = seen ? BADGE[which] : (["ring", 3.6, 3.6, 8.8, 9] as const);
  paint(n, [name], () => n.append(print(name, x, y, w, h)));
  return n;
}
