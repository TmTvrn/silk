/** Turns the state of the fight into a picture. */
import type { Sim } from "../sim/sim.ts";
import type { Dir, SimEvent } from "../sim/types.ts";
import { PERCH } from "../sim/sim.ts";
import { ARENA, DROP, LARVA, LINE, SLIME, SOAR } from "../sim/tuning.ts";
import { drawFlock, drawKept } from "./ending.ts";
import { WET, drawBrood, drawCocoon, drawLantern, drawMoth, drawPatch, drawThorn, drawThorns } from "./fauna.ts";
import { drawCar, drawSpars } from "./hazards.ts";
import { Fx } from "./fx.ts";
import type { GL } from "./gl.ts";
import { LarvaRig } from "./larvaRig.ts";
import { Hotel } from "./hotel.ts";
import { BONE, FLOOR_MOODS, GOLD, INK, MOODS, PALE, RED, mix3 } from "./palette.ts";
import type { Light, Rgb } from "./shapes.ts";
import { Shapes } from "./shapes.ts";
import type { Mood } from "./stage.ts";
import { Stage } from "./stage.ts";
import { WeaverRig } from "./weaverRig.ts";
import { DOT, writeWord } from "./wordmark.ts";

const PTS = 380;
const ROPE = 40;

/** A thorn that has lost the wall. */
interface Faller {
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  w: number;
  side: Dir;
  id: number;
}
/** Somebody you freed, on their way up and out. */
interface Flyer {
  x: number;
  y: number;
  vx: number;
  t: number;
  id: number;
}
interface Trail {
  x: number;
  y: number;
  t: number;
  k: number;
}

const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

const cloneMood = (m: Mood): Mood => ({ ...m });

export class Scene {
  readonly fx = new Fx();
  readonly weaver = new WeaverRig();
  readonly larva: LarvaRig;
  reduced = false;
  /** 0 the word is written, 1 it has been pulled out into the line. */
  unravel = 0;
  private pulled = false;
  private gl: GL;
  private stage: Stage;
  private shapes: Shapes;
  private hotel: Hotel;
  private mood: Mood = cloneMood(MOODS.sleep);
  private view = new Float32Array(4);
  private t = 0;
  private trauma = 0;
  private punch = 0;
  private punchX = 0;
  private punchY = 0;
  private camY = 0;
  private drain = 0;
  private flash: Light = { x: 0, y: 0, r: 5, k: 0, c: [1, 1, 1] };
  private fallers: Faller[] = [];
  private trail: Trail[] = [];
  private flyers: Flyer[] = [];
  /** 0..1, how fast the shaft is going by; it comes on at once and lets go slowly. */
  private rush = 0;
  /** Seconds since you never let go. */
  private kept = 0;
  /** How clear the line is, 0..1, and how far up it is until something is in the way. */
  private clear = 0;
  private blockAt = 0;
  private zoom = 1;
  /** The light flinches as she changes her mind. */
  private dim = 0;
  /** How far the drawn shaft is behind the simulated one, between two steps of it. */
  lag = 0;
  private rope: { x: number; y: number; px: number; py: number }[] = [];
  private danger = 0;
  private dangerX = 0;
  private sky = 0;
  private lineGold = 0;
  private lineRed = 0;
  private hum = 0;
  private snapped = 0;
  private skylight = 0;
  private moth = 0;
  private w = 0;
  private h = 0;
  private star: { x: number; y: number; t: number; k: number; a: number } | null = null;

  constructor(gl: GL, quality: number) {
    this.gl = gl;
    this.stage = new Stage(gl);
    this.shapes = new Shapes(gl);
    this.hotel = new Hotel(this.stage, quality);
    this.larva = new LarvaRig(0, -3.6);
  }

  resize(w: number, h: number): void {
    this.w = w;
    this.h = h;
    this.stage.resize(w, h);
  }

  /** A new fight keeps the painted shaft and resets everything alive. */
  reset(sim: Sim): void {
    this.larva.place(sim.larva.x, sim.larva.y);
    Object.assign(this.weaver, new WeaverRig());
    this.fx.bits = [];
    this.fallers = [];
    this.trail = [];
    this.flyers = [];
    this.rush = this.kept = this.clear = this.dim = 0;
    this.camY = 0;
    this.zoom = 1;
    this.rope = [];
    this.unravel = 0;
    this.pulled = false;
    this.trauma = this.punch = this.danger = this.snapped = this.skylight = this.moth = this.sky = 0;
    this.drain = 0;
    this.star = null;
    this.flash.k = 0;
    this.hotel.reset(sim);
    this.mood = cloneMood(this.targetMood(sim));
  }

  shake(k: number): void {
    this.trauma = Math.min(1, this.trauma + k * (this.reduced ? 0.35 : 1));
  }
  private kick(x: number, y: number, k: number): void {
    this.punch = Math.max(this.punch, k * (this.reduced ? 0.4 : 1));
    this.punchX = x;
    this.punchY = y;
  }
  private light(x: number, y: number, r: number, k: number, c: Rgb): void {
    // Full-screen flashes are the first thing to go for anyone who asked for less motion.
    this.flash = { x, y, r, k: this.reduced ? k * 0.35 : k, c };
  }

