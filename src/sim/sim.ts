/**
 * The whole game, with no rendering, audio or DOM in it.
 *
 * One rule drives everything: she holds your line and climbs, so holding a wall
 * stretches it and letting go sends you along it. Nine floors ask what that is
 * good for. On the climb she is out of sight, and letting go carries you up the
 * shaft: the line shows the way, and the question is whether it is clear. In the
 * duel it carries you into her, and each of her attacks asks "do I let go now?":
 *   spit  - yes: beat it to the punch (counter)
 *   drop  - not here: leap away, then punish her at the bottom
 *   yank  - no: hold on, and her own pull staggers her
 *   weave - now, while her back legs are busy; or wait for the gap she left
 *
 * What lives in the shaft asks it again in smaller ways:
 *   barrier - a broken beam: is the line clear of it?
 *   shuttle - shot across at the height you hang at: roll up out of its way, or be on a wall and under it
 *   lift    - comes up after you on two of the climbs: you cannot just hang there
 *   brood   - hangs on threads; a taut line cuts it
 *   thorn   - takes a wall away from you: leap, or let go
 *   lantern - a hold in mid-air that sinks and fills the line; let go hard and
 *             it bursts and mends a strand
 *   guests  - those who are staying, and what is in their rooms (guests/). Each is
 *             one more reason to let go sooner, or later, or not so hard
 *   slime   - will not let you let go until you wriggle. It is also armour.
 *
 * And you grow: each skin you shed finds one more use for holding on.
 *   bite    - hold as you hit her, and let go before her claws
 *   thread  - tap twice in the air to cross to that wall at once
 *   strain  - hold a full line and it goes on filling, until it does not
 *
 * This class is the state of the world and the order things happen in. The
 * rules themselves are functions that take it: larva/, weaver/, hazards/,
 * shaft.ts and finale.ts. Everything in here is plain data, so a whole game can
 * be copied (scripts/routes.ts does), and nothing in here calls Math.random, so
 * the same seed and the same hands always give the same game.
 */
import { clamp } from "../shared/math.ts";
import type { CutState } from "./cutting.ts";
import { createCut, stepCut } from "./cutting.ts";
import type { SimEvent } from "./events.ts";
import type { FallState } from "./falling.ts";
import { createFallState, stepFall } from "./falling.ts";
import type { FinaleState } from "./finale.ts";
import { createFinale, stepFinale } from "./finale.ts";
import type { Ascent } from "./climbs/marks.ts";
import type { FloorPlan } from "./floors.ts";
import { FLOORS, legAt, plansFor, ROW_HEIGHT } from "./floors.ts";
import { stepGuests } from "./guests/guests.ts";
import type { ShutState } from "./guests/shut.ts";
import { createShut } from "./guests/shut.ts";
import { stepHush } from "./hush.ts";
import { stepBarriers } from "./hazards/barriers.ts";
import { stepBolts } from "./hazards/bolts.ts";
import { stepBrood } from "./hazards/brood.ts";
import { stepCocoons } from "./hazards/cocoons.ts";
import { stepLanterns } from "./hazards/lanterns.ts";
import { stepLift } from "./hazards/lift.ts";
import { stepShuttles } from "./hazards/shuttles.ts";
import { stepSlimePatches } from "./hazards/slimePatches.ts";
import { stepThorns } from "./hazards/thorns.ts";
import type { LarvaControl } from "./larva/larva.ts";
import { createControl, createLarva, stepLarva } from "./larva/larva.ts";
import { stepRescue, type Rescue } from "./larva/rescue.ts";
import { catchBreath } from "./larva/wind.ts";
import { strandsFor } from "./larva/state.ts";
import { Rng } from "./rng.ts";
import type { ShaftState } from "./shaft.ts";
import { beginPhase, createShaft, startOnLanding, stepShaft } from "./shaft.ts";
import { BITE, DT, SHAFT, WEAVER } from "./tuning.ts";
import type { Act, Attack, Barrier, Bolt, Brood, Cocoon, Difficulty, Dir, Guest, Lantern, Larva, Lift, Phase, RunStart, Shuttle, SlimePatch, Stats, Thorn, Weaver } from "./types.ts";
import type { Guard } from "./weaver/guard.ts";
import { createGuard, stepGuard } from "./weaver/guard.ts";
import type { LastLeg } from "./weaver/last.ts";
import { createLast } from "./weaver/last.ts";
import type { WeaverMind } from "./weaver/weaver.ts";
import { createMind, createWeaver, stepWeaver } from "./weaver/weaver.ts";

