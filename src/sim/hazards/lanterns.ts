/** Winged grubs with something warm in them. A hold in mid-air that sinks, and mends you if you kick off it hard. */
import { remove } from "../../shared/lists.ts";
import { clamp, damp } from "../../shared/math.ts";
import { hurt, mendStrand, shieldedBySlime } from "../larva/harm.ts";
import { knockAway, takeHold } from "../larva/state.ts";
import type { Sim } from "../sim.ts";
import { ARENA, DROP, LANTERN, LARVA } from "../tuning.ts";
import type { Lantern } from "../types.ts";

export function stepLanterns(sim: Sim, dt: number): void {
  if (sim.lanterns.length === 0) return;
  for (const b of [...sim.lanterns]) stepLantern(sim, b, dt);
}

/** `fed` when it was you, and what was in it is yours. */
export function burstLantern(sim: Sim, b: Lantern, fed: boolean): void {
  remove(sim.lanterns, b);
  sim.emit({ type: "burst", x: b.x, y: b.y, fed });
  if (!fed) return;
  sim.stats.bursts++;
  mendStrand(sim);
}

function stepLantern(sim: Sim, b: Lantern, dt: number): void {
  b.age += dt;
  b.shyTime = Math.max(0, b.shyTime - dt);
  if (b.roosting) {
    // Fixed to the shaft until it has come down to where it flies.
    b.age = 0;
    b.vy = -sim.scrollV;
    b.y += b.vy * dt;
    if (b.y < b.hover + 3) b.roosting = false;
    else {
      touch(sim, b);
      return;
    }
  }
  if (sim.larva.lanternId !== b.id) {
    hover(b, dt);
    if (b.y < ARENA.CULL_Y) {
      remove(sim.lanterns, b);
      return;
    }
    touch(sim, b);
  }
  meetDrop(sim, b, dt);
}

function hover(b: Lantern, dt: number): void {
  const leaving = b.age > LANTERN.LIFETIME;
  const want = leaving ? -9 : clamp((b.hover + Math.sin(b.age * 1.5 + b.sway) * 0.7 - b.y) * 2.2, -5, LANTERN.RISE_SPEED);
  b.vy += (want - b.vy) * damp(4, dt);
  b.y += b.vy * dt;
  b.x += Math.cos(b.age * 0.8 + b.sway) * 0.55 * dt;
}

/** She crushes what is right beneath her as she drops, and blows the rest aside. */
function meetDrop(sim: Sim, b: Lantern, dt: number): void {
  const { weaver: w } = sim;
  if (w.mode !== "drop" || b.y >= w.y + DROP.OVER || b.y <= w.y - DROP.REACH) return;
  const dx = b.x - w.x;
  if (Math.abs(dx) < LANTERN.CRUSH_REACH) burstLantern(sim, b, false);
  else if (Math.abs(dx) < DROP.HALF_WIDTH + 1 && sim.larva.lanternId !== b.id) {
    b.x = clamp(b.x + Math.sign(dx) * 16 * dt, -LANTERN.X_LIMIT - 2, LANTERN.X_LIMIT + 2);
  }
}

function touch(sim: Sim, b: Lantern): void {
  const { larva: l } = sim;
  if (l.state !== "air" && l.state !== "tumble") return;
  const dx = b.x - l.x;
  const dy = b.y - l.y;
  const d = Math.hypot(dx, dy) || 1;
  if (d > LANTERN.RADIUS + LANTERN.LATCH_REACH) return;
  // Its armour covers the half of it that faces that way.
  if (b.armour !== 0 && (-dx / d) * b.armour > LANTERN.ARMOUR_ARC) {
    if (d <= LANTERN.RADIUS + 0.4 && l.invulnerable <= 0) touchArmour(sim, b);
    return;
  }
  const dir = sim.control.lastDir;
  const canHold = l.state === "air" && l.slime === 0 && b.shyTime <= 0;
  if (canHold && dir !== 0 && b.armour !== -dir && dx * dir > -0.45 * d) {
    takeHold(sim, dir, b.id);
    b.vy = Math.min(b.vy, l.vy * 0.4);
    sim.emit({ type: "latch", x: b.x, y: b.y, side: dir });
    return;
  }
  if (d < LANTERN.RADIUS + LARVA.RADIUS) {
    const push = LANTERN.RADIUS + LARVA.RADIUS - d;
    l.x -= (dx / d) * push;
    l.y -= (dy / d) * push;
  }
}

function touchArmour(sim: Sim, b: Lantern): void {
  if (shieldedBySlime(sim)) {
    burstLantern(sim, b, false);
    knockAway(sim.larva, b.armour);
  } else if (hurt(sim, "spines")) knockAway(sim.larva, b.armour);
}
