/**
 * Her last three legs. By now she has stopped fighting you, so there is no
 * guard and there are no attacks, and none of the three is taken in the same way.
 *
 * The truce: she is pinned, and holding the lift off you both. Gently, while she has it.
 *   Later on a foot goes from under her, and then that side of it is on your line.
 * The loom: she only works. It keeps time, it mends her, and it throws its
 *   shuttle through your line. Shake one of the others loose, and she reaches for them.
 * The shade: she hangs in the day, and her shadow is all there is of the night.
 */
import { approach, clamp } from "../../shared/math.ts";
import { SIBLINGS } from "../floors.ts";
import { hurt } from "../larva/harm.ts";
import { type Charge, chargeOf } from "../larva/charge.ts";
import { snap } from "../larva/rescue.ts";
import type { Sim } from "../sim.ts";
import { ARENA, LINE, LOOMING, SHADE, SHUTTLE, TRUCE, WEAVER } from "../tuning.ts";
import type { Dir, Shuttle, WeaverMode } from "../types.ts";
import type { Behaviour } from "./behaviours.ts";
import { setWeaverMode } from "./state.ts";

/** What is left between you at the end. */
export interface LastLeg {
  /** How many notches the lift has still to come, and seconds since the last. */
  notches: number;
  since: number;
  /** The side you have to take, if there is one, and how many seconds of it you have taken; how often she has shifted her feet since her knee went; and that she has it back, and what is still in your hands will do her no harm. */
  side: Dir;
  taken: number;
  shifts: number;
  thanks: boolean;
  /** Beats the loom has kept, and which of the others have been shaken off it. */
  beat: number;
  dropped: number;
  /** The beat after which another can be. */
  loose: number;
  /** The one who is falling, if anybody is. */
  falling: number | null;
  /** Seconds of day you have had. */
  sun: number;
  /** What you last had hold of, you held in the light, and it had begun to hurt. */
  dared: boolean;
}
export const createLast = (): LastLeg => ({ notches: TRUCE.NOTCHES, since: 0, side: 0, taken: 0, shifts: 0, thanks: false, beat: 0, dropped: 0, loose: LOOMING.BEATS.length, falling: null, sun: 0, dared: false });

/** This is one of those, and it has begun. */
export const isLast = (sim: Sim): boolean => sim.plan.last !== null && sim.phase === "duel";

/** Long, short, short: you can hear it, and no one habit fits it. */
export const beatLength = ({ last }: Sim): number => LOOMING.BEATS[last.beat % LOOMING.BEATS.length] as number;
/** How much of the leg you came for is gone, 0 to 1. All three of these get worse with it. */
const gone = ({ weaver: w, plan, targetLeg }: Sim): number => 1 - clamp((w.legHp[targetLeg] as number) / (plan.legHp || 1), 0, 1);
/** How long she can stand under the lift between one heave and the next. She is getting tired. */
export const braceTime = (sim: Sim): number => TRUCE.BRACED * sim.patience * (1 - TRUCE.TIRES * gone(sim));
/** Half of how wide her shadow is. The sun is coming up, and there is less of it all the time: at the last, none that reaches a wall. */
export const shadeHalf = (sim: Sim): number => SHADE.HALF * (1 - (1 - SHADE.NOON) * gone(sim));
export const inShade = (sim: Sim): boolean => Math.abs(sim.larva.x - sim.weaver.x) < shadeHalf(sim);
/** Where the lift is, over her. */
export const liftOver = ({ last }: Sim): number => TRUCE.LIFT_Y - (TRUCE.NOTCHES - last.notches) * TRUCE.NOTCH;

const mend = (sim: Sim, by: number): void => {
  const { legHp } = sim.weaver;
  const i = sim.targetLeg;
  legHp[i] = Math.min(sim.plan.legHp, (legHp[i] as number) + by);
};

