/**
 * What she does in each of her modes. A behaviour says where she wants to be and
 * how she carries herself, and decides when she has had enough of it; weaver.ts
 * does the walking. A lunge is a move she cannot steer out of, so it does its own.
 */
import { approach, clamp } from "../../shared/math.ts";
import { gapNear } from "../hazards/barriers.ts";
import { shakeOffThorns } from "../hazards/clearing.ts";
import { hurt } from "../larva/harm.ts";
import { startHaul } from "../larva/hauled.ts";
import { arriveAtLanding, runToNextLanding } from "../shaft.ts";
import type { Sim } from "../sim.ts";
import { ARENA, DROP, SHAFT, SPIT, WEAVER, YANK } from "../tuning.ts";
import type { WeaverMode } from "../types.ts";
import { chooseAttack, spitVolley, startReel, stringWebs, windUp } from "./attacks.ts";
import { LAST } from "./last.ts";
import { MOVES } from "./moves.ts";
import { goProwl, recover, setWeaverMode } from "./state.ts";

export interface Steering {
  x: number;
  y: number;
  /** The fastest she will go sideways to get there. */
  speed: number;
  lean: number;
}
/** `to` starts as staying where she is and watching you. `done` once the mode has run its length. */
export type Behaviour = (sim: Sim, to: Steering, dt: number, done: boolean) => void;
/** Seconds she can stand a bell for. */
const ANSWERS = 0.25;
type Lunge = (sim: Sim, dt: number, done: boolean) => void;

export const BEHAVIOURS: Partial<Record<WeaverMode, Behaviour>> = {
  ...MOVES,
  ...LAST,

  sleep(sim, to) {
    to.x = 0;
    to.y = WEAVER.HOME_Y + Math.sin(sim.time * 0.9) * 0.18;
    to.lean = 0;
  },

  wake(sim, to, _dt, done) {
    to.y = WEAVER.HOME_Y + 1;
    if (done) runToNextLanding(sim);
  },

  shift(sim, to) {
    to.x = 0;
    to.y = WEAVER.PERCH_Y + (sim.landing > 14 ? 5 : 0);
    to.speed = 9;
    if (sim.landing < 0.15) arriveAtLanding(sim);
  },

  perch(_sim, to) {
    to.x = 0;
    to.y = WEAVER.PERCH_Y;
    to.lean *= 1.6;
  },

  // Somewhere above, over the cradles, with her back to you.
  hums: overhead,
  stops: overhead,
  listens: overhead,

  away(sim, to, dt) {
    const { larva: l, mind, plan } = sim;
    // She goes through the gaps, so your line shows you where they are.
    let next = Infinity;
    for (const n of sim.barriers) if (n.y > l.y + SHAFT.AIM && n.y < next) next = n.y;
    to.x = next < Infinity ? gapNear(sim.barriers, next, l.x) : Math.sin(sim.time * 0.6) * 3.4;
    to.speed = 8;
    to.lean = 0;
    mind.snipeTime += dt;
    if (plan.snipeEvery > 0 && mind.snipeTime > plan.snipeEvery && l.slime === 0 && -sim.landing < sim.climbHeight - 24) {
      mind.snipeTime = 0;
      windUp(sim, "spit");
    }
  },

  enter(sim, to, _dt, done) {
    to.x = 0;
    to.y = WEAVER.HOME_Y;
    if (done) goProwl(sim, 0.9);
  },

  prowl(sim, to, _dt, done) {
    const { larva: l, weaver: w } = sim;
    // Gather, go there quickly, and be still before she does anything about you.
    to.x = w.modeTime < 0.14 ? w.x : sim.mind.post;
    to.speed *= 1.7;
    if (l.state === "dead") return;
    // Somebody is ringing, at this hour. She cannot leave it alone, and opens her mouth to say so.
    if (w.modeTime > ANSWERS && sim.guests.some((g) => g.kind === "bellhop" && g.mood === "rings")) {
      windUp(sim, "spit");
      return;
    }
    if (!done) return;
    if (l.slime > 0 && l.state === "air") startReel(sim);
    else windUp(sim, chooseAttack(sim));
  },

  spitWindup(sim, to, _dt, done) {
    const { larva: l, weaver: w, mind } = sim;
    to.speed *= 0.35;
    if (w.modeTime < w.modeLength - SPIT.LOCK_TIME) leadTarget(sim);
    else w.aimLocked = true;
    to.lean = clamp((w.aimX - w.x) * 0.06, -0.6, 0.6);
    if (!done) return;
    spitVolley(sim);
    if (mind.chain > 0 && l.slime === 0) {
      mind.chain--;
      windUp(sim, "spit", true);
    } else setWeaverMode(sim, "spit", 0.5);
  },

  spit(sim, _to, _dt, done) {
    const { larva: l } = sim;
    // She only has to wind in what she has already caught.
    if (l.slime > 0 && l.state === "air" && sim.weaver.modeTime > 0.25 && sim.phase === "duel") startReel(sim);
    else if (done) goProwl(sim);
  },

  reel(sim, to) {
    const { larva: l, weaver: w, mouth } = sim;
    to.speed *= 0.25;
    to.y = WEAVER.HOME_Y + 0.4;
    if (l.slime === 0 || l.state !== "air") {
      goProwl(sim, 0.8);
      return;
    }
    const near = Math.hypot(mouth.x - l.x, mouth.y - l.y) < YANK.BITE_RADIUS + 0.7;
    if (!near && w.modeTime <= sim.plan.reelTime * sim.patience + 0.8) return;
    l.invulnerable = 0;
    sim.emit({ type: "bite" });
    hurt(sim, "reel");
    l.vx = (l.x < w.x ? -1 : 1) * 8;
    l.vy = -17;
    l.slack = 0;
    goProwl(sim, 0.8);
  },

  dropWindup(sim, to, dt, done) {
    const { weaver: w } = sim;
    if (w.modeTime < w.modeLength - DROP.LOCK_TIME) {
      w.aimX = approach(w.aimX, clamp(sim.larva.x, -DROP.X_LIMIT, DROP.X_LIMIT), DROP.CHASE_SPEED * dt);
    } else w.aimLocked = true;
    to.x = w.aimX;
    to.speed = DROP.TRACK_SPEED;
    to.y = WEAVER.HOME_Y + 1.9;
    to.lean = 0;
    if (!done) return;
    setWeaverMode(sim, "drop");
    w.vy = -DROP.SPEED;
    sim.emit({ type: "drop" });
  },

  dropped(sim, to, _dt, done) {
    to.y = DROP.BOTTOM;
    to.speed = 0;
    if (done) setWeaverMode(sim, "climbBack", DROP.RETURN_TIME);
  },

  weaveWindup(sim, to, _dt, done) {
    const { weaver: w, mind } = sim;
    // From one wall to the other, paying thread out behind her.
    to.x = mind.weaveFrom * WEAVER.X_LIMIT * Math.cos((Math.PI * w.modeTime) / w.modeLength);
    to.speed = 15;
    to.lean = -mind.weaveFrom * 0.3;
    if (!done) return;
    stringWebs(sim);
    setWeaverMode(sim, "weave", 0.7);
  },

  weave(sim, _to, _dt, done) {
    if (done) goProwl(sim);
  },

  yankWindup(sim, to, _dt, done) {
    const { larva: l, weaver: w } = sim;
    to.speed *= 0.3;
    to.y = WEAVER.HOME_Y + 0.9;
    if (!done) return;
    const held = l.state === "cling";
    sim.emit({ type: "yank", held });
    if (held) {
      l.forced = 1;
      l.strainTime = 0;
      w.vy = -9;
      setWeaverMode(sim, "stagger", YANK.STAGGER_TIME);
    } else if (l.state !== "dead") startHaul(sim);
  },

  yank(sim) {
    if (sim.larva.state !== "hauled") goProwl(sim, 0.8);
  },

  stagger(sim, to, _dt, done) {
    const { weaver: w } = sim;
    to.speed = 1.2;
    to.y = WEAVER.HOME_Y - 1.1;
    to.lean = Math.sin(w.modeTime * 9) * 0.12 * (1 - w.modeTime / Math.max(0.01, w.modeLength));
    if (done) goProwl(sim, 0.5);
  },

  bitten(sim, to) {
    const { weaver: w } = sim;
    to.speed = 5;
    to.x = Math.sin(w.modeTime * 5) * 3;
    to.y = w.y < WEAVER.HOME_Y - 4 ? w.y : WEAVER.HOME_Y;
    to.lean = Math.sin(w.modeTime * 17) * 0.22;
    // The claws themselves are swung in larva/bite.ts; this is for when nobody is there.
    if (w.modeTime > w.modeLength + 0.1) recover(sim, 0.5);
  }
};