  on(e: SimEvent, sim: Sim): void {
    const fx = this.fx;
    const l = sim.larva;
    switch (e.k) {
      case "cling":
        this.larva.bump(0.8);
        fx.spray("dust", 5, e.x, e.y, -e.side, 0.2, 1.2, 0.5, 2.5, 0.7, 0.9, [0.5, 0.55, 0.6], 0);
        fx.spray("shard", 3, e.x, e.y, -e.side, 0.4, 0.8, 2, 6, 0.8, 0.07, [0.12, 0.12, 0.14], -26, 0.4);
        break;
      case "full":
        fx.spray("spark", 7, l.x, l.y, -l.side, 1, 1.4, 3, 9, 0.35, 0.05, GOLD, 0, 3);
        break;
      case "slip":
        this.larva.bump(1);
        fx.spray("silk", 6, e.x, e.y, -Math.sign(e.x), 0.5, 1.2, 2, 9, 0.9, 0.12, BONE, -10);
        this.shake(0.2);
        break;
      case "leap":
        fx.spray("dust", 5, e.x, e.y, -e.side, 0.4, 0.8, 1, 4, 0.5, 0.9, [0.5, 0.55, 0.6], 0);
        break;
      case "fling": {
        this.trail = [];
        const k = e.power;
        fx.spray("silk", 3 + Math.round(k * 6), e.x, e.y, e.side, -0.3, 1.2, 2, 8, 0.8, 0.1, BONE, -9);
        fx.spray("dust", 6, e.x, e.y, -e.side, -0.4, 1, 1, 5, 0.6, 1.1, [0.6, 0.6, 0.62], 0);
        if (k >= LINE.TAUT) this.light(e.x, e.y, 4, 0.7 * k, mix3(PALE, GOLD, 0.5));
        this.shake(0.12 * k);
        break;
      }
      case "hit":
        if (e.damage === 0) {
          fx.spray("dust", 4, e.x, e.y, -e.dx, -e.dy, 1.2, 1, 4, 0.4, 0.7, [0.4, 0.4, 0.45], 0);
          this.shake(0.1);
          break;
        }
        {
          const k = e.damage / 4;
          this.star = { x: e.x, y: e.y, t: 0, k: 0.5 + k * 0.7, a: Math.atan2(e.dy, e.dx) };
          this.light(e.x, e.y - 0.5, 7 + 5 * k, 1.1 + 1.6 * k, mix3(PALE, GOLD, 0.45));
          this.kick(e.x, e.y, 0.35 + 0.65 * k);
          this.shake(0.28 + 0.5 * k);
          fx.spray("spark", 12 + e.damage * 6, e.x, e.y, -e.dx, -e.dy, 1.25, 8, 34, 0.5, 0.055, mix3(PALE, GOLD, 0.6), -18, 2.2);
          fx.spray("shard", 5 + e.damage * 3, e.x, e.y, e.dx, e.dy, 1.3, 5, 20, 1.2, 0.17, INK, -34, 0.5);
          fx.spray("silk", 3 + e.damage * 2, e.x, e.y, -e.dx, e.dy, 1.6, 3, 12, 1.1, 0.13, BONE, -8);
        }
        break;
      case "crack":
        this.weaver.crack(e.index);
        break;
      case "leg": {
        const leg = this.weaver.legs[e.index];
        if (leg) {
          fx.spray("spark", 22, leg.hip[0], leg.hip[1], e.index < 4 ? -1 : 1, 0.5, 0.9, 6, 26, 0.8, 0.07, GOLD, -26, 1.4);
          fx.spray("mote", 10, leg.hip[0], leg.hip[1], 0, 1, 3, 1, 6, 1.1, 0.3, GOLD, -6);
        }
        this.weaver.sever(e.index, Math.sign(l.x - sim.weaver.x) * -0.2);
        this.shake(0.35);
        break;
      }
      case "wake":
        this.light(0, 7, 14, 1.5, PALE);
        this.shake(0.9);
        break;
      case "spit":
        fx.spray("spark", 8, e.x, e.y, Math.cos(sim.weaver.tilt - 1.57), -1, 0.7, 6, 16, 0.3, 0.05, PALE, 0, 3);
        this.shake(0.12);
        break;
      case "splat":
        fx.spray("goo", 8, e.x, e.y, -Math.sign(e.x), 0.4, 1.3, 3, 12, 0.7, 0.13, WET, -30, 1);
        break;
      case "drop":
        this.shake(0.2);
        break;
      case "land":
        this.shake(0.75);
        this.kick(e.x, e.y, 0.4);
        for (const s of [-1, 1]) fx.spray("dust", 14, e.x + s * 2, e.y - 3.4, s, 0.12, 0.42, 4, 34, 1.1, 1.5, [0.3, 0.3, 0.32], 2, 3);
        fx.spray("shard", 12, e.x, e.y - 2, 0, 1, 1.4, 6, 20, 1.1, 0.12, [0.13, 0.12, 0.13], -38, 0.4);
        break;
      case "yank":
        this.shake(e.held ? 0.45 : 0.3);
        if (e.held) {
          this.light(l.x, l.y, 5, 1.2, GOLD);
          fx.spray("dust", 8, l.x, l.y, -l.side, 0, 1, 1, 6, 0.8, 1.2, [0.6, 0.6, 0.6], 0);
        }
        break;
      case "hurt":
        this.larva.hurt();
        this.larva.bump(1);
        this.drain = 1;
        this.shake(0.6);
        this.kick(e.x, e.y, 0.3);
        this.light(e.x, e.y, 5, 1.6, RED);
        if (e.by === "spar" || e.by === "lift") {
          // Stopped dead: everything you were carrying goes on without you.
          this.rush = 0;
          this.shake(0.4);
          this.kick(e.x, e.y, 0.6);
          fx.spray("shard", 14, e.x, e.y + 0.4, 0, -1, 1.8, 4, 17, 1.2, 0.13, [0.1, 0.09, 0.1], -34, 0.4);
          fx.spray("spark", 14, e.x, e.y + 0.4, 0, -1, 1.7, 8, 26, 0.5, 0.055, mix3(PALE, RED, 0.5), -20, 2);
          for (const o of [-1, 1]) fx.spray("dust", 6, e.x + o, e.y, o, -0.2, 0.6, 3, 12, 0.9, 1.4, [0.55, 0.52, 0.5], 0, 2);
        }
        fx.spray("silk", 9, e.x, e.y, 0, 1, 3.1, 3, 13, 1.1, 0.13, BONE, -9);
        fx.spray("spark", 12, e.x, e.y, 0, 1, 3.1, 5, 18, 0.4, 0.05, RED, -10, 2);
        break;
      case "dead":
        this.snapped = 1;
        break;
      case "cut":
        fx.spray("shard", 6, e.x, e.y, 0, -1, 2.2, 2, 9, 0.9, 0.12, INK, -28, 0.5);
        fx.spray("silk", 3, e.x, e.y + 0.6, 0, 1, 1, 1, 6, 0.9, 0.11, BONE, -8);
        fx.spray("spark", 6, e.x, e.y, 0, 1, 3.1, 4, 12, 0.35, 0.045, PALE, 0, 3);
        break;
      case "latch":
        this.larva.bump(1);
        fx.spray("mote", 5, e.x, e.y, -e.side, 0, 1.4, 1, 4, 0.6, 0.26, GOLD, -2);
        this.light(e.x, e.y, 4, 0.5, GOLD);
        break;
      case "burst":
        if (e.fed) {
          this.light(e.x, e.y, 6, 1.7, GOLD);
          this.kick(e.x, e.y, 0.3);
          fx.spray("spark", 18, e.x, e.y, 0, 1, 3.1, 6, 22, 0.55, 0.06, mix3(GOLD, PALE, 0.3), -14, 2);
          // What was inside it finds its way to you.
          for (let i = 0; i < 14; i++) {
            const u = i / 14;
            fx.add("mote", e.x + (l.x - e.x) * u, e.y + (l.y - e.y) * u, 0, 0, 0.35 + u * 0.5, 0.34, GOLD, 0, 1);
          }
        }
        fx.spray("goo", 9, e.x, e.y, 0, 1, 3.1, 4, 14, 0.8, 0.14, [0.9, 0.5, 0.2], -30, 1);
        fx.spray("shard", 9, e.x, e.y, 0, 1, 3.1, 3, 13, 1, 0.13, INK, -30, 0.5);
        fx.spray("silk", 5, e.x, e.y + 0.6, 0, 1, 2, 2, 7, 1, 0.13, BONE, -6);
        break;
      case "shed":
        this.fallers.push({
          x: e.x - e.side * 0.5, y: e.y, vx: -e.side * (2 + Math.random() * 3), vy: 5 + Math.random() * 3,
          a: 0, w: e.side * (3 + Math.random() * 4), side: e.side, id: Math.round(e.y * 10)
        });
        fx.spray("dust", 6, e.x, e.y, -e.side, 0, 1, 1, 6, 0.7, 1, [0.5, 0.5, 0.52], 0);
        fx.spray("shard", 5, e.x, e.y, -e.side, 0.3, 1, 3, 10, 0.9, 0.1, INK, -30, 0.5);
        break;
      case "gummed":
        this.larva.bump(1);
        this.shake(0.25);
        this.light(e.x, e.y, 3.5, 0.6, PALE);
        fx.spray("goo", 12, e.x, e.y, -Math.sign(e.x), 0.4, 2, 3, 12, 0.7, 0.14, WET, -26, 1);
        break;
      case "wriggle":
        this.larva.heave();
        this.shake(0.09);
        fx.spray("goo", 4, e.x, e.y - 0.6, 0, 1, 3.1, 3, 9, 0.5, 0.1, WET, -26, 1);
        fx.spray("silk", 1, e.x, e.y - 0.6, 0, 1, 3.1, 2, 6, 0.8, 0.12, BONE, -10);
        break;
      case "tore":
        this.larva.bump(1);
        this.shake(e.by === "spikes" ? 0.4 : 0.25);
        this.light(e.x, e.y, 4, 0.9, PALE);
        fx.spray("goo", 16, e.x, e.y - 0.6, 0, 1, 3.1, 5, 17, 0.7, 0.15, WET, -28, 1);
        fx.spray("silk", 6, e.x, e.y - 0.6, 0, 1, 3.1, 3, 10, 1, 0.13, BONE, -8);
        break;
      case "mend":
        fx.spray("mote", 9, l.x, l.y - 0.6, 0, 1, 3.1, 0.5, 3, 0.9, 0.34, GOLD, 2);
        this.light(l.x, l.y, 4, 0.9, GOLD);
        break;
      case "floor":
        this.shake(0.45);
        // The doors have not been opened for a long time.
        for (const o of [-1, 1]) fx.spray("dust", 14, o * 4.6, 1.4, -o, -0.5, 1, 0.6, 5, 2, 1.5, [0.62, 0.6, 0.56], -3, 1.4);
        fx.spray("mote", 12, 0, -3, 0, 1, 1.6, 0.4, 2.4, 2.2, 0.16, this.mood.warm, 0.6, 0.6);
        break;
      case "climb":
        this.shake(0.3);
        for (const o of [-1, 1]) fx.spray("dust", 9, o * 9.4, 11, -o, -1, 0.9, 1, 6, 1.6, 1.4, [0.5, 0.5, 0.52], -6, 1);
        fx.spray("shard", 9, sim.weaver.x, 14, 0, -1, 1.2, 1, 7, 1.7, 0.1, INK, -24, 0.4);
        break;
      case "duel":
        // First her weight on the cables, then the dust she knocks loose, then her.
        this.shake(0.7);
        this.light(0, 15, 16, 1.3, mix3(PALE, RED, 0.25));
        for (let i = 0; i < 7; i++) fx.spray("dust", 5, -9 + i * 3, 15, 0, -1, 0.5, 6, 24, 1.5, 1.6, [0.5, 0.48, 0.48], -8, 1.1);
        fx.spray("shard", 16, 0, 15, 0, -1, 1.2, 4, 18, 1.8, 0.12, [0.12, 0.11, 0.12], -26, 0.3);
        break;
      case "half":
        this.dim = 1;
        this.shake(0.5);
        fx.spray("silk", 8, sim.weaver.x, sim.weaver.y, 0, 1, 3.1, 3, 11, 1.2, 0.14, BONE, -8);
        break;
      case "haul":
        // Mortar out from under the feet that took the weight.
        if (sim.phase !== "climb") {
          const o = e.set ? 1 : -1;
          fx.spray("dust", 2, o * 9.7, sim.weaver.y + 2.5, -o, -0.4, 0.7, 0.4, 2, 1, 0.8, [0.5, 0.5, 0.52], -3);
          fx.spray("shard", 1, o * 9.7, sim.weaver.y + 1.5, -o, -0.2, 0.7, 0.5, 2.5, 1.4, 0.06, [0.14, 0.14, 0.15], -24, 0.4);
        }
        break;
      case "soar": {
        this.trail = [];
        const k = Math.min(1.3, e.power);
        this.rush = Math.max(this.rush, 0.5 + 0.5 * k);
        fx.spray("dust", 9, e.x, e.y, -e.side, -1.2, 0.9, 2, 9, 0.8, 1.3, [0.6, 0.6, 0.62], 0);
        fx.spray("silk", 4 + Math.round(k * 6), e.x, e.y, e.side * 0.2, -1, 0.9, 3, 12, 0.9, 0.11, BONE, -6);
        fx.spray("shard", 4, e.x + e.side * 0.4, e.y, -e.side, -0.6, 0.8, 3, 9, 0.9, 0.08, [0.13, 0.13, 0.14], -26, 0.4);
        if (k >= LINE.TAUT) {
          this.light(e.x, e.y, 5, 0.9 * k, mix3(PALE, GOLD, 0.55));
          fx.spray("spark", Math.round(8 * k), e.x, e.y, 0, -1, 0.7, 6, 22, 0.4, 0.05, mix3(PALE, GOLD, 0.6), 0, 2);
        }
        this.shake(0.16 * k);
        break;
      }
      case "sink":
        this.larva.bump(1);
        this.light(e.x, e.y, 5, 1, mix3(GOLD, RED, 0.3));
        this.shake(0.3);
        fx.spray("shard", 6, e.x, e.y, 0, -1, 1.6, 3, 11, 0.9, 0.12, INK, -30, 0.5);
        fx.spray("spark", 8, e.x, e.y, 0, -1, 1.8, 5, 15, 0.35, 0.05, PALE, -12, 2);
        break;
      case "chew":
        this.larva.bump(0.7);
        this.kick(e.x, e.y, 0.14 + 0.05 * Math.min(4, e.n));
        this.shake(0.14 + 0.04 * Math.min(4, e.n));
        fx.spray("shard", 4, e.x, e.y, 0, -1, 1.9, 3, 12, 0.9, 0.13, INK, -32, 0.5);
        fx.spray("silk", 2, e.x, e.y, 0, -1, 1.9, 2, 8, 1, 0.12, BONE, -10);
        fx.spray("spark", 5, e.x, e.y, 0, -1, 2.2, 5, 14, 0.3, 0.045, mix3(PALE, GOLD, 0.5), -10, 2);
        break;
      case "zip":
        this.trail = [];
        this.light(e.x, e.y, 4, 0.7, PALE);
        fx.spray("silk", 6, e.x, e.y, -e.side, 0, 0.6, 4, 14, 0.7, 0.12, BONE, -6);
        fx.spray("spark", 7, e.side * 9.8, e.y, -e.side, 0.2, 1.1, 3, 12, 0.4, 0.045, PALE, -10, 2);
        break;
      case "moult":
        this.light(l.x, l.y, 9, 1.5, mix3(PALE, GOLD, 0.35));
        fx.spray("mote", 22, l.x, l.y - 0.6, 0, 1, 3.1, 0.3, 3.4, 2.4, 0.26, mix3(PALE, GOLD, 0.4), 1.2, 0.8);
        break;
      case "freed":
        this.flyers.push({ x: e.x, y: e.y, vx: l.vx * 0.12, t: 0, id: e.id });
        this.light(e.x, e.y, 7, 1.3, GOLD);
        this.shake(0.12);
        // It splits from top to bottom.
        for (const o of [-1, 1]) for (let i = 0; i < 4; i++) fx.add("shard", e.x + o * 0.3, e.y + 0.7 - i * 0.45, o * (3 + i), 4 - i, 1.5, 0.34 - i * 0.03, [0.62, 0.55, 0.46], -20, 0.8);
        fx.spray("silk", 13, e.x, e.y, 0, 1, 3.1, 2, 10, 1.4, 0.16, BONE, -5);
        fx.spray("mote", 14, e.x, e.y, 0, 1, 1.4, 1, 6, 1.5, 0.3, GOLD, 3);
        break;
      case "weave":
        for (const o of [-1, 1]) fx.spray("spark", 6, o * 9.7, e.y, -o, 0.2, 1, 3, 12, 0.4, 0.05, PALE, -8, 2);
        this.shake(0.2);
        break;
      case "crush":
        this.shake(0.5);
        for (let i = -3; i <= 3; i++) {
          fx.spray("shard", 2, e.x + i * 1.2, e.y, 0, 1, 1.4, 6, 18, 0.9, 0.16, INK, -34);
          fx.spray("spark", 2, e.x + i * 1.2, e.y, 0, 1, 1.2, 8, 20, 0.5, 0.06, RED, -30, 2);
        }
        break;
      case "tear":
        this.light(e.x, e.y, 6, 1.2, PALE);
        this.kick(e.x, e.y, 0.35);
        this.shake(0.4);
        for (let i = -4; i <= 4; i++) {
          fx.spray("silk", 3, e.x + i * 0.9, e.y, l.vx, l.vy, 1.5, 4, 16, 1.3, 0.2, BONE, -10);
          fx.spray("spark", 2, e.x + i * 0.9, e.y, l.vx, l.vy, 1.2, 6, 20, 0.5, 0.06, RED, -16, 2);
        }
        break;
      case "lift":
        this.shake(e.on ? 0.5 : 0.35);
        if (e.on) for (const o of [-1, 1]) fx.spray("dust", 12, o * 9, -15, -o * 0.3, 1, 0.6, 4, 16, 2, 1.7, this.mood.warm, 4, 1);
        break;
      case "kept":
        this.light(PERCH.x, PERCH.y, 12, 0.8, PALE);
        break;
      case "slipping":
        this.light(sim.weaver.x, sim.weaver.y, 22, 2.4, PALE);
        this.kick(sim.weaver.x, sim.weaver.y, 1);
        this.shake(0.8);
        this.trail = [];
        break;
      case "hanging":
        this.shake(0.7);
        fx.spray("dust", 12, 0, 10, 0, -1, 2.4, 1, 6, 1.6, 1.3, PALE, 0);
        break;
      case "letgo":
        this.snapped = 1;
        fx.spray("silk", 5, PERCH.x, PERCH.y - 0.6, 0, -1, 0.9, 1, 4, 1.4, 0.13, BONE, -4);
        break;
      default:
        break;
    }
  }

