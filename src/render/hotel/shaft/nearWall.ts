/** The near wall in section, chipped at the face, and the rooms beyond it. */
import type { Job } from "../../../shared/job.ts";
import type { Relief } from "../../engine/relief.ts";
import { decorOf } from "../floors/index.ts";
import { bake } from "../paint/bake.ts";
import { Pad } from "../paint/pad.ts";
import { PLAIN, WALNUT } from "../paint/pigments.ts";
import { STOREY, TILE } from "../paint/sizes.ts";
import { strand } from "../paint/surfaces.ts";
import type { Room } from "../rooms/room.ts";

const WIDTH = 22;
/** Where the face of the stone is, and where the rooms begin. */
const LIP = 0.7;
export const THICK = 3.1;

export function* paintNearWall(floor: number, px: number): Job<Relief> {
  const { course: c, frame: [body, trim], rooms, silk: k } = decorOf(floor);
  const p = new Pad(WIDTH, TILE, px, 37 + floor * 7, { h: 0.2, a: 0.16, e: 0, t: c.of[0] ?? PLAIN }, true);
  yield;
  for (let f = 0; f < 3; f++) {
    const top = f * STOREY;
    const ceil = top + 1.5;
    const foot = top + STOREY;
    // Room: papered wall, skirting, picture rail.
    p.rect(THICK, ceil, WIDTH, STOREY - 1.5, { h: 0.24, a: 0.17, t: body });
    for (let x = THICK + 0.4; x < WIDTH; x += 0.85) p.rect(x, ceil, 0.4, STOREY - 1.5, { h: 0.26, a: 0.2 });
    p.rect(THICK, foot - 3.6, WIDTH, 2.5, { h: 0.3, a: 0.15, t: WALNUT });
    for (let x = THICK + 0.3; x < WIDTH; x += 1.7) p.rect(x, foot - 3.3, 1.3, 1.9, { h: 0.4, a: 0.18 });
    p.rect(THICK, foot - 3.7, WIDTH, 0.14, { h: 0.7, a: 0.27 });
    p.rect(THICK, foot - 1.2, WIDTH, 1.2, { h: 0.4, a: 0.2, t: WALNUT });
    p.rect(THICK, foot - 1.25, WIDTH, 0.14, { h: 0.7, a: 0.28 });
    p.rect(THICK, ceil + 1.5, WIDTH, 0.12, { h: 0.6, a: 0.28, t: trim });
    p.fade("C", THICK, ceil, WIDTH, 3, 0, 0.5, 0);
    (rooms[2 - f] as Room).paint(p, THICK, ceil, foot);
    // The further from the shaft, the less there is to see by.
    p.fade("C", THICK + 7, ceil, WIDTH - THICK - 7, STOREY - 1.5, 0, 0, 0.62, true);
    // Floor slab between storeys.
    p.rect(THICK - 0.4, top, WIDTH, 1.5, { h: 0.62, a: 0.2, e: 0 });
    p.rect(THICK - 0.4, top, WIDTH, 0.16, { h: 0.92, a: 0.3, e: 0 });
    for (let x = THICK + 1; x < WIDTH; x += 2.6) p.rect(x, top + 0.5, 1.5, 0.6, { h: 0.3, a: 0.12, e: 0 });
    yield;
  }

  // The shaft wall in section, chipped at the face.
  const bh = p.uh / c.rows;
  p.rect(LIP - 0.1, -1, THICK - LIP + 0.1, p.uh + 2, { h: 0.25, a: 0.18, e: 0 });
  const face: [number, number][] = [];
  for (let r = 0; r < c.rows; r++) {
    const y = r * bh;
    const bite = p.rng.next();
    const lip = LIP + ((bite < 0.16 ? 0.28 : bite < 0.5 ? 0.08 : 0) - p.rng.next() * 0.1) * c.bite;
    face.push([lip, y]);
    const cuts = c.planks ? [2.1] : r % 2 ? [0.75, 1.75] : [1.25];
    const xs = [lip, ...cuts.map((cut) => LIP + cut), THICK];
    for (let i = 0; i < xs.length - 1; i++) {
      const l = xs[i] as number;
      const q = new Path2D();
      q.roundRect(l + 0.03, y + 0.035, (xs[i + 1] as number) - l - 0.06, bh - 0.07, i === 0 ? 0.13 : 0.06);
      p.fill(q, { h: c.height + (p.rng.next() - 0.5) * c.uneven, a: (i === 0 ? c.tone : c.tone * 0.75) + (p.rng.next() - 0.5) * 0.12, e: 0, t: p.rng.pick(c.of) });
      if (c.rivets) for (const v of [0.25, 0.75]) p.oval(l + 0.25, y + bh * v, 0.07, 0.07, { h: 1, a: 0.42 });
    }
  }
  yield;
  // Silk laid over the stone in bands, thicker every floor.
  for (let i = 0; i < Math.round(k * 34); i++) {
    const y = p.rng.next() * p.uh;
    const d = p.rng.range(0.2, 1.4);
    p.wrap(() => {
      for (let j = 0; j < 3; j++) strand(p, LIP - 0.05, y + j * 0.12, THICK + 0.1, y + d + j * 0.1, 0.12, 0.05, 0.5);
    });
    if (i % 6 === 5) yield;
  }
  // Carve the open shaft away.
  p.M.fillStyle = "#000";
  p.M.fillRect(-1, -1, LIP + 1.45, p.uh + 2);
  p.M.fillStyle = "#fff";
  for (const [lip, y] of face) {
    p.M.beginPath();
    p.M.roundRect(lip, y + 0.02, 2, bh - 0.04, 0.12);
    p.M.fill();
  }
  p.M.fillRect(LIP + 0.42, -1, 3, p.uh + 2);
  yield;
  return yield* bake(p, 7);
}
