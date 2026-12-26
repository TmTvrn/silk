/** The underside of the lift, put together from the pieces the rest of it is made of. */
import type { Weight } from "../pinned.ts";
import { BARS, BUFFERS, GIRDER, cable } from "../pinned.ts";
import type { Stock } from "./stock.ts";

/** Behind her: it is the middle of her back it lies on, and her knees come up in front. */
const Z = -4.4;
const LONG = 538 / 72;

export function layPinned(stock: Stock, w: Weight, high: number): void {
  const { lean, swing, y } = w;
  const a = Math.atan2(lean, 9.3);
  const at = (x: number): number => y + (lean * x) / 9.3;
  const tall = Math.max(1, high + 2 - y);
  stock.put("beam", 0, y + 1 + tall / 2, Z - 2.6, 0, { sy: tall });
  for (let i = 0; i < BARS; i++) {
    const x = -8.8 + (i * 17.6) / (BARS - 1);
    stock.put("bar", x, at(x) + 1 + tall / 2, Z - 0.6, 0, { sy: tall / LONG });
  }
  // They had all been packed for a fortnight.
  stock.put("trunk", -4.9 + swing * 0.3, at(-4.9) + 1.55, Z - 1.6, a + swing * 0.06);
  stock.put("case", 5.3 - swing * 0.5, at(5.3) + 1.5, Z - 1.5, a - swing * 0.1);
  stock.put("hatbox", 2.4 - swing * 0.6, at(2.4) + 1.5, Z - 1.5, a - swing * 0.2, { sx: 0.7, sy: 0.7 });
  stock.put("beam", 0, y + 1.15, Z, a, { sy: 0.8 });
  stock.put("deck", 0, y + GIRDER, Z + 0.5, a);
  for (const d of [-1, 1]) stock.put("side", d * 9.24, at(d * 9.24) + GIRDER, Z + 0.3, 0, { turned: d > 0 });
  for (const x of BUFFERS) {
    stock.put("post", x, at(x) - 0.1, Z + 0.7);
    stock.put("foot", x, at(x) - 0.72, Z + 0.8, Math.PI);
  }
  cable(w, (x0, y0, x1, y1, r) => {
    stock.span("rope", x0, y0, x1, y1, Z + 1.2, r);
  });
}
