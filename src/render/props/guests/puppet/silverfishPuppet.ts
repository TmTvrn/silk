/** The silverfish: a wriggle that runs from its nose to its bristles, faster than you would like. */
import type * as THREE from "three";
import type { Silverfish } from "../../../../sim/types.ts";
import type { Senses } from "../../senses.ts";
import { lieOf } from "../draw/silverfish.ts";
import type { GuestMind } from "../mind.ts";
import { clamp01 } from "../../../../shared/math.ts";
import { blink, Doll, LIFE } from "./doll.ts";
import type { GuestPuppet } from "./guestPuppets.ts";

const PLATES = 8;
const SIDES = ["L", "R"] as const;

export class SilverfishPuppet implements GuestPuppet<"silverfish"> {
  readonly root: THREE.Group;
  private readonly doll: Doll;

  constructor(root: THREE.Group) {
    this.root = root;
    this.doll = new Doll(root);
    root.rotation.order = "ZYX";
  }

  pose(g: Silverfish, m: GuestMind, now: Senses): void {
    const { doll, root } = this;
    const { angle, close, dash, x, y } = lieOf(g, m, now);
    doll.rest();
    root.position.set(x, y, 0);
    // It leans round the thread as it runs, and over altogether when it has been shaken off.
    root.rotation.set(m.left * 7, Math.sin(m.clock * 11) * 0.2 * dash - (g.on ? 0.25 : 0), angle);
    // Boiled, it does what a shrimp does.
    const curl = m.by === "kettle" ? clamp01(m.left * 7) : 0;
    root.scale.setScalar(LIFE * (1 + 0.35 * curl));
    const beat = m.clock * (2 + 20 * dash);
    const wide = 0.05 + 0.13 * dash;
    doll.part("body").rotation.z = Math.sin(beat) * wide * 0.8;
    doll.parts("plate", PLATES).forEach((plate, i) => {
      plate.rotation.z += 0.42 * curl + Math.sin(beat - 0.75 * (i + 1)) * wide * (0.6 + i * 0.12);
      const breath = 1 + Math.sin(m.clock * 2.4 - i * 0.5) * 0.02;
      plate.scale.set(breath, 1, breath);
    });
    // Nibbling all the time, and with its whole head when it has got to you.
    const bite = m.since.acts < 0.35 ? Math.sin((m.since.acts / 0.35) * Math.PI) : 0;
    const head = doll.part("head");
    head.rotation.z = -Math.sin(beat) * wide * 0.7 + (g.on ? 0 : Math.sin(m.clock * 0.9) * 0.18);
    head.position.y -= bite * 0.25;
    head.scale.setScalar(1.12 + 0.1 * close);
    const chew = Math.abs(Math.sin(m.clock * (g.on ? 26 : 7))) * (0.2 + 0.4 * close) + bite * 0.5;
    SIDES.forEach((side, s) => {
      const o = s * 2 - 1;
      doll.part(`jaw${side}`).rotation.z = o * chew;
      const feel = Math.sin(m.clock * (3.2 + 11 * dash) + o * 1.3);
      // They stream out behind it when it runs.
      doll.part(`feeler${side}`).rotation.z = o * (0.75 * dash + 0.1) + feel * 0.16;
      doll.part(`whisk${side}`).rotation.z = o * 0.5 * dash + feel * 0.3;
      doll.look(side, g.on ? 0 : Math.sin(m.clock * 0.7), g.on ? -0.9 : -0.3, m.left > 0 ? 0 : blink(m.clock) + (g.on ? 0 : 0.15));
      doll.parts("leg", 3, side).forEach((leg, i) => {
        const p = m.clock * 34 * dash + i * 2.1 + s * Math.PI;
        leg.rotation.z = o * Math.sin(p) * 0.5 * dash;
        leg.rotation.y = o * Math.max(0, Math.cos(p)) * 0.4 * dash;
      });
    });
    doll.parts("tail", 3).forEach((tail, i) => {
      const p = beat - 6.6 - i * 0.3;
      tail.rotation.z += Math.sin(p) * wide * 1.6 + (i - 1) * -0.22 * dash;
      doll.part(`tip${i}`).rotation.z = Math.sin(p - 0.9) * wide * 2.2;
    });
    doll.part("scrap").rotation.z = Math.sin(beat * 0.7 - 3) * (0.2 + 0.5 * dash);
  }
}
