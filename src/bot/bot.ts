/**
 * A scripted player used to balance the fight. It sees the world `delay` seconds
 * late and misreads a tell with probability `slip`, so it can stand in for
 * anyone from a first-timer to an expert.
 */
import { gapNear, slideSpan } from "../sim/hazards/barriers.ts";
import { Rng } from "../sim/rng.ts";
import type { Sim } from "../sim/sim.ts";
import { ARENA, BARRIER, DROP, DT, LANTERN, LARVA, LINE, SLIME, SOAR, THORN } from "../sim/tuning.ts";
import type { Barrier, Dir, LarvaState, WeaverMode } from "../sim/types.ts";

export interface BotSkill {
  delay: number;
  slip: number;
  /** Waits with a full line for a tell to counter, instead of firing at once. */
  patience: number;
  /** Fires as soon as the line is this stretched. */
  greed: number;
  /** Seconds between wriggles. */
  tap: number;
  /** How far into a bite it dares to go, as a fraction of the time before her claws. */
  bite: number;
  /** How well it judges whether the line is clear, in units of width it keeps from a beam. */
  berth: number;
}

export const BOT_SKILLS = {
  masher: { delay: 0.38, slip: 0.75, patience: 0, greed: 0.5, tap: 0.24, bite: 1.1, berth: -1.2 },
  novice: { delay: 0.33, slip: 0.38, patience: 0, greed: 0.62, tap: 0.2, bite: 0.5, berth: 0 },
  learning: { delay: 0.28, slip: 0.2, patience: 0.25, greed: 0.84, tap: 0.16, bite: 0.62, berth: 0.5 },
  good: { delay: 0.22, slip: 0.08, patience: 0.6, greed: 0.88, tap: 0.13, bite: 0.72, berth: 0.8 },
  expert: { delay: 0.17, slip: 0.02, patience: 0.9, greed: 0.88, tap: 0.11, bite: 0.8, berth: 1 }
} as const satisfies Record<string, BotSkill>;

interface Seen {
  mode: WeaverMode;
  wx: number;
  aimX: number;
  frac: number;
  exposed: boolean;
  state: LarvaState;
  x: number;
  tension: number;
  side: Dir;
  thorns: { id: number; side: Dir; y: number }[];
  lantern: { x: number; y: number; armour: Dir; shyTime: number } | null;
}

export class Bot {
  private log: Seen[] = [];
  private rng: Rng;
  private want: Dir = 1;
  private lastMode: WeaverMode = "sleep";
  private misread = false;
  private held = 0;
  /** Which thorns it has noticed, and which it has not. */
  private lastGum = 99;
  private startled = 0;
  private noticed = new Map<number, boolean>();
  private rested = 0;
  private readonly skill: BotSkill;
  constructor(skill: BotSkill, seed: number) {
    this.skill = skill;
    this.rng = new Rng(seed ^ 0x9e3779b9);
  }