export const LAST: Partial<Record<WeaverMode, Behaviour>> = {
  braced(sim, to, dt, done) {
    holdTheLift(sim, to, dt);
    if (done) setWeaverMode(sim, "heaves", TRUCE.HEAVES);
  },
  heaves(sim, to, dt, done) {
    holdTheLift(sim, to, dt);
    to.y += 0.7;
    if (!done) return;
    // Every other time, once the knee has gone.
    if (gone(sim) >= 0.5 && sim.last.shifts++ % 2 === 0) tip(sim);
    else setWeaverMode(sim, "braced", braceTime(sim));
  },
  leans(sim, to, dt, done) {
    const { last, weaver: w } = sim;
    // It is not coming down by itself while there are two of you at it.
    last.since -= dt;
    holdTheLift(sim, to, dt);
    to.y -= 0.5;
    to.lean = last.side * 0.2;
    if (takingWeight(sim)) last.taken += dt * (chargeOf(sim.larva.tension + sim.larva.overfill) >= 2 ? TRUCE.HEFTY : 1);
    if (last.taken >= TRUCE.TAKES) {
      const higher = w.modeTime < TRUCE.PROMPT * sim.patience && last.notches < TRUCE.NOTCHES;
      if (higher) last.notches++;
      last.since = 0;
      last.thanks = true;
      sim.emit({ type: "righted", higher });
    } else if (!done) return;
    else slipNotch(sim);
    last.side = 0;
    setWeaverMode(sim, "braced", braceTime(sim));
  },

  works(sim, to, dt) {
    to.x = sim.last.falling === null ? 0 : (LOOMING.FROM[sim.last.dropped - 1] ?? 0) * 0.6;
    to.y = WEAVER.HOME_Y;
    to.lean = 0;
    keepTime(sim, dt);
    watchThemFall(sim);
  },
  reaches(sim, to, dt, done) {
    to.x = LOOMING.FROM[sim.last.dropped - 1] ?? 0;
    to.speed = 14;
    to.y = WEAVER.HOME_Y - 2;
    keepTime(sim, dt);
    watchThemFall(sim);
    if (done && sim.weaver.mode === "reaches") setWeaverMode(sim, "works");
  },
  // You caught one. She stops, and looks at you.
  stills(sim, to, _dt, done) {
    to.x = 0;
    to.speed *= 0.3;
    to.y = WEAVER.HOME_Y - 0.6;
    if (!done) return;
    sim.last.since = 0;
    setWeaverMode(sim, "works");
  },

  basks: (sim, to) => {
    // She is hung, not standing: see `sway`.
    to.x = sim.weaver.x;
    to.y = sim.weaver.y;
  }
};

/** Always the wall you have not got hold of. */
function tip(sim: Sim): void {
  const { larva: l, last } = sim;
  last.side = l.x > 0 ? -1 : 1;
  last.taken = 0;
  setWeaverMode(sim, "leans", TRUCE.LEANS * sim.patience);
  sim.emit({ type: "tips", side: last.side });
}
/** On that side, with the line tight: some of it is on you. */
export const takingWeight = ({ last, larva: l, weaver: w }: Sim): boolean => w.mode === "leans" && l.state === "cling" && l.side === last.side && l.tension >= LINE.TAUT;

function holdTheLift(sim: Sim, to: { x: number; y: number; lean: number }, dt: number): void {
  const { last, larva: l } = sim;
  to.x = 0;
  to.y = WEAVER.HOME_Y - (TRUCE.NOTCHES - last.notches) * TRUCE.NOTCH * 0.6;
  to.lean = 0;
  last.since += dt;
  if (l.state !== "cling" && l.state !== "fling") last.thanks = false;
  if (last.since > TRUCE.NOTCH_TIME * sim.patience * (1 - TRUCE.TIRES * 0.5 * gone(sim))) slipNotch(sim);
  const y = liftOver(sim);
  if (!sim.lift) sim.lift = { y, speed: 0, stallTime: 0, age: 0 };
  sim.lift.y = approach(sim.lift.y, y, 9 * dt);
}

function slipNotch(sim: Sim): void {
  const { last, larva: l } = sim;
  last.since = 0;
  last.notches--;
  sim.emit({ type: "notch", left: Math.max(0, last.notches) });
  if (last.notches > 0) return;
  // It has you both.
  l.hp = 1;
  l.invulnerable = 0;
  hurt(sim, "lift");
}

/** The loom: a beat, a stitch or two put back, and the shuttle through whatever is in its way. */
function keepTime(sim: Sim, dt: number): void {
  const { last, larva: l, mouth } = sim;
  last.since += dt;
  if (last.since < beatLength(sim) || l.state === "dead") return;
  last.since = 0;
  const long = last.beat % LOOMING.BEATS.length === 0;
  last.beat++;
  // With nobody left on it there is nothing to weave with.
  if (sim.weaver.mode === "works" && last.dropped < sim.plan.also.length) mend(sim, long ? LOOMING.MENDS_LONG : LOOMING.MENDS);
  const dir = last.beat % 2 ? 1 : -1;
  const y = Math.max((mouth.y + l.y) / 2, l.y + 2);
  sim.shuttles.push({ id: sim.newId(), y, x: -dir * (ARENA.HALF_WIDTH + SHUTTLE.HALF_LENGTH), dir, wait: LOOMING.WIRE * sim.patience });
  sim.emit({ type: "loom", y, long });
}

/** It goes through your line. Loose, that gives. Tight, it is cut. Called for each step of a shuttle's way. */
export function cutsLine(sim: Sim, n: Shuttle, was: number): boolean {
  const { larva: l, mouth: m } = sim;
  if (!isLast(sim) || sim.rescue || l.state !== "cling" || l.tension < LINE.TAUT) return false;
  const k = (n.y - l.y) / (m.y - l.y || 1);
  if (k <= 0 || k >= 1) return false;
  const at = l.x + (m.x - l.x) * k;
  if ((was - at) * (n.x - at) > 0) return false;
  snap(sim);
  return true;
}

