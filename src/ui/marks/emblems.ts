import { paint, print, UNPAINTED } from "../art.ts";
import { drawing, engraved } from "./svg.ts";

/** What each floor is known by, cut into its button: on a grid of 24, from the bottom up. */
const EMBLEMS: readonly string[] = [
  // Lobby: a room key.
  "M12.2 8.2a4.2 4.2 0 1 0-8.4 0 4.2 4.2 0 0 0 8.4 0zM8 6.9a1.3 1.3 0 1 0 .01 0M11 11.2l8.6 8.6M15.2 15.4l2.4-2.4M17.7 17.9l2-2",
  // Linen: sheets, folded.
  "M20 5.7H6.4a2.1 2.1 0 0 0 0 4.2H20M20 9.9H6.4a2.1 2.1 0 0 0 0 4.2H20M20 14.1H6.4a2.1 2.1 0 0 0 0 4.2H20M20 5.7v12.6M16.4 5.7v12.6",
  // Kitchens: something under a cover.
  "M3 18.6h18M5 15.9h14M5.6 15.9a6.4 6.9 0 0 1 12.8 0M12 9V7.7M12 7.7a1.3 1.3 0 1 0-.01 0M8.3 13.5a4 4.2 0 0 1 2-2.3",
  // Ballroom: the chandelier.
  "M12 3v6M12 9c-.5 5-7.5 5-8 .5M12 9c.5 5 7.5 5 8 .5M4 9.5V6.8M20 9.5V6.8M12 9c-.2 3-3.8 3-4 .3M12 9c.2 3 3.8 3 4 .3M8 9.3V7M16 9.3V7M12 12.8v3.2M12 16l-1.5 2.6L12 21l1.5-2.4zM6.2 13.6v2.2M17.8 13.6v2.2",
  // Winter Garden: a mulberry leaf.
  "M12 19c-5.5-1-8.2-5-7-10.5 1.5 1 2.5.8 3.5 0C9.8 7.4 11.2 5.5 12 3c.8 2.5 2.2 4.4 3.5 5.5 1 .8 2 1 3.5 0C20.2 14 17.5 18 12 19zM12 22V8M12 12.2 8.5 10M12 12.2l3.5-2.2M12 16l-4.2-2.4M12 16l4.2-2.4",
  // Cellar: the boiler, and its little door.
  "M6 20.5V9.5a6 5.5 0 0 1 12 0v11M4 20.5h16M9 20.5v-6.2a3 3 0 0 1 6 0v6.2M9 17h6M12 4V2.2M12 2.2h6.2v3.6M8.6 9.4h6.8M11 11.3v3M13 11.3v3",
  // Nursery: a cradle.
  "M4 10h16l-2 6.5H6zM4 10c0-4 2.5-6.5 6.5-6.5V10M3.5 18c3.5 3.2 13.5 3.2 17 0M7.5 16.5 6.2 19.6M16.5 16.5l1.3 3.1M9.2 10v6.5M14.8 10v6.5",
  // Loom: the frame, the warp and the shuttle.
  "M4.5 3.5v17M19.5 3.5v17M3 5.8h18M3 18.2h18M8.2 5.8v4.4M12 5.8v3.8M15.8 5.8v4.4M8.2 14v4.2M12 14.6v3.6M15.8 14v4.2M5.8 12.1c4-3.3 8.4-3.3 12.4 0-4 3.3-8.4 3.3-12.4 0zM10.5 12.1h3",
  // Roof: the winding wheel.
  "M20.2 12a8.2 8.2 0 1 0-16.4 0 8.2 8.2 0 0 0 16.4 0zM17.9 12a5.9 5.9 0 1 0-11.8 0 5.9 5.9 0 0 0 11.8 0zM13.9 12a1.9 1.9 0 1 0-3.8 0 1.9 1.9 0 0 0 3.8 0zM12 10.1V3.8M12 13.9v6.3M10.350 11.050 4.9 7.9M13.650 12.950l5.450 3.150M10.350 12.950 4.9 16.1M13.650 11.050l5.450-3.150"
];

export function emblem(floor: number): SVGSVGElement {
  const n = drawing("emblem", 24, 24, ...engraved(EMBLEMS[floor] ?? ""));
  if (EMBLEMS[floor] && floor !== UNPAINTED) paint(n, [`emblem-${floor}`], () => n.append(print(`emblem-${floor}`, 0.5, 0.5, 23, 23)));
  return n;
}
