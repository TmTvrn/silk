/** What comes of not fighting: her line, the way down, and the last three. Most of it is only cloth, giving. */
import { CUT } from "../../../sim/tuning.ts";
import { mix3 } from "../../engine/colour.ts";
import { BONE, GOLD, INK, PALE } from "../../palette.ts";
import { MORTAR } from "../dust.ts";
import type { Reactions } from "./reactions.ts";

/** Rope, inside, and the dust of every sheet that ever went down the chute. */
const HEMP = mix3([0.3, 0.2, 0.1], BONE, 0.6);
const LINT = mix3(PALE, MORTAR, 0.45);
const RUST = mix3(GOLD, INK, 0.45);

export const LAST_REACTIONS: Reactions = {
  above(_e, { camera, particles }, sim) {
    // All of her, on to one line, and it gives a little.
    camera.nudge(0, -0.4);
    camera.shake(0.3);
    particles.spray("dust", 9, sim.weaver.x * 0.5, 14, 0, -1, { spread: 0.5, speed: [1, 8], life: 1.5, size: 1.1, colour: MORTAR, gravity: -5, drag: 1.2 });
  },
  twang(e, { camera, particles }, { larva: l }) {
    camera.nudge(Math.sign(l.vx) * -0.12, 0);
    particles.spray("mote", 5, e.x, e.y, 0, 1, { spread: 3.1, speed: [0.6, 2.6], life: 1, size: 0.12, colour: HEMP, gravity: -1.5 });
  },
  saw(e, { camera, impact, particles }, { larva: l }) {
    const way = Math.sign(l.vx) || 1;
    const gone = CUT.STRANDS - e.left;
    impact.strike(e.x, e.y, Math.min(3, gone), way > 0 ? 0 : Math.PI);
    camera.kick(e.x, e.y, 0.25 + 0.12 * gone);
    camera.shake(0.2 + 0.08 * gone);
    // Sawdust, but of rope: some goes with you, and the ends spring back up and down.
    particles.spray("silk", 5 + gone, e.x, e.y, way, 0.1, { spread: 0.6, speed: [4, 15], life: 1.1, size: 0.15, colour: HEMP, gravity: -9, drag: 1.8 });
    for (const o of [-1, 1]) particles.spray("silk", 1, e.x, e.y + o * 0.5, 0, o, { spread: 0.4, speed: [3, 10], life: 0.9, size: 0.22, colour: PALE, gravity: -8, drag: 2 });
    particles.spray("mote", 7, e.x, e.y, way, 0.2, { spread: 1.4, speed: [1, 6], life: 1.4, size: 0.12, colour: HEMP, gravity: -2 });
    if (e.left > 0) return;
    camera.shake(0.5);
    particles.spray("silk", 22, e.x, e.y, 0, 1, { spread: 3.1, speed: [3, 16], life: 1.7, size: 0.24, colour: PALE, gravity: -7, drag: 1.6 });
  },
  mended(_e, { camera, particles }, sim) {
    const { x, y } = { x: sim.weaver.x * 0.55, y: CUT.YOU_Y - 1.6 };
    camera.nudge(0, 0.2);
    particles.spray("silk", 9, x, y, 0, 1, { spread: 3.1, speed: [1, 5], life: 0.9, size: 0.14, colour: PALE, gravity: -3 });
  },

  falling(_e, { camera, particles }, sim) {
    // Everything that was at rest on anything.
    camera.nudge(0, 0.55);
    for (const x of [-7, -3.5, 0, 3.5, 7]) particles.spray("mote", 5, x, sim.larva.y - 3, 0, 1, { spread: 0.5, speed: [3, 12], life: 1.3, size: 0.16, colour: PALE, gravity: 2, drag: 0.8 });
    particles.spray("tuft", 5, sim.larva.x, sim.larva.y, 0, 1, { spread: 1, speed: [4, 9], life: 1.2, size: 0.14, colour: BONE, gravity: 0 });
  },
  landed(_e, { camera, particles, streaks }, sim) {
    const { x, y } = sim.larva;
    streaks.stop();
    camera.shake(0.95);
    camera.nudge(0, -0.6);
    // Laundry has no edges. It goes out sideways, and takes a long time to come back down.
    for (const o of [-1, 1]) {
      particles.spray("dust", 16, x + o * 1.5, y - 1.2, o, 0.2, { spread: 0.45, speed: [4, 26], life: 2.2, size: 1.9, colour: LINT, gravity: 1, drag: 2.6 });
      particles.spray("tuft", 9, x + o, y - 1, o * 0.6, 1, { spread: 0.7, speed: [4, 15], life: 2.4, size: 0.2, colour: PALE, gravity: -9, drag: 1.5 });
    }
    particles.spray("mote", 26, x, y, 0, 1, { spread: 1.5, speed: [2, 13], life: 3.4, size: 0.15, colour: PALE, gravity: -1.2, drag: 1.4 });
  },

  notch(e, { camera, lighting, particles }, sim) {
    // It has come down a tooth, on to both of you, and the whole shaft with it.
    const low = 1 + 0.12 * (5 - e.left);
    const y = sim.lift?.y ?? 12;
    camera.nudge(0, -0.5 * low);
    camera.shake(0.45 * low);
    lighting.gutter();
    for (const o of [-1, 1]) {
      particles.spray("shard", 5, o * 9.3, y - 0.5, -o * 0.6, -0.4, { spread: 0.8, speed: [4, 15], life: 0.9, size: 0.08, colour: RUST, gravity: -28, drag: 0.6 });
      particles.spray("dust", 7, o * 6.5, y - 1.2, -o * 0.3, -1, { spread: 0.7, speed: [2, 13], life: 1.8, size: 1.3, colour: MORTAR, gravity: -5, drag: 1.2 });
    }
  },

  tips(e, { camera, lighting, particles }, sim) {
    // All of it goes over on to that side, and everything that was loose in it.
    const y = sim.lift?.y ?? 12;
    camera.nudge(e.side * 0.35, -0.35);
    camera.shake(0.5);
    lighting.gutter();
    particles.spray("shard", 9, e.side * 9.2, y - 1.5, -e.side * 0.5, -0.5, { spread: 0.8, speed: [4, 15], life: 1, size: 0.08, colour: RUST, gravity: -28, drag: 0.6 });
    particles.spray("dust", 12, e.side * 7, y - 2, 0, -1, { spread: 0.8, speed: [2, 13], life: 1.8, size: 1.3, colour: MORTAR, gravity: -5, drag: 1.2 });
  },
  righted(e, { camera, lighting, particles }, { larva: l }) {
    camera.nudge(0, e.higher ? 0.45 : 0.2);
    lighting.flash(l.x, l.y, e.higher ? 6 : 4, 0.8, GOLD);
    particles.spray("mote", e.higher ? 14 : 7, l.x, l.y + 1, 0, 1, { spread: 1.4, speed: [1, 6], life: 1.8, size: 0.18, colour: GOLD, gravity: 1.5 });
  },

  loom(e, { camera, particles }) {
    // The batten. Every thread in the shaft jumps, and lint comes off all of them.
    camera.nudge(0, e.long ? -0.34 : -0.14);
    if (e.long) camera.shake(0.3);
    for (let i = 0; i < (e.long ? 9 : 4); i++) particles.spray("mote", 2, -9 + Math.random() * 18, e.y + (Math.random() - 0.5) * 3, 0, 1, { spread: 0.9, speed: [1, 5], life: 1.4, size: 0.13, colour: PALE, gravity: -2 });
  },
  dropsOne(e, { camera, particles }, sim) {
    camera.shake(0.18);
    particles.spray("silk", 10, e.x, sim.weaver.y - 2, 0, -1, { spread: 0.9, speed: [2, 9], life: 1.2, size: 0.18, colour: PALE, gravity: -10 });
  },
  caughtOne(_e, { lighting, particles }, { larva: l }) {
    lighting.flash(l.x, l.y, 6, 0.9, GOLD);
    particles.spray("mote", 14, l.x, l.y, 0, 1, { spread: 1.6, speed: [1, 5], life: 1.9, size: 0.2, colour: GOLD, gravity: 1.5 });
  },
  lostOne(e, { camera, particles }) {
    // It does not break. It only goes, and the picture looks after it.
    camera.nudge(0, -0.3);
    particles.spray("silk", 6, e.x, camera.y - camera.halfHeight + 1, 0, 1, { spread: 0.8, speed: [1, 5], life: 1.8, size: 0.16, colour: PALE, gravity: -2 });
  },

  heard(e, { camera, particles, weaver }) {
    weaver.night.hear();
    // One claw, out of the dark, and gone back into it.
    const o = Math.sign(e.x) || 1;
    camera.kick(e.x, e.y, 0.7);
    camera.shake(0.6);
    particles.spray("spark", 9, e.x, e.y + 0.8, -o, -0.4, { spread: 0.5, speed: [6, 18], life: 0.3, size: 0.05, colour: PALE, gravity: -10, drag: 2 });
    particles.spray("silk", 6, e.x, e.y, -o, -0.2, { spread: 0.7, speed: [3, 10], life: 0.9, size: 0.14, colour: BONE, gravity: -8 });
  }
};