/** Whether you catch them is up to you. */
function watchThemFall(sim: Sim): void {
  const { last } = sim;
  if (last.falling === null) return;
  const one = sim.cocoons.find((c) => c.id === last.falling);
  if (one && one.y > ARENA.FLOOR - 1.5) return;
  last.falling = null;
  if (one) {
    sim.cocoons = sim.cocoons.filter((c) => c !== one);
    mend(sim, LOOMING.GRIEF);
    sim.emit({ type: "lostOne", x: one.x });
    return;
  }
  sim.shuttles = [];
  last.since = 0;
  setWeaverMode(sim, "stills", LOOMING.STILL);
  sim.emit({ type: "caughtOne" });
}

/** Everyone who is out, on this climb or another: they are all up here already. */
export const kin = (sim: Sim): number => new Set([...sim.alreadyFreed, ...sim.freed]).size;
/** Seconds of day you can bear. They crowd over you with their wings open, as many as there are; but it gets no cooler. */
export const sunBears = (sim: Sim): number => SHADE.BURNS * sim.patience * (1 + kin(sim) / SIBLINGS) * (1 - SHADE.HOTTER * gone(sim));

/**
 * Hung from the roof, she swings, and never quite stops; and her shadow goes with
 * her. The wind gets up with the sun. And she cannot see you burn: stay out in it,
 * and she leans to put you in the shade, which is how you get her to come to you.
 */
export function sway(sim: Sim, dt: number): void {
  const { weaver: w, larva: l, last } = sim;
  const swing = SHADE.SWING * (1 + SHADE.WIND * gone(sim));
  const minds = last.sun > sunBears(sim) * SHADE.MINDS && !inShade(sim) ? Math.sign(l.x - w.x) * SHADE.COVERS : 0;
  w.vx = clamp(w.vx + (minds - w.x * swing) * dt, -SHADE.MOST, SHADE.MOST);
  if (l.state === "cling" && l.tension >= LINE.TAUT) last.dared = !inShade(sim) && last.sun > sunBears(sim) * SHADE.DARES;
  if (Math.hypot(w.vx, w.x * Math.sqrt(swing)) < SHADE.LEAST) w.vx += (Math.sign(w.vx) || 1) * 3 * dt;
  w.x += w.vx * dt;
  if (Math.abs(w.x) > SHADE.FURTHEST) {
    w.x = Math.sign(w.x) * SHADE.FURTHEST;
    w.vx *= -0.4;
  }
  w.y = approach(w.y, WEAVER.HOME_Y + 0.5 - 0.04 * w.x * w.x, 14 * dt);
  w.vy = 0;
  w.tilt = approach(w.tilt, clamp(w.x * 0.05, -0.35, 0.35), dt);
  if (l.state === "dead" || inShade(sim) || sim.rescue) last.sun = Math.max(0, last.sun - dt * SHADE.COOLS);
  else if ((last.sun += dt) > sunBears(sim)) {
    last.sun = 0;
    hurt(sim, "light");
  }
}

/** What a throw of this strength is worth to her, as she is now. */
export function lastDamage(sim: Sim, charge: Charge): number {
  const { mode } = sim.weaver;
  if (charge === 0) return 0;
  if (sim.plan.last === "truce") return mode === "braced" && (charge === 1 || sim.last.thanks) ? 1 : 0;
  if (sim.plan.last === "shade") return charge + (sim.last.dared ? 1 : 0);
  return mode === "reaches" ? charge * 2 : charge;
}

/** What else it does. */
export function lastHit(sim: Sim, charge: Charge): void {
  const { last, weaver: w, larva: l } = sim;
  if (charge === 0) return;
  switch (sim.plan.last) {
    case "truce":
      // With one foot she has quite enough to do, and does not notice.
      if (w.mode !== "leans" && lastDamage(sim, charge) === 0) slipNotch(sim);
      break;
    case "loom": {
      // They only work loose once the loom has been round again.
      if (charge < 2 || last.falling !== null || last.dropped >= sim.plan.also.length || w.mode === "stills" || last.beat < last.loose) return;
      const id = sim.plan.also[last.dropped] as number;
      const x = LOOMING.FROM[last.dropped] ?? 0;
      last.dropped++;
      last.falling = id;
      last.loose = last.beat + LOOMING.BEATS.length;
      sim.cocoons.push({ id, x, y: WEAVER.HOME_Y + 3, open: sim.alreadyFreed.has(id) || sim.freed.includes(id), falls: LOOMING.FALLS });
      setWeaverMode(sim, "reaches", LOOMING.REACHES * sim.patience);
      sim.emit({ type: "dropsOne", x });
      break;
    }
    case "shade":
      if (last.dared) sim.emit({ type: "dared" });
      w.vx += -(l.side || 1) * SHADE.KNOCK * charge;
      break;
    default:
  }
}