const WINDUPS: Partial<Record<Weaver["mode"], Attack>> = {
  spitWindup: "spit", dropWindup: "drop", yankWindup: "yank", weaveWindup: "weave", slackWindup: "slack", waltz: "waltz", embraceWindup: "embrace"
};

export class Sim {
  act: Act = "sleep";
  /** Seconds of the game's own time, which slows and stops for effect. */
  time = 0;
  floor: number;
  /** Which of the floor's climbs you are on, or on your way to. */
  ascent: number;
  phase: Phase = "rest";
  difficulty: Difficulty;

  larva: Larva;
  weaver: Weaver;
  bolts: Bolt[] = [];
  brood: Brood[] = [];
  thorns: Thorn[] = [];
  lanterns: Lantern[] = [];
  patches: SlimePatch[] = [];
  barriers: Barrier[] = [];
  cocoons: Cocoon[] = [];
  shuttles: Shuttle[] = [];
  lift: Lift | null = null;
  guests: Guest[] = [];
  /** The leg of hers that follows you in a duel. */
  readonly guard: Guard = createGuard();
  readonly shut: ShutState = createShut();
  /** Seconds in the daylight. */
  outside = 0;
  /** In the dark: seconds two or more have been pulling, and since more were sent for. */
  pulled = 0;
  sentFor = 0;

  /** How far up the shaft you have come, and how fast you are going. */
  scroll = 0;
  rescue: Rescue | null = null;
  reeling = false;
  scrollV = 0;
  /** How far above you the landing still is; below zero, how far you have climbed from it. */
  landing = 0;

  /** Seconds left of standing quite still, and of slowed time and how slow it is. */
  freeze = 0;
  slow = 1;
  slowTime = 0;

  /** Everyone freed on this climb. */
  freed: number[] = [];
  /** Those whose cocoons were already open when it began. */
  readonly alreadyFreed: ReadonlySet<number>;
  /** Finale: you held on for good. */
  kept = false;

  events: SimEvent[] = [];
  stats: Stats = { time: 0, flings: 0, hits: 0, counters: 0, hurts: 0, cuts: 0, slips: 0, slimed: 0, bursts: 0, chews: 0, zips: 0, caught: 0, hurtBy: {} };
  readonly rng: Rng;

  /** What each part of the rules remembers from one step to the next. */
  readonly shaft: ShaftState = createShaft();
  readonly control: LarvaControl = createControl();
  readonly mind: WeaverMind = createMind();
  readonly last: LastLeg = createLast();
  readonly cut: CutState = createCut();
  readonly falling: FallState = createFallState();
  readonly finale: FinaleState = createFinale();
  private lastId = 0;

  constructor(seed = 1, start: RunStart = {}) {
    this.rng = new Rng(seed);
    this.floor = clamp(start.floor ?? 0, 0, FLOORS.length - 1);
    this.difficulty = start.difficulty ?? "true";
    this.ascent = clamp(start.ascent ?? 0, 0, this.plan.ascents.length - 1);
    this.alreadyFreed = new Set(start.freed ?? []);
    this.larva = createLarva(this.floor, this.difficulty);
    this.larva.maxHp += start.spare ?? 0;
    this.larva.hp = this.larva.maxHp;
    this.weaver = createWeaver(this.floor);
    if (this.floor > 0 || start.awake) startOnLanding(this);
    if (start.duel && this.plan.leg !== null) this.begin("duel");
  }

  // ── Reading it ──────────────────────────────────────────────────────────

