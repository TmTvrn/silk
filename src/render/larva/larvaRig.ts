/**
 * The silkworm as you see it: a body on a rope, a skin it grows out of, a face,
 * and whatever it happens to be covered in.
 */
import { clamp01, damp, ease, lerp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Larva } from "../../sim/types.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { GOLD, INK, PALE } from "../palette.ts";
import type { Pose, Skin } from "./anatomy.ts";
import { OPENS, SEGMENTS, SKINS, radiusAt, shedding, strainOf } from "./anatomy.ts";
import { Body } from "./body.ts";
import { drawFace } from "./face.ts";
import { Husk } from "./husk.ts";
import { drawBuds, drawInside, drawMarks, drawSplit } from "./markings.ts";
import { drawSlimeCoat } from "./slimeCoat.ts";
import { ZipThread } from "./zipThread.ts";

const STEP = 1 / 120;
/** How big the squash of coming out of a skin is, and of being heaved at. */
const FRESH = 0.8;
const HEAVE = 0.55;

export class LarvaRig implements Pose {
  skin: Skin = SKINS[0] as Skin;
  instar = 0;
  squash = 0;
  dark = 0;
  glance = 0;
  private readonly body = new Body();
  private readonly zip = new ZipThread();
  private husk: Husk | null = null;
  private t = 0;
  private owed = 0;
  private pain = 0;
  private side = 1;
  /** What it is doing with itself while it waits. */
  private idle = 0;
  private nextIdle = 1.5;

  constructor(x: number, y: number) {
    this.place(x, y);
  }
  get segments(): readonly Point[] {
    return this.body.beads;
  }

  place(x: number, y: number): void {
    this.body.place(x, y, this.skin.gap);
    this.zip.clear();
    this.husk = null;
    this.dark = 0;
  }
  bump(k: number): void {
    this.squash = k;
  }
  hurt(): void {
    this.pain = 1;
  }
  /** One heave against the slime. */
  heave(): void {
    this.side = -this.side;
    this.squash = Math.max(this.squash, HEAVE);
    this.body.heave(this.side);
  }

  update(sim: Sim, dt: number): void {
    const l = sim.larva;
    this.t += dt;
    this.squash *= Math.exp(-9 * dt);
    this.pain = Math.max(0, this.pain - dt * 2.4);
    this.grow(l, dt);
    this.zip.update(l, dt);
    this.dark = sim.kept && sim.act === "won" ? Math.min(1, this.dark + dt / 5) : 0;
    this.fidget(sim, dt);

    this.owed = Math.min(this.owed + dt, 0.05);
    while (this.owed >= STEP) {
      this.owed -= STEP;
      this.body.step(sim, this.skin.gap, { t: this.t, squash: this.squash, idle: this.idle, side: this.side }, STEP);
    }
    this.body.pin(l);
  }

  /** Into the next skin, and out of the last. Until the old one splits you are still the old size. */
  private grow(l: Larva, dt: number): void {
    const shed = shedding(l);
    const instar = shed < OPENS ? Math.max(0, l.instar - 1) : l.instar;
    if (instar !== this.instar && shed >= OPENS && shed < 1) {
      this.husk = new Husk(this);
      this.squash = FRESH;
    }
    this.instar = instar;
    const from = this.skin;
    const to = SKINS[instar] as Skin;
    const k = damp(shed < 1 ? 4 : 30, dt);
    this.skin = { gap: lerp(from.gap, to.gap, k), fat: lerp(from.fat, to.fat, k), tint: mix3(from.tint, to.tint, k) };
    if (this.husk && !this.husk.step(shed, this.segments, dt)) this.husk = null;
  }

  /** Up at her, mostly. Then round at the room. */
  private fidget(sim: Sim, dt: number): void {
    const waiting = sim.phase === "rest" && sim.weaver.mode === "perch" && sim.larva.state === "air" && sim.larva.moult <= 0;
    this.idle = Math.max(0, this.idle - dt);
    if (!waiting) {
      this.glance *= Math.exp(-10 * dt);
      return;
    }
    this.nextIdle -= dt;
    if (this.nextIdle < 0) {
      this.nextIdle = 2 + Math.random() * 1.8;
      this.idle = 1.1;
      this.side = Math.random() < 0.5 ? -1 : 1;
    }
    const to = this.idle > 0 ? this.side : 0;
    this.glance += (to - this.glance) * damp(9, dt);
  }

