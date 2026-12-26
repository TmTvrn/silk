import type { SimEvent } from "../sim/events.ts";
import { dispatch } from "../sim/events.ts";
import { isDark } from "../sim/hush.ts";
import type { Sim } from "../sim/sim.ts";
import type { Band } from "./cues/cues.ts";
import { CUES } from "./cues/cues.ts";
import { Desk } from "./desk.ts";
import type { Levels } from "./levels.ts";
import { LOUD } from "./levels.ts";
import { Music } from "./music/music.ts";
import { lastStrand } from "./music/parts.ts";
import { Ambience } from "./sounds/ambience.ts";
import { Walls } from "./sounds/walls.ts";
import { loadClips } from "./sounds/clips.ts";
import { TUNE_LINE } from "./music/tune.ts";
import { LineBow } from "./sounds/lineBow.ts";
import { LoomBeat } from "./sounds/loomBeat.ts";
import { Nerves, holdsBreath } from "./sounds/nerves.ts";
import { LineCreaks } from "./sounds/catches.ts";
import { ShuttleRush } from "./sounds/shuttle.ts";
import { Sounds } from "./sounds/sounds.ts";
import type { Whereabouts } from "./voiceSynth.ts";
import { VoiceSynth } from "./voiceSynth.ts";

/**
 * Everything that makes a sound, once the browser has allowed there to be any.
 *
 * The line is the lead instrument: its pitch is its tension. Everything else
 * (drone, plucked ostinato, heartbeat) is in D minor around it.
 */
/** What a setting comes to at the desk. */
const loudness = (n: number): number => Math.pow(n / LOUD, 1.6);
const OPEN = 20000;
/** On your last strand the band is a long way off, and your heart is not. */
const FAINT = 1300;

export class Orchestra implements Band {
  readonly ctx: AudioContext;
  readonly s: Sounds;
  readonly music: Music;
  readonly voice: VoiceSynth;
  broken = 0;
  freed = 0;
  wound = 0;
  ticked = 0;
  caught = -1;
  step = 0;
  private readonly desk: Desk;
  /** Music gives way to her and to her warnings, and goes behind a door for the menu. */
  private readonly duck: GainNode;
  private readonly door: BiquadFilterNode;
  private readonly ambience: Ambience;
  private readonly walls: Walls;
  private readonly bow: LineBow;
  private readonly creaks: LineCreaks;
  private readonly rush: ShuttleRush;
  private readonly nerves: Nerves;
  private readonly loom: LoomBeat;
  /** Where her voice is coming from. */
  where: Whereabouts = "here";

  constructor(ctx: AudioContext, muted: boolean, levels: Levels) {
    this.ctx = ctx;
    this.desk = new Desk(ctx);
    this.desk.out.gain.value = muted ? 0 : 0.9;
    this.voice = new VoiceSynth(this.desk);
    this.s = new Sounds(this.desk);
    // Two more stages on the music's way to the desk.
    this.duck = ctx.createGain();
    this.door = ctx.createBiquadFilter();
    this.door.type = "lowpass";
    this.door.frequency.value = OPEN;
    this.desk.insert("music", [this.door, this.duck]);
    this.music = new Music(this.desk, this.voice);
    this.ambience = new Ambience(this.desk, this.s);
    this.walls = new Walls(this.s);
    this.setLevels(levels);
    this.bow = new LineBow(this.desk);
    this.creaks = new LineCreaks(this.s);
    this.rush = new ShuttleRush(this.desk, this.s);
    this.nerves = new Nerves(this.desk, this.s);
    this.loom = new LoomBeat(this.s);
    this.ambience.start();
    loadClips(ctx, (name, sound) => {
      this.s.clips.set(name, sound);
      this.ambience.add(name, sound);
    });
  }

  setMuted(m: boolean): void {
    this.desk.out.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.03);
  }
  setLevels(l: Levels): void {
    const now = this.ctx.currentTime;
    for (const [channel, v, k] of [["music", l.music, 0.62], ["sfx", l.sound, 0.9], ["voice", l.voice, 1.15]] as const) {
      const { dry, wet } = this.desk.channels[channel];
      dry.gain.setTargetAtTime(loudness(v) * k, now, 0.03);
      wet.gain.setTargetAtTime(loudness(v) * 0.5, now, 0.03);
    }
  }

  on(event: SimEvent, sim: Sim): void {
    dispatch(CUES, event, this, sim);
  }

  /** Keeps the bow on the line, and the music a little ahead. */
  update(sim: Sim, title: boolean, menu: boolean, company: number): void {
    if (this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const { speaking } = this.voice;
    // She has stopped, and so does the whole house: the pipes, the wind and the band.
    const breathless = !menu && holdsBreath(sim);
    this.where = whereabouts(sim);
    if (menu) this.voice.breakOff();
    else if (sim.act === "fight" && !speaking && isDark(sim) && sim.weaver.mode === "hums") this.voice.hum(TUNE_LINE);
    this.ambience.hush(menu || breathless, now);
    this.door.frequency.setTargetAtTime(menu ? 520 : lastStrand(sim) ? FAINT : OPEN, now, menu ? 0.08 : 0.25);
    const warning = sim.windingUp !== null && !menu;
    this.creaks.update(sim.larva, !menu && sim.act !== "lost", now);
    this.rush.update(sim, !menu && sim.act === "fight", now);
    const room = now - this.caught < 0.22;
    if (breathless) this.duck.gain.setTargetAtTime(0, now, 0.015);
    else this.duck.gain.setTargetAtTime(speaking ? 0.55 : warning ? 0.63 : room ? 0.6 : 1, now, room ? 0.02 : speaking || warning ? 0.08 : 0.35);

    const held = sim.larva.state === "cling" && sim.act !== "lost" && !menu;
    this.bow.update(sim.larva, held, now);
    this.ambience.update(sim, held, menu, now);
    this.walls.update(sim, !menu && !speaking && !sim.lift && !breathless && sim.phase !== "fall" && sim.phase !== "cut", now);
    this.nerves.update(sim, !menu && sim.act === "fight", now);
    this.loom.update(sim, !menu && sim.act === "fight");
    this.music.update(sim, title, menu, company);
  }
}

/** With the lights out she is right behind you, whispering; in the Cellar she could be anywhere, until you find her. */
function whereabouts(sim: Sim): Whereabouts {
  if (sim.act !== "fight") return "here";
  if (isDark(sim)) return "close";
  return sim.plan.last === "truce" && sim.phase !== "duel" ? "far" : "here";
}