  /** The first pull on the line. */
  pull(): void {
    this.pulled = true;
  }

  private targetMood(sim: Sim): Mood {
    if (sim.scene === "lost" || sim.larva.state === "dead") return MOODS.lost;
    if (sim.kept) return MOODS.kept;
    if (sim.scene === "won" || sim.weaver.mode === "fall") return MOODS.dawn;
    if (sim.scene === "finale") return MOODS.hush;
    if (sim.scene === "sleep") return MOODS.sleep;
    return FLOOR_MOODS[sim.floor] ?? MOODS.sleep;
  }

  update(sim: Sim, dt: number, simDt: number): void {
    this.t += dt;
    const l = sim.larva;
    const w = sim.weaver;
    this.weaver.update(sim, simDt);
    this.larva.update(sim, simDt);
    this.fx.update(simDt, sim.scrollV);
    this.live(sim, dt, simDt);
    for (const f of this.weaver.footfalls) {
      if (Math.abs(f.x) > ARENA.W - 0.5) {
        this.fx.spray("dust", f.hard ? 5 : 1, f.x, f.y, -Math.sign(f.x), 0, 1, 0.5, f.hard ? 6 : 2, 0.6, f.hard ? 1.2 : 0.6, [0.5, 0.5, 0.52], 0);
        if (f.hard) this.shake(0.12);
      }
    }
    this.weaver.footfalls.length = 0;

    this.hotel.update(sim, dt);
    const m = this.targetMood(sim);
    const rate = damp(sim.scene === "won" || w.mode === "fall" ? 0.7 : 1.5, dt);
    const mood = this.mood;
    for (const k of ["moon", "amb", "fog", "warm"] as const) mood[k] = mix3(mood[k], m[k], rate);
    for (const k of ["lamps", "rays", "exposure"] as const) mood[k] += (m[k] - mood[k]) * rate;

    if (this.pulled && this.unravel < 1) this.unravel = Math.min(1, this.unravel + dt / 0.75);
    this.trauma = Math.max(0, this.trauma - dt * 1.5);
    this.punch *= Math.exp(-7 * dt);
    const low = l.hp === 1 && sim.scene === "fight" ? 0.42 : sim.scene === "lost" || l.state === "dead" ? 0.75 : 0;
    this.drain += (low - this.drain) * damp(this.drain > low ? 2.6 : 3, dt);
    this.flash.k *= Math.exp(-(sim.freeze > 0 ? 2 : 7) * dt);
    this.snapped = Math.max(0, this.snapped - dt * 0.5);

    const wantDanger = w.mode === "dropWind" ? 0.25 + 0.75 * Math.pow(w.t / w.dur, 1.4) : w.mode === "drop" ? 1 : 0;
    this.danger += (wantDanger - this.danger) * damp(wantDanger > this.danger ? 16 : 7, dt);
    if (w.mode === "dropWind" || w.mode === "drop") this.dangerX += ((w.mode === "drop" ? w.x : w.aimX) - this.dangerX) * damp(22, dt);
    else if (this.danger < 0.02) this.dangerX = w.x;

    this.lineGold += ((l.state === "cling" ? clamp01((l.tension - 0.2) / 0.66) : 0) - this.lineGold) * damp(12, dt);
    const reeling = w.mode === "reel" && l.gum > 0 ? 0.25 + 0.75 * clamp01(1 - Math.hypot(sim.mouth.x - l.x, sim.mouth.y - l.y) / LINE.HANG) : 0;
    this.lineRed = w.mode === "yankWind" ? clamp01((w.t / w.dur) * 1.04) : w.mode === "yank" ? 1 : reeling ? reeling : this.lineRed * Math.exp(-9 * dt);
    this.hum += dt * (30 + 90 * (l.tension + l.extra));

    if (l.state === "fling" || l.state === "soar" || l.state === "zip") this.trail.push({ x: l.x, y: l.y, t: 0, k: l.power });
    for (const p of this.trail) p.t += simDt;
    this.trail = this.trail.filter((p) => p.t < 0.34);
    for (const f of this.fallers) {
      f.vy -= 42 * simDt;
      f.x += f.vx * simDt;
      f.y += f.vy * simDt;
      f.a += f.w * simDt;
    }
    this.fallers = this.fallers.filter((f) => f.y > -22);
    if (this.star) {
      this.star.t += dt;
      if (this.star.t > 0.42) this.star = null;
    }

    const finale = sim.scene === "finale" || sim.scene === "won";
    if (sim.kept) this.kept += dt;
    this.skylight += ((finale ? 1 : 0) - this.skylight) * damp(1.9, dt);
    if (sim.scene === "won" && !sim.kept) this.moth += dt;

    // Camera: mostly still, leaning toward the action. On a climb the action is what is above you.
    const wide = this.w / this.h;
    const portrait = wide < 0.8;
    const climb = sim.scene === "fight" && sim.phase === "climb" && l.state !== "dead";
    // Room to look further up, but only where there is height to spare: rows come into being at 30.
    const zoom = climb && !portrait ? 1.1 + (this.reduced ? 0 : 0.05 * this.rush) : 1;
    this.zoom += (zoom - this.zoom) * damp(zoom > this.zoom ? 1.8 : 1.1, dt);
    const half = Math.max(15.6 * this.zoom, 11.4 / wide);
    const top = 27.4 - half;
    const look = finale
      ? 16 - half - (portrait ? 1.2 : 0)
      : climb
        ? Math.min(top - (portrait ? 1.2 : 0), 1.7 + 1.5 * this.rush + Math.max(-1.2, Math.min(0.6, (l.y + 5) * 0.12)))
        : Math.max(-1, Math.min(1, (l.y + w.y) * 0.05)) * 0.7;
    this.camY += (look + (portrait ? 1.2 : 0) - this.camY) * damp(finale ? 1.3 : climb ? 1.9 : 2.4, dt);
    this.stepRope(sim, simDt);
  }

