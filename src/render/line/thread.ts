/**
 * The line from her palps to you, and everything it says: how tight it is, when
 * she is about to pull it, when it is more than a grip could hold, and that it
 * is over. Before any of that it is the title.
 */
import { clamp01, damp, distance, ease, lerp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Charge } from "../../sim/larva/charge.ts";
import { covers, guarding } from "../../sim/weaver/guard.ts";
import { isSlack } from "../../sim/weaver/moves.ts";
import { LINE, RESCUE, SLIME } from "../../sim/tuning.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, INK, RED } from "../palette.ts";
import type { Along } from "./fray.ts";
import { drawBeads, drawFibres, drawParted, drawPulse } from "./fray.ts";
import { Ripple } from "./ripple.ts";
import { ROPE, Rope } from "./rope.ts";
import { LOOKS, Steps, breaking, drawBars, drawHum } from "./step.ts";
import { Lullaby } from "./lullaby.ts";
import { Strung } from "./strung.ts";
import { Verdict } from "./verdict.ts";
import { RUNNING_TWIST, Winding } from "./winding.ts";
import { drawWord } from "./wordmark.ts";

/** Seconds for the word to pull out straight. */
const UNRAVELS = 0.75;
/** How tight it is by the time the last of the slack is out of it: just before it is any use to you. */
const STRAIGHT = 0.42;
/** How ready to throw you it looks at each step, for the light it casts. */
const GLEAM = [0, 0.6, 0.85, 1] as const;
/** How many beads long the bands are on a line she is about to haul on. Not everybody can tell red from gold, and one says hold on and the other let go. */
const BAND = 2;
/** Turns of its plies round each other in a unit of it. The word is wound the same. */
export const TWIST = 4.6;
/** Where its shadow falls on what is behind it: down and to the right, as for everything on the walls. */
const [CAST_X, CAST_Y] = [0.17, -0.26];

export class Thread {
  /** 0 the word is written, 1 it has been pulled out into the line. */
  unravelled = 0;
  /** How ready it is to throw you, 0 to 1. */
  gold = 0;
  /** Which way it leaves you, a unit long. */
  readonly lead: Point = { x: 0, y: 1 };
  /** How far down it her intent has come, 0 to 1. */
  private red = 0;
  private hum = 0;
  /** How much of it can be seen at each height. In the dark she has hold of the end you cannot (weaver/nightEyes.ts). */
  shows: (y: number) => number = () => 1;
  /** How much more of it there is than there is between you. */
  private slack = 0;
  /** Seconds since it parted. */
  private parted = Infinity;
  private pulled = false;
  private readonly rope = new Rope();
  private readonly ripple = new Ripple();
  private readonly verdict = new Verdict();
  private readonly steps = new Steps();
  private readonly winding = new Winding();
  private readonly strung = new Strung();
  private readonly lullaby = new Lullaby();
  /** The rope as it is drawn this frame: x and y in turn. */
  private readonly path = new Float64Array(ROPE * 2);
  private readonly along: Along = (u) => this.at(u);

  reset(): void {
    this.unravelled = 0;
    this.pulled = false;
    this.parted = Infinity;
    this.slack = this.red = this.gold = 0;
    this.rope.clear();
    this.ripple.clear();
    this.verdict.reset();
    this.steps.reset();
    this.winding.reset();
  }

  /** It has just reached this step. */
  step(charge: Charge): void {
    this.steps.reach(charge);
    if (charge === 1) this.ripple.settle();
  }

  /** The first pull on it. */
  pull(): void {
    this.pulled = true;
  }
  /** It is the line already, with no word to undo. */
  straighten(): void {
    this.unravelled = 1;
  }
  snap(): void {
    this.parted = 0;
  }

  /** Something has struck it `u` of the way from her to you, this hard. */
  pluck(u: number, k: number): void {
    this.ripple.pluck(u, k);
  }
  /** The same, wherever along it that is. */
  pluckAt(x: number, y: number, k: number): void {
    const { beads } = this.rope;
    let near = Infinity;
    let at = 0;
    beads.forEach((p, i) => {
      const d = distance(p.x - x, p.y - y);
      if (d < near) {
        near = d;
        at = i;
      }
    });
    this.ripple.pluck(at / (ROPE - 1), k);
  }

