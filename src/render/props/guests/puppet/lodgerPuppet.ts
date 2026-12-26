/** The Lodger. He sits on the wall like a man at a station, and goes when you go. */
import type * as THREE from "three";
import { clamp, clamp01 } from "../../../../shared/math.ts";
import type { Lodger } from "../../../../sim/types.ts";
import type { Senses } from "../../senses.ts";
import { stanceOf } from "../draw/lodger.ts";
import type { GuestMind } from "../mind.ts";
import { blink, Doll, LIFE } from "./doll.ts";
import type { GuestPuppet } from "./guestPuppets.ts";

const SIDES = ["L", "R"] as const;
/** How far he is turned to you out of the flat, so that he has a face. */
const TOWARD = 0.42;

export class LodgerPuppet implements GuestPuppet<"lodger"> {
  readonly root: THREE.Group;
  private readonly doll: Doll;

  constructor(root: THREE.Group) {
    this.root = root;
    this.doll = new Doll(root);
    root.rotation.order = "ZYX";
  }

  pose(g: Lodger, m: GuestMind, now: Senses): void {
    const { doll, root } = this;
    const { bite, faces, flying, lands, slim, tip, x, y } = stanceOf(g, m);
    const o = faces < 0 ? -1 : 1;
    const gone = m.left > 0 ? 1 : 0;
    // He draws himself up, and then comes down on you.
    const rears = clamp01(bite * 2) - clamp01((bite - 0.72) / 0.28);
    doll.rest();
    root.position.set(x, y, 0);
    // Turning in the air he comes round face first, for he likes to see where he has been.
    root.rotation.set(0, -Math.PI / 2 + (faces * (Math.PI / 2 - TOWARD)), -o * (tip + bite * 0.4 - rears * 0.35) + m.left * 6 * g.side);
    root.scale.set(LIFE * slim, LIFE * (1 - 0.16 * lands + 0.1 * flying), LIFE * slim);

    const breath = Math.sin(m.clock * 1.5);
    const swing = Math.sin(m.clock * 2.1);
    const drag = clamp(m.vy * 0.03, -0.6, 0.6);
    doll.part("body").rotation.z = breath * 0.02 - lands * 0.25 + m.rock.at * 0.04;
    this.coat(m, flying, lands, drag);
    this.face(g, m, now, o, { bite, flying, gone, lands, rears });

    SIDES.forEach((side, i) => {
      const s = i * 2 - 1;
      // Folded under him on the wall, drawn tight as he lands, and out straight behind him in between.
      doll.part(`thigh0${side}`).rotation.z = -1.95 * flying + 0.4 * lands + gone * Math.sin(m.clock * 19 + s) * 0.7;
      doll.part(`shin0${side}`).rotation.z = 1.75 * flying - 0.5 * lands + gone * Math.sin(m.clock * 23 + s) * 0.6;
      doll.part(`foot0${side}`).rotation.z = -0.5 * flying;
      const idle = Math.sin(m.clock * 2.1 + i * 2.2);
      doll.part(`thigh1${side}`).rotation.z = -1.3 * flying + 0.06 * idle + 0.5 * lands;
      doll.part(`shin1${side}`).rotation.z = 0.24 * idle + 0.5 * flying - drag;
      doll.part(`foot1${side}`).rotation.z = 0.3 * idle;
    });
    // One hand never lets go of the suitcase, and the other sees to his hat.
    doll.part("armR").rotation.z = 0.05 * swing - 1.1 * flying + 0.7 * lands + 1.1 * rears;
    doll.part("foreR").rotation.z = 0.4 * flying + 0.4 * rears;
    doll.part("case").rotation.z = 0.12 * Math.sin(m.clock * 2.1 - 0.8) + 0.6 * flying - 0.6 * lands - drag;
    doll.part("sock").rotation.z = 0.2 * swing + 0.8 * flying;
    const tips = Math.max(0, 1 - m.since.stirs / 0.9);
    doll.part("armL").rotation.z = 0.15 * flying + 0.5 * Math.sin(tips * Math.PI) + 1.3 * rears + gone * Math.sin(m.clock * 21) * 0.8;
    doll.part("foreL").rotation.z = 0.3 * flying - 0.4 * rears;
    const hat = doll.part("hat");
    // How do you do.
    hat.rotation.z = 0.7 * Math.sin(tips * Math.PI) + 0.2 * flying - 0.25 * lands;
    hat.position.y += 0.28 * Math.sin(tips * Math.PI) + 0.18 * lands + 0.5 * gone * clamp01(m.left * 3);
    const flutter = Math.abs(Math.sin(m.clock * (flying > 0.1 ? 34 : 1.3)));
    doll.part("wingL").rotation.x = -(0.15 + flutter * (flying > 0.1 ? 1.1 : 0.2));
    doll.part("wingR").rotation.x = 0.15 + flutter * (flying > 0.1 ? 1.1 : 0.2);
    // The moth keeps up as well as it can.
    const moth = doll.part("moth");
    moth.position.x -= flying * 0.9;
    moth.position.y += flying * (0.5 + 0.2 * Math.sin(m.clock * 17));
  }

