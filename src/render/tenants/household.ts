/**
 * Who lives where. The guests came for a night and were never let go; the staff
 * are her young, and look after them. It gets worse as you go up: luggage in
 * the Lobby, shapes in the Linen, a larder, a ballroom full, eggs, beds, and
 * what the Loom is for. Under it all they keep the fires in. Nobody lives on the Roof.
 */
import { vary } from "../../shared/math.ts";
import { BOILERS } from "../hotel/life/cellar.ts";
import { Couple } from "./guests/couple.ts";
import { Guest } from "./guests/guest.ts";
import { Husk } from "./guests/husk.ts";
import { Unwinding } from "./guests/unwinding.ts";
import type { Kind } from "./guests/wrapped.ts";
import type { Place } from "./homes.ts";
import { placesOn } from "./homes.ts";
import { LiftBoy } from "./liftBoy.ts";
import type { Load } from "./staff/cargo.ts";
import { Clutch } from "./staff/clutch.ts";
import { Creche } from "./staff/creche.ts";
import { Dormitory } from "./staff/dormitory.ts";
import { Errand } from "./staff/errand.ts";
import { Eyes } from "./staff/eyes.ts";
import { Gazers } from "./staff/gazers.ts";
import { Procession } from "./staff/procession.ts";
import { Stoker } from "./staff/stoker.ts";
import type { Tenant } from "./tenant.ts";
import { SHELVES } from "./tenant.ts";
import { travellerOn } from "./traveller/scenes.ts";

const KINDS: readonly Kind[] = ["beetle", "cricket", "moth", "snail", "grub"];

/** Everybody on one storey of a floor. `id` is that storey's own number, and the same every time you come; `shelf` is its ledge. */
type Household = (id: number, storey: number, shelf: number) => Tenant[];

const pick = <T>(of: readonly T[], id: number, i: number): T => of[Math.floor(vary(id, i) * of.length)] as T;
const either = (id: number, i: number): 1 | -1 => (vary(id, i) > 0.5 ? 1 : -1);

/** Along the ledge, laden, on every storey but those where something else is happening on it. */
const passes = (load: Load, many: number, id: number, shelf: number): Tenant => new Procession(id, either(id, 1), shelf, load, many, vary(id, 2) * 6);

const lobby: Household = (id, n, shelf) => {
  // One of them, put away in a corner, a long time ago.
  if (n % 3 === 0) return [new Guest(id, -5.6, 8.4, { kind: "beetle", how: "sleeps", size: 1.2 })];
  // Where the gate stuck half open; and every other time you come to it, he is there.
  if (n % 6 === 4) return [new LiftBoy(0.1, shelf + 0.3)];
  return n > 3 && n % 3 === 1 ? [passes("spoon", 2, id, shelf)] : [];
};

const linen: Household = (id, n, shelf) => {
  const side = either(id, 3);
  if (n % 3 === 1) return [passes("linen", 4, id, shelf)];
  return [new Guest(id, side * 5.4, 6.4, { kind: pick(KINDS, id, 4), how: n % 2 ? "fights" : "sleeps" })];
};

/** Hung in a row by weight. */
const kitchens: Household = (id, n, shelf) => {
  if (n % 3 === 0) {
    const restless = Math.floor(vary(id, 5) * 4);
    return [-5.1, -1.7, 1.7, 5.1].map((x, i): Tenant => new Guest(id + i, x, 9.2 - vary(id, i) * 0.8, {
      kind: KINDS[(i + n) % KINDS.length] as Kind, hangs: true, how: i === restless ? "fights" : "sleeps", size: 1.15 + vary(id, i + 7) * 0.3
    }));
  }
  return n > 4 && n % 3 === 1 ? [passes("spoon", 3, id, shelf)] : [];
};

const ballroom: Household = (id, n, shelf) => {
  const pairs: readonly (readonly [Kind, Kind])[] = [["moth", "moth"], ["cricket", "moth"], ["beetle", "snail"], ["moth", "grub"]];
  if (n % 3 === 1) return [passes("wing", 4, id, shelf), new Couple(id, either(id, 6) * 4.6, 7.4, pick(pairs, id, 7))];
  return n === 2 ? [] : [new Couple(id, -5, 7.8, pick(pairs, id, 8)), new Couple(id + 1, 4.8, 6.4, pick(pairs, id, 9), 1.05)];
};

const garden: Household = (id, n, shelf) => {
  const side = either(id, 3);
  if (n % 3 === 2) return [passes("leaf", 4, id, shelf)];
  return n === 3 ? [] : [new Guest(id, side * 5.2, 7.6, { kind: pick(KINDS, id, 4), how: "reaches", size: 1.3 }), passes("egg", 3, id, shelf)];
};

