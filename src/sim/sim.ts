/**
 * The whole game, with no rendering, audio or DOM in it.
 *
 * One rule drives everything: she holds your line and climbs, so holding a wall
 * stretches it and letting go sends you along it. Eight floors ask what that is
 * good for. On the climb she is out of sight, and letting go carries you up the
 * shaft: the line shows the way, and the question is whether it is clear. In the
 * duel it carries you into her, and each of her attacks asks "do I let go now?":
 *   spit  - yes: beat it to the punch (counter)
 *   drop  - not here: leap away, then punish her at the bottom
 *   yank  - no: hold on, and her own pull staggers her
 *   weave - now, while her back legs are busy; or wait for the gap she left
 *
 * What lives in the shaft asks it again in smaller ways:
 *   spar    - a broken beam: is the line clear of it?
 *   lift    - comes up after you on two of the climbs: you cannot just hang there
 *   brood   - hangs on threads; a taut line cuts it
 *   thorn   - takes a wall away from you: leap, or let go
 *   lantern - a hold in mid-air that sinks and fills the line; let go hard and
 *             it bursts and mends a strand
 *   slime   - will not let you let go until you wriggle. It is also armour.
 *
 * And you grow: each skin you shed finds one more use for holding on.
 *   bite    - hold as you hit her, and let go before her claws
 *   thread  - tap twice in the air to cross to that wall at once
 *   strain  - hold a full line and it goes on filling, until it does not
 */
import { COLS, FLOORS, PER_FLOOR, ROW, STRANDS, colX, instarAt } from "./floors.ts";
import type { Floor } from "./floors.ts";
import {
  ARENA, BITE, BROOD, COCOON, DROP, DT, FLING, KEEP, LANTERN, LARVA, LIFT, LINE, SHAFT, SLIME, SOAR, SPAR, SPIT, STAGGER, THORN, WEAVER, WEB, YANK, ZIP
} from "./tuning.ts";
import { Rng } from "./rng.ts";
import type {
  Attack, Bolt, Brood, Cocoon, Dir, Ease, Hurt, Lantern, Larva, Lift, Patch, Phase, Scene, SimEvent, Spar, Start, Stats, Thorn, Weaver
} from "./types.ts";

/** Which leg each floor costs her: she is left hanging by the uppermost. */
export const LEG_ORDER = [1, 5, 2, 6, 0, 4, 3, 7] as const;
/** Where the larva ends up holding on in the finale. */
export const PERCH = { x: 0, y: 10.4 } as const;
export const DANGLE = 13;

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const approach = (v: number, target: number, step: number): number =>
  v < target ? Math.min(target, v + step) : Math.max(target, v - step);

/** Seconds she takes to string the shaft. */
const WEAVE_T = 1.15;