  /** Things that answer to how the climb is going. */
  private live(sim: Sim, dt: number, simDt: number): void {
    const l = sim.larva;
    const fast = clamp01((sim.scrollV - 9) / 38);
    this.rush += (fast - this.rush) * damp(fast > this.rush ? 9 : 1.6, dt);
    this.dim *= Math.exp(-0.9 * dt);

    for (const f of this.flyers) {
      f.t += simDt;
      f.vx += (Math.sin(f.t * 2.3 + f.id) * 5 - f.vx * 1.4) * simDt;
      f.x += f.vx * simDt;
      // A tumble first; then it remembers what wings are for.
      const lift = f.t < 0.45 ? -3 : 4 + 9 * clamp01((f.t - 0.45) / 1.6);
      f.y += (lift - sim.scrollV * 0.55) * simDt;
    }
    this.flyers = this.flyers.filter((f) => f.y < 32 && f.y > -30 && f.t < 8);

    // Is the line clear for as far as letting go would carry you?
    let block = Infinity;
    const ready = sim.scene === "fight" && sim.phase === "climb" && l.state === "cling" && l.gum === 0 && l.tension >= LINE.TAUT * 0.8;
    if (ready) {
      const m = sim.mouth;
      const far = Math.min((SOAR.SPEED + SOAR.SPEED_PER_TENSION * (l.tension + l.extra)) * 0.62 - 9, 34);
      for (const n of sim.spars) {
        const dy = n.y - l.y;
        if (dy < 0.4 || dy > far + 3 || dy > m.y - l.y) continue;
        const u = dy / Math.max(1, m.y - l.y);
        const x = l.x + (m.x - l.x) * u;
        if (x > n.x0 - LARVA.R - 0.35 && x < n.x1 + LARVA.R + 0.35) block = Math.min(block, u);
      }
    }
    const open = ready && block === Infinity;
    if (block < Infinity) this.blockAt = block;
    else if (!ready || this.clear > 0.5) this.blockAt = 0;
    this.clear += ((open ? 1 : 0) - this.clear) * damp(open ? 7 : 14, dt);

    // It grinds its way up, and the shaft fills with what it knocks loose, well ahead of it.
    const car = sim.car;
    if (car && Math.random() < dt * (car.v > 0.5 ? 26 : 5)) {
      const o = Math.random() < 0.5 ? -1 : 1;
      this.fx.spray("spark", 3, o * 9.7, car.y - 1, -o * 0.5, 1, 0.5, 9, 30, 0.8, 0.06, mix3(GOLD, PALE, 0.3), -16, 0.6);
      this.fx.spray("dust", 1, o * 9, Math.max(car.y, this.camY - 17), -o * 0.2, 1, 0.5, 3, 11, 1.8, 1.7, this.mood.warm, 3, 0.8);
    }
  }

