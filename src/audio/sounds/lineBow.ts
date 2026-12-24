import { LINE, SLIME } from "../../sim/tuning.ts";
import type { Larva } from "../../sim/types.ts";
import type { Desk } from "../desk.ts";
import { hz } from "../pitch.ts";

/**
 * The bow on your line. Loose, it is only breath. Taut, it finds its note, and
 * it rises to settle on the octave exactly when the line is full, so the fight
 * can be played by ear. Past full, in slime or a clear skin, it climbs on to a
 * place no grip could take it.
 */
export class LineBow {
  private readonly strings: readonly OscillatorNode[];
  private readonly body: BiquadFilterNode;
  private readonly gain: GainNode;
  /** An octave up: heard only when it is full. */
  private readonly over: OscillatorNode;
  private readonly overGain: GainNode;
  /** Hair over a slack string. */
  private readonly breath: BiquadFilterNode;
  private readonly breathGain: GainNode;

  constructor(desk: Desk) {
    const c = desk.ctx;
    const a = c.createOscillator();
    const b = c.createOscillator();
    this.over = c.createOscillator();
    a.type = b.type = "sawtooth";
    b.detune.value = 9;
    this.strings = [a, b];
    this.body = c.createBiquadFilter();
    this.body.type = "bandpass";
    this.body.Q.value = 2.4;
    this.gain = c.createGain();
    this.gain.gain.value = 0;
    this.overGain = c.createGain();
    this.overGain.gain.value = 0;
    const air = c.createBufferSource();
    air.buffer = desk.noise;
    air.loop = true;
    this.breath = c.createBiquadFilter();
    this.breath.type = "bandpass";
    this.breath.Q.value = 1.1;
    this.breathGain = c.createGain();
    this.breathGain.gain.value = 0;
    air.connect(this.breath).connect(this.breathGain);
    a.connect(this.body);
    b.connect(this.body);
    this.body.connect(this.gain);
    this.over.connect(this.overGain);
    for (const n of [this.gain, this.overGain]) desk.send(n, "sfx", 1);
    desk.send(this.breathGain, "sfx", 0.3);
    for (const n of [a, b, this.over, air]) n.start();
  }

  /** `held` is whether you have hold of a wall, and so of a tight line. */
  update(l: Larva, held: boolean, now: number): void {
    const k = held ? l.tension : 0;
    const semi = Math.min(12, (k / LINE.FULL) * 12) + (held ? (l.overfill / SLIME.MAX_OVERFILL) * 7 : 0);
    const strain = Math.max(0, l.strainTime / LINE.GRIP_TIME);
    const freq = hz(semi + strain * 0.5 * Math.sin(now * 38));
    for (const s of this.strings) s.frequency.setTargetAtTime(freq, now, 0.02);
    this.over.frequency.setTargetAtTime(freq * 2, now, 0.02);
    this.body.frequency.setTargetAtTime(freq * (1.4 + k * 2.6), now, 0.03);
    const taut = k >= LINE.TAUT;
    const loose = k > 0.02 && !taut;
    this.breath.frequency.setTargetAtTime(380 + k * 900, now, 0.04);
    this.breathGain.gain.setTargetAtTime(loose ? 0.16 + k * 0.2 : 0, now, loose ? 0.05 : 0.02);
    this.gain.gain.setTargetAtTime(taut ? 0.04 + 0.1 * k * k : 0, now, taut ? 0.012 : 0.025);
    this.overGain.gain.setTargetAtTime(k >= LINE.FULL ? 0.05 + strain * 0.03 : 0, now, 0.012);
  }
}
