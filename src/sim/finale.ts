/** The end: she hangs from you, and you let go or you do not. */
import { approach, clamp, damp } from "../shared/math.ts";
import { sweepShaft } from "./hazards/clearing.ts";
import { setLarvaState } from "./larva/state.ts";
import type { Sim } from "./sim.ts";
import { FINALE } from "./tuning.ts";
import type { Dir } from "./types.ts";
import { setWeaverMode } from "./weaver/state.ts";

const { PERCH } = FINALE;

export interface FinaleState {
  /** Line between the two of you. */
  lineLength: number;
  /** You have hold of her, and for how long this time. */
  holding: boolean;
  heldTime: number;
  /** You took hold and lost it again at once. That is not an answer. */
  fumbled: boolean;
}

export const createFinale = (): FinaleState => ({ lineLength: FINALE.LINE_LENGTH, holding: false, heldTime: 0, fumbled: false });

export function beginFinale(sim: Sim): void {
  const { larva, weaver, finale } = sim;
  sim.act = "finale";
  sim.phase = "rest";
  sweepShaft(sim);
  sim.slow = 0.28;
  sim.slowTime = 1.5;
  larva.tension = 0;
  setLarvaState(larva, "anchor");
  // If she fell from the bottom of a drop, you haul her up to hanging length.
  finale.lineLength = Math.max(FINALE.LINE_LENGTH, Math.hypot(weaver.x - PERCH.x, weaver.y - PERCH.y));
  setWeaverMode(sim, "slip");
  sim.emit({ type: "slipping" });
}

export function stepFinale(sim: Sim, dir: Dir, dt: number): void {
  const { larva, weaver } = sim;
  larva.stateTime += dt;
  weaver.modeTime += dt;
  weaver.flinch = Math.max(0, weaver.flinch - dt * 3);
  if (larva.state === "anchor") {
    const k = damp(5.5, dt);
    larva.x += (PERCH.x - larva.x) * k;
    larva.y += (PERCH.y - larva.y) * k;
    larva.vx = larva.vy = 0;
  }
  switch (weaver.mode) {
    case "slip":
    case "hang":
      swing(sim, dt);
      choose(sim, dir, dt);
      break;
    case "fall":
      fall(sim, dt);
      break;
    case "kept":
      haulHerUp(sim, dt);
      break;
    default:
  }
}

/** Now the line holds her: a pendulum from your perch. */
function swing(sim: Sim, dt: number): void {
  const { larva: l, weaver: w, finale } = sim;
  w.vy += -30 * dt;
  w.x += w.vx * dt;
  w.y += w.vy * dt;
  const dx = w.x - l.x;
  const dy = w.y - l.y;
  const d = Math.hypot(dx, dy) || 1;
  finale.lineLength = approach(finale.lineLength, FINALE.LINE_LENGTH, 7 * dt);
  if (d > finale.lineLength) {
    const nx = dx / d;
    const ny = dy / d;
    w.x = l.x + nx * finale.lineLength;
    w.y = l.y + ny * finale.lineLength;
    const outward = w.vx * nx + w.vy * ny;
    if (w.mode === "slip" && (outward > 6 || w.modeTime > 1.6)) {
      sim.emit({ type: "hanging" });
      setWeaverMode(sim, "hang");
    }
    if (outward > 0) {
      w.vx -= nx * outward * 1.12;
      w.vy -= ny * outward * 1.12;
    }
  }
  w.vx *= Math.exp(-0.35 * dt);
  w.tilt += (clamp(-dx * 0.07, -0.5, 0.5) - w.tilt) * damp(4, dt);
  l.tension = w.mode === "hang" ? approach(l.tension, 1, 3 * dt) : 0;
}

function choose(sim: Sim, dir: Dir, dt: number): void {
  const { weaver, finale } = sim;
  if (weaver.mode !== "hang" || weaver.modeTime <= 1.5) return;
  if (dir !== 0) {
    finale.holding = true;
    finale.heldTime += dt;
    if (finale.heldTime <= FINALE.KEEP_TIME) return;
    sim.kept = true;
    setWeaverMode(sim, "kept");
    sim.emit({ type: "kept" });
  } else if (finale.holding && finale.heldTime < FINALE.MEANT_TIME) {
    finale.holding = false;
    finale.heldTime = 0;
    finale.fumbled = true;
  } else if (finale.holding) {
    setWeaverMode(sim, "fall");
    setLarvaState(sim.larva, "free");
    sim.emit({ type: "letgo" });
  }
}

function fall(sim: Sim, dt: number): void {
  const { larva, weaver: w } = sim;
  larva.tension = 0;
  w.vy += -24 * dt;
  w.y += w.vy * dt;
  w.x += w.vx * dt * 0.3;
  if (w.modeTime > 2.4) win(sim);
}

/** Hand over hand, back up to you. */
function haulHerUp(sim: Sim, dt: number): void {
  const { larva: l, weaver: w } = sim;
  const k = damp(0.9, dt);
  w.vx = w.vy = 0;
  w.x += (l.x - w.x) * k;
  w.y += (l.y - 5.4 - w.y) * k;
  w.tilt += -w.tilt * k;
  l.tension = 1;
  if (w.modeTime > 4) win(sim);
}

function win(sim: Sim): void {
  if (sim.act !== "finale") return;
  sim.act = "won";
  sim.emit({ type: "won", kept: sim.kept });
}
