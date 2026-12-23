/**
 * The line from her palps to you, and everything it says: how tight it is, when
 * she is about to pull it, when it is more than a grip could hold, and that it
 * is over. Before any of that it is the title.
 */
import { clamp01, damp, distance } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import { LINE, SLIME } from "../../sim/tuning.ts";
import type { Rgb } from "../engine/colour.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { BONE, GOLD, PALE, RED } from "../palette.ts";
import { ROPE, Rope } from "./rope.ts";
import { Verdict } from "./verdict.ts";
import { drawWord } from "./wordmark.ts";

/** Seconds for the word to pull out straight. */
const UNRAVELS = 0.75;

export class Thread {
  /** 0 the word is written, 1 it has been pulled out into the line. */
  unravelled = 0;
  /** How ready it is to throw you, 0 to 1. */
  gold = 0;
  /** How far down it her intent has come, 0 to 1. */
  private red = 0;
  private hum = 0;
  /** 1 the moment it parts, and fades. */
  private snapped = 0;
  private pulled = false;
  private readonly rope = new Rope();
  private readonly verdict = new Verdict();
  /** The rope as it is drawn this frame: x and y in turn. */
  private readonly path = new Float64Array(ROPE * 2);

  reset(): void {
    this.unravelled = 0;
    this.pulled = false;
    this.snapped = 0;
    this.rope.clear();
    this.verdict.reset();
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
    this.snapped = 1;
  }

  /** `hand` is where she holds it. */
  update(sim: Sim, hand: Point, dt: number, simDt: number): void {
    const l = sim.larva;
    const w = sim.weaver;
    if (this.pulled && this.unravelled < 1) this.unravelled = Math.min(1, this.unravelled + dt / UNRAVELS);
    this.snapped = Math.max(0, this.snapped - dt * 0.5);

    this.gold += ((l.state === "cling" ? clamp01((l.tension - 0.2) / 0.66) : 0) - this.gold) * damp(12, dt);
    if (w.mode === "yankWindup") this.red = clamp01((w.modeTime / w.modeLength) * 1.04);
    else if (w.mode === "yank") this.red = 1;
    else if (w.mode === "reel" && l.slime > 0) this.red = 0.25 + 0.75 * clamp01(1 - distance(sim.mouth.x - l.x, sim.mouth.y - l.y) / LINE.HANG);
    else this.red *= Math.exp(-9 * dt);
    this.hum += dt * (30 + 90 * (l.tension + l.overfill));

    this.verdict.update(sim, dt);
    const apart = distance(hand.x - l.x, hand.y - l.y);
    const slack = l.state === "cling" ? 1 + 0.035 * (1 - clamp01(l.tension * 2.2)) : l.state === "fling" || l.state === "hauled" ? 1.12 : 1.02;
    this.rope.step(hand, l, Math.max(apart * slack, l.state === "air" ? 7.6 : 0), simDt);
  }

  /** `morning` is how long it has been since she fell. */
  draw(s: ShapeBatch, sim: Sim, hand: Point, morning: number, t: number): void {
    if (this.unravelled < 1) {
      drawWord(s, hand.y === 0 ? sim.mouth : hand, sim.larva, this.rope.beads, this.unravelled, t);
      return;
    }
    // She has no more use for it, and you have another.
    if (sim.kept && sim.act === "won") return;
    const over = sim.act === "won" || sim.act === "lost" || sim.weaver.mode === "fall";
    if (over || this.snapped > 0 || sim.larva.state === "dead") this.drawSnapped(s, sim, hand, morning, t);
    else this.drawLive(s, sim, t);
  }

