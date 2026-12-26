/** The Bellhop. A tight line rings, and he always comes. You have three dings to throw him at something. */
import { clamp } from "../../shared/math.ts";
import { hurt } from "../larva/harm.ts";
import { soarSpeed } from "../larva/charge.ts";
import { setLarvaState } from "../larva/state.ts";
import type { Sim } from "../sim.ts";
import { GUESTS, LINE, SOAR } from "../tuning.ts";
import type { Barrier, Bellhop, Guest } from "../types.ts";
import { swallows } from "../weaver/moves.ts";
import { near, tell } from "./common.ts";

const { BLAST, FUSE, HEARS, SPEED } = GUESTS.BELLHOP;
/** How fast you go when a kettle goes up under you. */
const LIDS = 62;
/** What goes with the bang if it is close, what goes if it is level with it, and what he bursts against on his way. */
const PEOPLE: ReadonlySet<Guest["kind"]> = new Set(["sleeper", "shears", "grabber", "lodger", "silverfish"]);
const FITTINGS: ReadonlySet<Guest["kind"]> = new Set(["gate", "sheet", "cloth", "cradles", "longGuest", "chandelier", "kettle"]);
const SOLID: ReadonlySet<Guest["kind"]> = new Set(["gate", "sheet", "cloth", "cradles", "chandelier", "maitre", "snail", "kettle"]);

/** Somebody else is ringing, and louder than you: a kettle, on the whistle. */
const louder = (sim: Sim, g: Bellhop): Guest | undefined => sim.guests.find((n) => n.kind === "kettle" && n.mood !== "cold" && !n.gone && near(sim, n, 18) && Math.abs(n.y - g.y) < 18);

export function stepBellhop(sim: Sim, g: Bellhop, dt: number): void {
  const { larva: l } = sim;
  // He has never been able to hear two people at once. He goes to whichever is the more upset.
  const kettle = g.mood === "waits" || g.mood === "thrown" ? undefined : louder(sim, g);
  if (kettle) {
    const d = Math.hypot(kettle.x - g.x, kettle.y - g.y) || 1;
    if (g.mood !== "comes") tell(sim, g, "stirs");
    g.mood = "comes";
    g.x += ((kettle.x - g.x) / d) * Math.min(SPEED * dt, d);
    g.y += ((kettle.y - g.y) / d) * Math.min(SPEED * dt, d);
    if (d < 1.4) goOff(sim, g);
    return;
  }
  switch (g.mood) {
    case "waits":
      if (l.state !== "cling" || l.tension < LINE.TAUT || Math.abs(g.y - l.y) >= HEARS) return;
      if (sim.guests.some((n) => n.kind === "bellhop" && n.mood !== "waits")) return;
      // About to go limp, it is no line to be ringing on: he would be left on your hands with nothing to throw him by.
      if (sim.weaver.mode === "slackWindup") return;
      g.mood = "comes";
      tell(sim, g, "stirs");
      return;
    case "comes": {
      const d = Math.hypot(l.x - g.x, l.y - g.y) || 1;
      g.x += ((l.x - g.x) / d) * SPEED * dt;
      g.y += ((l.y - g.y) / d) * SPEED * dt;
      if (d < 1.6 && l.state === "cling") {
        g.mood = "rings";
        g.clock = 0;
        tell(sim, g, "warns");
      }
      return;
    }
    case "thrown": {
      g.clock += dt;
      if (sim.phase === "duel") {
        // At her: he is the first thing she sees when she opens her mouth.
        const { mouth } = sim;
        const d = Math.hypot(mouth.x - g.x, mouth.y - g.y) || 1;
        g.x += ((mouth.x - g.x) / d) * g.speed * dt;
        g.y += ((mouth.y - g.y) / d) * g.speed * dt;
      } else {
        g.speed = Math.max(20, g.speed - SOAR.GRAVITY * dt);
        g.y += g.speed * dt;
        g.x = clamp(l.x, -8, 8);
      }
      const hit = sim.barriers.some((b) => Math.abs(b.y - g.y) < 1.6 && g.x > b.x0 - 1 && g.x < b.x1 + 1) ||
        sim.guests.some((n) => Math.abs(n.y - g.y) < 1.8 && (SOLID.has(n.kind) || (n.kind === "longGuest" && n.awake)));
      if (swallows(sim, g.x, g.y)) {
        g.gone = true;
        return;
      }
      if (hit || g.clock > 0.5) goOff(sim, g);
      return;
    }
    default: {
      const was = Math.floor((g.clock / FUSE) * 3);
      g.clock += dt;
      if (g.mood === "rings") {
        g.x = l.x - l.side * 1.1;
        g.y = l.y + 0.6;
      }
      if (g.clock >= FUSE) {
        const close = near(sim, g, BLAST) && l.state !== "soar";
        goOff(sim, g);
        if (close && hurt(sim, "bellhop")) {
          l.vy = -14;
          if (l.hp > 0) setLarvaState(l, "air");
        }
      } else if (Math.floor((g.clock / FUSE) * 3) > was) tell(sim, g, "warns");
    }
  }
}

