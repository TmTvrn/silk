/** The crossing shuttle, put together from the pieces cut from its picture. */
import { LONG } from "../../../../../assets/puppets/wreckage.js";
import { SHUTTLE } from "../../../../sim/tuning.ts";
import type { View } from "../../view.ts";
import { WALL } from "../ironwork.ts";
import { jolt, off, spikes } from "../shuttles.ts";
import type { Flight, ShuttleLife } from "../shuttles.ts";
import { thorn } from "./layBarriers.ts";
import type { Stock } from "./stock.ts";

const Z = -1.6;

export function layShuttles(stock: Stock, life: ShuttleLife, view: View): void {
  life.each(view, (f, gone) => {
    if (!f.modelled) return;
    const y = f.y + life.sink;
    // What it is strung between, which shrinks back into the brick when the wire is done with.
    const size = 1 - gone * gone;
    for (const side of [-1, 1]) {
      stock.put("bracket", side * (WALL - 0.24), y - 0.05 + jolt(f) * (side === f.dir ? 1 : 0), Z - 0.5, 0, { turned: side > 0, sx: size, sy: size });
    }
    if (off(f) && !gone) body(stock, f, y);
  });
}

/** Its pieces stop at the brick by themselves: they have paint of their own for it. */
function body(stock: Stock, f: Flight, y: number): void {
  const half = SHUTTLE.HALF_LENGTH;
  const tall = SHUTTLE.HALF_HEIGHT / 0.88;
  const prow = half * 0.66;
  const middle = half - prow;
  for (const d of [-1, 1]) stock.put(d > 0 ? "fly.prow" : "fly.prowL", f.x + d * half, y, Z, 0, { sx: prow / LONG.prow, sy: tall });
  const long = middle * 2;
  stock.put("fly.hollow", f.x - middle, y, Z, 0, { sx: long, sy: tall });
  stock.put("fly.bobbin", f.x - middle - 0.08, y, Z + 0.1, 0, { sx: long + 0.16, sy: tall, sz: tall, roll: f.age * 16 });
  spikes(f, (x, sy, a, len, end) => {
    const py = sy + y - f.y;
    thorn(stock, x, py, Z + (end ? 0.1 : -0.05), a, len, 0, end ? 1.2 : 1.6, "fly.thorn");
    if (!end) stock.put("fly.string", x + Math.cos(a) * 0.07, py + Math.sin(a) * 0.07, Z + 0.3, a - Math.PI / 2, { sx: 0.65, sy: 0.65 });
  });
}
