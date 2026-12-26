/** The lift: it starts up after you on two of the climbs, and it does not get tired. */
import { retain } from "../../shared/lists.ts";
import { approach, clamp01 } from "../../shared/math.ts";
import { struckBy } from "../larva/harm.ts";
import { setLarvaState } from "../larva/state.ts";
import type { Sim } from "../sim.ts";
import { LARVA, LIFT, LINE } from "../tuning.ts";
import type { Lift } from "../types.ts";

export function stepLift(sim: Sim, dt: number): void {
  // This one is on her back.
  if (sim.plan.last === "truce" && sim.phase === "duel") return;
  const climbed = -sim.landing;
  if (sim.phase === "climb" && sim.way.liftSpeed > 0 && !sim.lift && climbed > 6 && climbed < sim.climbHeight * 0.8) {
    sim.lift = { y: LIFT.START_Y, speed: 0, stallTime: 0, age: 0 };
    sim.emit({ type: "lift", on: true });
  }
  const { lift } = sim;
  if (!lift || !rise(sim, lift, dt)) return;
  crushEverythingBelow(sim, lift.y);
  meetLarva(sim, lift);
}

/** Returns false once it has given up and gone. */
function rise(sim: Sim, lift: Lift, dt: number): boolean {
  lift.age += dt;
  lift.stallTime = Math.max(0, lift.stallTime - dt);
  // It gives up a little before the top.
  const going = sim.phase === "climb" && -sim.landing < sim.climbHeight - 14 && sim.larva.state !== "dead";
  const stalled = lift.stallTime > 0;
  lift.speed = approach(lift.speed, going && !stalled ? sim.way.liftSpeed : 0, LIFT.ACCELERATION * dt * (stalled ? 6 : 1));
  lift.y += (lift.speed - sim.scrollV) * dt;
  if (going) lift.y = Math.max(lift.y, lift.age > 3 ? LIFT.FURTHEST_Y : LIFT.START_Y);
  else if (lift.y < LIFT.START_Y) {
    sim.lift = null;
    sim.emit({ type: "lift", on: false });
    return false;
  }
  return true;
}

/** Whatever it meets on the way, it goes through. */
function crushEverythingBelow(sim: Sim, y: number): void {
  const above = (n: { y: number }): boolean => n.y >= y;
  retain(sim.barriers, (n) => {
    if (above(n)) return true;
    sim.emit({ type: "crush", x: Math.max(-8, Math.min(8, (n.x0 + n.x1) / 2)), y });
    return false;
  });
  retain(sim.thorns, above);
  retain(sim.patches, above);
  retain(sim.cocoons, above);
  retain(sim.guests, (n) => above(n) || n.id === sim.larva.lanternId);
  retain(sim.brood, above);
  retain(sim.lanterns, (n) => above(n) || n.id === sim.larva.lanternId);
}

function meetLarva(sim: Sim, lift: Lift): void {
  const { larva: l } = sim;
  if (l.state === "dead" || (l.state === "soar" && l.power >= LINE.TAUT) || lift.y < l.y - LARVA.RADIUS - LIFT.REACH) return;
  if (struckBy(sim, "lift")) {
    l.vy = 17;
    l.vx = -Math.sign(l.x || 1) * 5;
    l.slack = LINE.PAYOUT * 0.5;
    lift.stallTime = LIFT.STALL_TIME;
    lift.speed = -4;
    if (sim.larva.state !== "dead") setLarvaState(l, "air");
  }
  // Never through you, even while you are shaking it off.
  lift.y = Math.min(lift.y, l.y - LARVA.RADIUS - LIFT.REACH);
}

/** How close it is under you, 0 to 1. */
export const liftNearness = (sim: Sim): number =>
  sim.lift ? clamp01(1 - (sim.larva.y - sim.lift.y - 2) / 15) : 0;