/** You let go. He goes ahead of you if there was anything in it, and stays behind on the wall if not. */
export function throwBellhop(sim: Sim, power: number, leapt: boolean): void {
  const { larva: l } = sim;
  for (const g of sim.guests) {
    if (g.kind !== "bellhop" || g.mood !== "rings") continue;
    if (power < LINE.TAUT || leapt) {
      g.mood = "left";
      continue;
    }
    g.mood = "thrown";
    g.clock = 0;
    g.x = l.x;
    g.y = l.y + 2.2;
    g.speed = soarSpeed(power) * 1.12;
  }
}

function goOff(sim: Sim, g: Bellhop): void {
  g.gone = true;
  tell(sim, g, "acts");
  const { larva: l } = sim;
  const { x, y } = g;
  const inside = (n: { x: number; y: number }): boolean => Math.hypot(n.x - x, n.y - y) < BLAST;
  sim.brood = sim.brood.filter((n) => !inside(n));
  sim.thorns = sim.thorns.filter((n) => !inside({ x: n.side * 9, y: n.y }));
  sim.shaft.loaded = sim.shaft.loaded.filter((n) => Math.abs(n.y - y) > BLAST);
  for (const n of sim.guests) {
    if (n === g) continue;
    const level = Math.abs(n.y - y) <= BLAST;
    if ((PEOPLE.has(n.kind) && inside(n)) || (FITTINGS.has(n.kind) && level)) {
      n.gone = true;
      tell(sim, n, "foiled", "bellhop");
    }
    if (n.kind === "maitre" && level) {
      n.mood = "folds";
      n.clock = 6;
    }
    if (n.kind === "snail" && level) n.push = Math.max(n.push, 13);
  }
  // The lid comes off, and whoever is on their way up goes up a good deal faster.
  if (l.state === "soar" && sim.guests.some((n) => n.kind === "kettle" && n.gone && Math.abs(n.y - y) <= BLAST)) l.vy = Math.max(l.vy, LIDS);
  // Nobody wrapped is hurt by it. It blows them to you.
  for (const c of sim.cocoons) if (inside(c)) [c.x, c.y] = [l.x, l.y];
  sim.barriers = sim.barriers.flatMap((b) => holed(sim, b, x, y));
}

/** What is left of a beam once he has been through it. */
function holed(sim: Sim, b: Barrier, x: number, y: number): Barrier[] {
  if (Math.abs(b.y - y) > BLAST - 1 || b.x1 < x - 4 || b.x0 > x + 4) return [b];
  sim.emit({ type: "crush", x: clamp(x, -8, 8), y: b.y });
  const left: Barrier[] = [];
  if (b.x0 < x - 4.5) left.push({ ...b, kind: "beam", x1: x - 4 });
  if (b.x1 > x + 4.5) left.push({ ...b, id: sim.newId(), kind: "beam", x0: x + 4 });
  return left;
}

