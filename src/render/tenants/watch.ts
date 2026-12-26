import type { Rgb } from "../engine/colour.ts";
import { INK } from "../palette.ts";
import { NEAR_WALL } from "./tenant.ts";

/** Who is looking on, and what they see: the shaft, as far as anybody in its walls can tell. */
export class Watch {
  dt = 0;
  time = 0;
  /** What is left of swaying and hurrying for those who asked for less of it, 0 to 1. */
  calm = 1;
  /** Where you are, measured from the ledge of whoever is asking. */
  youX = 0;
  youY = 0;
  /** How much of the wall is in the window, measured the same way. */
  low = 0;
  high = 0;
  /** What has just shaken the building, this frame only, 0 to 1. */
  jolt = 0;

  /** Whether the lights are out, and whether somebody is listening. */
  dark = false;
  hark = false;

  readonly ink: Rgb = INK;
  readonly silk: Rgb = [0.5, 0.465, 0.42];
  /** Silk in the shade, and where one turn of it goes under the next. */
  readonly dusk: Rgb = [0.2, 0.18, 0.165];
  /** Their eyes. Never red: they will not hurt you. */
  readonly eye: Rgb = [0.66, 0.7, 0.66];

  /** Whether anything within `r` of here is in the window, and not behind the near wall. */
  shows(x: number, y: number, r: number): boolean {
    return y + r > this.low && y - r < this.high && x + r > -NEAR_WALL && x - r < NEAR_WALL;
  }
}