  decide(sim: Sim): Dir {
    const w = sim.weaver;
    const l = sim.larva;
    this.log.push({
      mode: w.mode, wx: w.x, aimX: w.aimX, frac: w.modeLength > 0 ? w.modeTime / w.modeLength : 0, exposed: sim.exposed,
      state: l.state, x: l.x, tension: l.tension, side: l.side,
      thorns: sim.thorns.map((n) => ({ id: n.id, side: n.side, y: n.y })),
      lantern: sim.lanterns[0] ? { ...sim.lanterns[0] } : null
    });
    const lag = Math.round(this.skill.delay / DT);
    if (this.log.length > lag + 1) this.log.shift();
    const s = this.log[0] as Seen;
    if (sim.act === "fight" && sim.phase === "rest") return this.wait(sim);

    // The finale only asks for one thing.
    if (sim.act === "finale") return w.mode === "hang" && w.modeTime > 1.9 && w.modeTime < 2.4 ? 1 : 0;

    if (s.mode !== this.lastMode) {
      this.lastMode = s.mode;
      this.misread = this.rng.next() < this.skill.slip;
    }
    // Your own body is felt at once; only she is seen late.
    const clinging = l.state === "cling";
    // Her webs come down the shaft at you like beams, and are read the same way.
    if (sim.phase === "duel" && l.slime === 0 && l.state !== "bite" && l.state !== "fling") {
      const near = sim.barriers.filter((n) => n.y > l.y - 1 && n.y < l.y + 9 && s.mode !== "dropWind" && s.mode !== "drop");
      const row = near.reduce((m, n) => Math.min(m, n.y), 99);
      if (row < 99 && near.some((n) => n.y === row && l.x > n.x0 - 1 && l.x < n.x1 + 1)) {
        if (clinging && l.tension > LINE.TAUT) return 0;
        const gap = gapNear(sim.barriers, row, l.x);
        if (Math.abs(gap) > 4) return (this.want = gap > 0 ? 1 : -1);
        return Math.abs(gap - l.x) < 1 ? 0 : gap > l.x ? 1 : -1;
      }
    }
    if (l.slime > 0) {
      if (l.slimeTime < this.lastGum) this.startled = this.rng.next() < this.skill.slip ? 0.5 + this.rng.next() : 0;
      this.lastGum = l.slimeTime;
      const wait = this.skill.delay + this.startled;
      if (l.slimeTime < wait) return clinging ? l.side : 0;
      // Stuck to a wall with nothing coming, a patient player lets the line overfill.
      const calm = s.mode === "prowl" || s.mode === "spit" || s.mode === "stagger" || s.mode === "yankWind";
      if (clinging && calm && this.skill.patience >= 0.6 && l.slime <= 2 && l.overfill < SLIME.MAX_OVERFILL * 0.6) return l.side;
      const beat = Math.floor((l.slimeTime - wait) / this.skill.tap) % 2;
      return ((beat ? 1 : -1) * (l.side || 1)) as Dir;
    }
    /** Distance to the nearest noticed thorn coming down a wall, or a long way. */
    const above = (side: Dir): number => {
      let near = 99;
      for (const n of s.thorns) {
        if (!this.noticed.has(n.id)) this.noticed.set(n.id, this.rng.next() >= this.skill.slip * 0.8);
        if (n.side === side && this.noticed.get(n.id) && n.y - l.y > -THORN.HALF_HEIGHT - 1) near = Math.min(near, n.y - l.y);
      }
      return near;
    };
    if (l.slime === 0) this.lastGum = 99;
    // Teeth in her: hold on as long as nerve allows.
    if (l.state === "bite") return w.modeTime < w.modeLength - 0.05 && w.modeTime / w.modeLength < this.skill.bite + (this.misread ? 0.3 : 0) ? this.want : 0;
    if (l.state === "fling" && l.instar > 0 && this.skill.delay < 0.35) return this.want;
    if (sim.act === "fight" && sim.phase === "climb") return this.climb(sim, above);
    this.held = clinging && l.tension >= (sim.act === "sleep" ? 0.9 : this.skill.greed) ? this.held + DT : 0;
    const mode = this.misread ? "prowl" : s.mode;

    if (clinging) {
      const side = l.side;
      const underDrop = Math.abs(l.x - s.aimX) < DROP.HALF_WIDTH + 0.4;
      if (!l.lanternId && above(side) < 3.4 && mode !== "yankWind") {
        const claws = mode === "dropWind" || mode === "drop";
        return l.tension >= LINE.TAUT && !claws ? 0 : ((this.want = -side as Dir), this.want);
      }
      switch (mode) {
        case "yankWind":
          return side;
        case "dropWind":
        case "drop":
          return underDrop ? ((this.want = -side as Dir), this.want) : side;
        case "weaveWind":
        case "spitWind":
          if (l.tension >= LINE.TAUT) return 0;
          return s.frac > 0.55 ? ((this.want = -side as Dir), this.want) : side;
        case "dropped":
        case "stagger":
          return l.tension >= LINE.TAUT + 0.03 ? 0 : side;
        default:
          if (l.strainTime > LINE.GRIP_TIME * 0.75 || l.overfill > 0.15) return 0;
          return this.held > (sim.act === "sleep" ? 0 : this.skill.patience) ? 0 : side;
      }
    }
    // In the air: pick a wall, preferring the far one for a longer line.
    if (l.stateTime < 0.05 && l.state === "air") {
      this.want = s.wx > 0.8 ? -1 : s.wx < -0.8 ? 1 : this.want;
      if (this.rng.next() < 0.3) this.want = -this.want as Dir;
    }
    if (mode === "dropWind" || mode === "drop") {
      if (Math.abs(this.want * ARENA.HALF_WIDTH - s.aimX) < DROP.HALF_WIDTH + 1) this.want = -this.want as Dir;
    }
    // Take the wall without a thorn on the way down it.
    if (above(this.want) < 6 && above(-this.want as Dir) > 6) this.want = -this.want as Dir;
    // A lantern within reach, soft side facing: worth the detour.
    const b = s.lantern;
    if (b && b.shyTime <= 0 && !this.misread && mode !== "dropWind" && mode !== "drop" && mode !== "yankWind" && Math.abs(b.y - l.y) < LANTERN.RADIUS + (sim.larva.hp < 4 ? 4 : 2)) {
      const to = (b.x > l.x ? 1 : -1) as Dir;
      if (b.armour !== -to) this.want = to;
      else if (Math.abs(b.x - l.x) < 3.5) this.want = -to as Dir;
    }
    return this.want;
  }
  /** On a landing: look about, then take hold of a wall. */
  private wait(sim: Sim): Dir {
    const l = sim.larva;
    this.rested += DT;
    if (sim.weaver.mode !== "perch" || l.moult > 0) this.rested = 0;
    return this.rested > 0.6 ? 1 : 0;
  }

