/** Where on the screen words go, so that they are beside whoever they belong to and in nobody's way. */
import type { Camera } from "../render/camera.ts";
import type { Sim } from "../sim/sim.ts";
import type { Dir } from "../sim/types.ts";
import type { PromptPlace } from "../ui/hud/prompt.ts";
import type { Staging } from "../ui/subtitles/subtitles.ts";
import { glass, rem } from "../ui/window.ts";

/** How far down the strands and the bell-pull hang, and a gap, in rems. */
const HANGS = 4.75;

/** Yours hang below you in the air, and beside you on a wall, where there is always room. */
export function besideYou({ act, larva: l }: Sim, camera: Camera): PromptPlace {
  const lean: Dir = act === "finale" ? 1 : l.state === "cling" ? (-l.side as Dir) : 0;
  const at = camera.project(l.x + lean * 1.5, l.y - (lean ? 1.1 : 2.6));
  return { x: at.x * innerWidth, y: at.y * innerHeight + (lean ? 0 : rem(1.25)), lean };
}

/** How far she reaches over and under herself, not counting her legs. */
const HER = { ABOVE: 7.7, BELOW: 4.1, HANGING: 9.4 } as const;

/** Hers are beside her, or in a narrow window over her, or under her when she is at the top of the frame. `stoops` is how far down she has come to have a look at you. */
export function besideHer(sim: Sim, camera: Camera, word: number | null, kin: number, stoops = 0): Staging {
  const { act, larva: l } = sim;
  const w = { x: sim.weaver.x, y: sim.weaver.y - stoops };
  const her = camera.project(w.x, w.y);
  if (l.state === "dead") clearOfHer(sim);
  return {
    her,
    above: camera.project(w.x, w.y + HER.ABOVE).y,
    below: camera.project(w.x, w.y - HER.BELOW).y,
    ending: act === "finale" || act === "won" ? camera.project(w.x, w.y - HER.HANGING).y : null,
    top: glass("top") + rem(HANGS),
    word,
    kin,
    you: camera.project(l.x, l.y),
    wall: wallEdge(camera)
  };
}

let settled: Sim | null = null;
/**
 * The card for a fall stands where she is not. The page is told, as it is told
 * where the wall is, which side she is on, and whether she is still down here on
 * top of you: she always goes back up. After that it is left alone, so that no
 * word ever jumps.
 */
function clearOfHer(sim: Sim): void {
  if (sim.act === "lost" && settled === sim) return;
  settled = sim;
  document.documentElement.dataset.she = `${sim.weaver.x < 0 ? "left" : "right"}${sim.weaver.y < 0 ? " low" : ""}`;
}

/** How far across the window the brickwork begins, in pixels from its left. */
export const wallEdge = (camera: Camera): number => camera.project(-11.9, 0).x * innerWidth;
