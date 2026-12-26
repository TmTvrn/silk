import { passing } from "../../sim/falling.ts";
import { beatLength } from "../../sim/weaver/last.ts";
import { liftNearness } from "../../sim/hazards/lift.ts";
import type { Sim } from "../../sim/sim.ts";
import type { Desk } from "../desk.ts";
import { Instruments } from "../instruments.ts";
import { PULSE } from "../sounds/loomBeat.ts";
import type { VoiceSynth } from "../voiceSynth.ts";
import { Drones } from "./drones.ts";
import type { Style } from "./floorStyles.ts";
import { styleOf } from "./floorStyles.ts";
import type { Part } from "./parts.ts";
import { PARTS } from "./parts.ts";
import { barAt } from "./tune.ts";
import type { Turning } from "./turnings.ts";
import { PACE, turningOf } from "./turnings.ts";

/**
 * The score, played live a moment ahead of the clock. One tune, a lullaby in D
 * minor eight bars long; each floor has its own instruments and its own way of
 * getting it wrong. Only the last morning plays it in the major and to the end.
 *
 * The beat is hers: twice in each stride she heaves, and the music leans on the
 * heaves, so when your weight slows her down it slows down too.
 */
export class Music {
  private readonly desk: Desk;
  private readonly voice: VoiceSynth;
  private readonly band: Instruments;
  private readonly drones: Drones;
  private part: Part = "none";
  private floor = -1;
  /** When the next sixteenth falls, and which it is, counted from the start of the part. */
  private next = 0;
  private count = 0;
  /** Beats a second. */
  private rate = 1.6;
  /** Beats of silence still to keep. */
  private hold = 0;
  /** Until when there is to be no music, nor anything under it. */
  private silentTo = 0;
  private heat = 0;
  /** On the way down: the floor whose bar is being played. */
  private going = -1;

  constructor(desk: Desk, voice: VoiceSynth) {
    this.desk = desk;
    this.voice = voice;
    this.band = new Instruments(desk, "music");
    this.drones = new Drones(desk);
    this.next = desk.ctx.currentTime + 0.1;
  }

  /** The leg is half gone: everyone stops, and comes back in angrier. */
  turn(): void {
    this.hold = 2;
    const t = this.desk.ctx.currentTime;
    for (const n of [-11, -5, 1, 6]) this.band.bowed(n, t, 0.9, 0.055, 1500, 0.02);
    this.band.thump(t, 0.8, 80);
  }

  /** Nothing at all, for so many seconds. */
  rest(seconds: number): void {
    this.silentTo = this.desk.ctx.currentTime + seconds;
  }

  /** Called every frame, playing or not: keeps the notes a little ahead of the clock. */
  update(sim: Sim, title: boolean, menu: boolean, company: number): void {
    const now = this.desk.ctx.currentTime;
    const part = partFor(sim);
    const style = styleOf(sim.floor, sim.difficulty === "late");
    const heat = sim.phase === "duel" ? 2 : sim.phase === "climb" ? 1 : 0;

    const calm = this.calm(part, style, heat);
    let want = !menu && part === "floor" && heat > 0 && sim.scrollV > 1 ? this.inStep(sim, style, now) : !menu && part === "loom" && sim.weaver.mode !== "stills" ? this.atTheLoom(sim, now) : calm;
    want *= 1 + liftNearness(sim) * 0.1;
    this.rate += (want - this.rate) * 0.12;
    if (part !== this.part || (part === "floor" && sim.floor !== this.floor)) this.change(part, sim.floor, style, heat, now);
    const quiet = now < this.silentTo;
    this.drones.update(part, style, heat, quiet, now);
    // Each floor has its bar from the beginning, however much of the last one there was.
    if (part === "down" && this.going !== (this.going = passing(sim))) this.count = 0;

    // A tab that slept should not wake up with everything it missed.
    if (this.next < now - 0.25) this.next = now + 0.03;
    while (this.next < now + 0.14) {
      if (this.count % 4 === 0) {
        this.heat = heat;
        if (this.hold > 0) this.hold--;
      }
      if (this.hold <= 0 && !quiet) this.play(sim, style, Math.max(now, this.next), title, company);
      this.next += 1 / (this.rate * 4);
      this.count++;
    }
  }

  /** How fast a part goes when nobody is hauling. */
  private calm(part: Part, style: Style, heat: number): number {
    if (part in PACE) return PACE[part as Turning].beat;
    if (part === "sleep") return 1.25;
    if (part === "hang") return 0.85;
    if (part === "dawn") return 1.45;
    // She winds it, and it runs down.
    if (part === "kept") return Math.max(0.6, 1.1 - this.count * 0.001);
    return heat === 0 ? style.beat * 0.7 : style.beat;
  }

  /** The rate of her stride, drifting until a beat falls on each heave. */
  private inStep(sim: Sim, style: Style, now: number): number {
    const heaves = (0.35 + sim.scrollV * 0.095) * 2;
    const want = Math.max(style.beat * 0.84, Math.min(style.beat * 1.16, heaves));
    return want * (1 + this.behind(sim.weaver.stride * 2, now) * 0.22);
  }
  /** The loom does not wait for a band. They come round to its treadles. */
  private atTheLoom(sim: Sim, now: number): number {
    return (1 + this.behind((sim.last.since - beatLength(sim)) / PULSE, now) * 0.22) / PULSE;
  }
  /** How far this is behind somebody who has counted so many beats, at most half of one either way. */
  private behind(theirs: number, now: number): number {
    const mine = this.count / 4 - (this.next - now) * this.rate;
    return ((((theirs - mine) % 1) + 1.5) % 1) - 0.5;
  }

  private change(part: Part, floor: number, style: Style, heat: number, now: number): void {
    // Into a duel the beat carries on; anything else starts the tune again.
    const on = this.part === "run" && part === "floor" && heat === 2;
    this.part = part;
    this.floor = floor;
    this.hold = 0;
    this.count = on ? Math.ceil(this.count / 4) * 4 : 0;
    if (!on) this.rate = this.calm(part, style, heat);
    this.next = Math.max(on ? this.next : now + 0.06, now + (part === "dawn" ? 0.6 : part === "hang" ? 1.2 : 0.06));
  }

  /** One sixteenth. */
  private play(sim: Sim, style: Style, t: number, title: boolean, company: number): void {
    const { count, heat, part } = this;
    const onFloor = part === "floor";
    const meter = onFloor || part === "run" ? style.meter : 3;
    const long = meter * 4;
    const bar = Math.floor(count / long) % 8;
    const tick = count % long;
    const duel = heat === 2;
    PARTS[part](this.band, {
      t, six: 1 / (this.rate * 4), tick, bar, heat,
      half: duel && onFloor && sim.mind.enraged,
      thin: duel ? 1 - (sim.weaver.legHp[sim.targetLeg] ?? 0) / sim.plan.legHp : 0,
      ...barAt(bar, tick, meter, part === "dawn")
    }, { sim, voice: this.voice, company, title, count, pass: Math.floor(count / (long * 8)) });
  }
}

function partFor(sim: Sim): Part {
  const { mode } = sim.weaver;
  if (sim.act === "sleep") return "sleep";
  if (sim.act === "won") return sim.kept ? "kept" : "dawn";
  if (sim.act === "finale") return mode === "kept" ? "kept" : mode === "hang" ? "hang" : "fall";
  if (sim.act === "lost" || sim.larva.state === "dead") return "none";
  const turning = turningOf(sim);
  if (turning) return turning;
  return mode === "wake" || mode === "shift" || mode === "enter" ? "run" : "floor";
}
