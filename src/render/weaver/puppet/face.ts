/**
 * What shows on the puppet's face, and how she carries herself, on top of where
 * the rig has put her. Red is only ever her meaning to hurt you, and gold an
 * opening, as everywhere else.
 */
import type { Want } from "../../../../assets/weaver-puppet/moves/acting.js";
import { FACE } from "../../../../assets/weaver-puppet/moves/acting.js";
import { clamp01, ease } from "../../../shared/math.ts";
import { GOLD } from "../../palette.ts";
import type { Sim } from "../../../sim/sim.ts";
import { onThree } from "../../../sim/weaver/moves.ts";
import { kindness, tiredness } from "../anatomy.ts";
import { isStooping } from "../bearing.ts";
import { dozing } from "../eyes.ts";
import { LAST_FACES } from "./lastFace.ts";
import type { Temper } from "../temper.ts";

/** Up over `rise` seconds from the start, and away again by the end. */
const brief = (t: number, long: number, rise = 0.12): number => Math.min(ease(t / rise), 1 - ease((t - long + 0.3) / 0.3));

/** Nothing left to be afraid of. */
function rest(a: Want): void {
  FACE.pleased(a, 0.8);
  a.mood = ["calm", "fond", 0.6];
  a.glow = 0.1;
  a.pupil = 0.62;
}

