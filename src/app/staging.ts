/** Where on the screen words go, so that they are beside whoever they belong to and in nobody's way. */
import type { Camera } from "../render/camera.ts";
import type { Sim } from "../sim/sim.ts";
import type { Dir } from "../sim/types.ts";
import type { PromptPlace } from "../ui/hud/prompt.ts";
import type { Staging } from "../ui/subtitles/subtitles.ts";

/** Pixels kept clear at the top for the menu's handle. */
const TOP = 62;

/** Yours hang below you in the air, and beside you on a wall, where there is always room. */
export function besideYou({ act, larva: l }: Sim, camera: Camera): PromptPlace {
  const lean: Dir = act === "finale" ? 1 : l.state === "cling" ? (-l.side as Dir) : 0;
  const at = camera.project(l.x + lean * 1.5, l.y - (lean ? 1.1 : 3.1));
  return { x: at.x * innerWidth, y: at.y * innerHeight, lean };
}

/** How far she reaches over and under herself, not counting her legs. */
const HER = { ABOVE: 7.7, BELOW: 4.1, HANGING: 9.4 } as const;

/** Hers are beside her, or in a narrow window over her, or under her when she is at the top of the frame. */
export function besideHer({ act, weaver: w }: Sim, camera: Camera, word: number | null): Staging {
  const her = camera.project(w.x, w.y);
  return {
    her,
    above: camera.project(w.x, w.y + HER.ABOVE).y,
    below: camera.project(w.x, w.y - HER.BELOW).y,
    ending: act === "finale" || act === "won" ? camera.project(w.x, w.y - HER.HANGING).y : null,
    top: TOP,
    word,
    wall: wallEdge(camera)
  };
}

/** How far across the window the brickwork begins, in pixels from its left. */
export const wallEdge = (camera: Camera): number => camera.project(-11.9, 0).x * innerWidth;
