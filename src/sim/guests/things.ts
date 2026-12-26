/** What is in the rooms: things that open, shut, whistle and swing. */
import { approach, clamp01, smooth } from "../../shared/math.ts";
import { hurt, mendStrand, struckBy } from "../larva/harm.ts";
import { setLarvaState } from "../larva/state.ts";
import type { Sim } from "../sim.ts";
import { ARENA, GUESTS, LINE } from "../tuning.ts";
import type { Chandelier, Cloth, Cradles, Draught, Gate, Kettle, Letter, Sheet } from "../types.ts";
import { atSpeed, foil, inSight, lineCutting, moving, onWall, overLanding, stopThrow, tell } from "./common.ts";
import { intoCloth, lid } from "./shut.ts";
import { wakeNear } from "./sleepers.ts";

const W = ARENA.HALF_WIDTH;

export function stepGate(sim: Sim, g: Gate, dt: number): void {
  const { larva: l } = sim;
  const { GATE } = GUESTS;
  // Everyone who ever went through one left a little of their line on it.
  if (!g.passed && l.y > g.y + 1.2 && sim.phase === "climb") {
    g.passed = true;
    mendStrand(sim);
  }
  const pulling = l.state === "cling" && g.y - l.y < 26;
  const want = pulling ? smooth(clamp01((l.tension + l.overfill - 0.3) / 0.6)) : 0;
  if (onWall(l) && l.side !== 0) g.side = l.side;
  const was = g.open;
  // It hangs open for a moment before it falls shut.
  if (want >= g.open) {
    g.open = approach(g.open, want, 5 * dt);
    g.hang = GATE.HANG;
  } else if (g.hang > 0) g.hang -= dt;
  else g.open = approach(g.open, want, dt / GATE.SHUT);
  if (was < 0.98 && g.open >= 0.98) tell(sim, g, "acts");
  if (was < 0.05 && g.open >= 0.05) tell(sim, g, "stirs");
  if (was > 0 && g.open === 0) tell(sim, g, "warns");
  const cover = (1 - g.open) * 2 * W * 0.98;
  [g.x0, g.x1] = g.side < 0 ? [-W, -W + cover] : [W - cover, W];
  lid(sim, g, g.x0, g.x1);
}

export function stepSheet(sim: Sim, g: Sheet, dt: number): void {
  const { larva: l } = sim;
  if (inSight(g) && lineCutting(sim, g.y, g.x0, g.x1)) {
    if (g.cut === 0) tell(sim, g, "stirs");
    g.cut += dt / GUESTS.SHEET.CUT;
  }
  if (g.cut > 1) foil(sim, g);
  else if (l.x >= g.x0 && l.x <= g.x1 && Math.abs(l.y - g.y) <= 1 && moving(l)) intoCloth(sim, g);
  // Nor is there a way round it up the wall.
  else if (onWall(l) && l.y < g.y && g.y - l.y < 1.1) l.y = g.y - 1.1;
}

export function stepCloth(sim: Sim, g: Cloth, dt: number): void {
  const { larva: l } = sim;
  const { CLOTH } = GUESTS;
  if (!g.started) {
    if (g.y - l.y > 17) return;
    g.started = true;
    g.side = g.id % 2 ? 1 : -1;
    tell(sim, g, "stirs");
  }
  const was = g.woven;
  g.woven = Math.min(1, g.woven + dt / CLOTH.WEAVE);
  if (was < 1 && g.woven === 1) tell(sim, g, "acts");
  const wide = g.woven * 2 * W;
  [g.x0, g.x1] = g.side < 0 ? [-W, -W + wide] : [W - wide, W];
  if (g.woven > 0.6 && lineCutting(sim, g.y, g.x0, g.x1)) g.cut += dt / CLOTH.CUT;
  if (g.cut > 1) foil(sim, g);
  else if (l.x >= g.x0 && l.x <= g.x1 && Math.abs(l.y - g.y) <= 1 && moving(l)) intoCloth(sim, g);
}

export function stepKettle(sim: Sim, g: Kettle, dt: number): void {
  const { larva: l } = sim;
  const { KETTLE } = GUESTS;
  if (g.mood === "cold") {
    if (g.y - l.y >= 5) return;
    g.mood = "whistles";
    tell(sim, g, "warns");
    return;
  }
  g.clock += dt;
  // It is no use to anybody out of earshot.
  g.y = Math.max(g.y, -20);
  if (g.clock < KETTLE.WHISTLE) return;
  if (g.mood === "whistles") {
    g.mood = "blows";
    tell(sim, g, "acts");
    // Nothing that eats paste can abide steam. Hold out until it blows, and it is off your line. So, in the Cellar, is everybody who was pulling on it.
    for (const n of sim.guests) if ((n.kind === "silverfish" || n.kind === "grabber") && n.on) foil(sim, n, "kettle");
  }
  if (g.clock > KETTLE.WHISTLE + KETTLE.BLOW) {
    g.gone = true;
    return;
  }
  if (l.state === "soar") l.vy += 60 * dt;
  else if (l.state === "air") {
    l.vy += 90 * dt;
    sim.shaft.momentum = Math.max(sim.shaft.momentum, 12);
  } else if (l.state === "cling" && hurt(sim, "steam")) {
    l.vx = -l.side * 12;
    l.vy = 12;
    if (l.hp > 0) setLarvaState(l, "air");
  }
}

