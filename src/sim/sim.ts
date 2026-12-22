/**
 * The whole fight, with no rendering, audio or DOM in it.
 *
 * One rule drives everything: she holds your line and climbs, so holding a wall
 * stretches it and letting go sends you at her. Her three attacks each demand a
 * different answer to the same question, "do I let go now?":
 *   spit  - yes: beat it to the punch (counter)
 *   drop  - not here: leap away, then punish her at the bottom
 *   yank  - no: hold on, and her own pull staggers her
 *
 * What lives in the shaft asks it again in smaller ways:
 *   brood   - hangs on threads; a taut line cuts it
 *   thorn   - takes a wall away from you: leap, or let go
 *   lantern - a hold in mid-air that sinks and fills the line; let go hard and
 *             it bursts and mends a strand
 *   slime   - will not let you let go until you wriggle. It is also armour.
 */
import {
  ACTS, ARENA, BROOD, DROP, DT, FLING, LANTERN, LARVA, LINE, SHIFT_T, SLIME, SPIT, STAGGER, THORN, WEAVER, YANK
} from "./tuning.ts";
import type { ActTuning } from "./tuning.ts";
import { Rng } from "./rng.ts";
import type { Attack, Bolt, Brood, Dir, Hurt, Lantern, Larva, Patch, Scene, SimEvent, Stats, Thorn, Weaver } from "./types.ts";

/** Order legs are lost in: she is left hanging by the two uppermost. */
const LEG_ORDER = [1, 5, 2, 6, 0, 4, 3, 7] as const;
const OPENERS: readonly (readonly Attack[])[] = [
  ["spit", "spit", "drop"],
  ["yank", "spit", "drop", "yank"],
  ["drop", "spit", "yank"]
];
/** Where the larva ends up holding on in the finale. */
export const PERCH = { x: 0, y: 10.4 } as const;
export const DANGLE = 13;

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const approach = (v: number, target: number, step: number): number =>
  v < target ? Math.min(target, v + step) : Math.max(target, v - step);

export class Sim {
  scene: Scene = "sleep";
  t = 0;
  scroll = 0;
  scrollV = 0;
  freeze = 0;
  slow = 1;
  slowT = 0;
  larva: Larva;
  weaver: Weaver;
  bolts: Bolt[] = [];
  brood: Brood[] = [];
  thorns: Thorn[] = [];
  lanterns: Lantern[] = [];
  patches: Patch[] = [];
  events: SimEvent[] = [];
  stats: Stats = { time: 0, flings: 0, hits: 0, counters: 0, hurts: 0, cuts: 0, slips: 0, gums: 0, bursts: 0, hurtBy: {} };
  readonly rng: Rng;

  private queue: Attack[] = [];
  private last: Attack | null = null;
  private release = 0;
  private broodT = 0;
  private thornT = 0;
  private lanternT = 0;
  private thornSide: Dir = 1;
  /** Last step's input: a wriggle is any fresh press. */
  private was: Dir = 0;
  private grace = 0;
  private ids = 0;
  private wander = 0;
  private sceneT = 0;
  private armed = false;
  private wasTaut = false;
  private wasFull = false;
  private dangle: number = DANGLE;

  constructor(seed = 1) {
    this.rng = new Rng(seed);
    this.larva = {
      x: 0, y: WEAVER.HOME_Y - WEAVER.MOUTH - LINE.HANG, vx: 0, vy: 0, state: "air", side: 0,
      hp: LARVA.HP, tension: 0, over: 0, pay: 0, grip: 0, deep: 0, forced: 0, inv: 0, t: 0, power: 0,
      gum: 0, gumT: 0, extra: 0, on: 0
    };
    this.weaver = {
      x: 0, y: WEAVER.HOME_Y, vx: 0, vy: 0, tilt: 0, mode: "sleep", t: 0, dur: 0,
      legs: Array.from({ length: WEAVER.LEGS }, (_, i) =>
        i === LEG_ORDER[6] || i === LEG_ORDER[7] ? WEAVER.LAST_LEG_HP : WEAVER.LEG_HP
      ),
      act: 0,
      aimX: 0, aimY: 0, locked: false, fromY: WEAVER.HOME_Y, flinch: 0
    };
  }

  get act(): ActTuning {
    return ACTS[Math.min(this.weaver.act, ACTS.length - 1)] as ActTuning;
  }
  get legsLeft(): number {
    return this.weaver.legs.reduce((n, hp) => n + (hp > 0 ? 1 : 0), 0);
  }
  get mouth(): { x: number; y: number } {
    const w = this.weaver;
    return { x: w.x + Math.sin(w.tilt) * WEAVER.MOUTH, y: w.y - Math.cos(w.tilt) * WEAVER.MOUTH };
  }
  /** She is open: any taut fling takes a leg. */
  get exposed(): boolean {
    return this.weaver.mode === "stagger" || this.weaver.mode === "dropped";
  }
  get winding(): Attack | null {
    const m = this.weaver.mode;
    return m === "spitWind" ? "spit" : m === "dropWind" ? "drop" : m === "yankWind" ? "yank" : null;
  }

  step(dir: Dir): void {
    if (this.freeze > 0) {
      this.freeze -= DT;
      return;
    }
    let dt = DT;
    if (this.slowT > 0) {
      this.slowT -= DT;
      dt *= this.slow;
    }
    this.t += dt;
    this.sceneT += dt;
    if (this.scene === "fight") this.stats.time += dt;

    this.stepScroll(dt);
    if (this.scene === "finale" || this.scene === "won") {
      this.stepFinale(dir, dt);
      return;
    }
    this.stepWeaver(dt);
    this.stepLarva(dir, dt);
    this.stepBolts(dt);
    this.stepBrood(dt);
    this.stepThorns(dt);
    this.stepLanterns(dt);
    if (this.larva.state === "dead" && this.scene === "fight" && this.larva.t > 0.9) this.scene = "lost";
  }