  /** `hers` is where she holds it and `yours` where you do. */
  update(sim: Sim, hers: Point, yours: Point, dt: number, simDt: number): void {
    if (this.strung.update(sim)) this.rope.clear();
    const hand = this.strung.on ? this.strung.hand : hers;
    const l = sim.larva;
    const held = l.state === "cling";
    if (this.pulled && this.unravelled < 1) this.unravelled = Math.min(1, this.unravelled + dt / UNRAVELS);
    this.parted += simDt;

    this.steps.update(sim, dt);
    this.winding.update(sim, dt);
    // With her claw over you there is nothing good in letting go, however tight it is.
    const gleam = held ? GLEAM[this.steps.charge] * (sim.phase === "duel" && covers(sim, l.side) && guarding(sim) ? 0.3 : 1) : 0;
    this.gold += (gleam - this.gold) * damp(30, dt);
    this.redden(sim, dt);
    this.hum += simDt * (26 + 70 * (l.tension + l.overfill));
    this.verdict.update(sim, dt);

    const apart = distance(hand.x - yours.x, hand.y - yours.y);
    // Pulled taut it snaps straight: nothing of it is left lying about.
    this.slack = held && this.steps.charge > 0 ? 0 : this.slack + (slackOf(sim) - this.slack) * damp(9, simDt);
    // In the air there is always a little more of it than she can get in at once.
    const length = Math.max(apart * (1 + this.slack), l.state === "air" && !this.strung.on && !sim.reeling && !sim.rescue ? lerp(apart, 7.8, 0.4) : 0);
    // Whoever is taking it in takes in all of it, and leaves no heap of it by the way.
    const taken = sim.reeling || !!sim.rescue || l.state === "fling" || l.state === "soar" || l.state === "hauled" || l.state === "zip" || sim.weaver.mode === "reel" || l.slime > 0;
    // All the way down there is nothing in it, and it goes up past you.
    this.rope.weight = sim.phase === "fall" ? -3 : 1;
    this.lullaby.update(sim, dt);
    this.rope.step(hand, yours, length, taken ? 0.94 : held ? 0.5 : 0.45, simDt);
    this.ripple.update(held ? 0.25 + l.tension * 0.75 : 0.3, simDt);
    this.findLead(yours);
  }

  /** How far down it her intent has come: exactly as far as the simulation says. */
  private redden({ larva: l, mouth: m, weaver: w }: Sim, dt: number): void {
    if (w.mode === "yankWindup") this.red = clamp01((w.modeTime / w.modeLength) * 1.04);
    else if (w.mode === "yank") this.red = 1;
    else if (w.mode === "reel" && l.slime > 0) this.red = 0.25 + 0.75 * clamp01(1 - distance(m.x - l.x, m.y - l.y) / LINE.HANG);
    else this.red *= Math.exp(-9 * dt);
  }

  private findLead(yours: Point): void {
    const { beads } = this.rope;
    const near = beads[ROPE - 6] as Point;
    const far = beads[0] as Point;
    const dn = distance(near.x - yours.x, near.y - yours.y) || 1;
    const df = distance(far.x - yours.x, far.y - yours.y) || 1;
    const x = (near.x - yours.x) / dn + ((far.x - yours.x) / df) * 0.7;
    const y = (near.y - yours.y) / dn + ((far.y - yours.y) / df) * 0.7;
    const d = distance(x, y);
    if (d < 0.05) return;
    this.lead.x = x / d;
    this.lead.y = y / d;
  }