  private stepRope(sim: Sim, dt: number): void {
    const l = sim.larva;
    const a = sim.scene === "finale" || sim.scene === "won" ? sim.mouth : this.weaver.mouthHand;
    if (this.rope.length === 0) {
      this.rope = Array.from({ length: ROPE }, (_, i) => {
        const u = i / (ROPE - 1);
        const x = a.x + (l.x - a.x) * u;
        const y = a.y + (l.y - a.y) * u;
        return { x, y, px: x, py: y };
      });
    }
    const dist = Math.hypot(a.x - l.x, a.y - l.y);
    const slack = l.state === "cling" ? 1 + 0.035 * (1 - clamp01(l.tension * 2.2)) : l.state === "fling" || l.state === "hauled" ? 1.12 : 1.02;
    const rest = Math.max(dist * slack, l.state === "air" ? 7.6 : 0) / (ROPE - 1);
    const steps = Math.max(1, Math.min(8, Math.round(dt * 120)));
    for (let k = 0; k < steps; k++) {
      for (let i = 1; i < ROPE - 1; i++) {
        const p = this.rope[i] as { x: number; y: number; px: number; py: number };
        const vx = (p.x - p.px) * 0.975;
        const vy = (p.y - p.py) * 0.975;
        p.px = p.x;
        p.py = p.y;
        p.x += vx;
        p.y += vy - 26 / 14400;
      }
      for (let it = 0; it < 14; it++) {
        const first = this.rope[0] as { x: number; y: number };
        const last = this.rope[ROPE - 1] as { x: number; y: number };
        first.x = a.x;
        first.y = a.y;
        last.x = l.x;
        last.y = l.y;
        for (let i = 0; i < ROPE - 1; i++) {
          const p = this.rope[i] as { x: number; y: number };
          const q = this.rope[i + 1] as { x: number; y: number };
          const dx = q.x - p.x;
          const dy = q.y - p.y;
          const d = Math.hypot(dx, dy) || 1e-4;
          const e = ((d - rest) / d) * 0.5;
          p.x += dx * e;
          p.y += dy * e;
          q.x -= dx * e;
          q.y -= dy * e;
        }
      }
    }
  }

  /** World position to a fraction of the window, from the top left. */
  project(x: number, y: number): { x: number; y: number } {
    const [cx, cy, hw, hh] = this.view as unknown as [number, number, number, number];
    return { x: 0.5 + (x - cx) / (2 * hw), y: 0.5 - (y - cy) / (2 * hh) };
  }

  // ── Drawing ─────────────────────────────────────────────────────────────

  render(sim: Sim): void {
    const l = sim.larva;
    const w = sim.weaver;
    const aspect = this.w / this.h;
    const halfW = 11.4;
    let hh = 15.6 * this.zoom;
    if (hh * aspect < halfW) hh = halfW / aspect;
    hh *= 1 - this.punch * 0.055;
    const tr = this.trauma * this.trauma;
    const sx = (Math.sin(this.t * 71) + Math.sin(this.t * 43 + 2)) * 0.28 * tr;
    const sy = (Math.sin(this.t * 83 + 1) + Math.sin(this.t * 57)) * 0.28 * tr;
    this.view[0] = sx + this.punchX * 0.05 * this.punch;
    this.view[1] = this.camY + sy + (this.punchY - this.camY) * 0.06 * this.punch;
    this.view[2] = hh * aspect;
    this.view[3] = hh;
    const px = (hh * 2) / this.h;

    const mood = cloneMood(this.mood);
    if (this.dim > 0.01) {
      // Half her leg gone: every lamp on the floor gutters.
      const k = 1 - this.dim * (0.42 + 0.12 * Math.sin(this.t * 31));
      mood.lamps *= k;
      mood.exposure *= 1 - this.dim * 0.14;
    }
    const lights: Light[] = [];
    const g = this.lineGold;
    lights.push({ x: l.x, y: l.y, r: 2.6 + g * 1.4, k: (0.2 + g * 0.75) * (l.state === "dead" ? 0.3 : 1), c: mix3([0.9, 0.86, 0.8], GOLD, g) });
    if (this.flash.k > 0.01) lights.push(this.flash);
    const wind = sim.winding;
    const m = sim.mouth;
    if (wind === "spit") lights.push({ x: m.x, y: m.y, r: 3.5, k: (w.t / w.dur) * 0.8, c: GOLD });
    else if (wind || w.mode === "drop") lights.push({ x: m.x, y: m.y, r: 4, k: 0.5, c: RED });
    const lamp = sim.lanterns[0];
    if (lamp && lights.length < 4) lights.push({ x: lamp.x, y: lamp.y, r: 4, k: 0.5 + (l.on === lamp.id ? 0.5 * l.tension : 0), c: GOLD });
    if (this.skylight > 0.02) lights.push({ x: 0, y: 14, r: 13, k: this.skylight * (sim.kept ? 0.75 - 0.5 * clamp01(this.kept / 5) : sim.scene === "won" || w.mode === "fall" ? 1.0 : 0.75), c: mood.moon });

    const sill = lights.length < 4 ? this.hotel.light(sim, mood) : null;
    if (sill) lights.push(sill);

    const danger = { x: this.dangerX, half: DROP.HALF_W, k: this.danger * 0.9, top: w.y };
    const st = this.stage;
    st.begin([mood.fog[0] * 0.2, mood.fog[1] * 0.2, mood.fog[2] * 0.2]);
    this.hotel.draw(sim, this.view, mood, lights, danger, this.t, this.reduced);

    const s = this.shapes;
    s.begin();
    this.hotel.needle(s, sim, this.t);
    this.drawSkylight(s, sim);
    s.dy = this.lag;
    for (const p of sim.patches) drawPatch(s, p);
    s.dy = 0;
    this.weaver.drawBehind(s, sim);
    s.dy = this.lag;
    if (sim.car) drawCar(s, sim.car, sim.floor, this.t, this.camY - hh);
    drawSpars(s, sim.spars, sim.floor, this.t);
    for (const c of sim.cocoons) drawCocoon(s, c, this.t, clamp01(1 - Math.hypot(c.x - l.x, c.y - l.y) / 9));
    drawBrood(s, sim.brood);
    drawThorns(s, sim.thorns, l);
    s.dy = 0;
    this.drawTells(s, sim);
    this.weaver.drawFront(s, sim);
    for (const b of sim.lanterns) {
      s.dy = l.on === b.id ? 0 : this.lag;
      drawLantern(s, b, this.t, l.on === b.id, l.on === b.id ? l.tension : 0);
    }
    s.dy = 0;
    for (const f of this.fallers) drawThorn(s, f.x, f.y, -f.side * Math.cos(f.a), -f.side * Math.sin(f.a), f.side, f.id, 0, 0);
    if (sim.kept) drawKept(s, this.kept, 13.4 + (1 - this.skylight) * 16, mood.moon, this.t);
    this.drawLine(s, sim);
    this.drawTrail(s);
    this.drawRush(s, hh);
    this.weaver.drawSevered(s);
    this.drawBolts(s, sim);
    if (this.moth < 1.2) this.larva.draw(s, sim, this.t);
    for (const f of this.flyers) {
      const u = clamp01((f.t - 0.3) / 0.6);
      s.glow(f.x, f.y, 1.7, GOLD, 0.2 * (1 - clamp01(f.t / 4)));
      drawMoth(s, f.x, f.y, 0.62, 0.25 + 0.75 * u, Math.abs(Math.sin(f.t * 11 + f.id)), 1);
    }
    const morning = sim.weaver.mode === "fall" ? this.moth + Math.min(2.4, sim.weaver.t) : 0;
    if (morning > 0) drawFlock(s, sim.freed, morning, false);
    if (morning > 0) drawFlock(s, sim.freed, morning, true);
    this.drawGrand(s, sim);
    this.fx.draw(s);
    this.drawStar(s);
    this.drawMotes(s, mood);
    s.flush(this.view, px, mood.moon, mood.amb, lights, this.t);

    this.hotel.drawNear(sim, this.view, mood, danger, this.t);
    st.finish(this.gl.drawingBufferWidth, this.gl.drawingBufferHeight, mood, this.drain * 0.85, this.t);
  }

