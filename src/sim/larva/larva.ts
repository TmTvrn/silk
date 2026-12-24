/** You: what your hands are asking for, and which of your states answers. */
import { approach } from "../../shared/math.ts";
import { instarAt } from "../floors.ts";
import type { Sim } from "../sim.ts";
import { LARVA, LINE, WEAVER, ZIP } from "../tuning.ts";
import type { Difficulty, Dir, Larva, LarvaState } from "../types.ts";
import { stepAir } from "./air.ts";
import { stepBite } from "./bite.ts";
import { leaveLantern, stepCling } from "./cling.ts";
import { stepFling } from "./fling.ts";
import { stepHauled } from "./hauled.ts";
import { wriggle } from "./slime.ts";
import { stepSoar } from "./soar.ts";
import { growTo, setLarvaState } from "./state.ts";
import { stepZip, tryZip } from "./zip.ts";

/** What the rules remember about your hands and teeth. Nobody draws any of this. */
export interface LarvaControl {
  /** Last step's input: a wriggle is any fresh press. */
  lastDir: Dir;
  /** This way is an older press showing through as a newer one is lifted, not a press of its own. */
  again: boolean;
  tapDir: Dir;
  tapTime: number;
  /** Seconds since you stopped holding the wall. */
  releaseTime: number;
  /** After tearing loose, a moment before a held key counts as a leap. */
  leapGrace: number;
  zipsLeft: number;
  /** Where on her your teeth are, and how long since the last mouthful. */
  biteX: number;
  biteY: number;
  chewTime: number;
  /** The way you were holding as they went in. Any other lets go. */
  biteDir: Dir;
  wasTaut: boolean;
  wasFull: boolean;
}

export const createControl = (): LarvaControl => ({
  lastDir: 0, again: false, tapDir: 0, tapTime: -9, releaseTime: 0, leapGrace: 0, zipsLeft: 1,
  biteX: 0, biteY: 0, chewTime: 0, biteDir: 0, wasTaut: false, wasFull: false
});

export function createLarva(floor: number, difficulty: Difficulty): Larva {
  const larva: Larva = {
    x: 0, y: WEAVER.HOME_Y - WEAVER.MOUTH - LINE.HANG, vx: 0, vy: 0, state: "air", side: 0,
    hp: 0, maxHp: 0, instar: 0, moult: 0, tension: 0, strainTime: 0, slack: 0, gripLength: 0, sunk: 0, forced: 0,
    invulnerable: 0, stateTime: 0, power: 0, slime: 0, slimeTime: 0, overfill: 0, lanternId: 0
  };
  growTo(larva, instarAt(floor), difficulty);
  return larva;
}

type Step = (sim: Sim, dir: Dir, dt: number) => void;

/** Anything not listed is hanging in the air. */
const STEPS: Partial<Record<LarvaState, Step>> = {
  cling: stepCling,
  fling: stepFling,
  soar: stepSoar,
  bite: stepBite,
  zip: (sim, _dir, dt) => stepZip(sim, dt),
  hauled: (sim, _dir, dt) => stepHauled(sim, dt),
  tumble: (sim, _dir, dt) => {
    stepAir(sim, 0, dt);
    if (sim.larva.stateTime > LINE.SLIP_STUN) setLarvaState(sim.larva, "air");
  },
  dead: ({ larva }, _dir, dt) => {
    larva.vy += LARVA.GRAVITY * dt;
    larva.x += larva.vx * dt;
    larva.y += larva.vy * dt;
  }
};

export function stepLarva(sim: Sim, input: Dir, dt: number): void {
  const dir = sim.reeling ? 0 : input;
  const { larva: l, control } = sim;
  l.stateTime += dt;
  if (l.invulnerable > 0) l.invulnerable -= dt;
  if (control.leapGrace > 0) control.leapGrace -= dt;
  if (sim.reeling) control.tapDir = 0;
  if (sim.reeling && l.state === "cling") {
    // Take up the line from here without converting its stored stretch into a fling.
    leaveLantern(sim, false);
    l.strainTime = l.tension = l.power = l.vx = l.vy = 0;
    l.slack = Math.hypot(sim.mouth.x - l.x, sim.mouth.y - l.y) - LINE.HANG - sim.shaft.lead;
    setLarvaState(l, "air");
  }
  const pressed = dir !== 0 && dir !== control.lastDir;
  if (l.slime > 0) {
    l.slimeTime += dt;
    if (pressed) wriggle(sim);
  }
  if (pressed && !control.again) {
    if (control.tapDir === dir && sim.time - control.tapTime < ZIP.DOUBLE_TAP) tryZip(sim, dir);
    control.tapDir = dir;
    control.tapTime = sim.time;
  }
  control.lastDir = dir;
  (STEPS[l.state] ?? stepAir)(sim, dir, dt);
  if (l.state !== "cling") {
    l.tension = approach(l.tension, 0, 9 * dt);
    l.overfill = 0;
    l.lanternId = 0;
  }
}