  /** `morning` is how long it has been since she fell. */
  draw(s: ShapeBatch, sim: Sim, hand: Point, morning: number, t: number): void {
    if (this.unravelled < 1) {
      drawWord(s, hand.y === 0 ? sim.mouth : hand, sim.larva, this.rope.beads, this.unravelled, t);
      return;
    }
    // She has no more use for it, and you have another.
    if (sim.kept && sim.act === "won") return;
    const falling = sim.weaver.mode === "fall" || sim.act === "won";
    if ((sim.rescue && sim.weaver.modeTime < RESCUE.FALL) || falling || sim.act === "lost" || sim.larva.state === "dead") {
      const fade = sim.act === "won" ? Math.max(0, 1 - morning) : 1;
      const age = Math.min(this.parted, 9);
      drawParted(s, hand, falling ? 1 : -1, age, fade, t);
      drawParted(s, sim.larva, falling ? -1 : 1, age, fade, t + 2);
    } else {
      this.drawLive(s, sim, t);
      if (sim.rescue?.caught) {
        const u = (sim.weaver.modeTime - RESCUE.FALL) / (RESCUE.TIED - RESCUE.FALL);
        const { x, y } = sim.larva;
        // Her needles lay three turns around the grub, then pull them tight.
        for (let i = 0; i < 3; i++) {
          const k = ease(u * 3 - i) * (1 - ease((u - 1) * 3));
          if (!k) continue;
          const h = y - 0.18 - i * 0.19;
          s.cord(x - 0.48, h, x - 0.48 + 0.96 * k, h + 0.12, 0.055, 0.055, BONE, k, 0.1, 0, TWIST);
        }
      }
    }
  }

  private drawLive(s: ShapeBatch, sim: Sim, t: number): void {
    const l = sim.larva;
    const { mode } = sim.weaver;
    const { steps } = this;
    const held = l.state === "cling";
    const tense = held || sim.act === "finale" ? l.tension : 0;
    /** 0..1 as a line goes past what a grip could hold. */
    const beyond = held ? clamp01(l.overfill / SLIME.MAX_OVERFILL) : 0;
    /** 0..1 as you run out of grip. */
    const fray = held ? Math.max(clamp01(l.strainTime / LINE.GRIP_TIME), beyond * 0.8) : 0;
    // Her intent runs down it before she hauls, and is all along it once she does.
    const coming = mode === "yankWindup";
    this.layPath(sim, tense, fray, coming);
    if (this.strung.on) this.strung.draw(s, sim, t);
    this.lullaby.draw(s, this.along, this.shows);

    const { red, path } = this;
    const anger = coming || mode === "yank" ? 1 : mode === "reel" ? 0.35 + 0.65 * red : red;
    const swell = steps.swell;
    for (let i = 0; i < ROPE - 2; i += 2) {
      s.cast((path[i * 2] as number) + CAST_X, (path[i * 2 + 1] as number) + CAST_Y, (path[i * 2 + 4] ?? l.x) + CAST_X, (path[i * 2 + 5] ?? l.y) + CAST_Y, 0.15, 0.15, 0.36 * this.shows(path[i * 2 + 1] as number));
    }
    let far = -this.winding.run;
    const twist = this.winding.moving > 0.3 ? RUNNING_TWIST : TWIST;
    for (let i = 0; i < ROPE - 1; i++) {
      const x0 = path[i * 2] as number;
      const y0 = path[i * 2 + 1] as number;
      const x1 = path[i * 2 + 2] as number;
      const y1 = path[i * 2 + 3] as number;
      const u = i / (ROPE - 1);
      const seen = this.shows(y1);
      const charge = steps.at(u);
      const look = LOOKS[charge] as (typeof LOOKS)[number];
      const k = red > 0.01 && (!coming || u <= red) ? anger : 0;
      // Too much light would burn her red out to gold, which says the opposite.
      const clear = 1 - k;
      if (look.glow > 0) s.glowLine(x0, y0, x1, y1, 0.3, 0.3, look.colour, (look.glow + 0.12 * swell) * clear * seen);
      const dark = k > 0.5 && Math.floor(i / BAND) % 2 === 0;
      const width = look.width * (1 + 0.7 * swell);
      const thick = k > 0.5 ? width * (dark ? 1.65 : 1.3) : width;
      const colour = dark ? INK : k > 0 ? mix3(look.colour, RED, k) : look.colour;
      s.cord(x0, y0, x1, y1, thick, thick, colour, seen, dark ? 0 : look.self * clear + k * 0.3, far, twist, look.fuzz + 0.9 * fray);
      if (k > 0 && !dark) s.glowLine(x0, y0, x1, y1, 0.3, 0.3, RED, 0.17 * k);
      far += distance(x1 - x0, y1 - y0);
    }
    // It ends in your hands, or at the edge of the ball you are rolled into: the turns round you are the body's.
    const charge = steps.charge;
    const look = LOOKS[charge] as (typeof LOOKS)[number];

    // Dew is for a slack line, and for a light to be seen in.
    if (charge === 0 && this.shows(Infinity) > 0.5) drawBeads(s, this.along, tense, 0, false, look.colour, t);
    if (anger < 0.5) {
      if (charge === 2) drawHum(s, this.along, look.colour, t);
      if (charge === 3) drawBars(s, this.along, breaking(sim), t);
    }
    if (fray > 0.08) drawFibres(s, this.along, fray, look.colour, t);
    steps.drawRun(s, this.along);
    this.winding.draw(s, sim, this.along, far + this.winding.run, t);
    // The rope runs from her to you; the verdict counts from your end.
    this.verdict.draw(s, sim, (u) => this.at(1 - u), t);
    if (coming) drawPulse(s, this.along, red, t);
  }