  private drawLine(s: Shapes, sim: Sim): void {
    const l = sim.larva;
    const cut = this.snapped > 0 || l.state === "dead" || sim.scene === "won" || sim.scene === "lost" || sim.weaver.mode === "fall";
    if (this.unravel < 1) {
      this.drawWord(s, sim);
      return;
    }
    // She has no more use for it, and you have another.
    if (sim.kept && sim.scene === "won") return;
    if (cut) {
      this.drawSnapped(s, sim);
      return;
    }
    const a = this.rope[0] as { x: number; y: number };
    const dx = l.x - a.x;
    const dy = l.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d;
    const ny = dx / d;
    const tense = l.state === "cling" ? l.tension : sim.scene === "finale" ? l.tension : 0;
    const straight = clamp01(tense * 3);
    /** 0..1 as a glued line goes past what a grip could hold. */
    const beyond = l.state === "cling" ? clamp01(l.extra / SLIME.EXTRA) : 0;
    const amp = tense > 0.3 ? (0.035 + 0.1 * Math.max(0, l.over / LINE.HOLD) + 0.07 * beyond) * tense : 0;
    const pts: number[] = [];
    for (let i = 0; i < ROPE; i++) {
      const u = i / (ROPE - 1);
      const p = this.rope[i] as { x: number; y: number };
      const v = Math.sin(u * Math.PI * 3) * Math.sin(this.hum) * amp + Math.sin(u * Math.PI * 7 + 1) * Math.sin(this.hum * 1.7) * amp * 0.4;
      pts.push(
        p.x + (a.x + dx * u - p.x) * straight + nx * v,
        p.y + (a.y + dy * u - p.y) * straight + ny * v
      );
    }
    const g = sim.scene === "finale" ? 0 : this.lineGold;
    const blade = l.state === "cling" && l.tension >= LINE.TAUT;
    const full = l.state === "cling" && l.tension >= LINE.FULL;
    const c = mix3(mix3(BONE, [1.0, 0.7, 0.36], g * 0.85), PALE, beyond);
    const wdt = 0.036 + 0.014 * tense + 0.03 * beyond;
    const at = (u: number): [number, number] => {
      const r = clamp01(u) * (ROPE - 1);
      const i = Math.min(ROPE - 2, Math.floor(r));
      const k = r - i;
      return [
        (pts[i * 2] as number) * (1 - k) + (pts[i * 2 + 2] as number) * k,
        (pts[i * 2 + 1] as number) * (1 - k) + (pts[i * 2 + 3] as number) * k
      ];
    };
    const mode = sim.weaver.mode;
    const redK = mode === "yankWind" || mode === "yank" ? 1 : mode === "reel" ? 0.35 + 0.65 * this.lineRed : this.lineRed;
    for (let i = 0; i < ROPE - 1; i++) {
      const [x0, y0, x1, y1] = [pts[i * 2], pts[i * 2 + 1], pts[i * 2 + 2], pts[i * 2 + 3]] as [number, number, number, number];
      if (blade) s.glowLine(x0, y0, x1, y1, 0.2 + 0.25 * beyond, 0.2 + 0.25 * beyond, GOLD, 0.03 + 0.09 * g + (full ? 0.05 : 0) + 0.1 * beyond);
      const u = i / (ROPE - 1);
      const red = this.lineRed > 0.01 && (mode === "yankWind" ? u <= this.lineRed : true) ? redK : 0;
      s.line(x0, y0, x1, y1, wdt, wdt, red > 0 ? mix3(c, RED, red) : c, 1, 0.1 + g * 0.2 + red * 0.3 + beyond * 0.5);
      if (red > 0) s.glowLine(x0, y0, x1, y1, 0.3, 0.3, RED, 0.17 * red);
    }
    // Dew on the thread: beads gather toward you as it tightens, and sing when it is full.
    for (let i = 0; i < 9; i++) {
      const u = (i + 0.7) / 9.6;
      const [x, y] = at(u + (1 - u) * 0.12 * tense);
      const tw = 0.6 + 0.4 * Math.sin(this.t * (3 + tense * 16) + i * 2.4);
      const r = 0.05 + 0.03 * ((i * 7) % 3) * 0.5 + 0.02 * g;
      s.ball(x, y - 0.02, r, c, 0.6, 1.0, 0.25 + g * 0.9 * tw);
      if (full) s.glow(x, y, 0.42, GOLD, 0.32 * tw);
    }
    this.drawVerdict(s, sim, at);
    if (mode === "yankWind") {
      const [x, y] = at(this.lineRed);
      s.glow(x, y, 0.95, RED, 0.6);
      s.ball(x, y, 0.1, RED, 0, 0, 1.4);
    }
  }

  /** On a climb the line knows: a gleam runs up it when the way is clear, and it dies where a beam crosses. */
  private drawVerdict(s: Shapes, sim: Sim, at: (u: number) => [number, number]): void {
    const l = sim.larva;
    // The rope runs from her to you; count from your end.
    const up = (u: number): [number, number] => at(1 - u);
    if (this.clear > 0.02) {
      const seen = clamp01(24 / Math.max(1, sim.mouth.y - l.y));
      const head = (this.t * 1.5) % 1.25;
      for (let i = 0; i < 14; i++) {
        const u = (head - i * 0.022) * seen;
        if (u < 0.01 || u > 0.99) continue;
        const [x0, y0] = up(u);
        const [x1, y1] = up(Math.max(0, u - 0.022 * seen));
        const k = this.clear * (1 - i / 14) * (1 - clamp01((head - 0.95) / 0.3));
        s.line(x0, y0, x1, y1, 0.075, 0.07, PALE, 0.9 * k, 0.6);
        s.glowLine(x0, y0, x1, y1, 0.42, 0.42, mix3(PALE, GOLD, 0.4), 0.2 * k);
      }
    } else if (this.blockAt > 0) {
      const [x, y] = up(this.blockAt);
      const beat = 0.6 + 0.4 * Math.sin(this.t * 7);
      for (let i = 0; i < 12; i++) {
        const u = this.blockAt + (i / 12) * (1 - this.blockAt);
        const [x0, y0] = up(u);
        const [x1, y1] = up(Math.min(1, u + (1 - this.blockAt) / 12));
        s.line(x0, y0, x1, y1, 0.07, 0.07, [0.09, 0.08, 0.09], 0.62);
      }
      for (const o of [0.785, 2.356]) s.line(x - Math.cos(o) * 0.42, y - Math.sin(o) * 0.42, x + Math.cos(o) * 0.42, y + Math.sin(o) * 0.42, 0.05, 0.05, RED, 0.9, 0.5);
      s.glow(x, y, 0.8, RED, 0.4 * beat);
    }
  }

