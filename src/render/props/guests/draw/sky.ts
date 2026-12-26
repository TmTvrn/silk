import type { Sky } from "../../../../sim/types.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { BONE } from "../../../palette.ts";
import type { GuestMind } from "../mind.ts";

export function drawSky(s: ShapeBatch, g: Sky, m: GuestMind): void {
  s.ball(g.x, g.y + m.rock.at * 0.1, 0.8, BONE);
}