/** Where a slide is, or will be `ahead` seconds from now. */
export function slideAt(n: Spar, ahead: number): [number, number] {
  const half = (n.x1 - n.x0) / 2;
  const mid = Math.sin((n.t + ahead) * SPAR.SLIDE) * (ARENA.W - half);
  return [mid - half, mid + half];
}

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
  spars: Spar[] = [];
  cocoons: Cocoon[] = [];
  car: Lift | null = null;
  floor: number;
  phase: Phase = "rest";
  /** How far above you the landing still is; below zero, how far you have climbed from it. */
  landing = 0;
  /** Everyone freed on this climb. */
  freed: number[] = [];
  /** Finale: you held on for good. */
  kept = false;
  readonly ease: Ease;
  events: SimEvent[] = [];
  stats: Stats = { time: 0, flings: 0, hits: 0, counters: 0, hurts: 0, cuts: 0, slips: 0, gums: 0, bursts: 0, chews: 0, zips: 0, hurtBy: {} };
  readonly rng: Rng;

  /** Moves she has already decided on. */
  queue: Attack[] = [];
  /** The leg is half gone, and she fights differently. */
  half = false;
  private last: Attack | null = null;
  private release = 0;
  /** Next row of the current map to bring into being, and where the duel's map began. */
  private row = 0;
  private duelAt = 0;
  /** Scroll without your own momentum in it, and that momentum. */
  private pace = 0;
  private push = 0;
  /** Extra line she has out because she is far above. */
  private lead = 0;
  private restT = 0;
  private snipeT = 0;
  private post = 0;
  /** Volleys or drops still to come in this attack. */
  private chain = 0;
  private lift = 0;
  private tapDir: Dir = 0;
  private tapT = -9;
  private zips = 1;
  private chewT = 0;
  private bx = 0;
  private by = 0;
  private known: ReadonlySet<number>;
  /** Last step's input: a wriggle is any fresh press. */
  private was: Dir = 0;
  private grace = 0;
  private ids = 0;
  private sceneT = 0;
  private armed = false;
  private wasTaut = false;
  private wasFull = false;
  private dangle: number = DANGLE;

  constructor(seed = 1, start: Start = {}) {
    this.rng = new Rng(seed);
    this.floor = Math.max(0, Math.min(FLOORS.length - 1, start.floor ?? 0));
    this.ease = start.ease ?? "true";
    this.known = new Set(start.freed ?? []);
    const y = WEAVER.HOME_Y - WEAVER.MOUTH - LINE.HANG;
    this.larva = {
      x: 0, y, vx: 0, vy: 0, state: "air", side: 0,
      hp: 0, max: 0, instar: 0, moult: 0, tension: 0, over: 0, pay: 0, grip: 0, deep: 0, forced: 0, inv: 0, t: 0, power: 0,
      gum: 0, gumT: 0, extra: 0, on: 0
    };
    this.grow(instarAt(this.floor));
    this.weaver = {
      x: 0, y: WEAVER.HOME_Y, vx: 0, vy: 0, tilt: 0, mode: "sleep", t: 0, dur: 0,
      legs: new Array<number>(WEAVER.LEGS).fill(0),
      stride: 0,
      aimX: 0, aimY: 0, locked: false, fromY: WEAVER.HOME_Y, flinch: 0
    };
    LEG_ORDER.forEach((leg, f) => (this.weaver.legs[leg] = f < this.floor ? 0 : (FLOORS[f] as Floor).leg));
    if (this.floor > 0 || start.awake) {
      this.scene = "fight";
      this.weaver.y = WEAVER.PERCH_Y;
      this.lead = this.reach;
      this.land(false);
    }
    if (start.duel) this.begin("duel");
  }

  /** The floor you are on. */
  get here(): Floor {
    return FLOORS[this.floor] as Floor;
  }
  get legsLeft(): number {
    return this.weaver.legs.reduce((n, hp) => n + (hp > 0 ? 1 : 0), 0);
  }
  /** The leg you are here for. */
  get leg(): number {
    return LEG_ORDER[this.floor] as number;
  }
  /** How far this floor's climb goes, and how far along it you are. */
  get height(): number {
    return SHAFT.BASE + this.here.up.length * ROW + SHAFT.TAIL;
  }
  get climbed(): number {
    return this.phase === "climb" ? clamp(-this.landing / this.height, 0, 1) : this.phase === "duel" ? 1 : 0;
  }
  get mouth(): { x: number; y: number } {
    const w = this.weaver;
    return { x: w.x + Math.sin(w.tilt) * WEAVER.MOUTH, y: w.y - Math.cos(w.tilt) * WEAVER.MOUTH };
  }
  /** Her claws are coming for whoever has their teeth in her. */
  get clawing(): boolean {
    const w = this.weaver;
    return w.mode === "bitten" && w.t > w.dur - BITE.TELL;
  }
  /** Tells last longer for those who asked for it. */
  private get patience(): number {
    return this.ease === "gentle" ? 1.3 : 1;
  }
  private get reach(): number {
    return this.phase === "duel" && this.weaver.mode !== "enter" ? 0 : Math.max(0, this.weaver.y - WEAVER.HOME_Y - 0.5);
  }
  /** She is open: any taut fling takes a leg. */
  get exposed(): boolean {
    return this.weaver.mode === "stagger" || this.weaver.mode === "dropped";
  }
  get winding(): Attack | null {
    const m = this.weaver.mode;
    return m === "spitWind" ? "spit" : m === "dropWind" ? "drop" : m === "yankWind" ? "yank" : m === "weaveWind" ? "weave" : null;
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
    this.stepSpars(dt);
    this.stepLift(dt);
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
    const l = this.larva;
    let target = 0;
    if (this.scene === "fight" && l.state !== "dead") {
      // Holding the wall drags on her: you can feel that you weigh something.
      const drag = l.state === "cling" ? 1 - 0.22 * l.tension : 1;
      if (w.mode === "shift") target = clamp(this.landing * 3.2, 0, SHAFT.RUN_V);
      else if (this.phase === "climb") target = this.here.haul * drag;
      else if (this.phase === "duel" && !["dropped", "drop", "stagger", "bitten"].includes(w.mode)) target = this.here.climb * drag;
    }
    this.pace = approach(this.pace, target, (target > this.pace ? 18 : 40) * dt);
    if (l.state !== "soar") this.push *= Math.exp(-9 * dt);
    this.scrollV = this.pace + this.push;
    const moved = this.scrollV * dt;
    this.scroll += moved;
    this.landing -= moved;
    this.lead = approach(this.lead, this.reach, (this.reach > this.lead ? 22 : 30) * dt);

    if (this.scene !== "fight" || w.mode === "wake") return;
    if (this.phase === "duel") {
      this.lay(this.here.duel, SHAFT.SPAWN - 6 - (this.scroll - this.duelAt), true);
      return;
    }
    this.lay(this.here.up, SHAFT.BASE + this.landing, false);
    if (this.phase === "rest" && w.mode !== "shift") {
      this.restT += dt;
      if (l.moult > 0) l.moult = Math.max(0, l.moult - dt);
      // She waits until you take hold of something.
      else if (this.restT > 0.7 && l.state === "cling" && l.t > 0.2) {
        this.phase = "climb";
        this.snipeT = 0;
        this.setWeaver("away");
        this.events.push({ k: "climb", floor: this.floor });
      }
    } else if (this.phase === "climb" && -this.landing >= this.height && l.state !== "soar") this.begin("duel");
  }

  /** Skips to a phase of this floor. The climb ends in "duel"; tests and tools call it directly. */
  begin(phase: "climb" | "duel"): void {
    const w = this.weaver;
    this.scene = "fight";
    this.phase = phase;
    this.spars = [];
    this.cocoons = [];
    if (phase === "climb") {
      this.car = null;
      this.landing = 0;
      this.row = 0;
      w.y = WEAVER.AWAY_Y;
      this.setWeaver("away");
      this.events.push({ k: "climb", floor: this.floor });
      return;
    }
    this.landing = Math.min(this.landing, -this.height);
    this.duelAt = this.scroll;
    this.row = 0;
    this.chain = 0;
    this.half = false;
    this.queue = [...this.here.deck];
    this.bolts = [];
    w.y = Math.min(w.y, WEAVER.HOME_Y + 14);
    this.setWeaver("enter", SHAFT.ENTER);
    this.events.push({ k: "duel", floor: this.floor });
  }

  /** The run up to the next landing. Its climb is already there above it when you arrive. */
  private run(): void {
    this.phase = "rest";
    this.landing = SHAFT.RUN;
    this.row = 0;
    this.setWeaver("shift");
  }

  private land(fresh: boolean): void {
    const l = this.larva;
    this.phase = "rest";
    this.landing = 0;
    this.restT = 0;
    this.setWeaver("perch");
    const instar = instarAt(this.floor);
    const grown = instar > l.instar;
    this.grow(instar);
    if (fresh) this.events.push({ k: "floor", floor: this.floor });
    if (grown) {
      l.moult = SHAFT.MOULT;
      this.events.push({ k: "moult", instar });
    }
  }

  private grow(instar: number): void {
    const l = this.larva;
    l.instar = instar;
    const strands = STRANDS[instar] as number;
    l.max = this.ease === "gentle" ? strands + 2 : this.ease === "bare" ? 1 : strands;
    l.hp = l.max;
  }

  /** Brings rows of a map into being as they come within reach. */
  private lay(rows: readonly string[], base: number, loop: boolean): void {
    for (;;) {
      if (!loop && this.row >= rows.length) return;
      const y = base + this.row * ROW;
      if (y > SHAFT.SPAWN) return;
      const i = this.row % rows.length;
      this.place(rows[rows.length - 1 - i] as string, y, rows, i);
      this.row++;
    }
  }

  private place(row: string, y: number, rows: readonly string[], i: number): void {
    for (let c = 0; c < COLS; c++) {
      const ch = row[c];
      const x = colX(c);
      const id = ++this.ids;
      const edge: Dir = ch === "<" || ch === "(" ? -1 : 1;
      if (ch === "#" || ch === "=") {
        const from = c;
        while (row[c + 1] === ch) c++;
        const x0 = from === 0 ? -ARENA.W : colX(from) - 1;
        const x1 = c === COLS - 1 ? ARENA.W : colX(c) + 1;
        // A slide starts out where it is drawn.
        const room = ARENA.W - (x1 - x0) / 2;
        const t = ch === "=" ? Math.asin(clamp((x0 + x1) / 2 / room, -1, 1)) / SPAR.SLIDE : 0;
        this.spars.push({ id, kind: ch === "=" ? "slide" : "beam", t, x0, x1, y });
      } else if (ch === "<" || ch === ">") this.thorns.push({ id, side: edge, y, t: 0 });
      else if (ch === "(" || ch === ")") this.patches.push({ id, x: edge * ARENA.W, y, side: edge, t: 0 });
      else if (ch === "o") this.brood.push({ id, x: clamp(x, -BROOD.X, BROOD.X), y, t: 0, sway: this.rng.range(0, 6.28) });
      else if (ch === "@") {
        // Counted from the bottom, so that everyone keeps their number.
        const before = rows.slice(rows.length - i).join("").split("@").length - 1;
        const who = this.floor * PER_FLOOR + before;
        this.cocoons.push({ id: who, x: clamp(x, -8, 8), y, open: this.known.has(who) || this.freed.includes(who) });
      } else if (ch === "*" || ch === "[" || ch === "]") {
        const roost = this.phase !== "duel";
        if (!roost && this.lanterns.length > 0) continue;
        this.lanterns.push({
          id, x: clamp(x, -LANTERN.X, LANTERN.X), y: roost ? y : -19, vy: roost ? 0 : LANTERN.RISE,
          hover: this.rng.range(LANTERN.HOVER[0], LANTERN.HOVER[1]), spike: ch === "[" ? -1 : ch === "]" ? 1 : 0,
          t: 0, sway: this.rng.range(0, 6.28), shy: 0, roost
        });
      }
    }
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
    if (dir !== 0 && dir !== this.was) {
      if (this.tapDir === dir && this.t - this.tapT < ZIP.TAP) this.zip(dir);
      this.tapDir = dir;
      this.tapT = this.t;
    }
    this.was = dir;
    switch (l.state) {
      case "cling":
        this.stepCling(dir, dt);
        break;
      case "fling":
        this.stepFling(dir, dt);
        break;
      case "soar":
        this.stepSoar(dir, dt);
        break;
      case "bite":
        this.stepBite(dir, dt);
        break;
      case "zip":
        this.stepZip(dt);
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
    if (l.state === "dead" || l.state === "hauled" || l.state === "bite" || (l.gum > 0 && l.gumT < 0.3)) return;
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

    if (stuck && this.weaver.mode === "reel") l.pay = approach(l.pay, YANK.BITE_R * 0.6 - LINE.HANG, (LINE.HANG / (this.here.reelT * this.patience)) * dt);
    else if (stuck) l.pay = approach(l.pay, 0, LINE.REEL_RATE * dt);
    else l.pay = approach(l.pay, dir === 0 ? 0 : LINE.PAYOUT, (dir === 0 ? LINE.REEL_RATE : LINE.PAY_RATE) * dt);
    const dx = m.x - l.x;
    const dy = m.y - l.y;
    const d = Math.hypot(dx, dy) || 1;
    const len = LINE.HANG + this.lead + l.pay;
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
    this.zips = 1;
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
    if (glued || l.instar >= 3) l.extra = Math.max(l.extra, clamp(pull - 1, 0, SLIME.EXTRA));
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
    if (power < FLING.MIN || this.weaver.mode === "shift" || this.weaver.mode === "enter" || (this.phase === "rest" && this.scene === "fight")) {
      l.vx = -l.side * 9;
      l.vy = 6;
      l.power = 0;
      this.setLarva("air");
      return;
    }
    const w = this.weaver;
    const soar = this.phase === "climb" && this.scene === "fight";
    const dx = w.x - l.x;
    const dy = w.y - l.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = soar ? SOAR.SPEED + SOAR.SPEED_PER_TENSION * power : FLING.SPEED + FLING.SPEED_PER_TENSION * power;
    l.vx = (dx / d) * speed;
    l.vy = (dy / d) * speed;
    l.power = power;
    l.pay = 0;
    if (soar) {
      this.events.push({ k: "soar", x: l.x, y: l.y, power, side: l.side });
      this.setLarva("soar");
      return;
    }
    this.stats.flings++;
    this.events.push({ k: "fling", x: l.x, y: l.y, power, side: l.side });
    this.setLarva("fling");
  }

  /** Up the shaft along your own line. Things she left hanging give way; beams do not. */
  private stepSoar(dir: Dir, dt: number): void {
    const l = this.larva;
    l.vx += dir * SOAR.STEER * dt;
    l.vx *= Math.exp(-1.6 * dt);
    l.vy = (l.vy - SOAR.G * dt) * Math.exp(-SOAR.DRAG * dt);
    // The higher you are on screen, the more of your speed the shaft takes instead.
    const u = clamp((l.y - ARENA.FLOOR) / (SOAR.CEIL - ARENA.FLOOR), 0, 1);
    const k = u * u * (3 - 2 * u);
    l.y += l.vy * (1 - k) * dt;
    this.push = Math.max(0, l.vy * k);
    l.x += l.vx * dt;
    const edge = ARENA.W - LARVA.R;
    if (Math.abs(l.x) >= edge) {
      const side: Dir = l.x > 0 ? 1 : -1;
      l.x = side * edge;
      if (dir === side && l.t > 0.12) {
        this.hold(side, 0);
        this.events.push({ k: "cling", x: l.x, y: l.y, side });
        return;
      }
      l.vx = 0;
    }
    if (l.power >= LINE.TAUT) this.barge();
    if (l.vy < 4) {
      l.vy = 4;
      this.setLarva("air");
    }
  }

  /** What a hard fling goes straight through. */
  private barge(): void {
    const l = this.larva;
    for (const b of [...this.lanterns]) if (Math.hypot(b.x - l.x, b.y - l.y) < LANTERN.R + 0.7) this.burst(b, true);
    this.thorns = this.thorns.filter((n) => {
      if (ARENA.W - n.side * l.x > THORN.DEPTH + 0.4 || Math.abs(n.y - l.y) > THORN.HALF + 0.6) return true;
      this.events.push({ k: "shed", x: n.side * ARENA.W, y: n.y, side: n.side });
      return false;
    });
  }

  private zip(dir: -1 | 1): void {
    const l = this.larva;
    if (l.instar < 2 || this.zips < 1 || l.gum > 0 || (l.state !== "air" && l.state !== "soar")) return;
    if (this.scene !== "fight") return;
    // Two quick nudges near a beam were not a wish to be thrown into it.
    const wall = dir * ARENA.W;
    if (this.spars.some((n) => Math.abs(n.y - l.y) < 1.5 && Math.max(n.x0, Math.min(l.x, wall)) < Math.min(n.x1, Math.max(l.x, wall)))) return;
    this.zips--;
    this.stats.zips++;
    l.vx = dir * ZIP.SPEED;
    l.vy = Math.max(0, Math.min(6, l.vy));
    l.power = 0;
    l.side = dir;
    this.events.push({ k: "zip", x: l.x, y: l.y, side: dir });
    this.setLarva("zip");
  }

  private stepZip(dt: number): void {
    const l = this.larva;
    l.x += l.vx * dt;
    l.y += l.vy * dt;
    const edge = ARENA.W - LARVA.R;
    if (Math.abs(l.x) < edge) return;
    const side: Dir = l.x > 0 ? 1 : -1;
    l.x = side * edge;
    this.hold(side, 0);
    // It pulls tight as it takes your weight.
    l.forced = ZIP.JOLT;
    this.events.push({ k: "cling", x: l.x, y: l.y, side });
  }

  /** Teeth in: a hold on her, and it asks the same question as every other. */
  private sink(nx: number, ny: number, open: boolean): void {
    const l = this.larva;
    this.bx = -nx * BITE.REACH;
    this.by = -ny * BITE.REACH;
    this.chewT = 0;
    l.vx = l.vy = 0;
    this.setLarva("bite");
    this.chain = 0;
    this.setWeaver("bitten", (open ? BITE.OPEN : BITE.SHUT) * this.patience);
    this.events.push({ k: "sink", x: l.x, y: l.y });
  }

  private stepBite(dir: Dir, dt: number): void {
    const l = this.larva;
    const w = this.weaver;
    const k = 1 - Math.exp(-40 * dt);
    l.x += (w.x + this.bx - l.x) * k;
    l.y += (w.y + this.by - l.y) * k;
    const off = Math.hypot(this.bx, this.by) || 1;
    const nx = -this.bx / off;
    const ny = -this.by / off;
    if (w.mode !== "bitten") {
      this.bounce(nx, ny, 0.8);
      return;
    }
    if (dir === 0) {
      l.inv = Math.max(l.inv, 0.6);
      this.bounce(nx, ny, 0.8);
      this.unbite();
      return;
    }
    if (w.t >= w.dur) {
      l.inv = 0;
      this.bounce(nx, ny, 1);
      this.hurt("claws");
      this.unbite();
      return;
    }
    this.chewT += dt;
    if (this.chewT >= BITE.EVERY) {
      this.chewT = 0;
      this.stats.chews++;
      this.events.push({ k: "chew", x: l.x, y: l.y, n: 1 });
      w.flinch = 1;
      this.damage(1, false);
    }
  }

  private unbite(): void {
    if (this.weaver.y < WEAVER.HOME_Y - 4) this.setWeaver("climbBack", DROP.RETURN);
    else this.rest(0.5);
  }

  private stepFling(dir: Dir, dt: number): void {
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
    if (l.power >= LINE.TAUT) this.barge();
    if (d < WEAVER.HIT_R) this.strike(dx / d, dy / d, dir);
    else if (l.t > FLING.MAX_T) this.setLarva("air");
  }

  private bounce(nx: number, ny: number, power: number): void {
    const l = this.larva;
    l.vx = -nx * (9 + 9 * power) + (Math.abs(nx) < 0.3 ? (l.side || 1) * 6 : 0);
    l.vy = -ny * (8 + 8 * power) - 3;
    l.pay = 3;
    this.setLarva("air");
  }

  private strike(nx: number, ny: number, dir: Dir): void {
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

    const counter = (w.mode === "spitWind" || w.mode === "weaveWind") && power >= LINE.TAUT;
    const open = this.exposed || counter;
    const safe = w.mode === "shift" || w.mode === "wake" || w.mode === "enter";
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
    // Bite only what is still there to be bitten.
    if (l.instar >= 1 && dir !== 0 && this.phase === "duel" && this.scene === "fight" && this.weaver.mode !== "shift") this.sink(nx, ny, open);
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
    if (this.phase === "climb") {
      this.setWeaver("away");
      return;
    }
    const [lo, hi] = this.here.rest;
    // She picks a new place, goes to it, and plants herself there.
    const w = this.weaver;
    const posts = WEAVER.POSTS.filter((p) => Math.abs(p - w.x) > 1.6);
    this.post = this.rng.pick(posts.length ? posts : WEAVER.POSTS);
    this.setWeaver("prowl", Math.max(min, this.rng.range(lo, hi)));
  }

  private damage(amount: number, counter: boolean): void {
    const w = this.weaver;
    if (this.scene === "sleep") {
      this.scene = "fight";
      this.sceneT = 0;
      this.events.push({ k: "wake" });
      this.setWeaver("wake", 1.9);
      return;
    }
    const index = this.leg;
    w.legs[index] = Math.max(0, (w.legs[index] as number) - amount);
    if ((w.legs[index] as number) <= 0) {
      this.events.push({ k: "leg", index, left: this.legsLeft });
      this.slow = 0.25;
      this.slowT = 0.45;
      if (this.floor === FLOORS.length - 1) {
        this.beginFinale();
        return;
      }
      this.floor++;
      this.sweep();
      this.run();
      return;
    }
    this.events.push({ k: "crack", index, hp: w.legs[index] as number });
    if (!this.half && (w.legs[index] as number) <= this.here.leg / 2) {
      this.half = true;
      this.queue = [...this.here.turn];
      this.events.push({ k: "half", index });
    }
    if (w.mode === "bitten") return;
    this.chain = 0;
    if (counter) this.setWeaver("stagger", STAGGER);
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
    this.spars = [];
    this.cocoons = [];
    this.shake();
  }

  /** Everything clinging to the walls falls off them. */
  private shake(): void {
    for (const n of this.thorns) this.events.push({ k: "shed", x: n.side * ARENA.W, y: n.y, side: n.side });
    this.thorns = [];
  }

  private mend(): void {
    if (this.larva.hp >= this.larva.max || this.larva.hp <= 0) return;
    this.larva.hp++;
    this.events.push({ k: "mend", hp: this.larva.hp });
  }

  private nextAttack(): Attack {
    const l = this.larva;
    // Her own web is enough to ask of anyone: nothing that takes away the gap until it has gone by.
    if (this.spars.some((n) => n.y > l.y - 2)) return "spit";
    const queued = this.queue.shift();
    const deck = this.half ? this.here.turn : this.here.deck;
    const has = (a: Attack): boolean => deck.includes(a);
    // "Hold on" must never be the wrong answer: no yank with a thorn about to reach you.
    const near = this.here.yankWind * this.patience * (this.here.climb + this.here.thornCrawl) + 3;
    const thorny = this.thorns.some((n) => n.side === l.side && n.y > l.y - 2 && n.y < l.y + near);
    if (queued) return queued === "yank" && thorny ? "spit" : queued;
    const options: Attack[] = l.gum > 0 && has("drop") ? ["drop"] : ["spit", "spit"];
    if (has("drop")) options.push("drop", "drop");
    if (has("yank") && !thorny && l.gum === 0) options.push("yank", "yank");
    if (has("weave") && l.gum === 0) options.push("weave", "weave");
    // She prefers what you are inviting: a drop when you dangle under her.
    if (has("drop") && l.state === "air" && Math.abs(l.x - this.weaver.x) < 4) options.push("drop");
    const fresh = options.filter((o) => o !== this.last);
    return this.rng.pick(fresh.length > 0 && this.rng.next() < 0.75 ? fresh : options);
  }

  private wind(attack: Attack, again = false): void {
    const a = this.here;
    const k = this.patience * (again ? 0.74 : 1);
    this.last = attack;
    if (!again) this.chain = attack === "spit" && this.phase === "duel" ? a.spitChain - 1 : attack === "drop" && this.half ? a.dropChain - 1 : 0;
    this.events.push({ k: "wind", attack });
    if (attack === "spit") this.setWeaver("spitWind", a.spitWind * k);
    else if (attack === "drop") this.setWeaver("dropWind", a.dropWind * k);
    else if (attack === "weave") {
      this.post = this.weaver.x > 0 ? 1 : -1;
      this.setWeaver("weaveWind", WEAVE_T * k);
    }
    else this.setWeaver("yankWind", a.yankWind * k);
    this.weaver.aimX = attack === "drop" ? clamp(this.larva.x, -DROP.X_LIMIT, DROP.X_LIMIT) : this.larva.x;
    this.weaver.aimY = this.larva.y;
  }

  private stepWeaver(dt: number): void {
    const w = this.weaver;
    const l = this.larva;
    w.t += dt;
    w.flinch = Math.max(0, w.flinch - dt * 3);
    const done = w.dur > 0 && w.t >= w.dur;
    const home = this.phase === "climb" ? WEAVER.AWAY_Y : WEAVER.HOME_Y;
    let tx = w.x;
    let ty: number = home;
    let speed = this.here.prowlSpeed;
    let lean = clamp((l.x - w.x) * 0.045, -0.4, 0.4);

    switch (w.mode) {
      case "sleep":
        tx = 0;
        ty = WEAVER.HOME_Y + Math.sin(this.t * 0.9) * 0.18;
        lean = 0;
        break;
      case "wake":
        ty = WEAVER.HOME_Y + 1;
        if (done) this.run();
        break;
      case "perch":
        ty = WEAVER.PERCH_Y;
        tx = 0;
        lean *= 1.6;
        break;
      case "away": {
        // She goes through the gaps, so your line shows you where they are.
        const next = this.spars.filter((n) => n.y > l.y + 0.8).reduce((a, b) => (b.y < a ? b.y : a), Infinity);
        tx = next < Infinity ? this.gap(next, l.x) : Math.sin(this.t * 0.6) * 3.4;
        speed = 8;
        lean = 0;
        this.snipeT += dt;
        if (this.here.snipe > 0 && this.snipeT > this.here.snipe && l.gum === 0 && -this.landing < this.height - 24) {
          this.snipeT = 0;
          this.wind("spit");
        }
        break;
      }
      case "enter":
        tx = 0;
        ty = WEAVER.HOME_Y;
        if (done) this.rest(0.9);
        break;
      case "prowl":
        // Gather, go there quickly, and be still before she does anything about you.
        tx = w.t < 0.14 ? w.x : this.post;
        speed *= 1.7;
        if (done && l.state !== "dead") {
          if (l.gum > 0 && l.state === "air") this.reel();
          else this.wind(this.nextAttack());
        }
        break;
      case "bitten":
        speed = 5;
        tx = Math.sin(w.t * 5) * 3;
        ty = w.y < WEAVER.HOME_Y - 4 ? w.y : WEAVER.HOME_Y;
        lean = Math.sin(w.t * 17) * 0.22;
        // The claws themselves are swung in stepBite; this is for when nobody is there.
        if (w.t > w.dur + 0.1) this.unbite();
        break;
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
          if (this.chain > 0 && l.gum === 0) {
            this.chain--;
            this.wind("spit", true);
          } else this.setWeaver("spit", 0.5);
        }
        break;
      }
      case "spit":
        // She only has to wind in what she has already caught.
        if (l.gum > 0 && l.state === "air" && w.t > 0.25 && this.phase === "duel") this.reel();
        else if (done) this.rest();
        break;
      case "reel": {
        speed *= 0.25;
        ty = WEAVER.HOME_Y + 0.4;
        const m = this.mouth;
        if (l.gum === 0 || l.state !== "air") this.rest(0.8);
        else if (Math.hypot(m.x - l.x, m.y - l.y) < YANK.BITE_R + 0.7 || w.t > this.here.reelT * this.patience + 0.8) {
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
          this.setWeaver("dropped", this.chain > 0 ? 0.5 : this.here.recover * this.patience);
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
        w.stride = (w.stride + dt * 2.6 * (1 - k)) % 1;
        if (done) {
          if (this.chain > 0) {
            this.chain--;
            this.wind("drop", true);
          } else this.rest();
        }
        return;
      }
      case "weaveWind":
        // From one wall to the other, paying thread out behind her.
        tx = this.post * WEAVER.X_LIMIT * Math.cos((Math.PI * w.t) / w.dur);
        speed = 15;
        lean = -this.post * 0.3;
        if (done) {
          this.string();
          this.setWeaver("weave", 0.7);
        }
        break;
      case "weave":
        if (done) this.rest();
        break;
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
      case "shift":
        tx = 0;
        ty = WEAVER.PERCH_Y + (this.landing > 14 ? 5 : 0);
        speed = 9;
        if (this.landing < 0.15) this.land(true);
        break;
      default:
        break;
    }

    const limit = w.mode === "dropWind" ? DROP.X_LIMIT : WEAVER.X_LIMIT;
    tx = clamp(tx, -limit, limit);
    const wantX = clamp((tx - w.x) * 6, -speed, speed);
    const wantY = clamp((ty - w.y) * 5, w.mode === "enter" ? -34 : -14, w.mode === "shift" || w.mode === "away" ? 24 : 14);
    w.vx += (wantX - w.vx) * (1 - Math.exp(-9 * dt));
    w.vy += (wantY - w.vy) * (1 - Math.exp(-9 * dt));
    w.x = clamp(w.x + w.vx * dt, -DROP.X_LIMIT, DROP.X_LIMIT);
    // Each heave lifts her against her planted feet, then she settles into the next.
    const pulling = w.mode !== "sleep" && this.scrollV > 1;
    const was = w.stride;
    w.stride = (w.stride + dt * (pulling ? 0.35 + this.pace * 0.095 : 0) + dt * Math.abs(w.vx) * 0.05) % 1;
    if (pulling && Math.floor(was * 2) !== Math.floor(w.stride * 2)) this.events.push({ k: "haul", set: w.stride < 0.5 ? 0 : 1 });
    const lift = pulling ? Math.sin(w.stride * Math.PI * 4) * WEAVER.LIFT : approach(this.lift, 0, 2 * dt);
    w.y += w.vy * dt + lift - this.lift;
    this.lift = lift;
    w.tilt += (lean - w.tilt) * (1 - Math.exp(-7 * dt));
  }

  /** Barbed thread from wall to wall, with one way through that is not where you are. */
  private string(): void {
    const l = this.larva;
    let last = l.x < -3 ? -1 : l.x > 3 ? 1 : 0;
    for (let i = 0; i < this.here.webs; i++) {
      const at = this.rng.pick([-1, 0, 1].filter((g) => g !== last));
      last = at;
      const gap = at * (ARENA.W - WEB.GAP / 2);
      const y = this.weaver.y - 1.2 + i * WEB.APART;
      const x0 = gap - WEB.GAP / 2;
      const x1 = gap + WEB.GAP / 2;
      if (x0 > -ARENA.W + 0.5) this.spars.push({ id: ++this.ids, kind: "web", t: 0, x0: -ARENA.W, x1: x0, y });
      if (x1 < ARENA.W - 0.5) this.spars.push({ id: ++this.ids, kind: "web", t: 0, x0: x1, x1: ARENA.W, y });
      this.events.push({ k: "weave", y, gap });
    }
  }

  /** Middle of the gap in the beams at this height that is easiest to reach from x. */
  gap(y: number, x: number): number {
    const row = this.spars.filter((n) => Math.abs(n.y - y) < 0.5).sort((a, b) => a.x0 - b.x0);
    let from: number = -ARENA.W;
    let best = 0;
    let score = -Infinity;
    for (const n of [...row, { x0: ARENA.W, x1: ARENA.W }]) {
      const wide = n.x0 - from;
      const mid = (n.x0 + from) / 2;
      if (wide > 1.5 && wide - Math.abs(mid - x) * 0.2 > score) {
        score = wide - Math.abs(mid - x) * 0.2;
        best = mid;
      }
      from = n.x1;
    }
    return clamp(best, -WEAVER.X_LIMIT, WEAVER.X_LIMIT);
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
    const n = this.phase === "climb" ? 1 : this.here.spitShots;
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * this.here.spitSpread;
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
      const hittable = ["air", "cling", "tumble"].includes(l.state) && l.inv <= 0;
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
      return b.t < SPIT.LIFE && b.y > -26 && b.y < 32;
    });
    // What missed you stays on the wall and comes down with it.
    this.patches = this.patches.filter((p) => {
      p.t += dt;
      p.y -= this.scrollV * dt;
      if (l.state === "cling" && !l.on && l.side === p.side && l.gum === 0 && p.t > 0.25 && Math.abs(p.y - l.y) < SLIME.PATCH_R) {
        this.gum(true);
        return false;
      }
      return (p.t < SLIME.PATCH_LIFE || p.y > 0) && p.y > -27;
    });
  }

  private stepBrood(dt: number): void {
    const l = this.larva;
    const duel = this.phase === "duel";
    const m = this.mouth;
    const blade = l.state === "cling" && l.tension >= LINE.TAUT;
    this.brood = this.brood.filter((b) => {
      b.t += dt;
      // In a duel they let themselves down to you; on a climb you come up to them.
      b.y -= (duel ? BROOD.FALL + this.scrollV * 0.12 : this.scrollV) * dt;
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
      if (!cut && (l.state === "fling" || l.state === "soar" || l.state === "zip") && d < 1.6) cut = true;
      if (cut) {
        this.stats.cuts++;
        this.events.push({ k: "cut", x: b.x, y: b.y, byLine });
        return false;
      }
      if (l.state !== "hauled" && l.state !== "bite" && l.inv <= 0 && d < BROOD.R + LARVA.R * 0.8 && (this.shield() || this.hurt("brood"))) return false;
      return b.y > ARENA.FLOOR - 12;
    });
  }

  /** Beams, and those hung up between them: fixed to the shaft, so they pass as you climb. */
  private stepSpars(dt: number): void {
    const l = this.larva;
    const down = this.scrollV * dt;
    const soft = l.state !== "dead" && l.state !== "hauled" && l.state !== "bite" && l.state !== "fling";
    this.spars = this.spars.filter((n) => {
      n.y -= down;
      n.t += dt;
      if (n.kind === "slide") [n.x0, n.x1] = slideAt(n, 0);
      const dx = Math.max(n.x0 - l.x, 0, l.x - n.x1);
      if (n.kind === "web") {
        if (n.t < WEB.SET) return true;
        if (l.state === "fling" && l.power >= LINE.TAUT && dx === 0 && Math.abs(n.y - l.y) < 0.8) {
          l.power = Math.max(LINE.TAUT, l.power * WEB.TORN);
          l.vx *= WEB.TORN;
          l.vy *= WEB.TORN;
          this.events.push({ k: "tear", x: l.x, y: n.y });
          return false;
        }
      }
      if (soft && l.inv <= 0 && dx < LARVA.R * 0.55 && Math.abs(n.y - l.y) < SPAR.H + LARVA.R * 0.6) {
        const under = l.y < n.y;
        if (this.shield() || this.hurt("spar")) {
          l.vx = (this.gap(n.y, l.x) > l.x ? 1 : -1) * 9;
          l.vy = under ? -12 : 8;
          this.push = 0;
          l.pay = LINE.PAYOUT * 0.4;
          if (this.larva.state !== "dead") this.setLarva("air");
        }
      }
      return n.y > -28;
    });
    this.cocoons = this.cocoons.filter((c) => {
      c.y -= down;
      if (l.state !== "dead" && Math.hypot(c.x - l.x, c.y - l.y) < COCOON.R) {
        // Their thread is yours now, whether they are still in it or not.
        if (!c.open) {
          this.freed.push(c.id);
          this.events.push({ k: "freed", id: c.id, x: c.x, y: c.y });
        } else this.events.push({ k: "cut", x: c.x, y: c.y, byLine: false });
        this.mend();
        return false;
      }
      return c.y > -28;
    });
  }

  private stepLift(dt: number): void {
    const l = this.larva;
    if (this.phase === "climb" && this.here.lift > 0 && !this.car && -this.landing > 6 && -this.landing < this.height * 0.8) {
      this.car = { y: LIFT.FROM, v: 0, stall: 0, t: 0 };
      this.events.push({ k: "lift", on: true });
    }
    const n = this.car;
    if (!n) return;
    n.t += dt;
    n.stall = Math.max(0, n.stall - dt);
    // It gives up a little before the top.
    const going = this.phase === "climb" && -this.landing < this.height - 14 && l.state !== "dead";
    n.v = approach(n.v, going && n.stall <= 0 ? this.here.lift : 0, LIFT.EASE * dt * (n.stall > 0 ? 6 : 1));
    n.y += (n.v - this.scrollV) * dt;
    if (going) n.y = Math.max(n.y, n.t > 3 ? LIFT.BEHIND : LIFT.FROM);
    else if (n.y < LIFT.FROM) {
      this.car = null;
      this.events.push({ k: "lift", on: false });
      return;
    }
    // Whatever it meets on the way, it goes through.
    const passed = <T extends { y: number }>(xs: T[]): T[] => (xs.some((x) => x.y < n.y) ? xs.filter((x) => x.y >= n.y) : xs);
    for (const b of this.spars) if (b.y < n.y) this.events.push({ k: "crush", x: Math.max(-8, Math.min(8, (b.x0 + b.x1) / 2)), y: n.y });
    this.spars = passed(this.spars);
    this.thorns = passed(this.thorns);
    this.patches = passed(this.patches);
    this.cocoons = passed(this.cocoons);
    this.brood = passed(this.brood);
    this.lanterns = this.lanterns.filter((b) => b.y >= n.y || b.id === l.on);
    if (l.state === "dead" || l.state === "soar" || n.y < l.y - LARVA.R - LIFT.REACH) return;
    if (this.shield() || this.hurt("lift")) {
      l.vy = 17;
      l.vx = -Math.sign(l.x || 1) * 5;
      l.pay = LINE.PAYOUT * 0.5;
      n.stall = LIFT.STALL;
      n.v = -4;
      if (this.larva.state !== "dead") this.setLarva("air");
    }
    // Never through you, even while you are shaking it off.
    n.y = Math.min(n.y, l.y - LARVA.R - LIFT.REACH);
  }

  private stepThorns(dt: number): void {
    const l = this.larva;
    // They keep still until you are on your way.
    const crawl = this.phase === "rest" ? 0 : this.here.thornCrawl;
    const soft = l.state === "air" || l.state === "cling" || l.state === "tumble";
    this.thorns = this.thorns.filter((n) => {
      n.t += dt;
      n.y -= (this.scrollV + crawl) * dt;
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
      return n.y > -27;
    });
  }

  private stepLanterns(dt: number): void {
    const l = this.larva;
    const w = this.weaver;
    for (const b of [...this.lanterns]) {
      b.t += dt;
      b.shy = Math.max(0, b.shy - dt);
      if (b.roost) {
        b.t = 0;
        b.vy = -this.scrollV;
        b.y += b.vy * dt;
        if (b.y < b.hover + 3) b.roost = false;
        else {
          this.touchLantern(b);
          continue;
        }
      }
      if (l.on !== b.id) {
        const leaving = b.t > LANTERN.LIFE;
        const want = leaving ? -9 : clamp((b.hover + Math.sin(b.t * 1.5 + b.sway) * 0.7 - b.y) * 2.2, -5, LANTERN.RISE);
        b.vy += (want - b.vy) * (1 - Math.exp(-4 * dt));
        b.y += b.vy * dt;
        b.x += Math.cos(b.t * 0.8 + b.sway) * 0.55 * dt;
        if (b.y < -27) {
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
    this.release = 0;
    this.phase = "rest";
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
        if (dir !== 0) {
          this.armed = true;
          this.release += dt;
          if (this.release > KEEP) {
            this.kept = true;
            this.setWeaver("kept");
            this.events.push({ k: "kept" });
          }
        } else if (this.armed) {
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
        this.events.push({ k: "won", kept: false });
      }
    } else if (w.mode === "kept") {
      // Hand over hand, back up to you.
      const k = 1 - Math.exp(-0.9 * dt);
      w.vx = w.vy = 0;
      w.x += (l.x - w.x) * k;
      w.y += (l.y - 5.4 - w.y) * k;
      w.tilt += -w.tilt * k;
      l.tension = 1;
      if (this.scene === "finale" && w.t > 4) {
        this.scene = "won";
        this.sceneT = 0;
        this.events.push({ k: "won", kept: true });
      }
    }
  }
}