  /** The shaft going by. It keeps to the sides, so the middle stays readable. */
  private drawRush(s: Shapes, hh: number): void {
    const k = this.rush * (this.reduced ? 0.25 : 1);
    if (k < 0.03) return;
    const span = hh * 2 + 14;
    for (let i = 0; i < 26; i++) {
      const v = Math.sin(i * 78.233) * 43758.5;
      const r = v - Math.floor(v);
      const side = i % 2 ? 1 : -1;
      const x = side * (9.7 - r * r * 6.2);
      const depth = 0.8 + r * 0.7;
      const y = this.camY + hh + 7 - ((((this.sky * depth + i * 7.31) % span) + span) % span);
      const len = (1.5 + r * 4.5) * k * depth;
      s.line(x, y + len, x, y - len * 0.3, 0.012, 0.028, this.mood.moon, 0.34 * k * (1 - r * 0.6), 0.9, 0.6);
    }
  }

  private drawWord(s: Shapes, sim: Sim): void {
    const l = sim.larva;
    const a = this.weaver.mouthHand.y === 0 ? sim.mouth : this.weaver.mouthHand;
    const word = writeWord(a.x, a.y, l.x, l.y, PTS);
    const u = this.unravel;
    const k = u * u * (3 - 2 * u);
    let px = 0;
    let py = 0;
    for (let i = 0; i < PTS; i++) {
      const v = i / (PTS - 1);
      const r = v * (ROPE - 1);
      const j = Math.min(ROPE - 2, Math.floor(r));
      const p = this.rope[j] as { x: number; y: number };
      const q = this.rope[j + 1] as { x: number; y: number };
      const sway = Math.sin(this.t * 1.1 + v * 9) * 0.03;
      // It pulls out from your end first.
      const local = clamp01((k * 1.6 - (1 - v) * 0.6));
      const e = local * local * (3 - 2 * local);
      const wx = (word[i * 2] as number) + sway;
      const wy = (word[i * 2 + 1] as number) + sway * 0.6;
      const x = wx + (p.x + (q.x - p.x) * (r - j) - wx) * e;
      const y = wy + (p.y + (q.y - p.y) * (r - j) - wy) * e;
      if (i > 0) {
        const glint = Math.exp(-Math.pow((((this.t * 0.16) % 1.3) - v) * 14, 2));
        const wide = 0.066 - 0.024 * e;
        s.line(px, py, x, y, wide, wide, mix3(BONE, PALE, glint), 0.92, glint * 0.3 * (1 - e));
        s.glowLine(px, py, x, y, 0.2, 0.2, PALE, (0.02 + glint * 0.1) * (1 - e));
      }
      px = x;
      py = y;
    }
    if (u < 0.5) {
      const f = 1 - u * 2;
      s.glow(DOT[0], DOT[1], 0.8, PALE, 0.2 * f);
      s.ball(DOT[0], DOT[1], 0.17 * f, BONE, 0.8, 0.9, 0.35);
    }
  }

  private drawSnapped(s: Shapes, sim: Sim): void {
    // Two loose ends recoil from where it parted.
    const m = sim.mouth;
    const l = sim.larva;
    const age = 1 - this.snapped;
    for (const [x, y, dir] of [[m.x, m.y, sim.weaver.mode === "fall" ? 1 : -1], [l.x, l.y, sim.scene === "lost" || l.state === "dead" ? 1 : -1]] as const) {
      let px = x;
      let py = y;
      const len = 3.4 - age * 1.4;
      for (let i = 1; i <= 14; i++) {
        const u = i / 14;
        const nx = x + Math.sin(u * 7 + this.t * 5) * 0.55 * u * (1 - age * 0.4);
        const ny = y + dir * len * u;
        s.line(px, py, nx, ny, 0.036, 0.036, BONE, (1 - u * 0.6) * (sim.scene === "won" ? Math.max(0, 1 - this.moth) : 1), 0.15);
        px = nx;
        py = ny;
      }
    }
  }

  private drawTells(s: Shapes, sim: Sim): void {
    const w = sim.weaver;
    if (sim.winding === "spit" && sim.larva.state !== "fling") {
      // Where it will land: arcs that close as she commits.
      const k = w.t / w.dur;
      const r = 2.5 - 1.55 * k * k;
      const a = (w.locked ? 1 : 0.4 + 0.3 * k) * 0.85;
      s.ring(w.aimX, w.aimY, r, w.locked ? 0.06 : 0.035, RED, a);
      const m = sim.mouth;
      const u = clamp01(k * 1.4);
      const x = m.x + (w.aimX - m.x) * u;
      const y = m.y + (w.aimY - m.y) * u;
      s.line(m.x, m.y, x, y, 0.012, 0.035, RED, 0.8 * a, 0.5);
      s.glow(x, y, 0.5, RED, 0.6 * a);
    }
  }

  private drawBolts(s: Shapes, sim: Sim): void {
    for (const b of sim.bolts) {
      const v = Math.hypot(b.vx, b.vy);
      const ux = b.vx / v;
      const uy = b.vy / v;
      const len = Math.min(3.6, b.t * 26);
      s.glowLine(b.x, b.y, b.x - ux * len, b.y - uy * len, 0.95, 0.25, RED, 0.5);
      for (let i = 0; i < 3; i++) {
        const o = (i - 1) * 0.2;
        const wv = Math.sin(this.t * 40 + i * 2) * 0.09;
        s.line(b.x - uy * o, b.y + ux * o, b.x - ux * len * 0.9 - uy * (o * 0.3 + wv), b.y - uy * len * 0.9 + ux * (o * 0.3 + wv), 0.075, 0.02, BONE, 0.9, 0.1, 0);
      }
      // One stretched drop, wobbling as it goes.
      const wag = Math.sin(this.t * 34) * 0.12;
      const back = Math.min(1.5, len);
      const mx = b.x - ux * back * 0.5 - uy * wag;
      const my = b.y - uy * back * 0.5 + ux * wag;
      s.limb(mx, my, b.x - ux * back + uy * wag, b.y - uy * back - ux * wag, 0.25, 0.05, WET, 0.7, 1.3, 0.25);
      s.limb(b.x, b.y, mx, my, 0.43, 0.27, WET, 0.7, 1.4, 0.35);
    }
  }

  private drawTrail(s: Shapes): void {
    for (let i = 1; i < this.trail.length; i++) {
      const a = this.trail[i - 1] as Trail;
      const b = this.trail[i] as Trail;
      const u = 1 - b.t / 0.34;
      const c = mix3(PALE, GOLD, b.k);
      s.glowLine(a.x, a.y, b.x, b.y, 0.75 * u, 0.75 * u, c, 0.09 * u * (0.3 + b.k));
      s.line(a.x, a.y, b.x, b.y, 0.15 * u, 0.15 * u, c, 0.55 * u, 0.85);
    }
  }