  private drawLive(s: ShapeBatch, sim: Sim, t: number): void {
    const l = sim.larva;
    const mode = sim.weaver.mode;
    const held = l.state === "cling";
    const tense = held || sim.act === "finale" ? l.tension : 0;
    /** 0..1 as a glued line goes past what a grip could hold. */
    const beyond = held ? clamp01(l.overfill / SLIME.MAX_OVERFILL) : 0;
    this.layPath(sim, tense, beyond);

    const gold = sim.act === "finale" ? 0 : this.gold;
    const taut = held && l.tension >= LINE.TAUT;
    const full = held && l.tension >= LINE.FULL;
    const colour = mix3(mix3(BONE, [1.0, 0.7, 0.36], gold * 0.85), PALE, beyond);
    const width = 0.036 + 0.014 * tense + 0.03 * beyond;
    const { red, path } = this;
    // Her intent runs down it before she hauls, and is all along it once she does.
    const coming = mode === "yankWindup";
    const anger = coming || mode === "yank" ? 1 : mode === "reel" ? 0.35 + 0.65 * red : red;
    for (let i = 0; i < ROPE - 1; i++) {
      const [x0, y0, x1, y1] = [path[i * 2], path[i * 2 + 1], path[i * 2 + 2], path[i * 2 + 3]] as [number, number, number, number];
      if (taut) s.glowLine(x0, y0, x1, y1, 0.2 + 0.25 * beyond, 0.2 + 0.25 * beyond, GOLD, 0.03 + 0.09 * gold + (full ? 0.05 : 0) + 0.1 * beyond);
      const k = red > 0.01 && (!coming || i / (ROPE - 1) <= red) ? anger : 0;
      s.line(x0, y0, x1, y1, width, width, k > 0 ? mix3(colour, RED, k) : colour, 1, 0.1 + gold * 0.2 + k * 0.3 + beyond * 0.5);
      if (k > 0) s.glowLine(x0, y0, x1, y1, 0.3, 0.3, RED, 0.17 * k);
    }
    this.drawDew(s, tense, gold, full, colour, t);
    // The rope runs from her to you; the verdict counts from your end.
    this.verdict.draw(s, sim, (u) => this.at(1 - u), t);
    if (coming) {
      const { x, y } = this.at(red);
      s.glow(x, y, 0.95, RED, 0.6);
      s.ball(x, y, 0.1, RED, 0, 0, 1.4);
    }
  }

  /** The rope pulled as straight as it is tight, and humming. */
  private layPath(sim: Sim, tense: number, beyond: number): void {
    const l = sim.larva;
    const a = this.rope.beads[0] as Point;
    const dx = l.x - a.x;
    const dy = l.y - a.y;
    const d = distance(dx, dy) || 1;
    const nx = -dy / d;
    const ny = dx / d;
    const straight = clamp01(tense * 3);
    const amp = tense > 0.3 ? (0.035 + 0.1 * Math.max(0, l.strainTime / LINE.GRIP_TIME) + 0.07 * beyond) * tense : 0;
    const low = Math.sin(this.hum);
    const high = Math.sin(this.hum * 1.7);
    for (let i = 0; i < ROPE; i++) {
      const u = i / (ROPE - 1);
      const p = this.rope.beads[i] as Point;
      const v = Math.sin(u * Math.PI * 3) * low * amp + Math.sin(u * Math.PI * 7 + 1) * high * amp * 0.4;
      this.path[i * 2] = p.x + (a.x + dx * u - p.x) * straight + nx * v;
      this.path[i * 2 + 1] = p.y + (a.y + dy * u - p.y) * straight + ny * v;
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

  /** Beads gather toward you as it tightens, and sing when it is full. */
  private drawDew(s: ShapeBatch, tense: number, gold: number, full: boolean, colour: Rgb, t: number): void {
    for (let i = 0; i < 9; i++) {
      const u = (i + 0.7) / 9.6;
      const { x, y } = this.at(u + (1 - u) * 0.12 * tense);
      const twinkle = 0.6 + 0.4 * Math.sin(t * (3 + tense * 16) + i * 2.4);
      const r = 0.05 + 0.03 * ((i * 7) % 3) * 0.5 + 0.02 * gold;
      s.ball(x, y - 0.02, r, colour, 0.6, 1.0, 0.25 + gold * 0.9 * twinkle);
      if (full) s.glow(x, y, 0.42, GOLD, 0.32 * twinkle);
    }
  }

  /** Two loose ends recoil from where it parted. */
  private drawSnapped(s: ShapeBatch, sim: Sim, hand: Point, morning: number, t: number): void {
    const l = sim.larva;
    const age = 1 - this.snapped;
    const fade = sim.act === "won" ? Math.max(0, 1 - morning) : 1;
    const end = ({ x, y }: Point, dir: number): void => {
      let px = x;
      let py = y;
      const len = 3.4 - age * 1.4;
      for (let i = 1; i <= 14; i++) {
        const u = i / 14;
        const nx = x + Math.sin(u * 7 + t * 5) * 0.55 * u * (1 - age * 0.4);
        const ny = y + dir * len * u;
        s.line(px, py, nx, ny, 0.036, 0.036, BONE, (1 - u * 0.6) * fade, 0.15);
        px = nx;
        py = ny;
      }
    };
    end(hand, sim.weaver.mode === "fall" ? 1 : -1);
    end(l, sim.act === "lost" || l.state === "dead" ? 1 : -1);
  }
}
