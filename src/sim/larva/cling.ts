/** Holding on: the line fills as she climbs away from you, and letting go spends it. */
import { clamp, damp } from "../../shared/math.ts";
import { burstLantern } from "../hazards/lanterns.ts";
import type { Sim } from "../sim.ts";
import { ARENA, FLING, LANTERN, LARVA, LINE, SLIME, SOAR } from "../tuning.ts";
import type { Dir, Lantern } from "../types.ts";
import { snap } from "./rescue.ts";
import { setLarvaState } from "./state.ts";

export function stepCling(sim: Sim, dir: Dir, dt: number): void {
  const { larva: l, control } = sim;
  if (l.lanternId) {
    const lantern = heldLantern(sim);
    if (!lantern) {
      setLarvaState(l, "air");
      return;
    }
    sinkWith(sim, lantern, dt);
  } else crawlWall(sim, dt);

  const glued = l.slime > 0;
  fillLine(sim, glued, dt);
  if (strainGrip(sim, glued, dt, dir)) return;

  // You cannot let go of what will not let go of you.
  if (dir === l.side || glued) {
    control.releaseTime = 0;
    return;
  }
  if (dir === -l.side) {
    if (control.leapGrace <= 0) leap(sim);
    return;
  }
  control.releaseTime += dt;
  if (control.releaseTime >= LARVA.LEAP_GRACE) launch(sim);
}

const heldLantern = (sim: Sim): Lantern | undefined => sim.lanterns.find((n) => n.id === sim.larva.lanternId);

/** It cannot carry you: the two of you fall away from her together. */
function sinkWith(sim: Sim, lantern: Lantern, dt: number): void {
  const { larva: l } = sim;
  lantern.vy += (-(sim.exposed ? 1.5 : LANTERN.SINK_SPEED) - lantern.vy) * damp(5, dt);
  lantern.y += lantern.vy * dt;
  if (lantern.y < ARENA.FLOOR) {
    l.sunk += ARENA.FLOOR - lantern.y;
    lantern.y = ARENA.FLOOR;
  }
  const k = damp(30, dt);
  l.x += (lantern.x - l.side * (LANTERN.RADIUS + 0.26) - l.x) * k;
  l.y += (lantern.y - l.y) * k;
  l.vy = lantern.vy;
}

/** Each step pulls out silk even when she stops climbing. */
function crawlWall(sim: Sim, dt: number): void {
  const { larva: l } = sim;
  l.vy = sim.act === "sleep" ? -5.2 : -sim.scrollV - LARVA.CRAWL;
  // Only these grips can last forever. Let the silk resist once fully stretched.
  if (l.slime > 0 || sim.act === "sleep") {
    const beyond = l.gripLength + LINE.STRETCH * (1 + SLIME.MAX_OVERFILL) - (sim.mouth.y - l.y);
    l.vy *= Math.exp(Math.min(0, beyond));
  }
  l.y += l.vy * dt;
}

function fillLine(sim: Sim, glued: boolean, dt: number): void {
  const { larva: l, control, mouth } = sim;
  const length = Math.hypot(mouth.x - l.x, mouth.y - l.y) + l.sunk;
  l.gripLength = Math.min(l.gripLength, length);
  if (!sim.exposed) l.forced = Math.max(0, l.forced - dt * 1.6);
  const pull = (length - l.gripLength) / LINE.STRETCH;
  l.tension += (clamp(Math.max(l.forced, pull), 0, 1) - l.tension) * damp(14, dt);
  if (glued) l.overfill = Math.max(l.overfill, clamp(pull - 1, 0, SLIME.MAX_OVERFILL));

  const taut = l.tension >= LINE.TAUT;
  const full = l.tension >= LINE.FULL;
  if (taut && !control.wasTaut) sim.emit({ type: "taut" });
  if (full && !control.wasFull) sim.emit({ type: "full" });
  control.wasTaut = taut;
  control.wasFull = full;
}

/** You can only hold a full line for so long. Returns true if it has just been too long. */
function strainGrip(sim: Sim, glued: boolean, dt: number, dir: Dir): boolean {
  const { larva: l } = sim;
  // While she is hauling on the line you cannot lose your grip.
  const clear = l.instar >= 3;
  const active = sim.act === "fight" && sim.phase !== "rest" && sim.weaver.mode !== "enter";
  const wearing = active && l.tension > 0.965 && sim.weaver.mode !== "yankWindup" && !glued;
  // Measure wear in ordinary grip seconds so the warning and the bots share one clock.
  if (wearing) l.strainTime += dt * (clear ? LINE.GRIP_TIME / LINE.CLEAR_TIME : 1);
  else l.strainTime = Math.max(0, l.strainTime - dt * 1.5);
  if (!glued) {
    const bonus = (clear ? SLIME.MAX_OVERFILL : LINE.EXTRA_POWER) * Math.min(1, l.strainTime / LINE.GRIP_TIME);
    // Keep the extra stretch earned by tearing free of slime through the release.
    l.overfill = Math.max(bonus, l.overfill - dt * 0.35);
  }
  // A release already inside the leap grace period still counts.
  if (!wearing || l.strainTime + 1e-9 < LINE.GRIP_TIME || dir !== l.side) return false;
  leaveLantern(sim, false);
  snap(sim);
  return true;
}

/** Leaves the lantern being held, if there is one: gently, or hard enough to burst it. */
export function leaveLantern(sim: Sim, hard: boolean): void {
  const lantern = heldLantern(sim);
  sim.larva.lanternId = 0;
  if (!lantern) return;
  if (hard) burstLantern(sim, lantern, true);
  else {
    lantern.shyTime = LANTERN.SHY_TIME;
    lantern.vy = -3;
  }
}

/** Away from the wall, across the shaft, keeping nothing. */
export function leap(sim: Sim): void {
  const { larva: l } = sim;
  leaveLantern(sim, false);
  l.vx = -l.side * LARVA.LEAP_VX;
  l.vy = LARVA.LEAP_VY;
  l.slack = LINE.PAYOUT;
  l.power = 0;
  sim.emit({ type: "leap", x: l.x, y: l.y, side: l.side });
  setLarvaState(l, "air");
}

/** Along the line toward her: into her in a duel, or up the shaft when she is out of reach. */
function launch(sim: Sim): void {
  const { larva: l, weaver: w } = sim;
  const power = l.tension + l.overfill;
  leaveLantern(sim, power >= LINE.TAUT);
  const nowhereToGo = w.mode === "shift" || w.mode === "enter" || (sim.phase === "rest" && sim.act === "fight");
  if (power < FLING.MIN_POWER || nowhereToGo) {
    l.vx = -l.side * 9;
    l.vy = 6;
    l.power = 0;
    setLarvaState(l, "air");
    return;
  }
  const soaring = sim.phase === "climb" && sim.act === "fight";
  const dx = w.x - l.x;
  const dy = w.y - l.y;
  const d = Math.hypot(dx, dy) || 1;
  const { SPEED, SPEED_PER_TENSION } = soaring ? SOAR : FLING;
  const speed = SPEED + SPEED_PER_TENSION * power;
  l.vx = (dx / d) * speed;
  l.vy = (dy / d) * speed;
  l.power = power;
  l.slack = 0;
  if (!soaring) sim.stats.flings++;
  sim.emit({ type: soaring ? "soar" : "fling", x: l.x, y: l.y, power, side: l.side });
  setLarvaState(l, soaring ? "soar" : "fling");
}