  private drawStar(s: Shapes): void {
    const f = this.star;
    if (!f) return;
    // The blow itself: a few hard needles of light, gone in a blink.
    const u = Math.max(0, 1 - f.t / 0.2);
    if (u > 0) {
      const n = 9;
      for (let i = 0; i < n; i++) {
        const a = f.a + (i / n) * 6.283 + Math.sin(i * 12.9) * 0.3;
        const back = Math.cos(a - f.a) < 0 ? 1.5 : 0.6;
        const r0 = 0.6 + (1 - u) * 3.4 * f.k;
        const r1 = r0 + (1.2 + Math.abs(Math.sin(i * 78.2)) * 4.2) * f.k * back * (0.3 + 0.7 * u);
        s.line(f.x + Math.cos(a) * r0, f.y + Math.sin(a) * r0, f.x + Math.cos(a) * r1, f.y + Math.sin(a) * r1, 0.055 * u, 0.006, PALE, 1.5 * u, 1, 0);
      }
      s.glow(f.x, f.y, 1.7 * f.k, mix3(PALE, GOLD, 0.3), 0.9 * u * u);
    }
  }

  private drawMotes(s: Shapes, mood: Mood): void {
    // Dust in the light, drifting past as she climbs.
    for (let i = 0; i < 34; i++) {
      const a = Math.sin(i * 127.1) * 43758.5;
      const b = Math.sin(i * 311.7) * 43758.5;
      const fx = a - Math.floor(a);
      const fy = b - Math.floor(b);
      const depth = 0.6 + (i % 5) * 0.16;
      const span = 42;
      const y = ((((fy * span - this.sky * depth) % span) + span) % span) - span / 2 + 1;
      const x = (fx * 2 - 1) * 10.5 + Math.sin(this.t * 0.3 + i) * 0.7;
      const up = clamp01((y + 14) / 28);
      const a0 = 0.38 * up * up * (0.6 + 0.4 * Math.sin(this.t * 0.8 + i * 2.1));
      s.glowLine(x, y, x, y + this.rush * depth * (this.reduced ? 0.4 : 2.2), 0.07 + depth * 0.05, 0.05, mood.moon, a0);
    }
  }

  setScroll(v: number): void {
    this.sky = v;
  }

  private drawSkylight(s: Shapes, sim: Sim): void {
    const k = this.skylight;
    if (k < 0.01) return;
    const e = k * k * (3 - 2 * k);
    const y = 13.4 + (1 - e) * 16;
    const won = (sim.scene === "won" && !sim.kept) || sim.weaver.mode === "fall";
    const c = this.mood.moon;
    const shut = sim.kept ? 1 - 0.88 * clamp01((this.kept - 1) / 4.5) : 1;
    s.glow(0, y, 16, c, (won ? 0.24 : 0.2) * e * shut);
    s.glow(0, y + 1, 6, c, (won ? 0.55 : 0.4) * e * shut);
    // The old glazed roof of the shaft: a fan of ironwork, broken in the middle.
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI + (Math.PI * i) / 8;
      if (i === 4) continue;
      s.limb(Math.cos(a) * 2.0, y - 0.1 + Math.sin(a) * -2.0, Math.cos(a) * 11.4, y - 0.1 + Math.sin(a) * -7, 0.16, 0.22, INK, 0.9, 0.2);
    }
    for (const r of [2.0, 6.2]) {
      for (let i = 0; i < 16; i++) {
        const a0 = (Math.PI * i) / 16;
        const a1 = (Math.PI * (i + 1)) / 16;
        s.limb(Math.cos(a0) * r, y + Math.sin(a0) * r * (r > 3 ? 0.62 : 1), Math.cos(a1) * r, y + Math.sin(a1) * r * (r > 3 ? 0.62 : 1), 0.14, 0.14, INK, 0.9, 0.2);
      }
    }
    // The beam you catch hold of.
    const by = y - 2.5;
    s.limb(-11, by, 11, by, 0.34, 0.34, INK, 1.2, 0.4);
    for (let i = -5; i <= 5; i++) s.ball(i * 2, by, 0.13, INK, 1.4, 0.8);
  }

  private drawGrand(s: Shapes, sim: Sim): void {
    if (sim.scene !== "won" || sim.kept) return;
    const t = this.moth;
    const k = clamp01((t - 0.9) / 1.3);
    if (k <= 0) return;
    const rise = Math.max(0, t - 1.9);
    const x = Math.sin(rise * 0.9) * 1.3 * Math.min(1, rise);
    const fall = clamp01(rise / 3.2);
    const y = PERCH.y - 0.4 - 6.4 * (fall * fall * (3 - 2 * fall)) + Math.sin(rise * 1.3) * 0.5 * fall;
    const open = k * k * (3 - 2 * k);
    const beat = rise > 0.1 ? Math.abs(Math.sin(t * 6.4)) * 0.62 + 0.38 : 0.55 + 0.45 * open;
    s.glow(x, y, 5 * open, this.mood.moon, 0.1 * open);
    // Two pairs of wings, each a fan of silk vanes darkening toward a banded hem.
    const pale: Rgb = [0.62, 0.53, 0.42];
    const deep: Rgb = [0.34, 0.24, 0.17];
    const vane = (o: number, a: number, len: number, w0: number, u: number): void => {
      const cx = Math.cos(a) * beat;
      const cy = Math.sin(a);
      const root = 0.12;
      const L = len * open;
      s.limb(x + o * (root + cx * L * 0.62), y + 0.2 + cy * L * 0.62, x + o * (root + cx * L), y + 0.2 + cy * L, w0 * 0.8 * open, w0 * open, deep, 0.25, 0, 0.06);
      s.limb(x + o * root, y + 0.2, x + o * (root + cx * L * 0.88), y + 0.2 + cy * L * 0.88, 0.08, w0 * 0.92 * open, mix3(pale, deep, u * 0.35), 0.25, 0, 0.12);
    };
    for (const o of [-1, 1]) {
      for (let i = 5; i >= 0; i--) vane(o, -0.25 - i * 0.2, 2.15 - Math.abs(i - 2.4) * 0.16, 0.34, 0.5 + i * 0.1);
      for (let i = 0; i < 9; i++) vane(o, 0.02 + i * 0.125, 2.5 + i * 0.12 - (i > 7 ? 0.35 : 0), 0.32, 1 - i / 9);
      const wa = 0.62;
      const wx = x + o * (0.12 + Math.cos(wa) * beat * 2.0 * open);
      const wy = y + 0.2 + Math.sin(wa) * 2.0 * open;
      s.ball(wx, wy, 0.32 * open, [0.1, 0.05, 0.04], 0.1, 0);
      s.ball(wx, wy, 0.2 * open, GOLD, 0, 0, 0.5);
      s.ball(wx, wy, 0.09 * open, [0.03, 0.02, 0.02], 0, 0);
      // Feathered antennae.
      for (let i = 0; i < 6; i++) {
        const v = i / 5;
        const ax = x + o * (0.12 + v * 0.75);
        const ay = y + 0.95 + v * 0.6 - v * v * 0.2;
        s.line(ax, ay, ax + o * 0.2, ay - 0.16, 0.025, 0.01, BONE, open);
        if (i) s.line(ax - o * 0.15, ay - 0.1, ax, ay, 0.035, 0.03, BONE, open);
      }
    }
    for (let i = 5; i >= 0; i--) s.ball(x, y - 0.95 + i * 0.3, 0.17 + i * 0.03, mix3([0.5, 0.41, 0.32], BONE, i / 7), 0.4, 0.05, 0.08, open);
    s.ball(x, y + 0.88, 0.32, [0.74, 0.66, 0.55], 0.4, 0.05, 0.1, open);
    for (const o of [-1, 1]) s.ball(x + o * 0.17, y + 0.92, 0.09, [0.02, 0.015, 0.02], 0, 0.6, 0, open);
  }
}