  drain(): SimEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  // ── World ───────────────────────────────────────────────────────────────

  private stepScroll(dt: number): void {
    const w = this.weaver;
    let target = 0;
    if (this.scene === "fight" && this.larva.state !== "dead") {
      if (w.mode === "shift") target = 24;
      else if (w.mode === "dropped" || w.mode === "drop" || w.mode === "stagger" || w.mode === "wake") target = 0;
      // Holding the wall drags on her: you can feel that you weigh something.
      else target = this.act.climb * (this.larva.state === "cling" ? 1 - 0.22 * this.larva.tension : 1);
    }
    this.scrollV = approach(this.scrollV, target, (target > this.scrollV ? 14 : 34) * dt);
    this.scroll += this.scrollV * dt;
  }

  // ── Larva ───────────────────────────────────────────────────────────────

  private stepLarva(dir: Dir, dt: number): void {
    const l = this.larva;
    l.t += dt;
    if (l.inv > 0) l.inv -= dt;
    if (this.grace > 0) this.grace -= dt;
    if (l.gum > 0) {
      l.gumT += dt;
      if (dir !== 0 && dir !== this.was) this.wriggle();
    }
    this.was = dir;
    switch (l.state) {
      case "cling":
        this.stepCling(dir, dt);
        break;
      case "fling":
        this.stepFling(dt);
        break;
      case "hauled":
        this.stepHauled(dt);
        break;
      case "dead":
        l.vy += LARVA.GRAVITY * dt;
        l.x += l.vx * dt;
        l.y += l.vy * dt;
        break;
      case "tumble":
        this.stepAir(0, dt);
        if (l.t > LINE.SLIP_STUN) this.setLarva("air");
        break;
      default:
        this.stepAir(dir, dt);
    }
    if (l.state !== "cling") {
      l.tension = approach(l.tension, 0, 9 * dt);
      l.extra = 0;
      l.on = 0;
    }
  }

  // ── Slime ───────────────────────────────────────────────────────────────

  /** Wrapped by a shot, or stuck to a patch of it on the wall. */
  private gum(wall: boolean): void {
    const l = this.larva;
    if (l.state === "dead" || l.state === "hauled" || (l.gum > 0 && l.gumT < 0.3)) return;
    if (l.gum === 0) this.stats.gums++;
    l.gum = l.gum > 0 ? Math.min(SLIME.MAX, l.gum + SLIME.MORE) : SLIME.WRIGGLES;
    l.gumT = 0;
    this.events.push({ k: "gummed", x: l.x, y: l.y, wall });
    if (wall) return;
    // The shot carries you off whatever you were holding.
    if (l.state === "cling") {
      this.quit(false);
      l.vx = -l.side * 7;
      l.vy = -4;
    }
    l.over = 0;
    this.setLarva("air");
  }

  private wriggle(): void {
    const l = this.larva;
    l.gum--;
    this.events.push({ k: "wriggle", x: l.x, y: l.y, left: l.gum });
    if (l.gum > 0) return;
    this.events.push({ k: "tore", x: l.x, y: l.y, by: "wriggle" });
    l.over = 0;
    this.grace = SLIME.GRACE;
    if (l.state === "air") {
      l.vy = Math.max(l.vy, 7);
      l.inv = Math.max(l.inv, 0.35);
      l.pay = Math.max(l.pay, 0);
    }
  }

  /** Spikes and teeth meet the slime before they meet you. */
  private shield(): boolean {
    const l = this.larva;
    if (l.gum === 0) return false;
    l.gum = 0;
    l.inv = Math.max(l.inv, 0.8);
    this.events.push({ k: "tore", x: l.x, y: l.y, by: "spikes" });
    return true;
  }

  private knock(away: number): void {
    const l = this.larva;
    l.vx = away * 13;
    l.vy = 6;
    l.pay = LINE.PAYOUT * 0.6;
    if (l.state !== "dead") this.setLarva("air");
  }

  private setLarva(state: Larva["state"]): void {
    this.larva.state = state;
    this.larva.t = 0;
  }

  private stepAir(dir: Dir, dt: number): void {
    const l = this.larva;
    const m = this.mouth;
    const stuck = l.gum > 0;
    l.vy += LARVA.GRAVITY * (dir === 0 || stuck ? 1 : LARVA.STEER_GRAVITY) * dt;
    l.vx += dir * LARVA.STEER * (stuck ? SLIME.STEER : 1) * dt;
    l.vx *= Math.exp(-(LARVA.AIR_DRAG + (dir === 0 ? LARVA.IDLE_DRAG : 0)) * dt);
    l.vy *= Math.exp(-0.9 * dt);
    l.vx = clamp(l.vx, -LARVA.MAX_VX - 6, LARVA.MAX_VX + 6);
    l.vy = clamp(l.vy, -30, 34);

    if (stuck && this.weaver.mode === "reel") l.pay = approach(l.pay, YANK.BITE_R * 0.6 - LINE.HANG, (LINE.HANG / this.act.reelT) * dt);
    else if (stuck) l.pay = approach(l.pay, 0, LINE.REEL_RATE * dt);
    else l.pay = approach(l.pay, dir === 0 ? 0 : LINE.PAYOUT, (dir === 0 ? LINE.REEL_RATE : LINE.PAY_RATE) * dt);
    const dx = m.x - l.x;
    const dy = m.y - l.y;
    const d = Math.hypot(dx, dy) || 1;
    const len = LINE.HANG + l.pay;
    if (d > len) {
      const nx = dx / d;
      const ny = dy / d;
      const vr = l.vx * nx + l.vy * ny;
      const f = Math.max(0, (d - len) * LINE.STIFF - vr * LINE.DAMP);
      l.vx += nx * f * dt;
      l.vy += ny * f * dt;
    }
    l.x += l.vx * dt;
    l.y += l.vy * dt;

    // Her body is solid but harmless unless she is dropping.
    const bx = l.x - this.weaver.x;
    const by = l.y - this.weaver.y;
    const bd = Math.hypot(bx, by) || 1;
    if (bd < 2.3) {
      l.x += (bx / bd) * (2.3 - bd);
      l.y += (by / bd) * (2.3 - bd);
    }
    if (l.y < ARENA.FLOOR) {
      l.y = ARENA.FLOOR;
      l.vy = Math.max(0, l.vy);
    }
    if (l.y > ARENA.TOP - 1) {
      l.y = ARENA.TOP - 1;
      l.vy = Math.min(0, l.vy);
    }

    const edge = ARENA.W - LARVA.R;
    if (Math.abs(l.x) >= edge) {
      const side: Dir = l.x > 0 ? 1 : -1;
      l.x = side * edge;
      if (dir === side && l.state === "air") {
        this.hold(side, 0);
        this.events.push({ k: "cling", x: l.x, y: l.y, side });
      } else {
        l.vx = -l.vx * 0.35;
      }
    }
  }

