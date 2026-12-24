/**
 * The shuttle crossing: a rush of thread and wood that goes over from one ear to
 * the other with it, and the knock as it is caught on the far side.
 */
import type { Sim } from "../../sim/sim.ts";
import { ARENA, SHUTTLE } from "../../sim/tuning.ts";
import type { Dir } from "../../sim/types.ts";
import type { Desk } from "../desk.ts";
import type { Sounds } from "./sounds.ts";

export function clack(s: Sounds, pan: number): void {
  s.tone("triangle", 620, 230, 0.07, 0.6, { wet: 0.4, pan });
  s.tone("triangle", 1180, 700, 0.035, 0.3, { wet: 0.4, pan });
  s.hiss("bandpass", 2100, 1400, 4, 0.03, 0.8, { attack: 0.001, wet: 0.4, pan });
}

export class ShuttleRush {
  private readonly s: Sounds;
  private readonly body: BiquadFilterNode;
  private readonly gain: GainNode;
  private readonly side: StereoPannerNode;
  private flying: { id: number; dir: Exclude<Dir, 0> } | null = null;
  private sim: Sim | null = null;

  constructor(desk: Desk, s: Sounds) {
    const c = desk.ctx;
    this.s = s;
    const air = c.createBufferSource();
    air.buffer = desk.noise;
    air.loop = true;
    this.body = c.createBiquadFilter();
    this.body.type = "bandpass";
    this.body.Q.value = 2.2;
    this.gain = c.createGain();
    this.gain.gain.value = 0;
    this.side = c.createStereoPanner();
    // The bobbin rattling round inside it.
    const rattle = c.createOscillator();
    rattle.type = "square";
    rattle.frequency.value = 34;
    const depth = c.createGain();
    depth.gain.value = 320;
    rattle.connect(depth).connect(this.body.frequency);
    air.connect(this.body).connect(this.gain).connect(this.side);
    desk.send(this.side, "sfx", 0.25);
    air.start();
    rattle.start();
  }

  update(sim: Sim, heard: boolean, now: number): void {
    // Another climb: what was in the air never lands.
    if (sim !== this.sim) this.flying = null;
    this.sim = sim;
    // It knocks as its nose meets the brick, and goes on into it without a sound.
    const off = heard ? sim.shuttles.find((n) => n.wait <= 0 && n.x * n.dir + SHUTTLE.HALF_LENGTH < ARENA.HALF_WIDTH) : undefined;
    this.gain.gain.setTargetAtTime(off ? 1.6 : 0, now, off ? 0.04 : 0.03);
    if (!heard) return;
    if (this.flying && this.flying.id !== off?.id) {
      clack(this.s, this.flying.dir * 0.8);
      this.flying = null;
    }
    if (!off) return;
    this.flying = { id: off.id, dir: off.dir };
    const across = Math.max(-1, Math.min(1, off.x / ARENA.HALF_WIDTH));
    this.side.pan.setTargetAtTime(across * 0.9, now, 0.02);
    // Loudest and brightest as it goes by the middle, where you are.
    this.body.frequency.setTargetAtTime(1900 - Math.abs(across) * 800, now, 0.03);
  }
}