  draw(s: ShapeBatch, sim: Sim, time: number): void {
    const l = sim.larva;
    const shed = shedding(l);
    const strain = strainOf(l);
    /** How much of the line's pull is in you. */
    const charge = l.state === "cling" ? Math.max(0, (l.tension - 0.45) / 0.55) : l.state === "fling" || l.state === "soar" ? l.power : 0;
    /** How far you can be seen through. */
    const clear = clamp01(this.instar - 2) * (1 - ease(this.dark * 1.6)) * (this.husk && shed < 1 ? shed : 1);

    this.zip.draw(s, l, time);
    this.drawHalo(s, strain, charge, clear);
    if (clear > 0.02) drawInside(s, this, clear, strain);
    this.drawSkin(s, sim, shed, strain, charge, clear, time);
    if (clear > 0.02) drawBuds(s, this, clear, time);
    drawMarks(s, this, charge, strain, clear, time);
    if (l.moult > 0 && shed < OPENS + 0.12) drawSplit(s, this, shed);
    this.husk?.draw(s, shed);
    if (l.slime > 0) drawSlimeCoat(s, this, l, time);
    drawFace(s, this, sim, time);
  }

  /** Dark all round, so the silhouette stays clean over any part of the shaft or of her. */
  private drawHalo(s: ShapeBatch, strain: number, charge: number, clear: number): void {
    const mid = this.segments[3] as Point;
    s.shade(mid.x, mid.y, 1.7 + this.instar * 0.12, 0.42);
    s.glow(mid.x, mid.y, 2.4 + strain, charge > 0.02 || clear > 0 ? mix3(PALE, GOLD, 0.8) : PALE, (0.055 + charge * 0.16 + clear * 0.05 + strain * 0.2) * (1 - this.dark));
    for (let i = SEGMENTS - 1; i >= 0; i--) {
      const a = this.segments[i] as Point;
      s.shade(a.x, a.y, radiusAt(this, i) + 0.3, 0.5, [0.006, 0.008, 0.012]);
    }
  }

  private drawSkin(s: ShapeBatch, sim: Sim, shed: number, strain: number, charge: number, clear: number, time: number): void {
    const l = sim.larva;
    const moulting = l.moult > 0;
    const blinking = l.invulnerable > 0 && l.hp > 0 && this.pain <= 0.3 && sim.act === "fight" && sim.stats.hurts > 0 && l.invulnerable < 1.2 && l.state !== "bite";
    const flicker = blinking ? 0.72 + 0.28 * Math.sin(time * 38) : 1;
    /** Fresh out of a skin: damp, and a little too big for yourself. */
    const wet = moulting && shed > OPENS ? 1 - shed * 0.6 : 0;
    const swell = wet > 0 ? 1 + 0.16 * Math.sin(ease((shed - OPENS) / 0.3) * Math.PI) + 0.03 * Math.sin(time * 9) : moulting ? 1 + 0.12 * ease(shed / OPENS) : 1;
    let colour = mix3(this.skin.tint, [1, 0.72, 0.42], charge * (0.4 - 0.25 * clear));
    if (moulting && shed < OPENS) colour = mix3(colour, [0.52, 0.46, 0.4], 0.75 * ease(shed / OPENS));
    if (this.dark > 0) colour = mix3(colour, INK, ease(this.dark * 1.3));
    const ringed = mix3(colour, [0.6, 0.5, 0.42], 0.22);
    const light = (0.2 + charge * 0.35 + this.pain * 1.1 + clear * (strain * 0.7 - 0.02)) * flicker * (1 - this.dark * 0.95);
    for (let i = SEGMENTS - 1; i >= 0; i--) {
      const a = this.segments[i] as Point;
      const b = this.segments[Math.min(SEGMENTS - 1, i + 1)] as Point;
      const puff = 1 + Math.sin(time * 5 - i * 0.8) * 0.035 + this.squash * 0.35;
      const r = radiusAt(this, i) * puff * swell * (this.body.stretch > 1.2 ? 0.88 : 1) * (1 - 0.05 * strain * Math.sin(time * 60 + i));
      const ring = this.instar >= 2 && i > 0 && i % 2 === 0;
      s.limb(a.x, a.y, a.x + (b.x - a.x) * 0.3, a.y + (b.y - a.y) * 0.3, r, r * 0.95, ring ? ringed : colour, 0.4 + clear * 0.7, 0.05 + wet * 1.1 + clear * 0.5, light, 1 - clear * 0.56);
    }
  }
}