  /** Takes hold of a wall, or of a lantern. Either way the line is measured from here. */
  private hold(side: Dir, on: number): void {
    const l = this.larva;
    const m = this.mouth;
    l.side = side;
    l.on = on;
    l.vx = 0;
    l.over = l.tension = l.extra = l.forced = l.deep = 0;
    l.grip = Math.hypot(m.x - l.x, m.y - l.y);
    this.release = 0;
    this.wasTaut = this.wasFull = false;
    this.setLarva("cling");
  }

  private stepCling(dir: Dir, dt: number): void {
    const l = this.larva;
    if (l.on) {
      const b = this.lanterns.find((n) => n.id === l.on);
      if (!b) {
        this.setLarva("air");
        return;
      }
      // It cannot carry you: the two of you fall away from her together.
      b.vy += (-(this.exposed ? 1.5 : LANTERN.SINK) - b.vy) * (1 - Math.exp(-5 * dt));
      b.y += b.vy * dt;
      if (b.y < ARENA.FLOOR) {
        l.deep += ARENA.FLOOR - b.y;
        b.y = ARENA.FLOOR;
      }
      l.x += (b.x - l.side * (LANTERN.R + 0.26) - l.x) * (1 - Math.exp(-30 * dt));
      l.y += (b.y - l.y) * (1 - Math.exp(-30 * dt));
      l.vy = b.vy;
    } else {
      // Catch the wall softly, then ride it down as she climbs.
      const slide = -Math.max(this.scrollV, this.exposed ? 0.8 : this.scene === "sleep" ? 5.2 : 3);
      l.vy += (slide - l.vy) * (1 - Math.exp(-14 * dt));
      l.y += l.vy * dt;
      if (l.y < ARENA.FLOOR) {
        l.deep += ARENA.FLOOR - l.y;
        l.y = ARENA.FLOOR;
      }
    }
    const glued = l.gum > 0;

    const m = this.mouth;
    const length = Math.hypot(m.x - l.x, m.y - l.y) + l.deep;
    l.grip = Math.min(l.grip, length);
    if (!this.exposed) l.forced = Math.max(0, l.forced - dt * 1.6);
    const pull = (length - l.grip) / LINE.STRETCH;
    const raw = clamp(Math.max(l.forced, pull), 0, 1);
    l.tension += (raw - l.tension) * (1 - Math.exp(-14 * dt));
    if (glued) l.extra = Math.max(l.extra, clamp(pull - 1, 0, SLIME.EXTRA));
    else l.extra = Math.max(0, l.extra - dt * 0.35);

    if (l.tension >= LINE.TAUT && !this.wasTaut) this.events.push({ k: "taut" });
    if (l.tension >= LINE.FULL && !this.wasFull) this.events.push({ k: "full" });
    this.wasTaut = l.tension >= LINE.TAUT;
    this.wasFull = l.tension >= LINE.FULL;

    // While she is hauling on the line you cannot lose your grip.
    if (l.tension > 0.965 && this.weaver.mode !== "yankWind" && !glued) l.over += dt;
    else l.over = Math.max(0, l.over - dt * 1.5);
    if (l.over > LINE.HOLD && this.scene === "fight") {
      this.stats.slips++;
      this.events.push({ k: "slip", x: l.x, y: l.y });
      l.vx = -l.side * 13;
      l.vy = 10;
      l.power = 0;
      this.setLarva("tumble");
      return;
    }

    // You cannot let go of what will not let go of you.
    if (dir === l.side || glued) {
      this.release = 0;
      return;
    }
    if (dir === -l.side) {
      if (this.grace <= 0) this.leap();
      return;
    }
    this.release += dt;
    if (this.release >= LARVA.LEAP_GRACE * 0.5) this.launch();
  }

  /** Leaves the lantern being held: gently, or hard enough to burst it. */
  private quit(hard: boolean): void {
    const l = this.larva;
    const b = this.lanterns.find((n) => n.id === l.on);
    l.on = 0;
    if (!b) return;
    if (hard) this.burst(b, true);
    else {
      b.shy = LANTERN.SHY;
      b.vy = -3;
    }
  }

  private burst(b: Lantern, fed: boolean): void {
    this.lanterns = this.lanterns.filter((n) => n !== b);
    this.events.push({ k: "burst", x: b.x, y: b.y, fed });
    if (!fed) return;
    this.stats.bursts++;
    this.mend();
  }

  private leap(): void {
    const l = this.larva;
    this.quit(false);
    l.vx = -l.side * LARVA.LEAP_VX;
    l.vy = LARVA.LEAP_VY;
    l.pay = LINE.PAYOUT;
    l.power = 0;
    this.events.push({ k: "leap", x: l.x, y: l.y, side: l.side });
    this.setLarva("air");
  }

