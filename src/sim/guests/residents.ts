/** The rest of those who live here. Each does one thing, and it is always about when you let go. */
import { approach, clamp, clamp01 } from "../../shared/math.ts";
import { hurt, struckBy } from "../larva/harm.ts";
import { snap } from "../larva/rescue.ts";
import { setLarvaState } from "../larva/state.ts";
import type { Sim } from "../sim.ts";
import { ARENA, GUESTS, LINE } from "../tuning.ts";
import type { Chandelier, Grabber, Guest, GuestKind, Lodger, LongGuest, Maitre, Riser, Shears, Silverfish } from "../types.ts";
import { atSpeed, EDGE, foil, heldGuest, inSight, latch, lineNear, lineX, moving, near, onWall, overLanding, stopThrow, tell } from "./common.ts";

const W = ARENA.HALF_WIDTH;

export function stepSilverfish(sim: Sim, g: Silverfish): void {
  const { larva: l } = sim;
  if (!g.on) {
    if (l.state === "cling" && g.y - l.y < GUESTS.SILVERFISH.REACH) {
      g.on = true;
      g.run = 0;
      tell(sim, g, "stirs");
    } else if (g.y < l.y - 4) g.gone = true;
    return;
  }
  g.y = l.y + (1 - g.run) * 12;
  g.x = lineX(sim, g.y);
}
/** Runs down a tight line, and bites it through when it gets to you. Called while you hold on. Returns true if that was the end of the line. */
export function runDownLine(sim: Sim, g: Silverfish, dt: number): boolean {
  const { larva: l, mouth } = sim;
  if (!g.on) return false;
  // The good sheets are better eating than you are. While there is one in reach he has no time for anybody.
  const sheet = sim.guests.find((n) => n.kind === "sheet" && !n.gone && n.y > l.y + 1 && n.y < l.y + 13);
  if (sheet?.kind === "sheet") {
    g.run += clamp(clamp01(1 - (sheet.y - l.y) / 12) - g.run, -4 * dt, 4 * dt);
    if (l.tension >= LINE.TAUT) sheet.cut += dt / GUESTS.SILVERFISH.EATS;
    if (sheet.cut > 1) {
      foil(sim, sheet, "silverfish");
      g.run = 0;
    }
    return false;
  }
  if (l.tension >= LINE.TAUT) g.run += dt / GUESTS.SILVERFISH.RUN;
  if (g.run < 1) return false;
  g.run = 0.25;
  g.bites++;
  tell(sim, g, "acts");
  l.gripLength = Math.hypot(mouth.x - l.x, mouth.y - l.y) + l.sunk;
  l.tension = 0.15;
  l.overfill = l.strainTime = 0;
  if (g.bites < GUESTS.SILVERFISH.BITES) return false;
  g.gone = true;
  snap(sim);
  return true;
}
/** A tight throw shakes it off. After a loose one it has further to come. */
export function shakeOff(sim: Sim, g: Silverfish, hard: boolean): void {
  if (!g.on) return;
  if (hard) foil(sim, g);
  else g.run = Math.min(g.run, 0.3);
}

