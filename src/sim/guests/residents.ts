/** The rest of those who live here. Each does one thing, and it is always about when you let go. */
import { approach, clamp } from "../../shared/math.ts";
import { hurt, struckBy } from "../larva/harm.ts";
import { snap } from "../larva/rescue.ts";
import { setLarvaState } from "../larva/state.ts";
import type { Sim } from "../sim.ts";
import { ARENA, GUESTS, LINE } from "../tuning.ts";
import type { Grabber, Lodger, LongGuest, Maitre, Riser, Shears, Silverfish } from "../types.ts";
import { atSpeed, EDGE, foil, inSight, latch, lineNear, lineX, moving, near, onWall, overLanding, stopThrow, tell } from "./common.ts";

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
  const sheet = sim.guests.some((n) => n.kind === "sheet" && !n.gone && Math.abs(n.y - g.y) < 5);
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
  const { CLOSE, REACH, REST } = GUESTS.SHEARS;
  if (g.blades < 0 || !inSight(g) || sim.larva.tension < LINE.TAUT || !lineNear(sim, g.x, g.y, REACH)) return false;
  if (g.blades === 0) tell(sim, g, "warns");
  g.blades += dt / CLOSE;
  if (g.blades <= 1) return false;
  g.blades = -REST;
  tell(sim, g, "acts");
  const cloth = sim.guests.find((n) => (n.kind === "sheet" || n.kind === "cloth") && Math.abs(n.y - g.y) < 5);
  if (cloth) {
    foil(sim, cloth);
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
  g.y += clamp(l.y - g.y, -90 * dt, 90 * dt) + (Math.abs(l.y - g.y) < 3 ? sim.scrollV * dt : 0);
  if (g.jump > 0) {
    g.jump -= dt;
    g.x = g.side * EDGE * (1 - (2 * Math.max(0, g.jump)) / JUMP);
    const tricked = sim.barriers.some((b) => Math.abs(b.y - g.y) < 1.2 && g.x > b.x0 && g.x < b.x1) ||
      sim.brood.some((b) => Math.hypot(b.x - g.x, b.y - g.y) < 1.5) ||
      // Let go under a gate, and it comes down on whoever is crossing.
      sim.guests.some((b) => b.kind === "gate" && b.open < 0.9 && Math.abs(b.y - g.y) < 1.2 && g.x > b.x0 && g.x < b.x1) ||
      sim.shuttles.some((b) => b.wait <= 0 && Math.abs(b.y - g.y) < 1.4 && Math.abs(b.x - g.x) < 2.2);
    if (tricked) {
      foil(sim, g);
      return;
    }
  } else g.x = g.side * EDGE;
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
/** To the other wall. They go when you go. */
export function cross(sim: Sim, g: Lodger): void {
  if (!g.awake || g.jump > 0) return;
  g.side = g.side > 0 ? -1 : 1;
  g.jump = GUESTS.LODGER.JUMP;
  g.bite = 0;
  tell(sim, g, "acts");
}

/** On the third beat everyone looks up at the big light, and he is no better than anyone. */
const looksUp = (sim: Sim, g: Maitre): boolean => sim.guests.some((n) => n.kind === "chandelier" && n.beat === 2 && Math.abs(n.y - g.y) < 30);

/** Holding still, you are furniture. */
export function stepMaitre(sim: Sim, g: Maitre, dt: number): void {
  const { larva: l } = sim;
  const { FOLD, STRIKE } = GUESTS.MAITRE;
  const off = l.y - g.y;
  const seen = moving(l) && l.invulnerable <= 0;
  // A tight line under him is somebody about to go by, and he can see it coming as well as you can.
  const eager = g.mood === "still" && !looksUp(sim, g) && l.state === "cling" && l.tension >= LINE.TAUT && off < 1 && off > -16;
  g.watches = approach(g.watches, eager ? 1 : 0, dt * 4);
  const caught = (): void => {
    // The one at the door only sees you back to your place. After him you have been told.
    if (overLanding(sim, g) || hurt(sim, "maitre")) stopThrow(sim, -20);
  };
  const fold = (): void => {
    g.mood = "folds";
    g.clock = FOLD;
  };
  if (g.mood === "folds") {
    // While his hands are full, anybody could walk by. Somebody has.
    if (!g.passed && off > 2.5 && l.invulnerable <= 0) {
      g.passed = true;
      tell(sim, g, "outdone");
    }
    g.clock -= dt;
    if (g.clock <= 0) g.mood = "still";
    return;
  }
  if (g.mood === "still") {
    if (looksUp(sim, g)) return;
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
  if (seen && off > -11 && off < 6) caught();
}

/** Head, then forty units of slippers, then a tail. Nothing gets past while any of him is there. */
export function stepLongGuest(sim: Sim, g: LongGuest, dt: number): void {
  const { larva: l } = sim;
  const { BODY, SPEED, WARN } = GUESTS.LONG;
  if (!g.awake) {
    if (g.y - l.y >= 16) return;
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
  const { REACH, SPEED, TAKES } = GUESTS.GRABBER;
  if (!g.on) {
    const off = g.y - l.y;
    if (sim.way.slack && l.state === "cling" && off > 0 && off < REACH) g.home += clamp(lineX(sim, g.y) - g.home, -SPEED * dt, SPEED * dt);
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
