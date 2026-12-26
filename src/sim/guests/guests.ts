/**
 * Everyone who is staying at the Hotel Mori, and the furniture. Which is which,
 * how each comes into being from its mark on a map, and whose turn it is. What
 * they do is in the files beside this one.
 */
import { clamp, damp } from "../../shared/math.ts";
import { retain } from "../../shared/lists.ts";
import { COLUMNS, columnX } from "../floors.ts";
import { setLarvaState } from "../larva/state.ts";
import type { Sim } from "../sim.ts";
import { ARENA, GUESTS, LINE, OUTSIDE } from "../tuning.ts";
import type { Guest, GuestKind } from "../types.ts";
import { stepBellhop, throwBellhop } from "./bellhop.ts";
import { EDGE, heldGuest } from "./common.ts";
import { stepGrabber } from "./grabber.ts";
import { cross, stepLodger } from "./lodger.ts";
import { stepLongGuest } from "./longGuest.ts";
import { stepMaitre } from "./maitre.ts";
import { stepRiser } from "./riser.ts";
import { stepShears, trim } from "./shears.ts";
import { runDownLine, shakeOff, stepSilverfish } from "./silverfish.ts";
import { stepShut } from "./shut.ts";
import { heardThrow, stepSleeper } from "./sleepers.ts";
import { stepSnail } from "./snail.ts";
import { stepChandelier, stepCloth, stepCradles, stepDraught, stepGate, stepKettle, stepLetter, stepSheet } from "./things.ts";
import { stepOutside, wallThere } from "./walls.ts";

/** Their marks on the maps in floors.ts. */
export const MARKS: Readonly<Record<string, GuestKind>> = {
  s: "silverfish", e: "shears", B: "bellhop", f: "lodger", M: "maitre", S: "snail", L: "longGuest", l: "longGuest", g: "grabber", z: "sleeper", v: "riser",
  H: "gate", w: "sheet", W: "cloth", K: "kettle", A: "chandelier", U: "cradles", N: "letter", "~": "draught", x: "sky"
};
/** Drawn as wide as they are. */
const WIDE: ReadonlySet<GuestKind> = new Set(["gate", "sheet", "cloth", "cradles"]);
/** Against a wall. */
const WALLED: ReadonlySet<GuestKind> = new Set(["lodger", "maitre", "letter", "sky"]);

/** Brings one in. Returns the last column it takes up. */
export function placeGuest(sim: Sim, id: number, row: string, c: number, y: number): number {
  const kind = MARKS[row[c] as string];
  if (!kind) return c;
  let last = c;
  if (WIDE.has(kind)) while (row[last + 1] === row[c]) last++;
  const x0 = c === 0 ? -ARENA.HALF_WIDTH : columnX(c) - 1;
  const x1 = last === COLUMNS - 1 ? ARENA.HALF_WIDTH : columnX(last) + 1;
  const side = c < COLUMNS / 2 ? -1 : 1;
  const x = WALLED.has(kind) ? side * EDGE : kind === "snail" ? side * (EDGE - 1.6) : WIDE.has(kind) ? (x0 + x1) / 2 : columnX(c);
  const g = create(kind, { id, x, y, side, age: 0, shy: 0, gone: false }, x0, x1);
  if (g.kind === "longGuest") g.lost = row[c] === "l";
  sim.guests.push(g);
  return last;
}

function create(kind: GuestKind, base: { id: number; x: number; y: number; side: -1 | 1; age: number; shy: number; gone: boolean }, x0: number, x1: number): Guest {
  switch (kind) {
    case "silverfish": return { ...base, kind, on: false, run: 0, bites: 0 };
    case "shears": return { ...base, kind, home: base.x, blades: 0 };
    case "bellhop": return { ...base, kind, mood: "waits", clock: 0, speed: 0 };
    case "lodger": return { ...base, kind, awake: false, jump: 0, bite: 0, light: 0, swings: 0, sits: 0 };
    case "maitre": return { ...base, kind, mood: "still", clock: 0, watches: 0, passed: false };
    case "snail": return { ...base, kind, push: 0, fuss: 0 };
    case "longGuest": return { ...base, kind, awake: false, lost: false, clock: 0, x0: base.side * ARENA.HALF_WIDTH, x1: base.side * ARENA.HALF_WIDTH };
    case "grabber": return { ...base, kind, home: base.x, on: false, clock: 0, frightened: false };
    case "sleeper": return { ...base, kind, awake: false, clock: 0 };
    case "riser": return { ...base, kind, outside: 0 };
    case "gate": return { ...base, kind, x0, x1, open: 0, hang: 0, passed: false };
    case "sheet": return { ...base, kind, x0, x1, cut: 0 };
    case "cloth": return { ...base, kind, x0, x1: x0, started: false, woven: 0, cut: 0 };
    case "kettle": return { ...base, kind, mood: "cold", clock: 0 };
    case "chandelier": return { ...base, kind, x0: -ARENA.HALF_WIDTH, x1: ARENA.HALF_WIDTH, beat: 0, hung: 0 };
    case "cradles": return { ...base, kind, x0, x1, aside: 0, at: 0 };
    case "letter": return { ...base, kind, light: "dark" };
    case "draught": return { ...base, kind };
    case "sky": return { ...base, kind };
  }
}