export function stepShears(sim: Sim, g: Shears, dt: number): void {
  const { larva: l } = sim;
  const { RAIL, REACH, SPEED } = GUESTS.SHEARS;
  // For a tight thread she will go as far as her rail does. For a thread with a good sheet across it she will cross the room, and does not wait to be asked.
  // And for what ate the last one, she would cross the street.
  // And for somebody trailing a lace across it.
  const sheet = sim.guests.some((n) => !n.gone && ((n.kind === "sheet" && Math.abs(n.y - g.y) < 5) || (n.kind === "silverfish" && n.on) || (n.kind === "longGuest" && n.lost && n.x1 > n.x0 && Math.abs(n.y - g.y) < 5)));
  const comes = l.state === "cling" && (sheet || l.tension >= LINE.TAUT) && g.y > l.y + 1.2 && g.y < sim.mouth.y && inSight(g);
  const at = lineX(sim, g.y);
  if (g.blades < 0) g.blades = Math.min(0, g.blades + dt);
  else if (comes && (sheet || Math.abs(at - g.home) < RAIL + 1)) {
    const fastest = (sheet ? 2 : 1) * SPEED * dt;
    const step = clamp(at - g.x, -fastest, fastest);
    if (step !== 0) g.side = step < 0 ? -1 : 1;
    g.x += step;
    if (Math.abs(at - g.x) >= REACH) g.blades = Math.max(0, g.blades - dt * 3.6);
  } else g.blades = Math.max(0, g.blades - dt * 3.6);
  if (atSpeed(l) && near(sim, g, 1.6)) foil(sim, g);
  else if (l.state !== "soar" && near(sim, g, 1.4)) hurt(sim, "shears");
}
/** They close on a tight line. Cloth in the way of the blades is cut first: it is what they are for. Returns true if the line went. */
export function trim(sim: Sim, g: Shears, dt: number): boolean {
  const { CLOSE, REACH, REST, SPITE } = GUESTS.SHEARS;
  if (g.blades < 0 || !inSight(g) || sim.larva.tension < LINE.TAUT || !lineNear(sim, g.x, g.y, REACH)) return false;
  if (g.blades === 0) tell(sim, g, "warns");
  const pest = sim.guests.find((n) => n.kind === "silverfish" && n.on && !n.gone);
  g.blades += dt / (pest ? SPITE : CLOSE);
  if (g.blades <= 1) return false;
  g.blades = -REST;
  tell(sim, g, "acts");
  // The thread can wait. She has been after him ever since the pillowcases.
  if (pest) {
    foil(sim, pest, "shears");
    return false;
  }
  // And whoever is dawdling through it. She has never been able to tell where he stops and the hem begins.
  const work = sim.guests.filter((n) => Math.abs(n.y - g.y) < 5 && (n.kind === "sheet" || n.kind === "cloth" || (n.kind === "longGuest" && n.awake && n.x0 < g.x && n.x1 > g.x)));
  if (work.length) {
    for (const n of work) foil(sim, n, "shears");
    return false;
  }
  snap(sim);
  return true;
}

