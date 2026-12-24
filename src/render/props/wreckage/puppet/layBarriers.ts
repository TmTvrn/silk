/** Beams, slides and webs put together from their pieces, just as they are drawn. */
import { BEND, LONG, TURNS, turnStep } from "../../../../../assets/puppets/wreckage.js";
import { clamp, wrap } from "../../../../shared/math.ts";
import type { Barrier } from "../../../../sim/types.ts";
import { beamOf } from "../beams.ts";
import { WALL, breakBarb, quirk, wireBarbs, wireCount } from "../ironwork.ts";
import type { Rigging } from "../rigging.ts";
import { CABLE, LOOM, TRACK, groan, runOf, shuttleBarbs, shuttleTips } from "../slides.ts";
import type { Span } from "../span.ts";
import { BARB, barbs, hang, lace, stays, strands } from "../webs.ts";
import { lookOf } from "./looks.ts";
import type { Stock } from "./stock.ts";

/** Behind whoever lives in the shaft. */
const Z = -2;

export function thorn(stock: Stock, x: number, y: number, z: number, a: number, len: number, hook = 0, stout = 1, piece = "thorn"): void {
  // It is turned over until it bends as far as it should, and the right way.
  const roll = Math.acos(clamp((Math.sin(hook) * 0.55 * len) / (BEND * stout), -1, 1));
  stock.put(piece, x, y, z, a, { sx: len * (0.45 + 0.55 * Math.cos(hook)), sy: stout, sz: stout, roll });
}

/** `w` is already where the thing is. */
export function layBeam(stock: Stock, w: Span, floor: number, z = Z): void {
  const { at, half, id } = w;
  const { beam, hang: hangings } = lookOf(floor);
  hangings?.(stock, w, z);
  const count = wireCount(half);
  const long = (half * 2) / count;
  const step = turnStep(beam);
  // Any stretch of it will do, so long as its wire comes round where the thorns are; with no join in it if it is short enough.
  const from = 1 + 2 * Math.floor(quirk(id, 300) * Math.max(1, Math.floor((TURNS - count + 1) / 2)));
  for (let i = 0; i < count; i++) {
    const u = -half + i * long;
    stock.put(`${beam}.body`, at.X(u, 0), at.Y(u, 0), z, at.angle, { sx: long, u: ((i + from) % TURNS) * step });
  }
  wireBarbs(at, half, beamOf(floor).girth, id, (x, y, a, len, hook) => {
    thorn(stock, x, y, z, a, len, hook);
  });
}

/** Where it stops short: torn, with its wire let loose, and the last thorn out into the gap. */
export function layBreak(stock: Stock, x: number, y: number, a: number, dir: number, id: number, t: number, floor: number, z = Z): void {
  const { beam } = lookOf(floor);
  const swing = Math.sin(t * 2 + id) * 0.12;
  stock.put(dir > 0 ? `${beam}.end` : `${beam}.endL`, x, y, z + 0.36, a);
  stock.put(`${beam}.curl`, x + dir * 0.36, y - 0.18, z + 0.3, swing, { turned: dir < 0 });
  breakBarb(x, y, dir, (bx, by, b, len) => {
    thorn(stock, bx, by, z + 0.5, b, len);
  });
}

export function layBracket(stock: Stock, side: number, y: number, z = Z): void {
  stock.put("bracket", side * (WALL - 0.24), y, z + 0.45, 0, { turned: side > 0 });
}

export function laySlide(stock: Stock, w: Span, n: Barrier, m: Rigging, floor: number): void {
  const { at, half } = w;
  const mid = (n.x0 + n.x1) / 2;
  const { heat, phase, strain, v } = runOf(n);
  layTrack(stock, n, mid);
  at.y += groan(m, strain, w.sway);
  if (floor === LOOM) layShuttle(stock, w, v, phase);
  else {
    layBeam(stock, w, floor);
    for (const d of [-1, 1]) layBreak(stock, mid + d * half, n.y, 0, d, n.id + d, m.clock, floor);
  }
  layTrolley(stock, n, mid, half, v, heat(1) - heat(-1));
}