  /** The floor you are on. */
  get plan(): FloorPlan {
    return plansFor(this.difficulty)[this.floor] as FloorPlan;
  }
  /** The climb you are on. */
  get way(): Ascent {
    return this.plan.ascents[this.ascent] as Ascent;
  }
  /** The leg you are here for. */
  get targetLeg(): number {
    return legAt(this.floor);
  }
  get legsLeft(): number {
    return this.weaver.legHp.reduce((n, hp) => n + (hp > 0 ? 1 : 0), 0);
  }
  /** How far this climb goes, and how far along it you are. */
  get climbHeight(): number {
    return SHAFT.FIRST_ROW + this.way.map.length * ROW_HEIGHT + SHAFT.LAST_STRETCH;
  }
  get climbed(): number {
    return this.phase === "climb" ? clamp(-this.landing / this.climbHeight, 0, 1) : this.phase === "duel" ? 1 : 0;
  }
  /** Where she holds the line. */
  get mouth(): { x: number; y: number } {
    const w = this.weaver;
    return { x: w.x + Math.sin(w.tilt) * WEAVER.MOUTH, y: w.y - Math.cos(w.tilt) * WEAVER.MOUTH };
  }
  /** How long her claws show before they close. */
  get clawTell(): number {
    return BITE.CLAW_TELL * this.patience;
  }
  /** Her claws are coming for whoever has their teeth in her. */
  get clawing(): boolean {
    const w = this.weaver;
    return w.mode === "bitten" && w.modeTime > w.modeLength - this.clawTell;
  }
  /** She is open: any taut fling takes a leg. */
  get exposed(): boolean {
    return this.weaver.mode === "stagger" || this.weaver.mode === "dropped" || this.weaver.mode === "swallow";
  }
  get windingUp(): Attack | null {
    return WINDUPS[this.weaver.mode] ?? null;
  }
  /** Tells last longer for those who asked for it. */
  get patience(): number {
    return this.difficulty === "gentle" ? 1.3 : 1;
  }

  /** Changes how kind it is part of the way up. The strands that go with it come or go at once. */
  setDifficulty(to: Difficulty): void {
    const l = this.larva;
    const before = l.maxHp;
    this.difficulty = to;
    l.maxHp = strandsFor(l.instar, to);
    l.hp = l.maxHp > before ? l.hp + l.maxHp - before : Math.max(1, Math.min(l.maxHp, l.hp));
  }

  // ── Running it ──────────────────────────────────────────────────────────

  step(dir: Dir, up = false): void {
    if (this.freeze > 0) {
      this.freeze -= DT;
      return;
    }
    let dt = DT;
    if (this.slowTime > 0) {
      this.slowTime -= DT;
      dt *= this.slow;
    }
    this.time += dt;
    if (this.act === "fight") this.stats.time += dt;

    if (this.rescue) {
      stepRescue(this, this.rescue, dt);
      return;
    }
    const l = this.larva;
    up = catchBreath(this.control, up, dt);
    // Slimed, or thrown, you have other things on your hands.
    this.reeling = up && this.act === "fight" && l.slime <= 0 && (l.state === "air" || l.state === "cling");
    if (this.act === "fight" && this.phase === "cut") {
      stepCut(this, dir, dt);
      return;
    }
    if (this.act === "fight" && this.phase === "fall") {
      stepFall(this, dir, dt);
      return;
    }
    stepShaft(this, dt);
    if (this.act === "finale" || this.act === "won") {
      stepFinale(this, dir, dt);
      return;
    }
    stepWeaver(this, dt);
    stepHush(this);
    stepGuard(this, dt);
    stepLarva(this, dir, dt);
    if (this.rescue) return;
    stepBolts(this, dt);
    stepSlimePatches(this, dt);
    stepBrood(this, dt);
    stepThorns(this, dt);
    stepLanterns(this, dt);
    stepBarriers(this, dt);
    stepShuttles(this, dt);
    stepCocoons(this, dt);
    stepLift(this, dt);
    stepGuests(this, dt);
    if (this.larva.state === "dead" && this.act === "fight" && this.larva.stateTime > 0.9) this.act = "lost";
  }

  /** Skips to a phase of this floor. The climb ends in "duel"; tests and tools call it directly. */
  begin(phase: "climb" | "duel"): void {
    beginPhase(this, phase);
  }

  /** Everything said since the last time you asked. */
  drain(): SimEvent[] {
    const out = this.events;
    if (out.length > 0) this.events = [];
    return out;
  }

  // ── For the rules ───────────────────────────────────────────────────────

  emit(event: SimEvent): void {
    this.events.push(event);
  }
  newId(): number {
    return ++this.lastId;
  }
}