export function express(a: Want, sim: Sim, temper: Temper, t: number): void {
  const w = sim.weaver;
  const { mode, modeTime: u } = w;
  const k = w.modeLength > 0 ? clamp01(u / w.modeLength) : 0;
  const { menace, gold } = temper;
  const tired = tiredness(sim);
  const kind = kindness(sim);

  // Whatever she is at, how worn she is comes through it.
  FACE.weary(a, tired * 0.55 * (1 - menace));
  FACE.pleased(a, kind * 0.35 * (1 - tired * 0.5));
  if (kind > 0) a.mood = ["calm", "fond", kind * 0.45];
  if (menace > 0.02 && menace >= gold) {
    a.mood = [kind > 0 ? "fond" : "calm", "anger", menace];
    a.glow = Math.max(a.glow, 1.5 * menace);
    FACE.cross(a, menace * 0.75);
    a.pupil += (0.3 - a.pupil) * menace;
  } else if (gold > 0.05) {
    a.mood = ["calm", [...GOLD], gold];
    a.glow = Math.max(a.glow, 0.45 * gold);
  }

  // The leg you are taking from her.
  if (temper.staringAt !== null) {
    FACE.startled(a, 1);
    FACE.sorry(a, 0.5);
    a.brisk = 2;
  }
  if (temper.talk > 0) {
    a.head.pitch += 0.05 * Math.sin(t * 5.2);
    a.head.roll += 0.05 * Math.sin(t * 3.1);
    a.browY = [a.browY[0] + 0.05 * Math.max(0, Math.sin(t * 4.3)), a.browY[1] + 0.05 * Math.max(0, Math.sin(t * 4.3 + 0.8))];
  }

  switch (mode) {
    case "sleep":
      a.head.roll = 0.14;
      a.whisk = -0.4;
      break;
    case "away":
      if (!isStooping(sim)) break;
      // One brow up. She can wait: she has waited for better.
      FACE.doubt(a, 0.8);
      a.browY = [0.24, -0.04];
      a.lid = [0.12, 0.34];
      a.head.roll += 0.2 * Math.sin(t * 0.8);
      a.head.pitch -= 0.1;
      break;
    case "wake":
      FACE.startled(a, brief(u, 0.7));
      a.brisk = 2;
      break;
    case "rescue":
      FACE.startled(a, 0.5 * brief(u, 0.8));
      FACE.sorry(a, 0.5);
      break;
    case "spitWindup":
      // A mouthful, and her chin comes up with it.
      a.head.pitch += 0.26 * ease(k);
      a.head.y += 0.12 * ease(k);
      a.squash = -0.14 * k;
      a.small = 0.7 * k;
      a.jaw = [0.14 * Math.max(0, Math.sin(t * 13)), 0.14 * Math.max(0, Math.sin(t * 13 + 2.1))];
      a.palp = [[-0.42, -2, 1.25], [0.42, -2, 1.25]];
      break;
    case "spit":
      a.brisk = 2.6;
      a.head.pitch -= 0.16;
      a.head.y -= 0.2;
      a.lid = [0.55, 0.55];
      a.jaw = [0.3, 0.3];
      a.whisk = 1.1;
      break;
    case "dropWindup":
      // A cat's behind, before it jumps.
      a.body.roll += 0.16 * Math.sin(t * 9) * ease(k * 2) * (k < 0.8 ? 1 : 0);
      a.head.roll -= 0.12 * Math.sin(t * 9) * ease(k * 2) * (k < 0.8 ? 1 : 0);
      a.squash = 0.3 * ease(k);
      a.whisk = 0.8;
      a.jaw = [0.1 * k, 0.1 * k];
      break;
    case "drop":
      a.brisk = 2.4;
      a.squash = -0.2;
      a.head.pitch += 0.12;
      a.jaw = [0.32, 0.32];
      a.whisk = 1.2;
      break;
    case "dropped":
      a.brisk = 2.2;
      a.squash = 0.5 * Math.exp(-u * 4);
      if (u < 0.28) a.lid = [1, 1];
      else {
        FACE.weary(a, 0.7);
        FACE.doubt(a, 0.6);
      }
      a.head.yaw += 0.34 * Math.sin((u - 0.3) * 16) * Math.exp(-u * 2.6);
      break;
    case "climbBack":
      FACE.weary(a, 0.5);
      a.browY = [0.12, 0.08];
      break;
    case "yankWindup":
      a.head.pitch -= 0.12 * ease(k);
      a.body.y -= 0.18 * ease(k);
      a.squash = 0.26 * ease(k);
      a.low = [0.24, 0.24];
      break;
    case "yank":
      a.brisk = 2.6;
      a.head.pitch += 0.3;
      a.body.y += 0.26;
      a.squash = -0.24;
      a.jaw = [0.26, 0.26];
      break;
    case "reel":
      a.head.roll += 0.1 * Math.sin(t * 9);
      a.body.y += 0.07 * Math.sin(t * 9);
      a.low = [0.2, 0.2];
      break;
    case "weaveWindup":
    case "weave":
      // Her mind is on her work, and it is behind her: only the small ones are on you.
      a.lookSmall = a.look;
      a.look = [0.5 * sim.mind.weaveFrom, 0.5];
      a.head.yaw += 0.22 * sim.mind.weaveFrom;
      a.low = [0.24, 0.24];
      a.browIn = 0.6;
      a.whisk = 0.3 * Math.sin(t * 11);
      break;
    case "slackWindup":
      a.browY = [0.16, 0.04];
      a.low = [0.2, 0.2];
      a.head.roll += 0.12 * Math.sin(k * Math.PI * 5);
      break;
    case "slack":
      // Butter would not melt.
      a.browY = [0.3, 0.3];
      a.head.roll += 0.2;
      FACE.pleased(a, 0.6);
      break;
    case "waltz": {
      // She never learned. She always wanted to.
      const three = onThree(sim);
      FACE.pleased(a, 0.9);
      a.lid = three ? [0.2, 0.2] : [0.62, 0.62];
      a.brisk = 1.6;
      a.head.pitch -= three ? 0.22 : 0.04;
      a.squash = three ? -0.14 : 0.1;
      break;
    }
    case "embraceWindup":
      a.pupil = 0.8 - 0.4 * k;
      a.browIn = 0.5;
      a.whisk = 0.6 * Math.sin(t * 9);
      a.jaw = [0.12 * k, 0.12 * k];
      break;
    case "embrace":
      a.brisk = 2.6;
      a.lid = [0.9, 0.9];
      a.squash = 0.2;
      break;
    case "swallow":
      // Something is ringing.
      a.brisk = 2.4;
      FACE.startled(a, 1);
      a.squash = 0.34 * ease(k * 2) + 0.08 * Math.sin(t * 44) * k;
      a.lid = u < 0.18 ? [1, 1] : [0, 0];
      a.small = 0.8;
      a.pupil = 0.3;
      a.whisk = 1.2;
      a.jaw = [0.04, 0.04];
      break;
    case "stagger":
      FACE.startled(a, brief(u, 0.45, 0.05));
      if (u > 0.4) {
        FACE.sorry(a, 0.8);
        a.look = [0.36 * Math.cos(t * 7), 0.36 * Math.sin(t * 7)];
        a.lookSmall = [0.4 * Math.cos(t * -8), 0.4 * Math.sin(t * -8)];
        a.head.roll += 0.2 * Math.sin(t * 3.4);
      }
      break;
    case "bitten":
      FACE.startled(a, 0.9);
      FACE.sorry(a, 0.6);
      a.head.yaw += 0.16 * Math.sin(t * 17);
      a.whisk = 1;
      break;
    case "perch":
      if (temper.manner) FACE.pleased(a, 0.45);
      break;
    case "slip":
      a.brisk = 2;
      FACE.startled(a, 1);
      FACE.sorry(a, 0.7);
      a.mood = "fear";
      a.glow = 0.25;
      break;
    case "hang":
      FACE.sorry(a, 0.8 * (1 - 0.6 * ease((u - 3) / 4)));
      a.mood = ["sorrow", "fond", ease((u - 2) / 5)];
      a.glow = 0.12;
      a.pupil = 0.58;
      // Both needles through your line, as near her mouth as she can get them.
      a.palp = [[0.06, -2.26, 1], [-0.06, -2.16, 1]];
      break;
    case "fall":
      a.palp = [[-0.5, -2.26, 1.2], [0.5, -2.26, 1.2]];
      rest(a);
      break;
    case "kept":
      a.palp = [[0.06, -2.26, 1], [-0.06, -2.16, 1]];
      rest(a);
      break;
    default:
      LAST_FACES[mode]?.(a, sim, t);
  }
  const shut = Math.max(mode === "sleep" ? 0.97 : 0, dozing(sim));
  if (shut > 0) a.lid = [Math.max(a.lid[0], shut), Math.max(a.lid[1], shut)];
}
