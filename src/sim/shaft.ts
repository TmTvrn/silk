/** The shaft going by: how fast she climbs it, and the order of a floor (landing, climb, perhaps another of each, duel, and the run to the next). */
import { approach, clamp } from "../shared/math.ts";
import { instarAt } from "./floors.ts";
import { sweepShaft } from "./hazards/clearing.ts";
import type { Loaded } from "./hazards/shuttles.ts";
import { mendStrand } from "./larva/harm.ts";
import { givingWay } from "./larva/line.ts";
import { growTo, setLarvaState } from "./larva/state.ts";
import type { Sim } from "./sim.ts";
import { layRows } from "./spawner.ts";
import { LARVA, LINE, SHAFT, SLACK, WEAVER } from "./tuning.ts";
import type { WeaverMode } from "./types.ts";
import { createLast } from "./weaver/last.ts";
import { setWeaverMode } from "./weaver/state.ts";

export interface ShaftState {
  /** Scroll without your own momentum in it, and that momentum. */
  pace: number;
  momentum: number;
  /** Extra line she has out because she is far above. */
  lead: number;
  /** Next row of the current map to bring into being, and where the duel's map began. */
  nextRow: number;
  duelScroll: number;
  /** Seconds on this landing. */
  restTime: number;
  /** Seconds of a climb since your line was last tight. */
  idle: number;
  /** Shuttles whose rows have been laid but whose wires are still slack, and seconds since the last one came tight. */
  loaded: Loaded[];
  sinceWire: number;
}

export const createShaft = (): ShaftState => ({ pace: 0, momentum: 0, lead: 0, nextRow: 0, duelScroll: 0, restTime: 0, idle: 0, loaded: [], sinceWire: 9 });

/** Modes in which she has better things to do than climb. */
const HALTED: ReadonlySet<WeaverMode> = new Set(["dropped", "drop", "stagger", "bitten", "slack", "waltz", "embraceWindup", "embrace", "swallow", "braced", "heaves", "leans", "works", "reaches", "stills", "basks"]);

export function stepShaft(sim: Sim, dt: number): void {
  const { shaft, larva, weaver } = sim;
  weigh(sim, dt);
  const target = climbSpeed(sim);
  shaft.pace = approach(shaft.pace, target, (target > shaft.pace ? 18 : 40) * dt);
  if (larva.state !== "soar") shaft.momentum *= Math.exp(-9 * dt);
  sim.scrollV = shaft.pace + shaft.momentum;
  const moved = sim.scrollV * dt;
  sim.scroll += moved;
  sim.landing -= moved;
  const above = heightAbove(sim);
  shaft.lead = approach(shaft.lead, above, (above > shaft.lead ? 22 : 30) * dt);

  if (sim.act !== "fight" || weaver.mode === "wake") return;
  const { plan } = sim;
  if (sim.phase === "duel") {
    layRows(sim, plan.duelMap, SHAFT.SPAWN_Y - 6 - (sim.scroll - shaft.duelScroll), true);
    return;
  }
  layRows(sim, sim.way.map, SHAFT.FIRST_ROW + sim.landing, false);
  if (sim.phase === "rest" && weaver.mode !== "shift") waitOnLanding(sim, dt);
  else if (sim.phase === "climb" && -sim.landing >= sim.climbHeight && larva.state !== "soar") endAscent(sim);
}

/** What is left of her pace with all of you hanging on her. It takes four legs to carry somebody and hurry: with fewer, more of the way is up to you. And if you never pull at all, nothing is. */
const carries = ({ legsLeft, shaft }: Sim): number =>
  SHAFT.DANGLE * (1 - SHAFT.WEARY * (1 - Math.min(1, legsLeft / 4))) * (1 - clamp((shaft.idle - SHAFT.CARRIES) / SHAFT.GIVES_UP, 0, 1));

/** She is a landlady, and not a lift. Where your line has no strength, or there may be no wall, or she must not be woken to it, she does not hold it against you. */
function weigh(sim: Sim, dt: number): void {
  const { shaft, larva: l, way } = sim;
  const pulling = l.state === "soar" || (l.state === "cling" && l.tension >= LINE.TAUT);
  if (sim.phase !== "climb" || way.slack || way.hush || way.open || pulling || l.slime > 0) {
    shaft.idle = 0;
    return;
  }
  const was = shaft.idle;
  shaft.idle += dt;
  if (was < SHAFT.CARRIES && shaft.idle >= SHAFT.CARRIES && l.state === "air") sim.emit({ type: "deadweight" });
}

/** How fast she wants to be going. */
function climbSpeed(sim: Sim): number {
  const { larva, weaver, plan } = sim;
  if (sim.act !== "fight" || larva.state === "dead") return 0;
  // Holding on drags on her: you can feel that you weigh something. A full line all but stops her.
  const most = larva.state === "cling" ? Math.max(0, givingWay(larva) - LARVA.CRAWL) : Infinity;
  if (weaver.mode === "shift") return clamp(sim.landing * 3.2, 0, SHAFT.RUN_SPEED);
  if (sim.phase === "climb") return sim.shut.pressed ? 0 : Math.min(plan.haulSpeed * (larva.state === "air" ? carries(sim) : 1), most);
  if (sim.phase === "duel" && !HALTED.has(weaver.mode)) return Math.min(plan.climbSpeed, most);
  return 0;
}

