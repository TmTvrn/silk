/**
 * The silkworm as you see it: a body on a rope, a skin it grows out of, hands
 * for your line and feet for the wall, a mind of its own, and whatever it
 * happens to be covered in.
 */
import { clamp, clamp01, damp, distance, ease, lerp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import { Spring } from "../../shared/spring.ts";
import type { Sim } from "../../sim/sim.ts";
import { LARVA } from "../../sim/tuning.ts";
import type { Larva } from "../../sim/types.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { GOLD, PALE } from "../palette.ts";
import type { Pose, Skin } from "./anatomy.ts";
import { OPENS, SEGMENTS, SKINS, radiusAt, shedding, strainOf } from "./anatomy.ts";
import { Arms } from "./arms.ts";
import type { Bearing } from "./bearing.ts";
import { Body } from "./body.ts";
import { Face } from "./face.ts";
import { Feet } from "./feet.ts";
import { Husk } from "./husk.ts";
import { Manners } from "./manners.ts";
import { drawBuds, drawInside, drawMarks, drawSplit } from "./markings.ts";
import { Mind } from "./mind.ts";
import { Pastimes } from "./pastimes.ts";
import type { Complexion } from "./skin.ts";
import { Horn, drawSkin, tintAt } from "./skin.ts";
import { drawSlimeCoat } from "./slimeCoat.ts";
import { ZipThread } from "./zipThread.ts";

/** How far a pull on the line can draw its head out of its shoulders. */
const LEAN = 0.2;

export class LarvaRig implements Pose {
  skin: Skin = SKINS[0] as Skin;
  instar = 0;
  dark = 0;
  /** Where your line comes to it. */
  readonly hold: Point = { x: 0, y: 0 };
  private readonly body = new Body();
  private readonly arms = new Arms();
  private readonly feet = new Feet();
  private readonly horn = new Horn();
  private readonly face = new Face();
  private readonly mind = new Mind();
  private readonly pastimes = new Pastimes();
  private readonly manners = new Manners();
  private readonly zip = new ZipThread();
  private readonly turn = new Spring(9, 0.8);
  private readonly leanX = new Spring(20, 0.7);
  private readonly leanY = new Spring(20, 0.7);
  private husk: Husk | null = null;
  private t = 0;
  private pain = 0;
  private side = 1;
  private effort = 0;
  private bearing: Bearing | null = null;
  private readonly complexion: Complexion = { charge: 0, strain: 0, pain: 0, clear: 0, shed: 1, faint: 1 };

  constructor(x: number, y: number) {
    this.place(x, y);
  }
  get segments(): readonly Point[] {
    return this.body.shown;
  }
  get across(): Float64Array {
    return this.body.across;
  }
  get girth(): Float64Array {
    return this.body.girth;
  }
  get roll(): number {
    return this.turn.at;
  }
  get crown(): Point {
    return this.face.crown;
  }

  place(x: number, y: number): void {
    this.body.place(x, y, this.skin.gap);
    this.zip.clear();
    this.mind.clear();
    this.manners.clear();
    this.husk = null;
    this.dark = this.pain = this.effort = 0;
    for (const spring of [this.turn, this.leanX, this.leanY]) spring.set(0);
    this.hold.x = x;
    this.hold.y = y;
  }

  // ── What can happen to it ───────────────────────────────────────────────

  /** Something has knocked its head along (x, y), and the rest of it will hear about that shortly. */
  jolt(x: number, y: number): void {
    this.leanX.speed += x;
    this.leanY.speed += y;
  }
  hurt(): void {
    this.pain = 1;
    this.mind.hurt();
    this.turn.speed += this.side * 9;
  }
  /** It got her. */
  gloat(): void {
    this.mind.gloat();
  }
  /** Somebody at (x, y) has wished it good evening. It will answer, as soon as it has a moment: once, however often this is said. */
  greet(x: number, y: number): void {
    this.manners.greet(x, y);
  }
  /** One heave against the slime. */
  heave(): void {
    this.side = -this.side;
    this.body.heave(this.side);
    this.turn.speed += this.side * 6;
  }

  // ── Every frame ─────────────────────────────────────────────────────────

  /** `line` is which way your line leaves you. */
  update(sim: Sim, line: Point, dt: number): void {
    const l = sim.larva;
    this.t += dt;
    this.pain = Math.max(0, this.pain - dt * 3.4);
    this.grow(l, dt);
    this.zip.update(l, dt);
    this.dark = sim.kept && sim.act === "won" ? Math.min(1, this.dark + dt / 5) : 0;
    const waiting = sim.phase === "rest" && sim.act === "fight" && sim.weaver.mode === "perch" && l.state === "air" && l.moult <= 0;
    this.pastimes.update(waiting, this.instar, dt);

    const b = this.bear(sim, dt);
    const { manners } = this;
    manners.update(isStill(sim, b.effort), dt);
    const head = this.leanOut(l, line, b, dt);
    this.body.update(sim, b, head.x, head.y, this.skin.gap, dt);
    this.turnRound(sim, dt);

    const { mind, pastimes } = this;
    mind.update(sim, head, pastimes.glance, manners, b, dt);
    this.arms.update(sim, line, {
      effort: b.effort, wave: pastimes.at("wave"), rub: Math.max(mind.rubbing, pastimes.at("scratch")),
      cheer: mind.gloating, yawn: pastimes.at("yawn"), side: pastimes.side, salute: manners.salute
    }, this.t, dt);
    this.feet.update(sim, this, b.effort, dt);
    this.horn.update(this, dt);
    this.face.bow = manners.nod;
    this.face.update(this, mind.gaze, dt);
    this.hold.x = head.x + this.arms.grip.x * this.skin.head;
    this.hold.y = head.y + this.arms.grip.y * this.skin.head;
  }

  private bear(sim: Sim, dt: number): Bearing {
    const l = sim.larva;
    const { pastimes, skin, t } = this;
    const want = l.state === "cling" ? ease((l.tension - 0.18) / 0.72) : 0;
    this.effort += (want - this.effort) * damp(want > this.effort ? 10 : 24, dt);
    const asleep = sim.act === "sleep";
    const b = (this.bearing ??= { l, t: 0, gap: skin.gap, fat: 1, effort: 0, strain: 0, crouch: 0, curl: 0, shimmy: 0, yawn: 0, perched: false });
    b.l = l;
    b.t = t;
    b.fat = skin.fat;
    b.effort = this.effort;
    b.strain = strainOf(l);
    b.crouch = l.state === "cling" ? clamp01(sim.control.releaseTime / (LARVA.LEAP_GRACE * 0.4)) * Math.max(0.35, l.tension) : 0;
    b.curl = asleep ? 0.98 + 0.1 * Math.sin(t * 0.9) : pastimes.side * pastimes.at("curl") * 1.05;
    b.shimmy = pastimes.at("wag") + this.mind.gloating * 0.8;
    b.yawn = pastimes.at("yawn");
    b.perched = (l.state === "anchor" || l.state === "free") && !sim.kept;
    return b;
  }

  /** The line has it by the head: that goes first, and then it comes back into its shoulders. */
  private leanOut(l: Larva, line: Point, { effort, strain, crouch }: Bearing, dt: number): Point {
    const out = l.state === "cling" ? LEAN * effort + 0.09 * strain - 0.24 * crouch : 0;
    const x = this.leanX.to(line.x * out, dt);
    const y = this.leanY.to(line.y * out, dt);
    const d = Math.max(1, distance(x, y) / 0.34);
    const { nod, who } = this.manners;
    at.x = l.x + x / d + Math.sign(who.x - l.x) * 0.07 * nod;
    at.y = l.y + y / d - 0.2 * nod;
    return at;
  }

  /** Stomach to the wall; three quarters toward wherever it is going; otherwise toward you. */
  private turnRound(sim: Sim, dt: number): void {
    const l = sim.larva;
    const to = l.state === "cling" ? l.side * 1.22
      : l.state === "tumble" || l.state === "dead" ? this.turn.at + Math.sign(l.vx || 1) * 0.4
      : l.state === "anchor" || l.state === "free" ? (sim.kept ? 0 : 1.2)
      : l.state === "bite" ? 0.7
      : sim.act === "sleep" ? 0.75
      : clamp(l.vx * 0.075, -1.1, 1.1) + this.pastimes.glance * 0.6;
    this.turn.to(to, dt);
    if (Math.abs(this.turn.at) > Math.PI * 2) this.turn.at -= Math.sign(this.turn.at) * Math.PI * 2;
  }

  /** Into the next skin, and out of the last. Until the old one splits you are still the old size. */
  private grow(l: Larva, dt: number): void {
    const shed = shedding(l);
    const instar = shed < OPENS ? Math.max(0, l.instar - 1) : l.instar;
    if (instar !== this.instar && shed >= OPENS && shed < 1) this.husk = new Husk(this);
    this.instar = instar;
    const from = this.skin;
    const to = SKINS[instar] as Skin;
    if (from !== to) {
      const k = damp(shed < 1 ? 4 : 30, dt);
      this.skin = Math.abs(from.gap - to.gap) + Math.abs(from.fat - to.fat) < 1e-4 ? to : {
        gap: lerp(from.gap, to.gap, k), fat: lerp(from.fat, to.fat, k), head: lerp(from.head, to.head, k),
        tint: mix3(from.tint, to.tint, k), dusk: mix3(from.dusk, to.dusk, k)
      };
    }
    if (this.husk && !this.husk.step(shed, this.segments, dt)) this.husk = null;
  }

  // ── Drawing it ──────────────────────────────────────────────────────────

  draw(s: ShapeBatch, sim: Sim, time: number): void {
    const l = sim.larva;
    const c = this.complete(sim, time);
    const { arms, face, feet, horn, t } = this;
    const bound = l.slime > 0 && l.state !== "cling";

    this.zip.draw(s, l, time);
    this.drawHalo(s, c);
    horn.draw(s, this, c);
    if (!bound) feet.draw(s, sim, this, false, t);
    if (c.clear > 0.02) drawInside(s, this, c.clear, c.strain);
    if (sim.act === "fight") face.drawJaws(s, this, l, time);
    drawSkin(s, this, c, t);
    if (c.clear > 0.02) drawBuds(s, this, c.clear, time);
    drawMarks(s, this, c.charge, c.strain, c.clear, time);
    if (!bound) feet.draw(s, sim, this, true, t);
    if (l.moult > 0 && c.shed < OPENS + 0.12) drawSplit(s, this, c.shed);
    this.husk?.draw(s, c.shed);
    if (l.slime > 0) drawSlimeCoat(s, this, l, time);
    if (!bound) arms.draw(s, this, mix3(tintAt(this, 0, c), this.skin.dusk, 0.3));
    face.draw(s, this, this.mind, l.moult > 0 && c.shed > 0.62 ? 1 : 0);
  }

  private complete(sim: Sim, time: number): Complexion {
    const l = sim.larva;
    const c = this.complexion;
    c.shed = shedding(l);
    c.strain = strainOf(l);
    c.pain = this.pain;
    c.charge = l.state === "cling" ? Math.max(0, (l.tension - 0.45) / 0.55) : l.state === "fling" || l.state === "soar" ? Math.min(1, l.power) : 0;
    c.clear = clamp01(this.instar - 2) * (1 - ease(this.dark * 1.6)) * (this.husk && c.shed < 1 ? c.shed : 1);
    const spared = l.invulnerable > 0 && l.hp > 0 && this.pain <= 0.3 && sim.act === "fight" && sim.stats.hurts > 0 && l.invulnerable < 1.2 && l.state !== "bite";
    c.faint = spared ? 0.8 + 0.2 * Math.sin(time * 16) : 1;
    return c;
  }

  /** Dark all round, so the silhouette stays clean over any part of the shaft or of her. */
  private drawHalo(s: ShapeBatch, { charge, clear, strain }: Complexion): void {
    const mid = this.segments[3] as Point;
    s.shade(mid.x, mid.y, 1.7 + this.instar * 0.12, 0.42);
    s.glow(mid.x, mid.y, 2.4 + strain, charge > 0.02 || clear > 0 ? mix3(PALE, GOLD, 0.8) : PALE, (0.05 + charge * 0.12 + clear * 0.04 + strain * 0.12) * (1 - this.dark));
    for (let i = SEGMENTS - 1; i >= 0; i--) {
      const a = this.segments[i] as Point;
      s.shade(a.x, a.y, radiusAt(this, i) + 0.27, 0.5, [0.006, 0.008, 0.012]);
    }
  }
}

/** Whether it has a moment to itself: holding on or hanging, with nothing pulling at it and nothing on its way. */
function isStill(sim: Sim, effort: number): boolean {
  const { larva: l } = sim;
  if (sim.act !== "fight" || sim.windingUp || sim.bolts.length > 0 || l.slime > 0 || l.moult > 0) return false;
  return l.state === "cling" ? effort < 0.7 : l.state === "air" && Math.abs(l.vx) < 5;
}

/** Where the head is this frame. */
const at: Point = { x: 0, y: 0 };
