/** The shaft going by: how fast she climbs it, and the order of a floor (landing, climb, duel, and the run to the next). */
import { approach, clamp } from "../shared/math.ts";
import { instarAt } from "./floors.ts";
import { growTo } from "./larva/state.ts";
import type { Sim } from "./sim.ts";
import { layRows } from "./spawner.ts";
import { SHAFT, WEAVER } from "./tuning.ts";
import type { WeaverMode } from "./types.ts";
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
}

export const createShaft = (): ShaftState => ({ pace: 0, momentum: 0, lead: 0, nextRow: 0, duelScroll: 0, restTime: 0 });

/** Modes in which she has better things to do than climb. */
const HALTED: ReadonlySet<WeaverMode> = new Set(["dropped", "drop", "stagger", "bitten"]);

export function stepShaft(sim: Sim, dt: number): void {
  const { shaft, larva, weaver } = sim;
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
  layRows(sim, plan.climbMap, SHAFT.FIRST_ROW + sim.landing, false);
  if (sim.phase === "rest" && weaver.mode !== "shift") waitOnLanding(sim, dt);
  else if (sim.phase === "climb" && -sim.landing >= sim.climbHeight && larva.state !== "soar") beginPhase(sim, "duel");
}

/** How fast she wants to be going. */
function climbSpeed(sim: Sim): number {
  const { larva, weaver, plan } = sim;
  if (sim.act !== "fight" || larva.state === "dead") return 0;
  // Holding the wall drags on her: you can feel that you weigh something.
  const drag = larva.state === "cling" ? 1 - 0.22 * larva.tension : 1;
  if (weaver.mode === "shift") return clamp(sim.landing * 3.2, 0, SHAFT.RUN_SPEED);
  if (sim.phase === "climb") return plan.haulSpeed * drag;
  if (sim.phase === "duel" && !HALTED.has(weaver.mode)) return plan.climbSpeed * drag;
  return 0;
}

/** How much more line she has to have out than when she is at home. */
const heightAbove = ({ phase, weaver }: Sim): number =>
  phase === "duel" && weaver.mode !== "enter" ? 0 : Math.max(0, weaver.y - WEAVER.HOME_Y - 0.5);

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
  sim.emit({ type: "climb", floor: sim.floor });
}

/** Skips to a phase of this floor. */
export function beginPhase(sim: Sim, phase: "climb" | "duel"): void {
  sim.act = "fight";
  sim.barriers = [];
  sim.cocoons = [];
  sim.shaft.nextRow = 0;
  if (phase === "climb") beginClimb(sim);
  else beginDuel(sim);
}

function beginClimb(sim: Sim): void {
  sim.lift = null;
  sim.landing = 0;
  sim.weaver.y = WEAVER.AWAY_Y;
  setOff(sim);
}

function beginDuel(sim: Sim): void {
  const { weaver, mind } = sim;
  sim.phase = "duel";
  sim.landing = Math.min(sim.landing, -sim.climbHeight);
  sim.shaft.duelScroll = sim.scroll;
  mind.chain = 0;
  mind.enraged = false;
  mind.queue = [...sim.plan.openingMoves];
  sim.bolts = [];
  weaver.y = Math.min(weaver.y, WEAVER.HOME_Y + 14);
  setWeaverMode(sim, "enter", SHAFT.ENTER_TIME);
  sim.emit({ type: "duel", floor: sim.floor });
}

/** The run up to the next landing. Its climb is already there above it when you arrive. */
export function runToNextLanding(sim: Sim): void {
  sim.phase = "rest";
  sim.landing = SHAFT.RUN_HEIGHT;
  sim.shaft.nextRow = 0;
  setWeaverMode(sim, "shift");
}

/** The end of that run. */
export function arriveAtLanding(sim: Sim): void {
  const { larva } = sim;
  settle(sim);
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
  setWeaverMode(sim, "perch");
}
