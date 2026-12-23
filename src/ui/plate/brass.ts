/** Old brass that nobody has polished for forty years: kept well short of gold, which means something here. */
import { hash, vary } from "../../shared/math.ts";
import type { Brush } from "./brushes.ts";
import { blend, blot, disc, line, stroke } from "./brushes.ts";
import type { PlateShape } from "./shape.ts";
import { outline, screwsOf } from "./shape.ts";

const [MID, LOW] = ["#82745a", "#4d4433"];
/** Light and dark lie across it in bands: it is not quite flat. */
const SHEET = [LOW, "#cbbd9f", MID, LOW, MID, "#a89878", LOW, MID, "#38301f"];

/** The rim, and everything struck into it. `outer` and `inner` are its two edges. */
export function paintRim(c: Brush, shape: PlateShape, outer: Path2D, inner: Path2D): void {
  const { w, h, rim } = shape;
  c.fillStyle = blend(c, [0, 0], [w * 0.55, h], SHEET.map((tone, i) => [i / (SHEET.length - 1), tone]));
  c.fillRect(0, 0, w, h);
  brush(c, w, h);
  tarnish(c, shape);

  // A row of beads between two lines.
  const beads = new Path2D(outline(shape, rim * 0.47));
  c.setLineDash([0, 4.6]);
  stroke(c, beads, 2.6, "#16110bb0");
  stroke(c, beads, 1.2, "#efe2c466", 0.7);
  c.setLineDash([]);
  for (const at of [0.2, 0.74]) {
    const groove = new Path2D(outline(shape, rim * at));
    stroke(c, groove, 0.7, "#f3e7cb55", 0.9);
    stroke(c, groove, 0.9, "#120e08cc");
  }
  // Light on the edge that faces up, none on the one that does not; and the other way about where it drops to the enamel.
  stroke(c, outer, 2.6, blend(c, [0, 0], [w * 0.2, h], [[0, "#fdf3dcd0"], [0.45, "#d8c9a640"], [1, "#000000b0"]]));
  stroke(c, inner, 3, blend(c, [0, 0], [w * 0.2, h], [[0, "#000000d8"], [0.6, "#0a0806a0"], [1, "#e6d8b8a0"]]));
}

/** It was finished by hand, all one way. */
function brush(c: Brush, w: number, h: number): void {
  c.save();
  c.globalCompositeOperation = "soft-light";
  for (let y = 0, i = 5; y < h; i++) {
    const thick = 0.35 + hash(i * 3.1) * 0.9;
    const v = hash(i * 7.7);
    c.globalAlpha = Math.abs(v - 0.5);
    c.fillStyle = v > 0.5 ? "#fff" : "#000";
    c.fillRect((hash(i * 1.7) - 0.5) * w, y, w * (0.5 + hash(i * 5.3)), thick);
    y += thick;
  }
  c.restore();
}

/** Darkest where no cloth ever went: into the corners, round the screws, along the foot. */
function tarnish(c: Brush, shape: PlateShape): void {
  const { w, h, shoulder } = shape;
  const screws = screwsOf(shape);
  c.save();
  c.globalCompositeOperation = "multiply";
  for (let i = 0; i < 46; i++) {
    const side = vary(i, 1) < 0.5;
    const x = side ? (vary(i, 2) < 0.5 ? 4 : w - 4) : vary(i, 3) * w;
    const y = side ? shoulder + vary(i, 4) * (h - shoulder) : vary(i, 2) < 0.35 ? shoulder + 5 : h - 5;
    blot(c, x, y, 10 + vary(i, 5) * 34, vary(i, 6) < 0.3 ? "#4f6256c0" : "#4a3c2aa8");
  }
  for (const { x, y } of screws) blot(c, x, y, 26, "#2c241ae0");
  c.restore();
}

/** Verdigris, a very little, and the screw in the middle of it. */
export function paintScrew(c: Brush, x: number, y: number): void {
  const seed = x + y * 3;
  for (let i = 0; i < 9; i++) {
    const a = vary(seed, i) * Math.PI * 2;
    const r = 5 + vary(seed, i + 20) * 7;
    blot(c, x + Math.cos(a) * r, y + Math.sin(a) * r, 1.2 + vary(seed, i + 40) * 2.6, "#7f9c8a60");
  }
  const r = 4.6;
  disc(c, x + 0.6, y + 1.6, r + 1.6, "#000000a0");
  const dome = c.createRadialGradient(x - 1.6, y - 2, 0.4, x, y, r);
  dome.addColorStop(0, "#d8cbab");
  dome.addColorStop(0.45, MID as string);
  dome.addColorStop(1, "#221d16");
  disc(c, x, y, r, dome);
  const a = hash(seed) * Math.PI;
  const [dx, dy] = [Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82];
  line(c, [x - dx, y - dy + 0.7], [x + dx, y + dy + 0.7], 1.1, "#efe2c450");
  line(c, [x - dx, y - dy], [x + dx, y + dy], 1.3, "#0d0a06");
}

/** What her thread comes out of. */
export function paintEyelet(c: Brush, x: number, y: number): void {
  disc(c, x, y + 1, 5.8, "#00000090");
  disc(c, x, y, 4.8, MID as string);
  disc(c, x, y - 0.7, 4, "#b9aa8a66");
  disc(c, x, y, 2.6, "#040506");
}