function stepOne(sim: Sim, g: Guest, dt: number): void {
  switch (g.kind) {
    case "silverfish": return stepSilverfish(sim, g);
    case "shears": return stepShears(sim, g, dt);
    case "bellhop": return stepBellhop(sim, g, dt);
    case "lodger": return stepLodger(sim, g, dt);
    case "maitre": return stepMaitre(sim, g, dt);
    case "snail": return stepSnail(sim, g, dt);
    case "longGuest": return stepLongGuest(sim, g, dt);
    case "grabber": return stepGrabber(sim, g, dt);
    case "sleeper": return stepSleeper(sim, g, dt);
    case "riser": return stepRiser(sim, g, dt);
    case "gate": return stepGate(sim, g, dt);
    case "sheet": return stepSheet(sim, g, dt);
    case "cloth": return stepCloth(sim, g, dt);
    case "kettle": return stepKettle(sim, g, dt);
    case "chandelier": return stepChandelier(sim, g, dt);
    case "cradles": return stepCradles(sim, g, dt);
    case "letter": return stepLetter(sim, g);
    case "draught": return stepDraught(sim, g, dt);
    case "sky": return;
  }
}

export function stepGuests(sim: Sim, dt: number): void {
  moreGrabbers(sim, dt);
  stepShut(sim, dt);
  stepOutside(sim, dt);
  const down = sim.scrollV * dt;
  // Some of them send for others, so the list is not the same one all the way through.
  for (const g of [...sim.guests]) {
    g.y -= down;
    g.age += dt;
    g.shy = Math.max(0, g.shy - dt);
    // The rest of them wait until you set off. The lights turn whether there is anybody there or not.
    if (!g.gone && (sim.phase !== "rest" || g.kind === "chandelier") && sim.larva.state !== "dead") stepOne(sim, g, dt);
    if (sim.rescue) break;
  }
  retain(sim.guests, (g) => !g.gone && g.y > (sim.larva.lanternId === g.id ? -Infinity : ARENA.CULL_Y));
}

/** In the dark there are always more of them, for whoever is stuck. */
function moreGrabbers(sim: Sim, dt: number): void {
  const { larva: l } = sim;
  if (!sim.way.slack || !sim.shut.pressed) return;
  // Those further up are no use to you: they cannot reach, and you cannot get to them.
  if (sim.guests.filter((g) => g.kind === "grabber" && g.y > l.y && g.y < l.y + GUESTS.GRABBER.REACH).length >= 3) return;
  sim.sentFor += dt;
  if (sim.sentFor <= GUESTS.GRABBER.MORE) return;
  sim.sentFor = 0;
  for (const side of [-1, 1] as const) {
    for (const [x, y] of [[7.6, 6], [5.8, 12]] as const) {
      sim.guests.push(create("grabber", { id: sim.newId(), x: side * x, y: l.y + y, side, age: 0, shy: 0, gone: false }, 0, 0));
    }
  }
}

// ── What they do to your line, and what letting go of it does to them ───────

/** Goes where the thing you are holding goes. Returns false if it is no longer there. */
export function goWithGuest(sim: Sim, g: Guest, dt: number): boolean {
  if (g.gone) return false;
  const { larva: l } = sim;
  const x = g.kind === "snail" ? g.x - g.side * 0.4 : g.x;
  const y = g.kind === "snail" ? g.y - 2 : g.y;
  const k = damp(30, dt);
  l.x += (clamp(x, -EDGE, sim.way.open ? OUTSIDE.FURTHEST : EDGE) - l.x) * k;
  l.y += (y - l.y) * k;
  l.vy = -sim.scrollV;
  return true;
}

/** Called every step of a grip, once it has filled. Returns false if that was the end of the grip. */
export function tuneLine(sim: Sim, dt: number): boolean {
  const { larva: l } = sim;
  if (sim.way.slack && sim.phase !== "duel") pulledByOthers(sim, dt);
  for (const g of sim.guests) {
    if (g.gone) continue;
    if (g.kind === "silverfish" && runDownLine(sim, g, dt)) return false;
    if (g.kind === "shears" && trim(sim, g, dt)) return false;
    if (g.kind === "riser" && g.id === l.lanternId) {
      l.tension = Math.min(l.tension, 0.2);
      l.overfill = l.strainTime = 0;
    }
  }
  if (l.lanternId || wallThere(sim, l.side, l.y)) return true;
  setLarvaState(l, "air");
  return false;
}

/** In the Cellar your own line has no strength. It is as tight as whoever is pulling on it can make it. */
function pulledByOthers(sim: Sim, dt: number): void {
  const { larva: l } = sim;
  const n = sim.guests.reduce((m, g) => m + (g.kind === "grabber" && g.on ? 1 : 0), 0);
  // Two take you past full as well, if you dare wait for it: they are coming down your line.
  sim.pulled = n >= 2 ? sim.pulled + dt : 0;
  if (n === 0) {
    l.tension = Math.min(l.tension, 0.24);
    l.overfill = l.strainTime = 0;
    return;
  }
  l.tension = n === 1 ? 0.62 : n === 2 ? 0.95 : 1;
  l.overfill = n >= 3 ? LINE.EXTRA_POWER : n === 2 ? Math.min(LINE.EXTRA_POWER, sim.pulled * 0.45) : 0;
  if (n < 3) l.strainTime = Math.min(l.strainTime, 0.4);
}

/** Everybody who was waiting for you to let go. `held` is what you were holding, if it was one of them. */
export function lettingGo(sim: Sim, power: number, leapt: boolean, held = heldGuest(sim)): void {
  const hard = power >= LINE.TAUT && !leapt;
  if (held) held.shy = 0.5;
  throwBellhop(sim, power, leapt);
  for (const g of sim.guests) {
    if (g.kind === "lodger") cross(sim, g);
    else if (g.kind === "silverfish") shakeOff(sim, g, hard);
    else if (g.kind === "grabber" && g.on) g.gone = true;
  }
  if (hard) heardThrow(sim);
}