/** Kept in the warm. Nobody who is down here was ever put down for a room. */
const cellar: Household = (id, n, shelf) => {
  const up = 2 - (n % 3);
  if (up === 1) return [passes("coal", 4, id, shelf)];
  // Somebody was left with the rest of the lost property, and has not been asked for either.
  const kept = up === 2 ? [new Guest(id, either(id, 3) * 5.9, 8.6, { kind: pick(KINDS, id, 4), hangs: true, how: "sleeps", size: 1.1 })] : [];
  const boiler = BOILERS[up];
  return n < 2 || !boiler ? kept : [...kept, new Stoker(id, shelf, boiler)];
};

const nursery: Household = (id, n, shelf) => {
  // In whichever of the niches has no light on.
  const up = 2 - (((n % 3) + 3) % 3);
  const dark = [-1, 0, 1].filter((k) => (k + up + 4) % 3 !== 0).map((k) => k * 5.6);
  const beds = dark.slice(0, n === 3 ? 1 : 2).map((x, i): Tenant => new Dormitory(id + i, x, 5.2, 5));
  if (n % 3 === 2) beds.push(new Creche(id, either(id, 17) * 3.6, shelf));
  return n % 3 === 1 ? [...beds, passes("blanket", 3, id, shelf)] : beds;
};

const loom: Household = (id, n, shelf) => {
  if (n === 2) return [];
  const side = either(id, 3);
  // The same few guests, each time you pass; and each time less of them.
  const left = Math.max(0.12, 1 - (n - 3) * 0.16);
  const kind = pick(KINDS, id, 4);
  if (n % 3 === 1) return [new Husk(id, -side * 5.4, 8), new Husk(id + 1, -side * 3.6, 7.2), new Unwinding(id, side * 1.6, 8, side, kind, left)];
  return n % 3 === 0 ? [new Unwinding(id, -side * 1.6, 7.6, side, kind, left)] : [new Husk(id, side * 4.8, 7.4), passes("bobbin", 3, id, shelf)];
};

const roof: Household = (id, n, shelf) => (n === 3 ? [new Gazers(id, -3.6, shelf + 0.36, 5)] : n > 4 && n % 3 === 1 ? [new Gazers(id, 2, shelf + 0.36, 3)] : []);

const HOUSEHOLDS: readonly Household[] = [lobby, linen, kitchens, ballroom, garden, cellar, nursery, loom, roof];

/** Out of one hole and into the next, on business of their own. */
function errands(id: number, holes: readonly Place[]): Tenant[] {
  const [a, b] = holes;
  if (!a || !b) return [];
  const habits = { size: 0.54, pace: 3, from: true, into: true, after: vary(id, 11) * 3, again: 6 };
  return [new Errand(id, [[a.x, a.y], [(a.x * 2 + b.x) / 3, a.y + 1.4], [b.x, (a.y + b.y) / 2], [b.x, b.y]], habits, 2)];
}

/** One of the grown ones, on its rounds. It comes in at the side, goes up the wall seeing that everybody is where they were put, and out. */
function rounds(id: number): Tenant[] {
  if (vary(id, 14) > 0.62) return [];
  const o = either(id, 15);
  const way = [[11.4, 1.6], [7.6, 2.6], [6.4, 5.2], [7.5, 7.4], [5.6, 9.6], [7.8, 11.4], [11.4, 12]] as const;
  return [new Errand(id + 50, way.map(([x, y]) => [x * o, y] as const), { size: 0.82, pace: 1.9, after: vary(id, 16) * 2.5, again: 3 })];
}

/** Everyone on one storey, from the ledge up, counting from the landing. The doorway takes up the first and most of the second. */
export function householdOf(floor: number, storey: number): Tenant[] {
  if (storey < 1) return [];
  const id = floor * 100 + storey;
  const clear = (p: Place): boolean => storey > 1 || p.y > 6.4;
  const holes = placesOn(floor, storey, "hole").filter(clear);
  const them = holes.flatMap((h, i): Tenant[] => (vary(id, i + 20) < 0.8 ? [new Eyes(id + i, h.x, h.y, h.r * 1.1)] : []));
  // Never on the last floor: that one is old, and nothing came of it.
  if (floor < 8) them.push(...placesOn(floor, storey, "clutch").filter(clear).map((c, i) => new Clutch(id + i, c)));
  if (storey === 1) return them;
  const shelf = SHELVES[floor] as number;
  const him = travellerOn(floor, storey, shelf);
  // Down there he has a storey to himself, and still cannot find the way out of it.
  const theirs = floor === 5 && him ? [] : (HOUSEHOLDS[floor] as Household)(id, storey, shelf);
  // One thing at a time: nobody else is about while he is, or while something is being carried past, or somebody is trying to get them off to sleep.
  if (!him && !theirs.some((one) => one instanceof Procession || one instanceof Creche || one instanceof Stoker || one instanceof LiftBoy)) {
    if (floor < 7) them.push(...rounds(id));
    them.push(...errands(id, holes));
  }
  return [...them, ...theirs, ...(him ? [him] : [])];
}

