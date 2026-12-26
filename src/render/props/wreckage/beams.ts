/** Beams across the shaft, wrapped in wire. Each floor breaks something of its own. */
import type { Rgb } from "../../engine/colour.ts";
import { RED } from "../../palette.ts";
import { chandelierArm, curtainPole, joist, meatRail } from "./downstairs.ts";
import { IRON, drawWire } from "./ironwork.ts";
import type { Span } from "./span.ts";
import { steamPipe } from "./basement.ts";
import { bough, cotSide, girder, heddles } from "./upstairs.ts";

interface Kind {
  draw: (w: Span) => void;
  /** How far the wire stands off its middle, and what shows where it has snapped. */
  girth: number;
  grain: Rgb;
}

const WOOD: Rgb = [0.07, 0.05, 0.038];

/** From the Lobby up. */
const BEAMS: readonly Kind[] = [
  { draw: joist, girth: 0.32, grain: IRON },
  { draw: curtainPole, girth: 0.25, grain: WOOD },
  { draw: meatRail, girth: 0.28, grain: IRON },
  { draw: chandelierArm, girth: 0.24, grain: [0.1, 0.066, 0.036] },
  { draw: bough, girth: 0.28, grain: WOOD },
  { draw: steamPipe, girth: 0.34, grain: [0.13, 0.06, 0.035] },
  { draw: cotSide, girth: 0.38, grain: [0.075, 0.073, 0.115] },
  { draw: heddles, girth: 0.38, grain: WOOD },
  { draw: girder, girth: 0.38, grain: IRON }
];
export const beamOf = (floor: number): Kind => BEAMS[floor] ?? (BEAMS[0] as Kind);

/** One of them, with its wire and the thorns in it. */
export function drawBeam(w: Span, floor: number, hot: number): void {
  const { s, at, half, id } = w;
  const kind = beamOf(floor);
  for (let u = 0.6 - half; u < half; u += 1.7) s.shade(at.X(u, 0), at.Y(u, 0), 1.7, 0.42);
  s.glowLine(at.X(-half, 0), at.Y(-half, 0), at.X(half, 0), at.Y(half, 0), 0.85, 0.85, RED, 0.05 + 0.05 * hot);
  kind.draw(w);
  drawWire(s, at, half, kind.girth, id, hot);
}
