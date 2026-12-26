import { mix3 } from "../../engine/colour.ts";
import { BONE, GOLD, PALE, RED, WET } from "../../palette.ts";
import { setOf } from "../../weaver/anatomy.ts";
import { MORTAR } from "../dust.ts";
import type { Reactions } from "./reactions.ts";

/** What the shaft does about her. */
export const WEAVER_REACTIONS: Reactions = {
  crack(e, { weaver }) {
    weaver.crack(e.index);
  },
  leg(e, { weaver, particles, camera }, sim) {
    const leg = weaver.legs[e.index];
    if (leg) {
      particles.spray("spark", 22, leg.hip[0], leg.hip[1], e.index < 4 ? -1 : 1, 0.5, { spread: 0.9, speed: [6, 26], life: 0.8, size: 0.07, colour: GOLD, gravity: -26, drag: 1.4 });
      particles.spray("mote", 10, leg.hip[0], leg.hip[1], 0, 1, { spread: 3, speed: [1, 6], life: 1.1, size: 0.3, colour: GOLD, gravity: -6 });
    }
    weaver.sever(e.index, Math.sign(sim.larva.x - sim.weaver.x) * -0.2);
    camera.shake(0.35);
  },
  // Its claw comes down on the wall over you. It is meant to be heard, and to be seen out of the corner of an eye.
  guard(e, { particles }, { larva: l }) {
    particles.spray("spark", 5, e.side * 9.7, l.y + 2.6, -e.side, 0.3, { spread: 0.9, speed: [3, 9], life: 0.3, size: 0.045, colour: mix3(PALE, RED, 0.6), gravity: -14, drag: 2 });
    particles.spray("dust", 2, e.side * 9.6, l.y + 2.4, -e.side, -0.4, { spread: 0.6, speed: [1, 3], life: 0.6, size: 0.6, colour: MORTAR, gravity: -4, drag: 3 });
  },
  caught(e, { weaver, particles, camera, larva }) {
    weaver.temper.snatch = 1;
    larva.jolt(-e.side * 9, 3);
    camera.shake(0.28);
    camera.nudge(-e.side * 0.3, -0.05);
    particles.spray("silk", 7, e.x, e.y + 0.4, -e.side, 0.4, { spread: 0.8, speed: [5, 15], life: 0.8, size: 0.12, colour: BONE, gravity: -8, drag: 2.2 });
    particles.spray("dust", 4, e.x, e.y, -e.side, 0, { spread: 0.7, speed: [4, 12], life: 0.5, size: 0.8, colour: MORTAR, gravity: 0, drag: 4 });
  },
  wake(_e, { lighting, camera }) {
    lighting.flash(0, 7, 14, 1.5, PALE);
    camera.shake(0.9);
  },
  spit(e, { particles, camera }, sim) {
    particles.spray("spark", 8, e.x, e.y, Math.cos(sim.weaver.tilt - 1.57), -1, { spread: 0.7, speed: [6, 16], life: 0.3, size: 0.05, colour: PALE, gravity: 0, drag: 3 });
    camera.shake(0.12);
  },
  splat(e, { particles }) {
    particles.spray("goo", 8, e.x, e.y, -Math.sign(e.x), 0.4, { spread: 1.3, speed: [3, 12], life: 0.7, size: 0.13, colour: WET, gravity: -30, drag: 1 });
  },
  drop(_e, { camera }) {
    camera.shake(0.2);
  },
  land(e, { camera, particles }) {
    camera.shake(0.75);
    camera.kick(e.x, e.y, 0.4);
    for (const s of [-1, 1]) particles.spray("dust", 14, e.x + s * 2, e.y - 3.4, s, 0.12, { spread: 0.42, speed: [4, 34], life: 1.1, size: 1.5, colour: [0.3, 0.3, 0.32], gravity: 2, drag: 3 });
    particles.spray("shard", 12, e.x, e.y - 2, 0, 1, { spread: 1.4, speed: [6, 20], life: 1.1, size: 0.12, colour: [0.13, 0.12, 0.13], gravity: -38, drag: 0.4 });
  },
  yank(e, { camera, lighting, particles }, sim) {
    camera.shake(e.held ? 0.45 : 0.3);
    if (e.held) {
      lighting.flash(sim.larva.x, sim.larva.y, 5, 1.2, GOLD);
      particles.spray("dust", 8, sim.larva.x, sim.larva.y, -sim.larva.side, 0, { spread: 1, speed: [1, 6], life: 0.8, size: 1.2, colour: [0.6, 0.6, 0.6], gravity: 0 });
    }
  },
  half(e, { weaver, lighting, camera, particles }, sim) {
    weaver.temper.noticeLeg(e.index);
    lighting.gutter();
    camera.shake(0.5);
    particles.spray("silk", 8, sim.weaver.x, sim.weaver.y, 0, 1, { spread: 3.1, speed: [3, 11], life: 1.2, size: 0.14, colour: BONE, gravity: -8 });
  },
  haul(e, { particles, weaver }, sim) {
    if (sim.phase === "climb") return;
    // One set is letting go. Mortar, out from under the feet of the other as they take the weight.
    weaver.legs.forEach((leg, i) => {
      if (setOf(i) === e.set || leg.state !== "plant" || leg.rope || (sim.weaver.legHp[i] as number) <= 0) return;
      const into = i < 4 ? 1 : -1;
      particles.spray("dust", 1, leg.x, leg.y - 0.2, into, -0.5, { spread: 0.9, speed: [0.3, 1.6], life: 0.9, size: 0.6, colour: MORTAR, gravity: -3 });
      particles.spray("shard", 1, leg.x, leg.y, into, -0.2, { spread: 0.9, speed: [0.5, 2.5], life: 1.2, size: 0.05, colour: [0.14, 0.14, 0.15], gravity: -24, drag: 0.4 });
    });
  },
  slack(_e, { camera, particles }, sim) {
    camera.nudge(0, -0.25);
    particles.spray("silk", 6, sim.mouth.x, sim.mouth.y, 0, -1, { spread: 1.2, speed: [2, 8], life: 1.1, size: 0.12, colour: BONE, gravity: -8 });
  },
  whip(e, { camera, lighting, weaver }, sim) {
    camera.shake(e.taken ? 0.4 : 0.3);
    if (!e.taken) return;
    lighting.flash(sim.weaver.x, sim.weaver.y, 7, 1.4, GOLD);
    weaver.temper.noticeLeg(sim.targetLeg);
  },
  beat(e, { camera, lighting, particles }, sim) {
    const { weaver: w } = sim;
    if (e.n < 2) return camera.shake(0.07);
    lighting.flash(w.x, w.y, 9, 1, GOLD);
    camera.shake(0.12);
    particles.spray("mote", 6, w.x, w.y, 0, 1, { spread: 3.1, speed: [2, 7], life: 0.7, size: 0.16, colour: GOLD, gravity: -4 });
  },
  embrace(_e, { camera, particles }, sim) {
    camera.shake(0.5);
    for (const o of [-1, 1]) particles.spray("spark", 8, o * 5, sim.weaver.y - 5, -o, 0, { spread: 0.8, speed: [6, 18], life: 0.4, size: 0.05, colour: PALE, gravity: -10, drag: 2 });
  },
  swallow(_e, { camera }) {
    camera.shake(0.15);
  },
  boom(e, { camera, lighting, particles, weaver }) {
    camera.shake(0.8);
    camera.kick(e.x, e.y, 0.5);
    lighting.flash(e.x, e.y, 13, 2.4, GOLD);
    weaver.temper.startle();
    particles.spray("dust", 18, e.x, e.y - 1.4, 0, -1, { spread: 2.4, speed: [4, 22], life: 1.2, size: 1.3, colour: [0.34, 0.32, 0.3], gravity: 3, drag: 3 });
    particles.spray("spark", 20, e.x, e.y - 1.4, 0, -1, { spread: 1.6, speed: [8, 26], life: 0.8, size: 0.07, colour: GOLD, gravity: -22, drag: 1.2 });
  },
  weave(e, { particles, camera }) {
    for (const o of [-1, 1]) particles.spray("spark", 6, o * 9.7, e.y, -o, 0.2, { spread: 1, speed: [3, 12], life: 0.4, size: 0.05, colour: PALE, gravity: -8, drag: 2 });
    camera.shake(0.2);
  }
};
