import type { Life } from "../life/life.ts";
import type { Weather } from "../paint/age.ts";
import type { Home } from "../paint/homes.ts";
import type { Pad } from "../paint/pad.ts";
import type { Pigment } from "../paint/pigments.ts";
import type { Picture } from "../paint/stage.ts";
import type { Room } from "../rooms/room.ts";

/**
 * Everything that makes one floor of the Hotel Mori look like itself. The order
 * they come in is in index.ts.
 *
 * Every floor is three storeys of back wall, the rails with whatever hangs in
 * front of it, and the near wall in section with rooms beyond. The higher you
 * go, the less hotel there is and the more of her work: `silk` grows with the
 * floor, and by the Loom it is what the place is made of. On the Roof it thins
 * out again, because there is sky.
 *
 * You hang in front of each doorway for a few seconds, so its `picture` is built
 * round one thing, big enough for a phone, and kept clear of the middle, where
 * you are. What they show is written in story.ts (`door`).
 */
export interface BackWall {
  ground: (p: Pad) => void;
  /** Paints one storey: `top` and `foot` are its ledges, f which of the three it is. */
  storey: (p: Pad, top: number, foot: number, f: number) => void;
  weather: Weather;
}

/** What the shaft wall is built of. */
export interface Course {
  /** Quarried, sawn or cast from; every block is one of these. */
  of: readonly Pigment[];
  /** Courses to a tile, and how rough its face is. */
  rows: number;
  bite: number;
  /** Its tone, its relief, and how uneven that is. */
  tone: number;
  height: number;
  uneven: number;
  planks?: boolean;
  rivets?: boolean;
}

export interface Decor {
  /** How much of her there is here, 0..1; and round the doorway. */
  silk: number;
  doorSilk: number;
  /** How far the middle of its back wall gives way to whoever is in front of it, 0..1. */
  quiet: number;
  /** Whether the lift's cables got this far. */
  cables: boolean;
  /** Whether some of them were never lucky enough to be on your way. */
  parcels: boolean;
  /** Through the lift door. Origin is the middle of the sill, y down. */
  picture: Picture;
  /** Anything of it that comes out over the sill. */
  spill?: Picture;
  /** What hangs across the shaft. Its middle is at `cx`. */
  hang: (p: Pad, cx: number) => void;
  back: BackWall;
  /** Rooms seen through the near wall, from the lowest storey of the tile up. */
  rooms: readonly [Room, Room, Room];
  course: Course;
  /** What the lift's own ironwork is painted with, and the frame of the doors: its body, then its trim. */
  iron: Pigment;
  frame: readonly [Pigment, Pigment];
  /** Where in the back wall somebody lives. */
  homes: readonly Home[];
  /** What moves, when nothing should. */
  life: Life;
}
