/** Holding on: the line fills as she climbs away from you, and letting go spends it. */
import { clamp01, damp } from "../../shared/math.ts";
import { throwBellhop } from "../guests/bellhop.ts";
import { heldGuest } from "../guests/common.ts";
import { goWithGuest, lettingGo, tuneLine } from "../guests/guests.ts";
import { burstLantern } from "../hazards/lanterns.ts";
import type { Sim } from "../sim.ts";
import { FLING, LANTERN, LARVA, LINE, SLIME } from "../tuning.ts";
import type { Dir, Lantern, Larva } from "../types.ts";
import { wouldCatch } from "../weaver/guard.ts";
import { soarSpeed } from "./charge.ts";
import { announce, fillLine, givingWay, stretchOf, wear } from "./line.ts";
import { snap } from "./rescue.ts";
import { setLarvaState } from "./state.ts";
import { lanternPace, windUpWall } from "./wind.ts";

export function stepCling(sim: Sim, dir: Dir, dt: number): void {
  const { larva: l, control } = sim;
  const guest = heldGuest(sim);
  if (guest) {
    if (!goWithGuest(sim, guest, dt)) {
      setLarvaState(l, "air");
      return;
    }
  } else if (l.lanternId) {
    const lantern = heldLantern(sim);
    if (!lantern) {
      setLarvaState(l, "air");
      return;
    }
    goWith(sim, lantern, dt);
  } else followWall(sim, dt);

  const glued = l.slime > 0;
  fillLine(sim, glued, dt);
  const worn = wear(sim, glued, dt);
  if (!tuneLine(sim, dt)) return;
  announce(sim);
  // A release already inside the leap grace period still counts.
  if (worn && dir === l.side) {
    leaveLantern(sim, false);
    snap(sim);
    return;
  }

  // You cannot let go of what will not let go of you, nor while the line is the thing you are holding.
  if (dir === l.side || glued || (sim.reeling && dir === 0)) {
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

/** It cannot carry you: the two of you fall away from her together, or are rolled up to her together. */
function goWith(sim: Sim, lantern: Lantern, dt: number): void {
  const { larva: l } = sim;
  const want = sim.reeling ? lanternPace(lantern.y) : -LANTERN.SINK_SPEED * (givingWay(l) / LINE.PULL);
  lantern.vy += (want - lantern.vy) * damp(sim.reeling ? 14 : 6, dt);
  lantern.y += sinking(l, lantern.y, lantern.vy * dt);
  const k = damp(30, dt);
  l.x += (lantern.x - l.side * (LANTERN.RADIUS + 0.26) - l.x) * k;
  l.y += (lantern.y - l.y) * k;
  l.vy = lantern.vy;
}

/** Near the bottom the silk goes on stretching, but you stay where you can be seen. Returns how far you do go. */
function sinking(l: Larva, y: number, by: number): number {
  if (by >= 0) return by;
  const room = clamp01((y - LINE.DEEPEST) / 1.5);
  l.sunk -= by * (1 - room);
  return by * room;
}

/** Drawn up it by your own line, or taken down it until the silk will give no more. */
function followWall(sim: Sim, dt: number): void {
  const { larva: l, mouth } = sim;
  if (sim.reeling) windUpWall(sim, dt);
  else {
    // Only a glued grip, and one on a sleeper, can last for ever: those pull out the most.
    const most = l.slime > 0 || sim.act === "sleep" ? SLIME.MAX_OVERFILL : 0.1;
    const beyond = l.gripLength + stretchOf(sim) * (1 + most) - Math.hypot(mouth.x - l.x, mouth.y - l.y) - l.sunk;
    l.vy = -givingWay(l) * Math.exp(Math.min(0, beyond * 3));
  }
  l.y += sinking(l, l.y, l.vy * dt);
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
  lettingGo(sim, 0, true);
  leaveLantern(sim, false);
  l.vx = -l.side * LARVA.LEAP_VX;
  l.vy = LARVA.LEAP_VY;
  l.slack = LINE.PAYOUT;
  l.power = 0;
  sim.emit({ type: "leap", x: l.x, y: l.y, side: l.side });
  setLarvaState(l, "air");
}

/** Along the line toward her: into her in a duel, or up the shaft when she is out of reach. There is always something in it. */
function launch(sim: Sim): void {
  const { larva: l, weaver: w } = sim;
  const power = Math.max(FLING.MIN_POWER, l.tension + l.overfill);
  const held = heldGuest(sim);
  leaveLantern(sim, power >= LINE.TAUT);
  if (w.mode === "shift" || w.mode === "enter" || (sim.phase === "rest" && sim.act === "fight")) {
    hop(l, power);
    return;
  }
  const soaring = sim.phase === "climb" && sim.act === "fight";
  const to = (power < LINE.TAUT && lanternNear(sim)) || w;
  const dx = to.x - l.x;
  const dy = to.y - l.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = soaring ? soarSpeed(power) : FLING.SPEED + FLING.SPEED_PER_TENSION * power;
  l.vx = (dx / d) * speed;
  l.vy = (dy / d) * speed;
  l.power = power;
  l.slack = 0;
  if (soaring) lettingGo(sim, power, false, held);
  else {
    throwBellhop(sim, power, false);
    sim.stats.flings++;
    sim.guard.had = wouldCatch(sim, l.side, power);
  }
  sim.emit({ type: soaring ? "soar" : "fling", x: l.x, y: l.y, power, side: l.side });
  setLarvaState(l, soaring ? "soar" : "fling");
}

/** Nowhere to be thrown to yet: up off the wall, and back down on to the line. */
function hop(l: Larva, power: number): void {
  l.vx = -l.side * 8;
  l.vy = 9 + 9 * power;
  l.power = 0;
  setLarvaState(l, "air");
}

/** A loose throw cannot hurt her, so if there is a lantern almost in its way that is what it is for. */
export function lanternNear({ larva: l, lanterns, weaver: w }: Sim): Lantern | undefined {
  const wx = w.x - l.x;
  const wy = w.y - l.y;
  const far = Math.hypot(wx, wy) || 1;
  return lanterns.find((n) => {
    const dx = n.x - l.x;
    const dy = n.y - l.y;
    const d = Math.hypot(dx, dy) || 1;
    return n.shyTime <= 0 && !(n.armour !== 0 && (-dx / d) * n.armour > LANTERN.ARMOUR_ARC)
      && d < Math.min(far, FLING.LANTERN_REACH) && (dx * wx + dy * wy) / (d * far) > FLING.LANTERN_CONE;
  });
}