  /** On a climb she is out of sight, and the trouble is what is fixed to the shaft. */
  private climb(sim: Sim, above: (side: Dir) => number): Dir {
    const l = sim.larva;
    const berth = this.skill.berth + LARVA.RADIUS;
    const beams = sim.barriers.filter((n) => {
      if (!this.noticed.has(n.id)) this.noticed.set(n.id, this.rng.next() >= this.skill.slip * 0.35);
      return this.noticed.get(n.id) && n.y > l.y - BARRIER.HALF_HEIGHT - 0.6;
    });
    const over = (x: number, room: number): number =>
      beams.reduce((m, n) => (x > n.x0 - room && x < n.x1 + room ? Math.min(m, n.y - l.y) : m), 99);
    const edge = ARENA.HALF_WIDTH - LARVA.RADIUS;
    const next = beams.reduce((m, n) => Math.min(m, n.y), 99);
    const gap = next < 99 ? gapNear(sim.barriers, next, l.x) : 0;

    /** Would going that way sweep into a beam that is level with you by then? */
    const swept = (d: Dir): boolean => beams.some((n) => {
      const far = d > 0 ? n.x1 - l.x : l.x - n.x0;
      const near = d > 0 ? n.x0 - l.x : l.x - n.x1;
      if (far < 0 || n.y - l.y < -1.3) return false;
      const sink = sim.plan.haulSpeed / 24;
      return n.y - sink * far - l.y < 2.6 && n.y - sink * Math.max(0, near) - l.y > -1.5;
    });
    if (l.state === "soar") return this.steer(l.x, l.vx, l.y, beams);
    if (l.state === "cling") {
      const side = l.side;
      const soon = Math.min(over(side * edge, 0), l.lanternId ? 99 : above(side) + 1.5);
      // The lift is coming: whatever you have will have to do.
      const pressed = sim.lift !== null && sim.lift.y > l.y - 5.5 - this.skill.berth;
      const ready = l.tension >= Math.max(LINE.TAUT, this.skill.greed) || ((soon < 6 || pressed) && l.tension > LINE.TAUT);
      if (ready && this.clear(sim, beams)) return 0;
      if (pressed && (sim.lift?.y ?? -99) > l.y - 3 && l.tension > LINE.TAUT) return 0;
      if (soon < 5.5 && (soon < 2.6 || !swept(-side as Dir))) return (this.want = -side as Dir);
      // A full line and no way through: cross over and look again.
      return l.strainTime > LINE.GRIP_TIME * 0.62 && !swept(-side as Dir) ? ((this.want = -side as Dir), this.want) : side;
    }
    // Dangling: the next beam decides. Get under its gap in time, or onto a wall that is clear of it.
    const left = over(-edge, 0);
    const right = over(edge, 0);
    if (over(l.x, berth) < 8 || (left < 9 && right < 9)) {
      const off = gap - l.x - l.vx * 0.14;
      return Math.abs(off) < 0.7 ? 0 : off > 0 ? 1 : -1;
    }
    const good = (d: Dir): number => Math.min(d < 0 ? left : right, above(d) + 2);
    if (l.stateTime < 0.05) this.want = good(1) > good(-1) + 2 ? 1 : good(-1) > good(1) + 2 ? -1 : l.x > 0 ? 1 : -1;
    if (good(this.want) < 7 && good(-this.want as Dir) > good(this.want)) this.want = -this.want as Dir;
    // The way there matters as much as the wall: hang where you are until the beam has gone by.
    if (swept(this.want)) return swept(-this.want as Dir) || good(-this.want as Dir) < 4 ? 0 : (this.want = -this.want as Dir);
    return this.want;
  }