function layTrack(stock: Stock, n: Barrier, mid: number): void {
  const y = n.y + TRACK;
  const bars = Math.round((WALL * 2) / LONG.track);
  const long = (WALL * 2) / bars;
  for (let i = 0; i < bars; i++) stock.put("track", -WALL + (i + 0.5) * long, y, Z - 0.6, 0, { sx: long / LONG.track });
  const top = y + CABLE;
  const reach = WALL - 0.55;
  const lengths = Math.round((reach * 2) / LONG.cable);
  const each = (reach * 2) / lengths;
  for (let i = 0; i < lengths; i++) stock.put("cable", -reach + (i + 0.5) * each, top, Z - 0.5, 0, { sx: each / LONG.cable });
  // The clips say which way it is going.
  for (let i = 0; i < 9; i++) stock.put("clip", wrap(i * 2.1 + mid + 9.45, 18.9) - 9.45, top, Z - 0.4);
  for (const d of [-1, 1]) {
    layBracket(stock, d, y - 0.05, Z - 0.2);
    stock.put("wheel", d * (WALL - 0.55), top - 0.24, Z + 0.1, -mid / 0.25, { sx: 0.25, sy: 0.25, sz: 0.25 });
  }
}

/** What it hangs by. The wheels turn as it goes; the cable has it by the scruff, and it stoops a little toward where it is going. */
function layTrolley(stock: Stock, n: Barrier, mid: number, half: number, v: number, lead: number): void {
  const y = n.y + TRACK + 0.24;
  const lean = -v * 0.02 - lead * 0.01;
  for (const d of [-0.62, 0.62]) {
    const x = mid + d * half;
    stock.put("foot", x, y, Z + 0.42, lean);
    stock.put("post", x, y - 0.1, Z + 0.4, lean, { sy: 1.4 });
    stock.put("knob", x, y, Z + 0.4, lean);
    stock.put("wheel", x, y, Z + 0.46, -mid / 0.27, { sx: 0.27, sy: 0.27, sz: 0.27 });
  }
  stock.put("rod", mid, y + 0.02, Z + 0.38, -v * 0.012, { sx: (half * 1.24) / LONG.rod });
}

/** On her own floor it is her shuttle, with the thread on its pin. */
function layShuttle(stock: Stock, w: Span, v: number, phase: number): void {
  const { at, half } = w;
  const prow = Math.min(LONG.prow, half * 0.7);
  const middle = half - prow;
  for (const d of [-1, 1]) stock.put(d > 0 ? "prow" : "prowL", at.X(d * half, 0), at.y, Z, 0, { sx: prow / LONG.prow });
  const lengths = Math.max(1, Math.round((middle * 2) / LONG.hollow));
  for (let i = 0; i < lengths; i++) stock.put("hollow", at.X(-middle + (i * middle * 2) / lengths, 0), at.y, Z, 0, { sx: (middle * 2) / lengths });
  stock.put("bobbin", at.X(-middle - 0.1, 0), at.y, Z + 0.1, 0, { sx: middle * 2 + 0.2, roll: phase * 2.4 });
  shuttleBarbs(w, v, (x, y, a, len, hook) => {
    thorn(stock, x, y, Z - 0.05, a, len, hook, 0.8);
    stock.put("string", x + Math.cos(a) * 0.1, y + Math.sin(a) * 0.1, Z + 0.32, a - Math.PI / 2);
  });
  shuttleTips(w, (_d, x, y, a, len) => {
    thorn(stock, x, y, Z + 0.1, a, len);
  });
}

/** Barbed thread, and the post at the edge of the way through. */
export function layWeb(stock: Stock, n: Barrier, m: Rigging): void {
  const web = hang(n, m);
  lace(web, (x0, y0, x1, y1) => {
    stock.span("rope", x0, y0, x1, y1, Z - 0.1, 0.02);
  });
  strands(web, (x0, y0, x1, y1, l) => {
    stock.span("rope", x0, y0, x1, y1, Z, l ? 0.05 : 0.06);
  });
  barbs(n, web, (x, y, a) => {
    for (let j = 0; j < 4; j++) thorn(stock, x, y, Z + 0.1, a + j * (Math.PI / 2), BARB * web.k, 0, 0.55);
    stock.put("knot", x, y, Z + 0.2, a, { sx: 1.25, sy: 1.25 });
  });
  if (web.k < 1) return;
  stays(n, web, (x0, y0, x1, y1) => {
    stock.span("rope", x0, y0, x1, y1, Z, 0.045);
  });
  stock.put("bundle", web.free, n.y, Z + 0.15, 0, { sx: 0.8, sy: 0.8, turned: web.side < 0 });
}