export function stepLodger(sim: Sim, g: Lodger, dt: number): void {
  const { larva: l } = sim;
  const { BITE, JUMP, STAY } = GUESTS.LODGER;
  if (!g.awake) {
    if (g.y - l.y > 9) return;
    g.awake = true;
    g.age = 0;
    if (onWall(l) && l.side !== 0) g.side = l.side > 0 ? -1 : 1;
    tell(sim, g, "stirs");
  }
  if (g.swings > 0) {
    swing(sim, g, dt);
    return;
  }
  // Coming up on another one, thrown or not: after them.
  if (atSpeed(l) && g.jump <= 0 && l.vy > 12) reachForLight(sim, g);
  const letter = g.light ? sim.guests.find((n) => n.id === g.light && n.kind === "letter") : undefined;
  if (letter) g.y += clamp(letter.y - g.y, -90 * dt, 90 * dt);
  else g.y += clamp(l.y - g.y, -90 * dt, 90 * dt) + (Math.abs(l.y - g.y) < 3 ? sim.scrollV * dt : 0);
  if (g.jump > 0) {
    g.jump -= dt;
    g.x = g.side * EDGE * (1 - (2 * Math.max(0, g.jump)) / JUMP);
    const under = sim.guests.some((b) => b.kind === "gate" && b.open < 0.9 && Math.abs(b.y - g.y) < 1.2 && g.x > b.x0 && g.x < b.x1);
    const tricked = sim.barriers.some((b) => Math.abs(b.y - g.y) < 1.2 && g.x > b.x0 && g.x < b.x1) ||
      sim.brood.some((b) => Math.hypot(b.x - g.x, b.y - g.y) < 1.5) ||
      // Let go under a gate, and it comes down on whoever is crossing.
      under ||
      sim.shuttles.some((b) => b.wait <= 0 && Math.abs(b.y - g.y) < 1.4 && Math.abs(b.x - g.x) < 2.2);
    if (tricked) {
      foil(sim, g, under ? "gate" : undefined);
      return;
    }
  } else g.x = g.side * EDGE;
  if (letter && g.jump <= 0 && sitsOn(sim, g, letter, dt)) return;
  if (g.age > STAY) {
    g.gone = true;
    tell(sim, g, "leaves");
    return;
  }
  if (g.jump > 0 || !onWall(l) || l.side !== g.side) {
    g.bite = 0;
    return;
  }
  if (g.bite === 0) tell(sim, g, "warns");
  g.bite += dt;
  if (g.bite <= BITE) return;
  g.bite = 0;
  hurt(sim, "lodger");
  cross(sim, g);
}
/** They have the letter you were holding: it was the one wall with nobody on it. If it comes on under them, that is that; if it does not, they are up and after you again. */
function sitsOn(sim: Sim, g: Lodger, letter: Guest, dt: number): boolean {
  if (letter.kind === "letter" && letter.light === "lit") {
    foil(sim, g, "letter");
    // And the whole sign goes with them, for a while.
    for (const n of sim.guests) if (n.kind === "letter") n.age = -n.id * GUESTS.LETTER.APART - GUESTS.LETTER.FUSED;
    return true;
  }
  g.sits -= dt;
  if (g.sits <= 0) g.light = 0;
  return g.sits > 0;
}
/** The next light above a place, near enough to be jumped for. */
const lightOver = (sim: Sim, y: number): Chandelier | undefined => {
  let next: Chandelier | undefined;
  for (const n of sim.guests) if (n.kind === "chandelier" && !n.gone && n.y > y + 1 && n.y < y + GUESTS.LODGER.LIGHT && n.y < (next?.y ?? Infinity)) next = n;
  return next;
};
function reachForLight(sim: Sim, g: Lodger): boolean {
  const light = lightOver(sim, sim.larva.y);
  if (!light) return false;
  g.light = light.id;
  g.swings = GUESTS.LODGER.SWINGS;
  g.jump = g.bite = 0;
  tell(sim, g, "acts");
  return true;
}
/** Hanging from a light, which tips it. They can't hold on to it for long; but if you go by, they go on ahead of you to the next. */
function swing(sim: Sim, g: Lodger, dt: number): void {
  const { larva: l } = sim;
  const { JUMP, SPRING, SWINGS } = GUESTS.LODGER;
  let light = sim.guests.find((n) => n.id === g.light && n.kind === "chandelier" && !n.gone);
  // On your way through: out of your way, and it goes on swinging for a moment after them.
  if (light?.kind === "chandelier" && l.y > light.y - (l.state === "soar" ? 4 : -1)) {
    if (light.hung > 0) light.hung = 0.5;
    light = lightOver(sim, light.y);
    if (light) {
      g.light = light.id;
      g.swings = SWINGS;
    }
  }
  if (light?.kind !== "chandelier" || g.swings <= dt) {
    // Down on to whichever wall you have not got.
    if (l.side !== 0) g.side = l.side > 0 ? -1 : 1;
    g.swings = g.age = 0;
    g.jump = JUMP / 2;
    return;
  }
  const [dx, dy] = [light.x - g.x, light.y - 1.7 - g.y];
  const far = Math.hypot(dx, dy);
  const by = Math.min(1, (SPRING * dt) / Math.max(far, 0.01));
  g.x += dx * by;
  g.y += dy * by;
  // It has begun to tip before they are quite there: you are never thrown on to a light that somebody is on their way to.
  if (light.hung === 0) tell(sim, light, "bumped", "lodger");
  light.hung = Math.max(light.hung, 0.12);
  if (far > 1.5) return;
  // Nobody lets go of anything with somebody coming at them at that speed.
  if (!atSpeed(l)) g.swings -= dt;
}
/** To the other wall. They go when you go: unless there is a light on over your heads, which nobody could sleep under. They go for that. */
export function cross(sim: Sim, g: Lodger): void {
  if (!g.awake || g.jump > 0 || g.swings > 0) return;
  if (reachForLight(sim, g)) return;
  g.side = g.side > 0 ? -1 : 1;
  g.jump = GUESTS.LODGER.JUMP;
  g.bite = 0;
  g.light = sim.guests.find((n) => n.kind === "letter" && n.side === g.side && Math.abs(n.y - sim.larva.y) < GUESTS.LETTER.HALF_HEIGHT)?.id ?? 0;
  g.sits = GUESTS.LODGER.SITS;
  tell(sim, g, "acts");
}

