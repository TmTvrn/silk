/**
 * The silkworm as you see it: a body on a rope, a skin it grows out of, hands
 * for your line and feet for the wall, a mind of its own, and whatever it
 * happens to be covered in.
 */
import { clamp, clamp01, damp, distance, ease, lerp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import { Spring } from "../../shared/spring.ts";
import { chargeOf } from "../../sim/larva/charge.ts";
import type { Sim } from "../../sim/sim.ts";
import { ARENA } from "../../sim/tuning.ts";
import type { Larva } from "../../sim/types.ts";
import { mix3 } from "../engine/colour.ts";
import type { ShapeBatch } from "../engine/shapeBatch.ts";
import { GOLD, PALE } from "../palette.ts";
import type { Pose, Skin } from "./anatomy.ts";
import { BIG, OPENS, RADII, SEGMENTS, STOUT, radiusAt, shedding, strainOf } from "./anatomy.ts";
import { Arms } from "./arms.ts";
import type { Bearing } from "./bearing.ts";
import { SINKS_IN } from "./bearing.ts";
import { Body } from "./body.ts";
import { Face } from "./face.ts";
import { Feet } from "./feet.ts";
import { Grip } from "./grip.ts";
import { Growth } from "./growth.ts";
import { Manners, isStill } from "./manners.ts";
import { drawBuds, drawInside, drawMarks, drawSplit } from "./markings.ts";
import { Mind } from "./mind.ts";
import { Pastimes } from "./pastimes.ts";
import { Roll } from "./roll.ts";
import type { Complexion } from "./skin.ts";
import { Horn, drawSkin, tintAt } from "./skin.ts";
import { drawBands, drawCoat, drawSlimeCoat } from "./slimeCoat.ts";
import { drawWinding } from "./winding.ts";
import { ZipThread } from "./zipThread.ts";

/** How much of a pull is in its colour at each step of the line. */
const LIT = [0, 0.32, 0.72, 1] as const;

export class LarvaRig implements Pose {
  dark = 0;
  /** The puppet has taken its place, and only what is behind it and on it is still drawn. */
  modelled = false;
  /** How much bigger the puppet's head is than the drawn one. */
  big = 1;
  /** Where your line comes to it. */
  readonly hold: Point = { x: 0, y: 0 };
  private readonly body = new Body();
  readonly growth = new Growth();
  readonly arms = new Arms();
  readonly feet = new Feet();
  readonly grip = new Grip();
  readonly rolling = new Roll();
  readonly horn = new Horn();
  readonly face = new Face();
  readonly mind = new Mind();
  private readonly pastimes = new Pastimes();
  private readonly manners = new Manners();
  private readonly zip = new ZipThread();
  private readonly turn = new Spring(9, 0.8);
  private readonly leanX = new Spring(20, 0.7);
  private readonly leanY = new Spring(20, 0.7);
  private t = 0;
  private pain = 0;
  private side = 1;
  /** How far its head is from where the rules have it, holding on to a wall. */
  private readonly standX = new Spring(45, 1);
  private readonly standY = new Spring(45, 1);
  /** How far its face is turned from the wall it lies against, so that you can still see what it thinks. */
  readonly away = new Spring(26, 0.8);
  private lit = 0;
  /** How far each bead of it reaches, in the skin and the shape it is in. */
  readonly solid = (i: number): number =>
    (RADII[i] as number) * (i === 0 ? this.skin.head * (this.modelled ? BIG : 1) : this.skin.fat * (this.modelled ? (STOUT[i] as number) : 1));
  private bearing: Bearing | null = null;
  private readonly complexion: Complexion = { charge: 0, strain: 0, pain: 0, clear: 0, shed: 1, faint: 1 };

  constructor(x: number, y: number) {
    this.place(x, y);
  }
  get skin(): Skin {
    return this.growth.skin;
  }
  get instar(): number {
    return this.growth.instar;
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
    this.growth.clear();
    this.grip.clear();
    this.rolling.clear();
    this.dark = this.pain = this.lit = 0;
    for (const spring of [this.turn, this.leanX, this.leanY, this.standX, this.standY, this.away]) spring.set(0);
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
    this.growth.update(l, this, dt);
    this.zip.update(l, dt);
    this.dark = sim.kept && sim.act === "won" ? Math.min(1, this.dark + dt / 5) : 0;
    const waiting = sim.phase === "rest" && sim.act === "fight" && sim.weaver.mode === "perch" && l.state === "air" && l.moult <= 0;
    this.pastimes.update(waiting, this.instar, dt);

    const b = this.bear(sim, dt);
    const { grip, manners, rolling } = this;
    rolling.update(sim, line, this.skin.gap * (SEGMENTS - 1) * 0.95, this.solid, dt);
    const c = l.state === "cling" ? LIT[grip.charge] : l.state === "fling" || l.state === "soar" ? LIT[chargeOf(l.power)] : 0;
    this.away.to(l.state === "cling" ? l.side * lerp(0.6, 0.3, clamp01(grip.off.at)) : 0, dt);
    this.lit += (c - this.lit) * damp(c > this.lit ? 34 : 10, dt);
    manners.update(isStill(sim, b.effort), dt);
    const head = this.leanOut(sim, line, dt);
    this.body.update(sim, b, rolling, head.x, head.y, this.skin.gap, dt);
    this.turnRound(sim, dt);

    const { mind, pastimes } = this;
    mind.giddy = rolling.giddy;
    mind.update(sim, head, pastimes.glance, manners, b, dt);
    const face = this.segments[0] as Point;
    this.feet.update(sim, this, grip, this.solid, dt);
    const { hand } = this.feet;
    prop.x = (hand.x - face.x) / this.skin.head;
    prop.y = (hand.y - face.y) / this.skin.head;
    this.arms.update(sim, line, {
      effort: b.effort, wave: pastimes.at("wave"), rub: Math.max(mind.rubbing, pastimes.at("scratch")),
      cheer: mind.gloating, yawn: pastimes.at("yawn"), side: pastimes.side, salute: manners.salute, prop, propped: hand.hold, rolled: rolling.tight
    }, this.t, dt);
    this.horn.update(this, dt);
    this.face.bow = manners.nod;
    this.face.update(this, mind.gaze, ease(rolling.tight), dt);
    // In its hands; and when there is no telling which end of it is up, where the line runs on to the silk.
    const k = ease(rolling.tight);
    this.hold.x = lerp(face.x + this.arms.grip.x * this.skin.head, rolling.tangent.x, k);
    this.hold.y = lerp(face.y + this.arms.grip.y * this.skin.head, rolling.tangent.y, k);
  }

  private bear(sim: Sim, dt: number): Bearing {
    const l = sim.larva;
    const { pastimes, skin, t } = this;
    this.grip.update(sim, dt);
    const asleep = sim.act === "sleep";
    const b = (this.bearing ??= { l, t: 0, gap: skin.gap, fat: 1, grip: this.grip, effort: 0, solid: this.solid, curl: 0, shimmy: 0, yawn: 0, perched: false });
    b.l = l;
    b.t = t;
    b.fat = skin.fat;
    b.effort = this.grip.effort;
    b.curl = asleep ? 0.98 + 0.1 * Math.sin(t * 0.9) : pastimes.side * pastimes.at("curl") * 1.05;
    b.shimmy = pastimes.at("wag") + this.mind.gloating * 0.8;
    b.yawn = pastimes.at("yawn");
    b.perched = (l.state === "anchor" || l.state === "free") && !sim.kept;
    return b;
  }

  /** On a wall it is up against it, and the line has it by the head: that goes first, step by step, and the rest of it after. */
  private leanOut({ larva: l, reeling }: Sim, line: Point, dt: number): Point {
    const { grip, manners } = this;
    const holding = l.state === "cling" && !reeling;
    let stand = 0;
    if (holding) {
      // From the wall, or from the side of the lantern.
      const lies = this.solid(0) * grip.press.at;
      stand = l.lanternId ? -l.side * (lies - this.solid(0) * SINKS_IN + grip.off.at * 0.6 - 0.26) : l.side * (ARENA.HALF_WIDTH - lies - grip.off.at) - l.x;
    }
    // Its springs are its own; this only takes it there and back.
    if (holding && Math.abs(this.standX.at - stand) < 0.35) this.standX.set(stand);
    const sx = this.standX.to(stand, dt);
    const sy = this.standY.to(holding ? grip.up.at : 0, dt);
    const x = this.leanX.to(0, dt);
    const y = this.leanY.to(line.y * 0.05 * grip.shake, dt);
    const d = Math.max(1, distance(x, y) / 0.22);
    const { nod, who } = manners;
    at.x = l.x + sx + x / d + Math.sign(who.x - l.x) * 0.07 * nod;
    at.y = l.y + sy + y / d - 0.2 * nod;
    if (grip.shake > 0.01) at.x += Math.sin(this.t * 84) * 0.022 * grip.shake;
    const edge = ARENA.HALF_WIDTH - this.solid(0) * 0.62;
    if (l.state === "cling" && !l.lanternId) at.x = clamp(at.x, -edge, edge);
    return at;
  }

  /** Stomach to the wall; three quarters toward wherever it is going; otherwise toward you. */
  private turnRound(sim: Sim, dt: number): void {
    const l = sim.larva;
    const to = l.state === "cling" ? l.side * 1.4
      : l.state === "tumble" || l.state === "dead" ? this.turn.at + Math.sign(l.vx || 1) * 0.4
      : l.state === "anchor" || l.state === "free" ? (sim.kept ? 0 : 1.2)
      : l.state === "bite" ? 0.7
      : sim.act === "sleep" ? 0.75
      : clamp(l.vx * 0.075, -1.1, 1.1) + this.pastimes.glance * 0.6;
    this.turn.to(to, dt);
    if (Math.abs(this.turn.at) > Math.PI * 2) this.turn.at -= Math.sign(this.turn.at) * Math.PI * 2;
  }

  // ── Drawing it ──────────────────────────────────────────────────────────

  /** What shines on it, or is stuck to it, once it is modelled and in the picture. */
  drawOver(s: ShapeBatch, sim: Sim, time: number): void {
    if (!this.modelled) return;
    const l = sim.larva;
    const shed = shedding(l);
    if (l.moult > 0 && shed < OPENS) drawSplit(s, this, shed, 1);
    drawWinding(s, this, this.rolling, this.solid);
    if (l.slime > 0) drawBands(s, this, l, time, 2);
    if (this.dark > 0) this.face.drawHers(s, this, this.big);
  }

  draw(s: ShapeBatch, sim: Sim, time: number): void {
    const l = sim.larva;
    const c = this.complete(sim, time);
    const { arms, face, feet, horn, t } = this;
    const bound = isBound(l);

    this.zip.draw(s, l, time);
    this.drawHalo(s, c);
    if (l.state === "cling" && !l.lanternId) this.drawContact(s, l.side);
    if (this.modelled) {
      if (l.slime > 0) drawCoat(s, this, l, time);
      return;
    }
    horn.draw(s, this, c);
    if (!bound) feet.draw(s, sim, this, false, t);
    if (c.clear > 0.02) drawInside(s, this, c.clear, c.strain);
    if (sim.act === "fight") face.drawJaws(s, this, l, time);
    drawSkin(s, this, c, t);
    if (c.clear > 0.02) drawBuds(s, this, c.clear, time);
    drawMarks(s, this, c.charge, c.strain, c.clear, time);
    if (!bound) feet.draw(s, sim, this, true, t);
    if (l.moult > 0 && c.shed < OPENS + 0.12) drawSplit(s, this, c.shed);
    this.growth.drawHusk(s, c.shed);
    if (l.slime > 0) drawSlimeCoat(s, this, l, time);
    drawWinding(s, this, this.rolling, this.solid);
    if (!bound) arms.draw(s, this, mix3(tintAt(this, 0, c), this.skin.dusk, 0.3));
    face.draw(s, this, this.mind, l.moult > 0 && c.shed > 0.62 ? 1 : 0);
  }

  /** What the light and the hour have made of it, this frame. */
  complete(sim: Sim, time: number): Complexion {
    const l = sim.larva;
    const c = this.complexion;
    c.shed = shedding(l);
    c.strain = strainOf(l);
    c.pain = this.pain;
    c.charge = this.lit;
    c.clear = clamp01(this.instar - 2) * (1 - ease(this.dark * 1.6)) * (this.growth.trailing && c.shed < 1 ? c.shed : 1);
    const spared = l.invulnerable > 0 && l.hp > 0 && this.pain <= 0.3 && sim.act === "fight" && sim.stats.hurts > 0 && l.invulnerable < 1.2 && l.state !== "bite";
    c.faint = spared ? 0.8 + 0.2 * Math.sin(time * 16) : 1;
    return c;
  }

  /** Where it lies against the bricks no light gets in. */
  private drawContact(s: ShapeBatch, side: number): void {
    for (let i = SEGMENTS - 1; i >= 0; i--) {
      const p = this.segments[i] as Point;
      const r = this.solid(i);
      const near = 1 - clamp01((ARENA.HALF_WIDTH - side * p.x - r) / 0.35);
      if (near > 0) s.shade(side * (ARENA.HALF_WIDTH + 0.02), p.y - 0.08, r * 1.05, 0.55 * near);
    }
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

/** Wrapped up in slime, hands and feet and all. */
export const isBound = (l: Larva): boolean => l.slime > 0 && l.state !== "cling";

/** Where the head is this frame, and the hand that has the wall from there. */
const at: Point = { x: 0, y: 0 };
const prop: Point = { x: 0, y: 0 };
