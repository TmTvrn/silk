/** What a blow does to her: a crack, a change of mind, or a leg. */
import { beginCut } from "../cutting.ts";
import { beginFinale } from "../finale.ts";
import { FLOORS } from "../floors.ts";
import { sweepShaft } from "../hazards/clearing.ts";
import { mendStrand } from "../larva/harm.ts";
import { runToNextLanding } from "../shaft.ts";
import type { Sim } from "../sim.ts";
import { DROP, STAGGER_TIME } from "../tuning.ts";
import { goProwl, setWeaverMode } from "./state.ts";

export function damageLeg(sim: Sim, amount: number, counter: boolean): void {
  const { weaver: w, mind } = sim;
  if (sim.act === "sleep") {
    sim.act = "fight";
    sim.emit({ type: "wake" });
    setWeaverMode(sim, "wake", 1.9);
    return;
  }
  const index = sim.targetLeg;
  const hp = Math.max(0, (w.legHp[index] as number) - amount);
  w.legHp[index] = hp;
  if (hp <= 0) {
    loseLeg(sim, index);
    return;
  }
  sim.emit({ type: "crack", index, hp });
  if (!mind.enraged && hp <= sim.plan.legHp / 2) {
    mind.enraged = true;
    mind.queue = [...sim.plan.angryMoves];
    sim.emit({ type: "half", index });
    // The thread in that knee has to go somewhere.
    if (!sim.plan.last) mendStrand(sim);
  }
  if (w.mode !== "bitten") flinchFrom(sim, counter);
}

function loseLeg(sim: Sim, index: number): void {
  sim.emit({ type: "leg", index, left: sim.legsLeft });
  sim.slow = 0.25;
  sim.slowTime = 0.45;
  if (sim.floor === FLOORS.length - 1) {
    beginFinale(sim);
    return;
  }
  if (sim.plan.falls) {
    sweepShaft(sim);
    beginCut(sim);
    return;
  }
  sim.floor++;
  sweepShaft(sim);
  runToNextLanding(sim);
}

function flinchFrom(sim: Sim, counter: boolean): void {
  const { weaver: w } = sim;
  if (sim.plan.last) return;
  sim.mind.chain = 0;
  if (counter) setWeaverMode(sim, "stagger", STAGGER_TIME);
  else if (w.mode === "dropped") setWeaverMode(sim, "climbBack", DROP.RETURN_TIME);
  else if (w.mode === "stagger") goProwl(sim, 0.7);
  // A plain hit buys a breath, not a reset: she cannot be juggled.
  else if (w.mode === "prowl") w.modeLength = Math.max(w.modeLength, w.modeTime + 0.55);
  else if (w.mode === "dropWindup" || w.mode === "yankWindup" || w.mode === "slackWindup") goProwl(sim, 0.6);
}