/** On the third beat everyone looks up at the big light, and he is no better than anyone. */
const looksUp = (sim: Sim, g: Maitre): boolean => sim.guests.some((n) => n.kind === "chandelier" && n.beat === 2 && Math.abs(n.y - g.y) < 30);

/** Nor can he take his eyes off the Colonel, once the Colonel has begun to move. */
const bowsTo = (sim: Sim, g: Maitre): boolean => sim.guests.some((n) => n.kind === "snail" && n.fuss > 0 && Math.abs(n.y - g.y) < 14);

/** Holding still, you are furniture. */
export function stepMaitre(sim: Sim, g: Maitre, dt: number): void {
  const { larva: l } = sim;
  const { FOLD, STRIKE } = GUESTS.MAITRE;
  const off = l.y - g.y;
  const seen = moving(l) && l.invulnerable <= 0;
  // A tight line under him is somebody about to go by, and he can see it coming as well as you can.
  const eager = g.mood === "still" && !looksUp(sim, g) && !bowsTo(sim, g) && l.state === "cling" && l.tension >= LINE.TAUT && off < 1 && off > -16;
  g.watches = approach(g.watches, eager ? 1 : 0, dt * 4);
  const caught = (): void => {
    // The one at the door only sees you back to your place. After him you have been told.
    if (overLanding(sim, g) || hurt(sim, "maitre")) stopThrow(sim, -20);
  };
  const goneBy = (by?: GuestKind): void => {
    if (g.passed) return;
    g.passed = true;
    tell(sim, g, "outdone", by);
  };
  const fold = (): void => {
    g.mood = "folds";
    g.clock = FOLD;
  };
  if (g.mood === "folds") {
    // While his hands are full, anybody could walk by. Somebody has.
    if (off > 2.5 && l.invulnerable <= 0) goneBy();
    g.clock -= dt;
    if (g.clock <= 0) g.mood = "still";
    return;
  }
  if (g.mood === "still") {
    const up = looksUp(sim, g);
    // Or while he has his head back, or is bowing to an old customer who happens to have you on him.
    if (off > 1.5 && off < 9) {
      if (up) goneBy("chandelier");
      else if (heldGuest(sim)?.kind === "snail" || bowsTo(sim, g)) goneBy("snail");
    }
    if (up || bowsTo(sim, g)) return;
    if (l.state === "soar" && off > -0.8 && off < 2 && l.invulnerable <= 0) {
      tell(sim, g, "acts");
      fold();
      caught();
    } else if (seen && !atSpeed(l) && off > -10 && off < 1) {
      // Somebody coming at speed he waits for, and has. It is dawdlers he cannot resist, and they are what he can be fooled with.
      g.mood = "strikes";
      g.clock = STRIKE;
      tell(sim, g, "warns");
    }
    return;
  }
  g.clock -= dt;
  if (g.clock > 0) return;
  tell(sim, g, "acts");
  fold();
  if (seen && off > -11 && off < 6 && !bowsTo(sim, g)) caught();
}