  /** The rope, pulled straight from your end up as you take the slack out of it, with whatever is running through it. */
  private layPath(sim: Sim, tense: number, fray: number, coming: boolean): void {
    const { beads } = this.rope;
    const { off } = this.ripple;
    const { path, red } = this;
    const a = beads[0] as Point;
    const b = beads[ROPE - 1] as Point;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = distance(dx, dy) || 1;
    const nx = -dy / d;
    const ny = dx / d;
    const { charge } = this.steps;
    const held = sim.larva.state === "cling";
    const front = (tense / STRAIGHT) * 1.4;
    // It lies dead still when it is only taut, and trembles when it is full.
    const amp = charge >= 2 ? (charge === 2 ? 0.045 : 0.06) + 0.08 * fray : 0;
    // Loose on a wall, it sags: downward, or in toward the shaft when it hangs upright.
    const sag = held && charge === 0 && sim.act !== "finale" ? 1.15 - 0.45 * clamp01(tense / LINE.TAUT) : 0;
    const down = (Math.abs(ny) > 0.25 ? -Math.sign(ny) : -sim.larva.side * Math.sign(nx)) || 1;
    const low = Math.sin(this.hum);
    const high = Math.sin(this.hum * 1.7);
    for (let i = 0; i < ROPE; i++) {
      const u = i / (ROPE - 1);
      const p = beads[i] as Point;
      const straight = sim.act === "finale" ? clamp01(tense * 3) : held && charge > 0 ? 1 : ease((front - (1 - u)) / 0.4) * 0.85;
      let v = Math.sin(u * Math.PI * 3) * low * amp + Math.sin(u * Math.PI * 7 + 1) * high * amp * 0.4 * Math.min(1, (1 - u) * 9);
      v += (off[i] as number) + down * sag * Math.sin(u * Math.PI);
      if (coming) v += bulge(u - red) * Math.min(1, (1 - u) * 8) * Math.min(1, u * 8);
      path[i * 2] = p.x + (a.x + dx * u - p.x) * straight + nx * v;
      path[i * 2 + 1] = p.y + (a.y + dy * u - p.y) * straight + ny * v;
    }
  }

  /** The point this far along the drawn line, from her to you. */
  private at(u: number): Point {
    const r = clamp01(u) * (ROPE - 1);
    const i = Math.min(ROPE - 2, Math.floor(r));
    const k = r - i;
    const p = this.path;
    return {
      x: (p[i * 2] as number) * (1 - k) + (p[i * 2 + 2] as number) * k,
      y: (p[i * 2 + 1] as number) * (1 - k) + (p[i * 2 + 3] as number) * k
    };
  }
}

/** What her pull looks like on its way down: one hump, leaning into where it is going. */
const bulge = (d: number): number => 0.3 * Math.exp(-(((d + 0.012) * 26) ** 2)) - 0.16 * Math.exp(-(((d - 0.05) * 24) ** 2));

/** How much is left lying about, against the distance between you. */
function slackOf(sim: Sim): number {
  const { larva: l } = sim;
  if (sim.phase === "fall") return 0.6;
  if (isSlack(sim) && !sim.reeling) return 0.42;
  if (l.state === "cling") return 0.085 * (1 - ease(l.tension / STRAIGHT));
  return l.state === "fling" || l.state === "hauled" ? 0.09 : l.state === "tumble" ? 0.12 : 0.025;
}