  private launch(): void {
    const l = this.larva;
    const power = l.tension + l.extra;
    this.quit(power >= LINE.TAUT);
    if (power < FLING.MIN || this.weaver.mode === "shift") {
      l.vx = -l.side * 9;
      l.vy = 6;
      l.power = 0;
      this.setLarva("air");
      return;
    }
    const w = this.weaver;
    const dx = w.x - l.x;
    const dy = w.y - l.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = FLING.SPEED + FLING.SPEED_PER_TENSION * power;
    l.vx = (dx / d) * speed;
    l.vy = (dy / d) * speed;
    l.power = power;
    l.pay = 0;
    this.stats.flings++;
    this.events.push({ k: "fling", x: l.x, y: l.y, power, side: l.side });
    this.setLarva("fling");
  }

  private stepFling(dt: number): void {
    const l = this.larva;
    const w = this.weaver;
    const dx = w.x - l.x;
    const dy = w.y - l.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = Math.hypot(l.vx, l.vy);
    const k = 1 - Math.exp(-FLING.STEER * dt);
    l.vx += ((dx / d) * speed - l.vx) * k;
    l.vy += ((dy / d) * speed - l.vy) * k;
    l.x += l.vx * dt;
    l.y += l.vy * dt;
    l.x = clamp(l.x, -ARENA.W + LARVA.R, ARENA.W - LARVA.R);
    if (l.power >= LINE.TAUT) {
      for (const b of this.lanterns) if (Math.hypot(b.x - l.x, b.y - l.y) < LANTERN.R + 0.7) this.burst(b, true);
    }
    if (d < WEAVER.HIT_R) this.strike(dx / d, dy / d);
    else if (l.t > FLING.MAX_T) this.setLarva("air");
  }

  private bounce(nx: number, ny: number, power: number): void {
    const l = this.larva;
    l.vx = -nx * (9 + 9 * power) + (Math.abs(nx) < 0.3 ? (l.side || 1) * 6 : 0);
    l.vy = -ny * (8 + 8 * power) - 3;
    l.pay = 3;
    this.setLarva("air");
  }

  private strike(nx: number, ny: number): void {
    const l = this.larva;
    const w = this.weaver;
    const power = l.power;
    const hx = w.x - nx * 1.4;
    const hy = w.y - ny * 1.4;

    // Punish only flings released after the tell was there to read.
    const fair = w.t - l.t > 0.16;
    // Bared claws: the one moment she must not be touched.
    if ((w.mode === "dropWind" && fair) || w.mode === "drop") {
      this.bounce(nx, ny, 0.6);
      this.hurt("claws");
      return;
    }
    // She already has the line: you only deliver yourself.
    if (w.mode === "yankWind" && fair) {
      this.startHaul();
      return;
    }

    const counter = w.mode === "spitWind" && power >= LINE.TAUT;
    const open = this.exposed || counter;
    const safe = w.mode === "shift" || w.mode === "wake";
    const damage = safe || power < LINE.TAUT ? 0 : (power >= SLIME.OVERFULL ? 3 : power >= LINE.FULL ? 2 : 1) + (open ? 2 : 0);
    this.events.push({ k: "hit", x: hx, y: hy, dx: nx, dy: ny, power, damage, counter, open });
    this.bounce(nx, ny, power);
    l.inv = Math.max(l.inv, 0.7);
    if (damage === 0) {
      this.freeze = 0.03;
      return;
    }
    this.stats.hits++;
    if (counter) this.stats.counters++;
    w.flinch = 1;
    w.vx += nx * 7 * power;
    w.vy += ny * 5 * power;
    this.freeze = 0.035 + damage * 0.022;
    this.damage(damage, counter);
  }

  hurt(by: Hurt): boolean {
    const l = this.larva;
    if (l.inv > 0 || l.state === "dead" || this.scene !== "fight") return false;
    l.gum = 0;
    l.hp--;
    l.inv = LARVA.INVULN;
    l.power = 0;
    this.stats.hurts++;
    this.stats.hurtBy[by] = (this.stats.hurtBy[by] ?? 0) + 1;
    this.events.push({ k: "hurt", by, hp: l.hp, x: l.x, y: l.y });
    this.freeze = 0.09;
    if (l.hp <= 0) {
      l.vx = -Math.sign(l.x || 1) * 5;
      l.vy = 9;
      this.setLarva("dead");
      this.slow = 0.35;
      this.slowT = 0.9;
      this.events.push({ k: "dead", by });
    } else if (l.state === "cling" || l.state === "fling") {
      l.vx = -Math.sign(l.x || 1) * 10;
      l.vy = 5;
      this.setLarva("air");
    }
    return true;
  }

  // ── Weaver ──────────────────────────────────────────────────────────────

  private setWeaver(mode: Weaver["mode"], dur = 0): void {
    const w = this.weaver;
    w.mode = mode;
    w.t = 0;
    w.dur = dur;
    w.locked = false;
    w.fromY = w.y;
  }

  private rest(min = 0): void {
    const [lo, hi] = this.act.rest;
    this.setWeaver("prowl", Math.max(min, this.rng.range(lo, hi)));
  }