/** Head, then forty units of slippers, then a tail. Nothing gets past while any of him is there. */
export function stepLongGuest(sim: Sim, g: LongGuest, dt: number): void {
  const { larva: l } = sim;
  const { BODY, LOOKING, SPEED, WARN } = GUESTS.LONG;
  if (!g.awake) {
    if (g.y - l.y >= (g.lost ? LOOKING : 16)) return;
    g.awake = true;
    tell(sim, g, "warns");
    return;
  }
  const was = g.clock;
  g.clock += dt;
  if (was < WARN && g.clock >= WARN) tell(sim, g, "acts");
  // From the wall he came out of: how far his head has got, and his tail.
  const head = Math.max(0, g.clock - WARN) * SPEED;
  const a = g.side * (W - Math.max(0, head - BODY));
  const b = g.side * (W - Math.min(2 * W, head));
  g.x0 = Math.min(a, b);
  g.x1 = Math.max(a, b);
  if (head - BODY > 2 * W + 1) {
    g.gone = true;
    // It was not there either. He will just go back and look where he looked before.
    if (g.lost) sim.guests.push({ ...g, id: sim.newId(), side: g.side > 0 ? -1 : 1, clock: 0, age: 0, gone: false, x: -g.x, x0: -g.side * W, x1: -g.side * W });
    return;
  }
  if (head <= 0 || l.x < g.x0 - 0.2 || l.x > g.x1 + 0.2 || Math.abs(l.y - g.y) > 1.2 || l.state === "zip" || l.state === "dead") return;
  if (l.y > g.y) {
    l.y = g.y + 1.2;
    l.vy = Math.max(l.vy, 6);
  } else if (l.invulnerable <= 0 && struckBy(sim, "slippers")) stopThrow(sim, -13);
  else l.y = Math.min(l.y, g.y - 1.2);
}

/** They come for your line, not for you. How many are pulling is how hard you go. */
export function stepGrabber(sim: Sim, g: Grabber, dt: number): void {
  const { larva: l } = sim;
  const { PANICS, REACH, SPEED, TAKES } = GUESTS.GRABBER;
  if (!g.on) {
    const off = g.y - l.y;
    // Not one of them can abide a whistle. They all want to be pulled up at once, and there you are, with a line.
    const boiler = sim.guests.some((n) => n.kind === "kettle" && n.mood === "whistles" && Math.abs(n.y - g.y) < REACH);
    const speed = SPEED * (boiler ? PANICS : 1);
    if (boiler && !g.frightened) {
      g.frightened = true;
      tell(sim, g, "stirs", "kettle");
    }
    if (sim.way.slack && l.state === "cling" && off > 0 && off < REACH) g.home += clamp(lineX(sim, g.y) - g.home, -speed * dt, speed * dt);
    g.x = g.home + Math.sin(g.age * 1.4 + g.id) * 0.5;
    g.clock = g.y - l.y < REACH && lineNear(sim, g.x, g.y, 1.9) ? g.clock + dt : Math.min(0, g.clock + dt);
    if (g.clock > TAKES) {
      g.on = true;
      tell(sim, g, "acts");
    } else if (moving(l) && l.state !== "soar" && near(sim, g, 1.1)) {
      l.vx = (l.x < g.x ? -1 : 1) * 12;
      l.vy = -6;
      tell(sim, g, "bumped");
    }
    return;
  }
  g.y += (sim.scrollV - 3.4) * dt;
  g.x = lineX(sim, g.y);
  if (l.state !== "cling") {
    g.on = false;
    g.home = g.x;
    g.clock = -0.5;
    return;
  }
  if (g.y - l.y >= 1.3) return;
  for (const n of sim.guests) if (n.kind === "grabber" && n.on) n.gone = true;
  tell(sim, g, "bumped");
  l.vx = -l.side * 13;
  l.vy = -8;
  l.tension = 0;
  setLarvaState(l, "tumble");
}

/** Hold on, for once. But not for long: it is going to the light. */
export function stepRiser(sim: Sim, g: Riser, dt: number): void {
  const { larva: l } = sim;
  const { DRIFT, LIFT } = GUESTS.RISER;
  if (l.lanternId === g.id) {
    if (g.x < 13) g.x += DRIFT * dt;
    g.y = approach(g.y + sim.scrollV * dt, 0.5, 12 * dt);
    sim.shaft.momentum = Math.max(sim.shaft.momentum, LIFT);
    if (g.x <= 9.4) return;
    g.outside += dt;
    if (g.outside <= 0.6) return;
    hurt(sim, "light");
    g.gone = true;
  } else if (g.shy > 0 || g.outside > 0) {
    // Left: on up, without you.
    g.outside += dt;
    g.y += 16 * dt;
    g.x += 5 * dt;
    if (g.y > 24) g.gone = true;
  } else latch(sim, g, near(sim, g, 1.8));
}