  private face(g: Lodger, m: GuestMind, now: Senses, o: number, f: { bite: number; flying: number; gone: number; lands: number; rears: number }): void {
    const { doll } = this;
    const head = doll.part("head");
    const gu = clamp((now.youX - g.x) / 7, -1, 1) * o;
    const gv = clamp((now.youY - g.y) / 5, -1, 1);
    head.rotation.set(0, 0.12 * gu, 0.06 * Math.sin(m.clock * 0.9) + 0.12 * gv + 0.8 * f.flying - 0.3 * f.lands + 0.5 * f.rears - 0.5 * f.bite);
    // He has not slept, but he can look awake if he has to.
    const lids = f.gone || f.flying > 0.2 || f.bite > 0 ? 0.02 : 0.5 - 0.2 * m.alert + blink(m.clock, 5.1);
    const beak = doll.part("beak");
    beak.scale.set(1, 0.18 + 0.95 * clamp01(f.bite * 1.6), 1);
    SIDES.forEach((side, i) => {
      const s = i * 2 - 1;
      doll.look(side, f.bite > 0 ? 0.3 : gu, f.bite > 0 ? -1 : gv, Math.min(1, lids));
      doll.part(`tash${side}`).rotation.set(s * -0.7 * f.bite, 0, 0.07 * Math.sin(m.clock * 1.5 - 0.6) - 0.6 * f.flying + 0.4 * f.lands);
    });
  }

  /** It is a size too large for him, and always a little behind. */
  private coat(m: GuestMind, flying: number, lands: number, drag: number): void {
    const { doll } = this;
    doll.parts("tail", 3).forEach((tail, i) => {
      const flap = Math.sin(m.clock * (flying > 0.1 ? 26 : 1.8) - i * 1.1);
      const back = i === 1 ? 1 : 0.75;
      const out = i === 1 ? 0 : i === 0 ? 1 : -1;
      tail.rotation.set(-out * (0.3 * flying + 0.4 * lands - 0.25 * drag), 0, -back * (1.05 * flying + 0.12 * flap * flying - 0.35 * lands - 0.4 * drag) + 0.03 * flap);
      doll.part(`hem${i}`).rotation.set(-out * 0.35 * lands, 0, -back * (0.3 * flying + 0.35 * flap * flying - 0.5 * lands - 0.5 * drag) + 0.05 * Math.sin(m.clock * 1.8 - i * 1.1 - 0.9));
    });
    doll.part("scarf0").rotation.z = -1.3 * flying + 0.06 * Math.sin(m.clock * 1.7) + 0.5 * lands + 0.6 * drag;
    doll.part("scarf1").rotation.z = -0.3 * flying + 0.35 * Math.sin(m.clock * 24) * flying + 0.1 * Math.sin(m.clock * 1.7 - 0.9) + 0.7 * lands;
  }
}