  /** Which way to lean on the way up: for the gap in the beam you are coming to. */
  private steer(x: number, vx: number, y: number, beams: readonly Barrier[]): Dir {
    const next = beams.reduce((m, n) => (n.y > y - 0.5 ? Math.min(m, n.y) : m), 99);
    if (next - y > 24) return 0;
    let from: number = -ARENA.HALF_WIDTH;
    let aim = 0;
    let best = -99;
    for (const n of [...beams.filter((b) => Math.abs(b.y - next) < 0.5).sort((a, b) => a.x0 - b.x0), { x0: ARENA.HALF_WIDTH, x1: ARENA.HALF_WIDTH }]) {
      const lo = from + 1.2;
      const hi = n.x0 - 1.2;
      if (hi > lo) {
        const to = Math.max(lo, Math.min(hi, x));
        if (-Math.abs(to - x) > best) [best, aim] = [-Math.abs(to - x), to];
      }
      from = n.x1;
    }
    const off = aim - x - vx * 0.1;
    return Math.abs(off) < 0.3 ? 0 : off > 0 ? 1 : -1;
  }

  /** Pictures the flight before letting go: would it get there without touching anything? */
  private clear(sim: Sim, beams: readonly Barrier[]): boolean {
    const l = sim.larva;
    const w = sim.weaver;
    const d = Math.hypot(w.x - l.x, w.y - l.y) || 1;
    const v = SOAR.SPEED + SOAR.SPEED_PER_TENSION * (l.tension + l.overfill);
    const dt = 1 / 60;
    let x = l.x;
    let y = l.y;
    let vx = ((w.x - l.x) / d) * v;
    let vy = ((w.y - l.y) / d) * v;
    const berth = LARVA.RADIUS * 0.55 + this.skill.berth * 0.6;
    const then = beams.map((n) => ({ ...n }));
    for (let t = 0; vy > 4 && t < 3; t += dt) {
      for (const n of then) if (n.kind === "slide") [n.x0, n.x1] = slideSpan(n, t);
      if (t > this.skill.delay) vx += this.steer(x, vx, y, then) * SOAR.STEER * dt;
      vx *= Math.exp(-1.6 * dt);
      vy = (vy - SOAR.GRAVITY * dt) * Math.exp(-SOAR.DRAG * dt);
      x = Math.max(-ARENA.HALF_WIDTH + LARVA.RADIUS, Math.min(ARENA.HALF_WIDTH - LARVA.RADIUS, x + vx * dt));
      const up = (vy + sim.plan.haulSpeed) * dt;
      y += up;
      if (then.some((n) => Math.abs(n.y - y) < BARRIER.HALF_HEIGHT + 0.3 + up && x > n.x0 - berth && x < n.x1 + berth)) return false;
    }
    return true;
  }
}