/** How much more line she has to have out than when she is at home. */
const heightAbove = ({ phase, weaver, reeling }: Sim): number =>
  weaver.mode === "slack" ? (reeling ? 0 : SLACK.DROPS) : phase === "duel" && weaver.mode !== "enter" ? 0 : Math.max(0, weaver.y - WEAVER.HOME_Y - 0.5);

function waitOnLanding(sim: Sim, dt: number): void {
  const { shaft, larva } = sim;
  shaft.restTime += dt;
  if (larva.moult > 0) larva.moult = Math.max(0, larva.moult - dt);
  // She waits until you take hold of something.
  else if (shaft.restTime > 0.7 && larva.state === "cling" && larva.stateTime > 0.2) setOff(sim);
}

function setOff(sim: Sim): void {
  sim.phase = "climb";
  sim.mind.snipeTime = 0;
  setWeaverMode(sim, "away");
  sim.emit({ type: "climb", floor: sim.floor, ascent: sim.ascent });
}

/** The top of a climb: her, or another landing and another climb. */
function endAscent(sim: Sim): void {
  if (sim.ascent >= sim.plan.ascents.length - 1) {
    if (sim.plan.leg === null) goThrough(sim);
    else beginPhase(sim, "duel");
    return;
  }
  sim.ascent++;
  run(sim, SHAFT.LEDGE_HEIGHT);
}

/** She has not turned round. She has not even heard you. */
function goThrough(sim: Sim): void {
  sim.emit({ type: "through", floor: sim.floor });
  sim.floor++;
  sweepShaft(sim);
  runToNextLanding(sim);
}

/** The bottom, by the shortest way there is. */
export function landInCellar(sim: Sim): void {
  const { larva: l, weaver: w } = sim;
  sweepShaft(sim);
  sim.floor++;
  sim.ascent = 0;
  sim.shaft.nextRow = 0;
  sim.shaft.loaded = [];
  sim.scrollV = sim.shaft.pace = sim.shaft.momentum = 0;
  w.x = w.vx = w.vy = w.tilt = 0;
  w.y = WEAVER.AWAY_Y;
  settle(sim);
  sim.shaft.lead = heightAbove(sim);
  l.vx = l.vy = l.tension = l.slack = 0;
  l.hp = l.maxHp;
  setLarvaState(l, "tumble");
  sim.slow = 0.3;
  sim.slowTime = 0.5;
  sim.emit({ type: "landed" });
  sim.emit({ type: "floor", floor: sim.floor });
}

/** Skips to a phase of this floor: the climb you are on, or the duel at the end of them all. */
export function beginPhase(sim: Sim, phase: "climb" | "duel"): void {
  sim.act = "fight";
  sim.barriers = [];
  sim.cocoons = [];
  sim.shuttles = [];
  sim.guests = [];
  sim.shaft.loaded = [];
  sim.shaft.nextRow = 0;
  if (phase === "climb") beginClimb(sim);
  else beginDuel(sim);
}

function beginClimb(sim: Sim): void {
  sim.lift = null;
  sim.landing = 0;
  sim.weaver.y = WEAVER.AWAY_Y;
  sim.shaft.lead = heightAbove(sim);
  setOff(sim);
}

function beginDuel(sim: Sim): void {
  const { weaver, mind } = sim;
  sim.phase = "duel";
  sim.ascent = sim.plan.ascents.length - 1;
  sim.landing = Math.min(sim.landing, -sim.climbHeight);
  sim.shaft.duelScroll = sim.scroll;
  mind.chain = 0;
  mind.enraged = false;
  mind.warned = false;
  Object.assign(sim.last, createLast());
  mind.queue = [...sim.plan.openingMoves];
  sim.bolts = [];
  weaver.y = Math.min(weaver.y, WEAVER.HOME_Y + 14);
  setWeaverMode(sim, "enter", SHAFT.ENTER_TIME);
  sim.emit({ type: "duel", floor: sim.floor });
}

/** The run up to the next landing. Its climb is already there above it when you arrive. */
export function runToNextLanding(sim: Sim): void {
  sim.ascent = 0;
  run(sim, SHAFT.RUN_HEIGHT);
}

function run(sim: Sim, height: number): void {
  sim.phase = "rest";
  sim.landing = height;
  sim.shaft.nextRow = 0;
  sim.shaft.loaded = [];
  setWeaverMode(sim, "shift");
}

/** The end of that run. */
export function arriveAtLanding(sim: Sim): void {
  const { larva } = sim;
  settle(sim);
  if (sim.ascent > 0) {
    // Half way up is somewhere to pull yourself together.
    larva.hp = Math.max(larva.hp, larva.maxHp - 1);
    mendStrand(sim);
    sim.emit({ type: "ledge", floor: sim.floor, ascent: sim.ascent });
    return;
  }
  const instar = instarAt(sim.floor);
  const grown = instar > larva.instar;
  growTo(larva, instar, sim.difficulty);
  sim.emit({ type: "floor", floor: sim.floor });
  if (!grown) return;
  larva.moult = SHAFT.MOULT_TIME;
  sim.emit({ type: "moult", instar });
}

/** A game that begins with her already awake and waiting. */
export function startOnLanding(sim: Sim): void {
  sim.act = "fight";
  sim.weaver.y = WEAVER.PERCH_Y;
  sim.shaft.lead = heightAbove(sim);
  settle(sim);
}

function settle(sim: Sim): void {
  sim.phase = "rest";
  sim.landing = 0;
  sim.shaft.restTime = 0;
  // In the dark she is only a voice.
  setWeaverMode(sim, sim.plan.last === "truce" ? "away" : "perch");
}