  private damage(amount: number, counter: boolean): void {
    const w = this.weaver;
    if (this.scene === "sleep") {
      this.scene = "fight";
      this.sceneT = 0;
      this.events.push({ k: "wake" });
    }
    const index = LEG_ORDER.find((i) => (w.legs[i] as number) > 0);
    if (index === undefined) return;
    w.legs[index] = Math.max(0, (w.legs[index] as number) - amount);
    const left = this.legsLeft;
    if ((w.legs[index] as number) > 0) this.events.push({ k: "crack", index, hp: w.legs[index] as number });
    else {
      this.events.push({ k: "leg", index, left });
      this.slow = 0.3;
      this.slowT = 0.22;
    }

    if (left === 0) {
      this.beginFinale();
      return;
    }
    if (left <= this.act.until) {
      w.act++;
      this.queue = [];
      this.sweep();
      this.mend();
      this.slow = 0.25;
      this.slowT = 0.5;
      this.setWeaver("shift", SHIFT_T);
      this.events.push({ k: "act", act: w.act });
      return;
    }
    if (w.mode === "sleep") this.setWeaver("wake", 2.0);
    else if (counter) this.setWeaver("stagger", STAGGER);
    else if (w.mode === "dropped") this.setWeaver("climbBack", DROP.RETURN);
    else if (w.mode === "stagger") this.rest(0.7);
    // A plain hit buys a breath, not a reset: she cannot be juggled.
    else if (w.mode === "prowl") w.dur = Math.max(w.dur, w.t + 0.55);
    else if (w.mode === "dropWind" || w.mode === "yankWind") this.rest(0.6);
  }

  /** Her scream clears the shaft. */
  private sweep(): void {
    this.bolts = [];
    for (const b of this.brood) this.events.push({ k: "cut", x: b.x, y: b.y, byLine: false });
    for (const b of [...this.lanterns]) this.burst(b, false);
    this.brood = [];
    this.patches = [];
    this.shake();
    this.broodT = this.thornT = this.lanternT = 0;
  }

  /** Everything clinging to the walls falls off them. */
  private shake(): void {
    for (const n of this.thorns) this.events.push({ k: "shed", x: n.side * ARENA.W, y: n.y, side: n.side });
    this.thorns = [];
  }

  private mend(): void {
    if (this.larva.hp >= LARVA.HP || this.larva.hp <= 0) return;
    this.larva.hp++;
    this.events.push({ k: "mend", hp: this.larva.hp });
  }

  private nextAttack(): Attack {
    if (this.queue.length === 0 && this.last === null) this.queue = [...(OPENERS[0] as readonly Attack[])];
    const queued = this.queue.shift();
    const l = this.larva;
    // "Hold on" must never be the wrong answer: no yank with a thorn about to reach you.
    const reach = this.act.yankWind * (this.act.climb + this.act.thornCrawl) + 3;
    const thorny = this.thorns.some((n) => n.side === l.side && n.y > l.y - 2 && n.y < l.y + reach);
    if (queued) return queued === "yank" && thorny ? "spit" : queued;
    const options: Attack[] = l.gum > 0 ? ["drop"] : ["spit", "spit", "drop", "drop"];
    if (this.weaver.act > 0 && !thorny) options.push("yank", "yank");
    // She prefers what you are inviting: a drop when you dangle under her.
    if (l.state === "air" && Math.abs(l.x - this.weaver.x) < 4) options.push("drop");
    const fresh = options.filter((o) => o !== this.last);
    return this.rng.pick(this.rng.next() < 0.75 ? fresh : options);
  }

  private begin(attack: Attack): void {
    const a = this.act;
    this.last = attack;
    this.events.push({ k: "wind", attack });
    if (attack === "spit") this.setWeaver("spitWind", a.spitWind);
    else if (attack === "drop") this.setWeaver("dropWind", a.dropWind);
    else this.setWeaver("yankWind", a.yankWind);
    this.weaver.aimX = attack === "drop" ? clamp(this.larva.x, -DROP.X_LIMIT, DROP.X_LIMIT) : this.larva.x;
    this.weaver.aimY = this.larva.y;
  }

