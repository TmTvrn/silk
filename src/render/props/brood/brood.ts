/** Her young, let down on threads: all of them, and those that have lately lost theirs. */
import { clamp01, distance, vary } from "../../../shared/math.ts";
import type { Brood } from "../../../sim/types.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { BONE, RED } from "../../palette.ts";
import { Memories } from "../memories.ts";
import type { Senses } from "../senses.ts";
import type { View } from "../view.ts";
import { BroodMind } from "./broodMind.ts";
import type { Bearing } from "./drawSpiderling.ts";
import { drawSpiderling } from "./drawSpiderling.ts";
import type { Faller } from "./dropped.ts";
import { Dropped, flailing } from "./dropped.ts";

const sizeOf = (id: number): number => 0.9 + vary(id, 11) * 0.2;

/** Filled in afresh for each. */
const bearing: Bearing = {
  id: 0, clock: 0, splay: 0, hide: 0, reach: 0, beg: 0, pose: 0, tuck: 0, reel: 0, grip: 0, gazeX: 0, gazeY: 0, lids: 0, trail: 0, foot: 0, tap: 0, wind: 0
};

/** Where one of them is, which way up, and how it is squashed. */
export interface Hung {
  x: number;
  y: number;
  angle: number;
  size: number;
  squash: number;
  /** Where its thread leaves it, if it is a puppet. */
  tailX: number;
  tailY: number;
}
const hung: Hung = { x: 0, y: 0, angle: 0, size: 1, squash: 0, tailX: 0, tailY: 0 };

/** Told how each of those that are modelled holds itself. Both are used again for the next. */
export type Poses = (hung: Hung, bearing: Bearing, falling: Faller | null) => void;

export class BroodLife {
  /** There are puppets for those who come from now on. */
  modelled = false;
  /** Told how far the shaft is from where the game has it, just before the picture is taken. */
  follow: (lag: number) => void = () => undefined;
  private readonly dropped = new Dropped();
  private readonly minds: Memories<Brood, BroodMind>;
  private now: Senses;

  constructor(now: Senses) {
    this.now = now;
    this.minds = new Memories((b) => {
      const m = new BroodMind(b, now.floor);
      m.modelled = this.modelled;
      return m;
    }, (m) => {
      this.dropped.add(m, now);
      now.scare(m.x, m.y, 0.8);
    });
  }
  clear(): void {
    this.minds.clear();
    this.dropped.clear();
  }

  update(brood: readonly Brood[], scrollSpeed: number): void {
    this.minds.update(brood, (b, m) => {
      m.update(b, this.now, nearest(brood, b));
    });
    this.dropped.update(this.now.dt, scrollSpeed);
  }

  /** Puts everybody who shows and is modelled in place. Those who were here before their puppets were change over out of sight. */
  pose(brood: readonly Brood[], view: View, to: Poses): void {
    for (const b of brood) {
      const m = this.minds.of(b);
      if (!view.shows(b.y, 2.5)) m.modelled = this.modelled;
      else if (m.modelled) {
        hang(b, m);
        to(hung, bearing, null);
        m.tailX = hung.tailX;
        m.tailY = hung.tailY;
      }
    }
    for (const f of this.dropped.items) {
      if (!f.modelled || !view.shows(f.y, 2)) continue;
      hung.x = f.x;
      hung.y = f.y;
      hung.angle = f.angle;
      hung.size = sizeOf(f.id);
      hung.squash = flailing(f, bearing);
      to(hung, bearing, f);
    }
  }
  /** Back to being drawn, all of them, wherever they are. */
  unmodel(): void {
    this.modelled = false;
    this.minds.clear();
    this.dropped.clear();
  }

  draw(s: ShapeBatch, brood: readonly Brood[], view: View): void {
    this.follow(s.offsetY);
    for (const b of brood) if (view.shows(b.y, 2)) drawHung(s, b, this.minds.of(b), view);
  }
  /** Eyes that burn a little, over the picture. */
  drawOver(s: ShapeBatch, brood: readonly Brood[], view: View): void {
    for (const b of brood) {
      const m = this.minds.of(b);
      if (!m.modelled || !view.shows(b.y, 2)) continue;
      hang(b, m);
      const { angle, size, x, y } = hung;
      s.glow(x + Math.sin(angle) * 0.2 * size, y - Math.cos(angle) * 0.2 * size, 0.5 * size, RED, 0.06 * (1 - bearing.lids));
    }
  }
  drawFalling(s: ShapeBatch): void {
    this.dropped.draw(s, bearing);
  }
}

/** Whoever is close enough to be worth looking at. */
function nearest(brood: readonly Brood[], b: Brood): Brood | null {
  let best: Brood | null = null;
  let least = 5.5;
  for (const n of brood) {
    if (n === b) continue;
    const d = distance(n.x - b.x, n.y - b.y);
    if (d >= least) continue;
    least = d;
    best = n;
  }
  return best;
}

/** Works out how one of them hangs, in `bearing` and `hung`. */
function hang(b: Brood, m: BroodMind): void {
  const topsy = m.temper === "topsy";
  hung.x = b.x;
  hung.y = b.y + m.bob.at * 0.5 + m.climbed * 0.24;
  hung.angle = m.swing.at + (topsy ? Math.PI : m.asking * m.round * 2.6);
  hung.size = sizeOf(b.id);
  hung.squash = m.bob.at * 0.4 + m.doze * Math.sin(m.clock * 1.5) * 0.03;
  bearing.id = b.id;
  bearing.clock = m.clock;
  bearing.splay = m.temper === "shy" ? m.fear * 0.35 : clamp01(m.fear * 1.15);
  bearing.hide = m.hide;
  bearing.reach = m.reach;
  bearing.beg = m.arms;
  bearing.pose = m.pose;
  bearing.tuck = m.doze * 0.92;
  bearing.reel = m.temper === "spinner" ? (1 - clamp01(m.fear * 2)) * 0.95 : m.climbed > 0.04 ? 0.9 : 0;
  bearing.grip = topsy ? 1 : 0;
  bearing.gazeX = m.gazeX;
  bearing.gazeY = m.gazeY;
  bearing.lids = Math.max(m.doze, m.hide > 0.8 ? 1 : 0, Math.sin(m.blink * Math.PI));
  bearing.trail = m.trail.at;
  bearing.foot = m.foot;
  bearing.tap = m.tap;
  bearing.wind = b.age * 0.07 - m.climbed * 0.2;
}

function drawHung(s: ShapeBatch, b: Brood, m: BroodMind, view: View): void {
  hang(b, m);
  const topsy = m.temper === "topsy";
  const { angle, size, squash, y } = hung;
  // The thread comes off its tail, or goes through its fingers.
  const hold = topsy ? 0.94 : 0.8;
  const tail = topsy ? m.swing.at : angle;
  const loose = m.modelled && !topsy;
  const tx = loose ? m.tailX : b.x - Math.sin(tail) * hold;
  s.line(tx, loose ? m.tailY : y + Math.cos(tail) * hold, b.x + tx * 0.02, view.high + 2, 0.022, 0.018, BONE, 0.6);
  if (topsy) s.line(tx, y + hold, b.x + Math.sin(m.clock) * 0.05, y - 0.72, 0.022, 0.016, BONE, 0.5);
  if (m.modelled) s.shade(b.x, y, 1.05 * size, 0.34);
  else drawSpiderling(s, b.x, y, angle, size, squash, bearing);
}
