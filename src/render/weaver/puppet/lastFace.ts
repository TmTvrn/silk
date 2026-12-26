/**
 * What shows on her face when she has stopped fighting you. There is no red in
 * any of it. She is afraid of heights, and for you, and of the morning; and most
 * of the time she is only busy.
 */
import type { Want } from "../../../../assets/weaver-puppet/moves/acting.js";
import { FACE } from "../../../../assets/weaver-puppet/moves/acting.js";
import { clamp01, ease } from "../../../shared/math.ts";
import type { Sim } from "../../../sim/sim.ts";
import type { WeaverMode } from "../../../sim/types.ts";
import { failing, loomTime, upAgain } from "../legs/last.ts";

type Face = (a: Want, sim: Sim, t: number) => void;

export const LAST_FACES: { readonly [M in WeaverMode]?: Face } = {
  dangles(a, { cut, weaver: w }, t) {
    // Chin up: you are over her, and that is not how it goes.
    a.head.pitch += 0.42;
    a.head.y += 0.1;
    if (cut.left <= 0) {
      a.brisk = 1.6;
      FACE.startled(a, 1 - ease(w.modeTime * 2));
      FACE.sorry(a, 0.8);
      a.mood = ["fear", "fond", ease(w.modeTime * 1.6)];
      a.glow = 0.3;
      a.jaw = [0.22, 0.22];
      return;
    }
    if (cut.left === 1) {
      // Not a hair of her moves.
      FACE.startled(a, 1);
      FACE.sorry(a, 0.7);
      a.mood = "fear";
      a.glow = 0.35;
      a.whisk = 1;
      return;
    }
    if (w.flinch > 0.05) a.brisk = 2.4;
    FACE.startled(a, clamp01(w.flinch * 1.6));
    FACE.sorry(a, 0.35);
    FACE.pleased(a, 0.7 * ease((cut.near - 0.4) * 2) * (1 - w.flinch));
    a.mood = ["calm", "fond", 0.85];
    a.glow = 0.12;
    a.pupil = 0.62 - 0.36 * w.flinch;
    a.head.roll += 0.08 * Math.sin(t * 1.6);
  },
  falls(a, _sim, t) {
    // She has got you. She has got you. She has got you.
    a.brisk = 1.8;
    FACE.sorry(a, 0.75);
    a.browY = [0.2, 0.2];
    a.mood = ["fear", "fond", 0.65 + 0.35 * Math.sin(t * 2)];
    a.glow = 0.2;
    a.pupil = 0.5;
    a.jaw = [0.16 + 0.06 * Math.sin(t * 9), 0.16 + 0.06 * Math.sin(t * 9 + 1)];
    a.whisk = -1.2;
    a.squash = -0.16;
  },
  braced(a, sim, t) {
    // Her breath held. She has it, and there is time to look at you.
    const settle = ease(sim.weaver.modeTime * 3);
    const goes = failing(sim);
    a.low = [0.2, 0.2];
    // It shows round her eyes first.
    a.lid = [0.12 + 0.55 * goes, 0.12 + 0.55 * goes];
    a.browIn = goes;
    a.browTilt = [-0.24 + 0.5 * goes, -0.24 + 0.5 * goes];
    a.mood = ["calm", "fond", settle];
    a.glow = 0.12;
    a.pupil = 0.6;
    a.head.pitch -= 0.06 - 0.16 * goes;
    a.head.roll += 0.05 * Math.sin(t * 1.4);
  },
  heaves(a, _sim, t) {
    // Eyes shut, all eight of them, and every one of them screwed up.
    a.brisk = 2.6;
    a.lid = [1, 1];
    a.low = [0.3, 0.3];
    a.blink = false;
    a.browIn = 1;
    a.browY = [-0.12, -0.12];
    a.browTilt = [0.3, 0.3];
    a.head.pitch += 0.2;
    a.head.yaw += 0.06 * Math.sin(t * 38);
    a.jaw = [0.2, 0.2];
    a.whisk = 1.2 * Math.sin(t * 30);
  },
  leans(a, sim, t) {
    // Oh. And then she looks round for somebody, and there is only you.
    const { last, weaver: w } = sim;
    const up = upAgain(sim);
    const asks = ease((w.modeTime - 0.35) * 4);
    a.brisk = 2.2;
    a.browIn = 1 - 0.5 * up;
    a.browY = [0.2, 0.2];
    a.browTilt = [-0.35, -0.35];
    a.lid = [0.1, 0.1];
    a.low = [0.1, 0.1];
    a.mood = up > 0 ? ["fear", "fond", up] : "fear";
    a.glow = 0.16;
    a.pupil = 0.45 + 0.25 * up;
    a.head.roll += last.side * 0.22 * (1 - up) + 0.03 * Math.sin(t * 29);
    a.head.pitch -= 0.1 * asks;
    a.jaw = [0.14 * (1 - up), 0.14 * (1 - up)];
    a.whisk = 0.8 * Math.sin(t * 17) * (1 - up);
  },
  works(a, sim, t) {
    const { since, sense } = loomTime(sim);
    FACE.weary(a, 0.3);
    a.low = [0.18, 0.18];
    a.browIn = 0.35;
    a.squash = 0.18 * Math.exp(-since * 7);
    a.head.y -= 0.1 * Math.exp(-since * 7);
    a.mood = sense ? "calm" : "hollow";
    a.lookSmall = a.look;
    if (!sense) {
      // There is nothing on it to look at.
      a.look = [0.2 * Math.sin(t * 0.6), 0.1];
      a.lid = [0.5, 0.5];
    }
  },
  reaches(a) {
    a.brisk = 2.4;
    FACE.startled(a, 1);
    FACE.sorry(a, 0.6);
    a.mood = "fear";
    a.glow = 0.3;
    a.jaw = [0.32, 0.32];
    a.head.pitch -= 0.1;
  },
  stills(a, { weaver: w }) {
    const u = w.modeTime;
    a.blink = u > 1.5;
    a.browY = [0.12, 0.12];
    a.browTilt = [-0.35, -0.35];
    a.pupil = 0.44 + 0.26 * ease(u);
    a.mood = u < 0.9 ? ["calm", "sorrow", ease(u * 2)] : ["sorrow", "fond", ease((u - 0.9) * 0.8)];
    a.glow = 0.16;
    a.low = [0.12 * ease(u - 0.8), 0.12 * ease(u - 0.8)];
  },
  basks(a, { larva: l, last, weaver: w }, t) {
    // Nearly asleep, in the sun, with one eye open: and that one is on you.
    const near = l.x < w.x ? 0 : 1;
    const heavy = 0.7 + 0.12 * Math.sin(t * 0.8);
    a.lid = near ? [heavy, 0.16] : [0.16, heavy];
    a.small = 0.4;
    a.low = [0.2, 0.2];
    a.mood = ["fond", "hollow", 0.3];
    a.pupil = 0.34;
    a.head.yaw += 0.16 * Math.sin(t * 0.5);
    a.body.yaw += 0.34 * Math.sin(t * 0.43);
    // You are burning, and she would like you to come in.
    const out = clamp01(last.sun * 2);
    if (out > 0) {
      a.lid = [a.lid[0] * (1 - out), a.lid[1] * (1 - out)];
      FACE.sorry(a, 0.6 * out);
    }
    if (w.flinch > 0.05) {
      a.brisk = 2;
      FACE.startled(a, w.flinch);
      a.lid = [0.1, 0.1];
    }
  }
};