  private stepWeaver(dt: number): void {
    const w = this.weaver;
    const l = this.larva;
    w.t += dt;
    w.flinch = Math.max(0, w.flinch - dt * 3);
    const done = w.dur > 0 && w.t >= w.dur;
    let tx = w.x;
    let ty: number = WEAVER.HOME_Y;
    let speed = this.act.prowlSpeed;
    let lean = clamp((l.x - w.x) * 0.045, -0.4, 0.4);

    switch (w.mode) {
      case "sleep":
        tx = 0;
        ty = WEAVER.HOME_Y + Math.sin(this.t * 0.9) * 0.18;
        lean = 0;
        break;
      case "wake":
        ty = WEAVER.HOME_Y + 1;
        if (done) this.rest(1.2);
        break;
      case "prowl": {
        this.wander += dt * (0.5 + speed * 0.075);
        tx = Math.sin(this.wander) * 4.3 + Math.sin(this.wander * 2.3 + 1.7) * 1.2;
        ty = WEAVER.HOME_Y + Math.sin(this.wander * 1.7) * 0.5;
        if (done && l.state !== "dead") {
          if (l.gum > 0 && l.state === "air") this.reel();
          else this.begin(this.nextAttack());
        }
        break;
      }
      case "spitWind": {
        speed *= 0.35;
        tx = w.x;
        if (w.t < w.dur - SPIT.LOCK) {
          const m = this.mouth;
          const eta = Math.hypot(l.x - m.x, l.y - m.y) / SPIT.SPEED + SPIT.LOCK;
          const lead = l.state === "cling" ? 1 : 0.3;
          w.aimX = clamp(l.x + l.vx * eta * lead, -ARENA.W, ARENA.W);
          w.aimY = Math.max(ARENA.FLOOR, l.y + l.vy * eta * lead);
        } else w.locked = true;
        lean = clamp((w.aimX - w.x) * 0.06, -0.6, 0.6);
        if (done) {
          this.spit();
          this.setWeaver("spit", 0.5);
        }
        break;
      }
      case "spit":
        // She only has to wind in what she has already caught.
        if (l.gum > 0 && l.state === "air" && w.t > 0.25) this.reel();
        else if (done) this.rest();
        break;
      case "reel": {
        speed *= 0.25;
        ty = WEAVER.HOME_Y + 0.4;
        const m = this.mouth;
        if (l.gum === 0 || l.state !== "air") this.rest(0.8);
        else if (Math.hypot(m.x - l.x, m.y - l.y) < YANK.BITE_R + 0.7 || w.t > this.act.reelT + 0.8) {
          l.inv = 0;
          this.events.push({ k: "bite" });
          this.hurt("reel");
          l.vx = (l.x < w.x ? -1 : 1) * 8;
          l.vy = -17;
          l.pay = 0;
          this.rest(0.8);
        }
        break;
      }
      case "dropWind":
        if (w.t < w.dur - DROP.LOCK) w.aimX = approach(w.aimX, clamp(l.x, -DROP.X_LIMIT, DROP.X_LIMIT), DROP.CHASE * dt);
        else w.locked = true;
        tx = w.aimX;
        speed = DROP.TRACK;
        ty = WEAVER.HOME_Y + 1.9;
        lean = 0;
        if (done) {
          this.setWeaver("drop");
          w.vy = -DROP.SPEED;
          this.events.push({ k: "drop" });
        }
        break;
      case "drop":
        w.y -= DROP.SPEED * dt;
        w.vx = 0;
        w.tilt *= 0.9;
        if (Math.abs(l.x - w.x) < DROP.HALF_W && l.y < w.y + DROP.OVER && l.y > w.y - DROP.REACH) this.hurt("drop");
        if (w.y <= DROP.BOTTOM) {
          w.y = DROP.BOTTOM;
          w.vy = 0;
          this.events.push({ k: "land", x: w.x, y: w.y });
          this.shake();
          if (l.state === "cling") {
            l.forced = Math.max(l.tension, DROP.JOLT);
            l.over = 0;
          }
          this.setWeaver("dropped", this.act.recover);
        }
        return;
      case "dropped":
        ty = DROP.BOTTOM;
        speed = 0;
        if (done) this.setWeaver("climbBack", DROP.RETURN);
        break;
      case "climbBack": {
        const k = clamp(w.t / w.dur, 0, 1);
        w.y = w.fromY + (WEAVER.HOME_Y - w.fromY) * (1 - Math.pow(1 - k, 2.2));
        w.vy = 0;
        w.vx *= 0.96;
        if (done) this.rest();
        return;
      }
      case "yankWind":
        speed *= 0.3;
        ty = WEAVER.HOME_Y + 0.9;
        if (done) {
          const held = l.state === "cling";
          this.events.push({ k: "yank", held });
          if (held) {
            l.forced = 1;
            l.over = 0;
            w.vy = -9;
            this.setWeaver("stagger", YANK.STAGGER);
          } else if (l.state !== "dead") this.startHaul();
        }
        break;
      case "yank":
        if (l.state !== "hauled") this.rest(0.8);
        break;
      case "stagger":
        speed = 1.2;
        ty = WEAVER.HOME_Y - 1.1;
        lean = Math.sin(w.t * 9) * 0.12 * (1 - w.t / Math.max(0.01, w.dur));
        if (done) this.rest(0.5);
        break;
      case "shift": {
        const k = w.t / w.dur;
        ty = k < 0.62 ? 21 : WEAVER.HOME_Y;
        tx = 0;
        speed = 9;
        if (done) {
          this.queue = [...(OPENERS[w.act] ?? [])];
          this.rest(0.9);
        }
        break;
      }
      default:
        break;
    }

    const limit = w.mode === "dropWind" ? DROP.X_LIMIT : WEAVER.X_LIMIT;
    tx = clamp(tx, -limit, limit);
    const wantX = clamp((tx - w.x) * 6, -speed, speed);
    const wantY = clamp((ty - w.y) * 5, w.mode === "shift" ? -26 : -14, w.mode === "shift" ? 22 : 14);
    w.vx += (wantX - w.vx) * (1 - Math.exp(-9 * dt));
    w.vy += (wantY - w.vy) * (1 - Math.exp(-9 * dt));
    w.x = clamp(w.x + w.vx * dt, -DROP.X_LIMIT, DROP.X_LIMIT);
    w.y += w.vy * dt;
    w.tilt += (lean - w.tilt) * (1 - Math.exp(-7 * dt));
  }

  private reel(): void {
    this.events.push({ k: "reel" });
    this.setWeaver("reel");
  }

  private startHaul(): void {
    this.larva.power = 0;
    this.setLarva("hauled");
    this.setWeaver("yank");
  }

  private stepHauled(dt: number): void {
    const l = this.larva;
    const m = this.mouth;
    const dx = m.x - l.x;
    const dy = m.y - l.y;
    const d = Math.hypot(dx, dy) || 1;
    l.vx = (dx / d) * YANK.HAUL;
    l.vy = (dy / d) * YANK.HAUL;
    l.x += l.vx * dt;
    l.y += l.vy * dt;
    if (d < YANK.BITE_R || l.t > 0.8) {
      const nx = dx / d;
      this.setLarva("air");
      this.events.push({ k: "bite" });
      this.hurt("yank");
      if (l.hp > 0) {
        l.vx = -nx * 10;
        l.vy = -17;
      }
    }
  }

  // ── Hazards ─────────────────────────────────────────────────────────────