/** Half its width, so far into its three beats: flat for two, then tipped on edge, and back. */
function wideAt(t: number): number {
  const { BEAT, EDGE } = GUESTS.CHANDELIER;
  const TIPS = 0.15;
  if (t < 2 * BEAT - TIPS) return W;
  if (t < 2 * BEAT) return W - ((W - EDGE) / TIPS) * (t - 2 * BEAT + TIPS);
  return t > 3 * BEAT - TIPS ? EDGE + ((W - EDGE) / TIPS) * (t - 3 * BEAT + TIPS) : EDGE;
}

/** Every one of them keeps the same time: the band's. */
export function stepChandelier(sim: Sim, g: Chandelier, dt: number): void {
  const { larva: l } = sim;
  const { BEAT, EDGE } = GUESTS.CHANDELIER;
  const t = sim.time % (3 * BEAT);
  // Whoever hangs from it tips it, whatever the band is doing.
  g.hung = Math.max(0, g.hung - dt);
  const beat = g.hung > 0 ? 2 : (Math.min(2, Math.floor(t / BEAT)) as 0 | 1 | 2);
  if (beat !== g.beat) {
    g.beat = beat;
    if (g.y > l.y - 2) tell(sim, g, beat === 2 ? "acts" : "warns");
  }
  const half = g.hung > 0 ? EDGE : wideAt(t);
  [g.x0, g.x1] = [-half, half];
  // Flat, it is all points from below. The one over the landing is let down for dusting, and has its corks on: that is the one you learn to count by.
  const corked = overLanding(sim, g);
  // A hop only brings your head up against it. It is being thrown on to the points that hurts.
  if (!corked && half > W - 1 && atSpeed(l) && l.y < g.y && g.y - l.y < 1.1 && struckBy(sim, "chandelier")) {
    tell(sim, g, "bumped");
    stopThrow(sim, -14);
  }
  lid(sim, g, g.x0, g.x1);
}

export function stepCradles(sim: Sim, g: Cradles, dt: number): void {
  const { larva: l } = sim;
  const { ASIDE, WIDE } = GUESTS.CRADLES;
  if (g.aside > 0) {
    g.aside -= dt;
    if (Math.abs(l.x - g.at) < WIDE) return;
  }
  if (l.x < g.x0 || l.x > g.x1) return;
  if (l.state === "soar" && Math.abs(l.y - g.y) < 0.9 && l.y < g.y) {
    if (l.power < LINE.FULL) {
      g.aside = ASIDE;
      g.at = l.x;
      tell(sim, g, "acts");
      return;
    }
    wakeNear(sim, g.y, GUESTS.SLEEPER.HEARS_UP);
  }
  lid(sim, g, g.x0, g.x1);
}

export function stepLetter(sim: Sim, g: Letter): void {
  const { larva: l } = sim;
  const { DARK, BUZZ, LIT, HALF_HEIGHT } = GUESTS.LETTER;
  const t = (g.age + g.id * GUESTS.LETTER.APART) % (DARK + BUZZ + LIT);
  const was = g.light;
  g.light = t < DARK ? "dark" : t < DARK + BUZZ ? "buzzes" : "lit";
  if (was !== g.light && g.light !== "dark" && Math.abs(g.y - l.y) < 14) tell(sim, g, g.light === "lit" ? "acts" : "warns");
  if (g.light === "lit" && onWall(l) && l.side === g.side && Math.abs(l.y - g.y) < HALF_HEIGHT && hurt(sim, "sign")) l.vx = -g.side * 14;
}

export function stepDraught(sim: Sim, g: Draught, dt: number): void {
  const { larva: l } = sim;
  const { FORCE, HALF_HEIGHT } = GUESTS.DRAUGHT;
  if ((l.state === "air" || l.state === "soar") && Math.abs(l.y - g.y) < HALF_HEIGHT) l.vx -= g.side * FORCE * dt;
  for (const n of sim.guests) if (n.kind === "silverfish" && n.on && Math.abs(n.y - g.y) < 3) foil(sim, n, "draught");
}