/** Aims where you will be, if you are holding still enough to be predicted. */
function leadTarget({ larva: l, weaver: w, mouth }: Sim): void {
  const eta = Math.hypot(l.x - mouth.x, l.y - mouth.y) / SPIT.SPEED + SPIT.LOCK_TIME;
  const lead = l.state === "cling" ? 1 : 0.3;
  w.aimX = clamp(l.x + l.vx * eta * lead, -ARENA.HALF_WIDTH, ARENA.HALF_WIDTH);
  const predicted = l.y + l.vy * eta * lead;
  w.aimY = l.state === "cling" && !l.lanternId ? predicted : Math.max(Math.min(ARENA.FLOOR, l.y), predicted);
}

export const LUNGES: Partial<Record<WeaverMode, Lunge>> = {
  drop(sim, dt) {
    const { larva: l, weaver: w } = sim;
    w.y -= DROP.SPEED * dt;
    w.vx = 0;
    w.tilt *= 0.9;
    if (Math.abs(l.x - w.x) < DROP.HALF_WIDTH && l.y < w.y + DROP.OVER && l.y > w.y - DROP.REACH) hurt(sim, "drop");
    if (w.y > DROP.BOTTOM) return;
    w.y = DROP.BOTTOM;
    w.vy = 0;
    sim.emit({ type: "land", x: w.x, y: w.y });
    shakeOffThorns(sim);
    if (l.state === "cling") {
      l.forced = Math.max(l.tension, DROP.JOLT);
      l.strainTime = 0;
    }
    setWeaverMode(sim, "dropped", sim.mind.chain > 0 ? 0.5 : sim.plan.dropRecovery * sim.patience);
  },

  climbBack(sim, dt, done) {
    const { weaver: w, mind } = sim;
    const k = clamp(w.modeTime / w.modeLength, 0, 1);
    w.y = w.fromY + (WEAVER.HOME_Y - w.fromY) * (1 - Math.pow(1 - k, 2.2));
    w.vy = 0;
    w.vx *= 0.96;
    w.stride = (w.stride + dt * 2.6 * (1 - k)) % 1;
    if (!done) return;
    if (mind.chain > 0) {
      mind.chain--;
      windUp(sim, "drop", true);
    } else goProwl(sim);
  }
};

function overhead(sim: Sim, to: Steering): void {
  to.x = Math.sin(sim.time * 0.5) * 2.5;
  to.speed = 4;
  to.lean = 0;
}