  private spit(): void {
    const w = this.weaver;
    const m = this.mouth;
    const base = Math.atan2(w.aimY - m.y, w.aimX - m.x);
    const n = this.act.spitShots;
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * this.act.spitSpread;
      this.bolts.push({
        id: ++this.ids, x: m.x, y: m.y, vx: Math.cos(a) * SPIT.SPEED, vy: Math.sin(a) * SPIT.SPEED, t: 0
      });
    }
    this.events.push({ k: "spit", x: m.x, y: m.y });
  }

  private stepBolts(dt: number): void {
    const l = this.larva;
    this.bolts = this.bolts.filter((b) => {
      b.t += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const hittable = l.state !== "fling" && l.state !== "dead" && l.state !== "hauled" && l.inv <= 0;
      if (hittable && Math.hypot(b.x - l.x, b.y - l.y) < SPIT.R + LARVA.R) {
        this.events.push({ k: "splat", x: b.x, y: b.y });
        this.gum(false);
        return false;
      }
      const bug = this.lanterns.find((n) => Math.hypot(b.x - n.x, b.y - n.y) < LANTERN.R + 0.3);
      if (bug) {
        // Cover, of a kind.
        this.events.push({ k: "splat", x: b.x, y: b.y });
        bug.vy -= 7;
        return false;
      }
      if (Math.abs(b.x) > ARENA.W - 0.2) {
        const side: Dir = b.x > 0 ? 1 : -1;
        this.events.push({ k: "splat", x: side * ARENA.W, y: b.y });
        this.patches.push({ id: ++this.ids, x: side * ARENA.W, y: b.y, side, t: 0 });
        return false;
      }
      return b.t < SPIT.LIFE && b.y > -18 && b.y < 20;
    });
    // What missed you stays on the wall and comes down with it.
    this.patches = this.patches.filter((p) => {
      p.t += dt;
      p.y -= this.scrollV * dt;
      if (l.state === "cling" && !l.on && l.side === p.side && l.gum === 0 && p.t > 0.25 && Math.abs(p.y - l.y) < SLIME.PATCH_R) {
        this.gum(true);
        return false;
      }
      return p.t < SLIME.PATCH_LIFE && p.y > -19;
    });
  }

  private stepBrood(dt: number): void {
    const l = this.larva;
    const w = this.weaver;
    const every = this.act.broodEvery;
    if (this.scene === "fight" && every > 0 && w.mode !== "shift" && l.state !== "dead") {
      this.broodT += dt;
      if (this.broodT >= every) {
        this.broodT = 0;
        let x = this.rng.range(-BROOD.X, BROOD.X);
        if (Math.abs(x - l.x) < 3) x = clamp(x - Math.sign(l.x || 1) * 5, -BROOD.X, BROOD.X);
        this.brood.push({
          id: ++this.ids, x, y: ARENA.TOP + 3, t: 0, sway: this.rng.range(0, 6.28)
        });
      }
    }
    const m = this.mouth;
    const blade = l.state === "cling" && l.tension >= LINE.TAUT;
    this.brood = this.brood.filter((b) => {
      b.t += dt;
      b.y -= (BROOD.FALL + this.scrollV * 0.12) * dt;
      b.x += Math.cos(b.t * 1.6 + b.sway) * 0.7 * dt;
      let cut = false;
      let byLine = false;
      if (blade) {
        const ex = m.x - l.x;
        const ey = m.y - l.y;
        const u = clamp(((b.x - l.x) * ex + (b.y - l.y) * ey) / (ex * ex + ey * ey), 0, 1);
        cut = byLine = Math.hypot(b.x - l.x - ex * u, b.y - l.y - ey * u) < LINE.CUT_R && u > 0.06;
      }
      const d = Math.hypot(b.x - l.x, b.y - l.y);
      if (!cut && l.state === "fling" && d < 1.5) cut = true;
      if (cut) {
        this.stats.cuts++;
        this.events.push({ k: "cut", x: b.x, y: b.y, byLine });
        return false;
      }
      if (l.state !== "hauled" && l.inv <= 0 && d < BROOD.R + LARVA.R * 0.8 && (this.shield() || this.hurt("brood"))) return false;
      return b.y > ARENA.FLOOR - 5;
    });
  }

  /** Nothing new arrives until she has lost a leg, or while she is making an entrance. */
  private get lively(): boolean {
    const m = this.weaver.mode;
    return this.scene === "fight" && this.larva.state !== "dead" && m !== "shift" && m !== "wake" && this.legsLeft < WEAVER.LEGS;
  }

  private stepThorns(dt: number): void {
    const l = this.larva;
    const a = this.act;
    if (this.lively) {
      this.thornT += dt;
      if (this.thornT >= a.thornEvery && this.thorns.length < a.thorns) {
        // Mostly the wall you are fond of, never both at once.
        const side: Dir = l.side !== 0 && this.rng.next() < 0.6 ? l.side : (-this.thornSide as Dir);
        const y = ARENA.TOP + 2.5;
        if (this.thorns.every((n) => y - n.y > THORN.GAP)) {
          this.thornT = 0;
          this.thornSide = side;
          this.thorns.push({ id: ++this.ids, side, y, t: 0 });
          // One wall bites and the other holds: which trouble do you want?
          if (this.rng.next() < a.smear) {
            this.patches.push({ id: ++this.ids, x: -side * ARENA.W, y: y + this.rng.range(-1, 4), side: -side as Dir, t: 0 });
          }
        }
      }
    }
    const soft = l.state === "air" || l.state === "cling" || l.state === "tumble";
    this.thorns = this.thorns.filter((n) => {
      n.t += dt;
      n.y -= (this.scrollV + a.thornCrawl) * dt;
      const touching = soft && l.inv <= 0 && !l.on
        && ARENA.W - n.side * l.x < THORN.DEPTH + LARVA.R * 0.6
        && Math.abs(n.y - l.y) < THORN.HALF + LARVA.R * 0.6;
      if (touching) {
        if (this.shield()) {
          this.events.push({ k: "shed", x: n.side * ARENA.W, y: n.y, side: n.side });
          this.knock(-n.side);
          return false;
        }
        if (this.hurt("thorn")) this.knock(-n.side);
      }
      return n.y > ARENA.FLOOR - 6;
    });
  }

  private stepLanterns(dt: number): void {
    const l = this.larva;
    const w = this.weaver;
    const a = this.act;
    if (this.lively && this.lanterns.length === 0) {
      // The shaft is a little kinder when you are nearly spent.
      this.lanternT += dt * (l.hp <= 2 ? 1.4 : 1);
      if (this.lanternT >= a.lanternEvery) {
        this.lanternT = 0;
        const spike: Dir = this.rng.next() < a.lanternSpike ? (this.rng.next() < 0.5 ? -1 : 1) : 0;
        this.lanterns.push({
          id: ++this.ids, x: this.rng.range(-LANTERN.X, LANTERN.X), y: -19, vy: LANTERN.RISE,
          hover: this.rng.range(LANTERN.HOVER[0], LANTERN.HOVER[1]), spike, t: 0, sway: this.rng.range(0, 6.28), shy: 0
        });
      }
    }
    for (const b of [...this.lanterns]) {
      b.t += dt;
      b.shy = Math.max(0, b.shy - dt);
      if (l.on !== b.id) {
        const leaving = b.t > LANTERN.LIFE;
        const want = leaving ? -9 : clamp((b.hover + Math.sin(b.t * 1.5 + b.sway) * 0.7 - b.y) * 2.2, -5, LANTERN.RISE);
        b.vy += (want - b.vy) * (1 - Math.exp(-4 * dt));
        b.y += b.vy * dt;
        b.x += Math.cos(b.t * 0.8 + b.sway) * 0.55 * dt;
        if (b.y < -20) {
          this.lanterns = this.lanterns.filter((n) => n !== b);
          continue;
        }
        this.touchLantern(b);
      }
      if (w.mode === "drop" && b.y < w.y + DROP.OVER && b.y > w.y - DROP.REACH) {
        const dx = b.x - w.x;
        if (Math.abs(dx) < LANTERN.CRUSH) this.burst(b, false);
        else if (Math.abs(dx) < DROP.HALF_W + 1 && l.on !== b.id) b.x = clamp(b.x + Math.sign(dx) * 16 * dt, -LANTERN.X - 2, LANTERN.X + 2);
      }
    }
  }

  private touchLantern(b: Lantern): void {
    const l = this.larva;
    if (l.state !== "air" && l.state !== "tumble") return;
    const dx = b.x - l.x;
    const dy = b.y - l.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > LANTERN.R + LANTERN.LATCH) return;
    const dir = this.was;
    // Its armour covers the half of it that faces that way.
    if (b.spike !== 0 && (-dx / d) * b.spike > LANTERN.ARC) {
      if (d > LANTERN.R + 0.4 || l.inv > 0) return;
      if (this.shield()) {
        this.burst(b, false);
        this.knock(b.spike);
      } else if (this.hurt("thorn")) this.knock(b.spike);
      return;
    }
    if (l.state === "air" && l.gum === 0 && b.shy <= 0 && dir !== 0 && b.spike !== -dir && dx * dir > -0.45 * d) {
      this.hold(dir, b.id);
      b.vy = Math.min(b.vy, l.vy * 0.4);
      this.events.push({ k: "latch", x: b.x, y: b.y, side: dir });
      return;
    }
    if (d < LANTERN.R + LARVA.R) {
      const push = LANTERN.R + LARVA.R - d;
      l.x -= (dx / d) * push;
      l.y -= (dy / d) * push;
    }
  }

  // ── Finale: she hangs from you ──────────────────────────────────────────

  private beginFinale(): void {
    this.scene = "finale";
    this.sceneT = 0;
    this.armed = false;
    this.sweep();
    this.slow = 0.28;
    this.slowT = 1.5;
    this.larva.tension = 0;
    this.setLarva("anchor");
    // If she fell from the bottom of a drop, you haul her up to hanging length.
    this.dangle = Math.max(DANGLE, Math.hypot(this.weaver.x - PERCH.x, this.weaver.y - PERCH.y));
    this.setWeaver("slip");
    this.events.push({ k: "slipping" });
  }

  private stepFinale(dir: Dir, dt: number): void {
    const l = this.larva;
    const w = this.weaver;
    l.t += dt;
    w.t += dt;
    w.flinch = Math.max(0, w.flinch - dt * 3);

    if (l.state === "anchor") {
      const k = 1 - Math.exp(-5.5 * dt);
      l.x += (PERCH.x - l.x) * k;
      l.y += (PERCH.y - l.y) * k;
      l.vx = l.vy = 0;
    }

    if (w.mode === "slip" || w.mode === "hang") {
      w.vy += -30 * dt;
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      // Now the line holds her: a pendulum from your perch.
      const dx = w.x - l.x;
      const dy = w.y - l.y;
      const d = Math.hypot(dx, dy) || 1;
      this.dangle = approach(this.dangle, DANGLE, 7 * dt);
      if (d > this.dangle) {
        const nx = dx / d;
        const ny = dy / d;
        w.x = l.x + nx * this.dangle;
        w.y = l.y + ny * this.dangle;
        const vr = w.vx * nx + w.vy * ny;
        if (w.mode === "slip" && (vr > 6 || w.t > 1.6)) {
          this.events.push({ k: "hanging" });
          this.setWeaver("hang");
        }
        if (vr > 0) {
          w.vx -= nx * vr * 1.12;
          w.vy -= ny * vr * 1.12;
        }
      }
      w.vx *= Math.exp(-0.35 * dt);
      w.tilt += (clamp(-dx * 0.07, -0.5, 0.5) - w.tilt) * (1 - Math.exp(-4 * dt));
      l.tension = w.mode === "hang" ? approach(l.tension, 1, 3 * dt) : 0;
      if (w.mode === "hang" && w.t > 1.5) {
        if (dir !== 0) this.armed = true;
        else if (this.armed) {
          this.setWeaver("fall");
          this.setLarva("free");
          this.events.push({ k: "letgo" });
        }
      }
    } else if (w.mode === "fall") {
      l.tension = 0;
      w.vy += -24 * dt;
      w.y += w.vy * dt;
      w.x += w.vx * dt * 0.3;
      if (this.scene === "finale" && w.t > 2.4) {
        this.scene = "won";
        this.sceneT = 0;
        this.events.push({ k: "won" });
      }
    }
  }
}
