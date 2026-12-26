import { LINE } from "../../../sim/tuning.ts";
import type { Rgb } from "../../engine/colour.ts";
import { mix3 } from "../../engine/colour.ts";
import { BONE, GOLD, INK, PALE, RED, WET } from "../../palette.ts";
import { CHALK, MIST } from "../dust.ts";
import type { Reactions } from "./reactions.ts";

/** Broken mortar. */
const GRIT: Rgb = [0.12, 0.12, 0.14];
/** Grey wool, off her. */
const FELT: Rgb = [0.52, 0.47, 0.46];

/** What the shaft does about you: every grip, leap, bite and bruise, as light, matter and a knock to the camera. */
export const LARVA_REACTIONS: Reactions = {
  cling(e, { larva, particles, camera }) {
    larva.jolt(-e.side * 2.4, -1.5);
    camera.nudge(e.side * 0.09, -0.05);
    // Knocked out from under it, up and down the wall.
    for (const o of [-1, 1]) {
      particles.spray("dust", 2, e.x + e.side * 0.3, e.y - 0.5 + o * 0.6, -e.side * 0.35, o, { spread: 0.3, speed: [1.5, 4], life: 0.55, size: 0.6, colour: MIST, gravity: -1, drag: 4 });
    }
    particles.spray("shard", 3, e.x + e.side * 0.3, e.y - 0.8, -e.side, 0.4, { spread: 0.8, speed: [2, 6], life: 0.8, size: 0.07, colour: GRIT, gravity: -26, drag: 0.4 });
  },
  full(_e, { particles }, { larva: l }) {
    // Three clear notes off the side of its head.
    for (let i = -1; i <= 1; i++) {
      const a = 0.35 + i * 0.5;
      particles.add("spark", l.x - l.side * 0.6, l.y + 0.2 + i * 0.2, -l.side * Math.cos(a) * 7, Math.sin(a) * 7, { life: 0.3, size: 0.06, colour: GOLD, gravity: 0, drag: 7 });
    }
  },
  slip(e, { larva, particles, camera }) {
    const off = -Math.sign(e.x);
    larva.jolt(off * 5, 4);
    // Four little scrapes, one after another down the wall.
    for (let i = 0; i < 4; i++) {
      particles.add("dust", e.x - off * 0.3, e.y - 0.3 - i * 0.35, off * 1.2, -2 - i, { life: 0.45 + i * 0.08, size: 0.5, colour: MIST, gravity: -2, drag: 3 });
    }
    particles.spray("silk", 5, e.x, e.y + 0.4, off, 0.9, { spread: 0.9, speed: [3, 9], life: 0.9, size: 0.12, colour: BONE, gravity: -8, drag: 2.4 });
    camera.shake(0.2);
  },
  leap(e, { particles }) {
    particles.spray("dust", 3, e.x - e.side * 0.3, e.y - 0.6, e.side * 0.25, -1, { spread: 0.45, speed: [2, 5], life: 0.5, size: 0.65, colour: MIST, gravity: 0, drag: 4 });
  },
  fling(e, { trail, particles, lighting, camera }) {
    trail.clear();
    const k = e.power;
    // The wall lets go of it: grit back the way it came, and what the feet had hold of.
    particles.spray("dust", 2 + Math.round(k * 2), e.x - e.side * 0.2, e.y - 0.8, -e.side * 0.1, -1, { spread: 0.3, speed: [2, 6 + 8 * k], life: 0.55, size: 0.5 + 0.3 * k, colour: CHALK, gravity: 0, drag: 4 });
    particles.spray("silk", 2 + Math.round(k * 4), e.x, e.y - 0.8, e.side, -0.6, { spread: 0.7, speed: [2, 7], life: 0.8, size: 0.1, colour: BONE, gravity: -7, drag: 2.4 });
    if (k >= LINE.TAUT) lighting.flash(e.x, e.y - 0.8, 3.5, 0.38 * k, mix3(PALE, GOLD, 0.5));
    camera.nudge(e.side * 0.16 * k, 0.12 * k);
  },
  hit(e, { larva, particles, camera, impact, lighting, weaver }) {
    if (e.damage === 0) {
      // A soft, dull bump: felt knocked off, and she rocks. Nothing shines, and nothing is torn.
      weaver.bump(e.dx, e.dy);
      particles.spray("tuft", 13, e.x, e.y - 0.6, -e.dx, -e.dy, { spread: 1.5, speed: [3, 13], life: 0.9, size: 0.38, colour: FELT, gravity: -9, drag: 3 });
      particles.spray("dust", 3, e.x, e.y, -e.dx, -e.dy, { spread: 0.9, speed: [2, 6], life: 0.4, size: 0.6, colour: MIST, gravity: 0, drag: 5 });
      camera.nudge(e.dx * 0.07, e.dy * 0.07);
      return;
    }
    // One, two or three: each a size up in everything. The stitches themselves come off the leg (weaver/legs/stitches.ts).
    const n = Math.min(3, e.damage) - 1;
    const k = [0.25, 0.55, 1][n] as number;
    larva.gloat();
    impact.strike(e.x, e.y, e.damage, Math.atan2(e.dy, e.dx));
    lighting.flash(e.x + e.dx * 0.8, e.y + e.dy * 0.8, 4 + 6 * k, 0.25 + 0.95 * k, mix3(PALE, GOLD, 0.45));
    camera.kick(e.x, e.y, 0.2 + 0.75 * k);
    camera.nudge(e.dx * 0.3 * k, e.dy * 0.3 * k);
    camera.shake(0.1 + 0.68 * k);
    // Light goes on through her; pieces of her go with it; and your silk springs back.
    const sparks = [5, 12, 22][n] as number;
    particles.spray("spark", sparks, e.x, e.y, e.dx, e.dy, { spread: 0.7, speed: [14, 36], life: 0.42, size: 0.055, colour: mix3(PALE, GOLD, 0.6), gravity: -16, drag: 3.4 });
    particles.spray("spark", sparks >> 1, e.x, e.y, -e.dx, -e.dy, { spread: 1.1, speed: [6, 16], life: 0.35, size: 0.045, colour: mix3(PALE, GOLD, 0.4), gravity: -18, drag: 3 });
    particles.spray("shard", [2, 8, 18][n] as number, e.x, e.y, e.dx, e.dy, { spread: 1, speed: [6, 20], life: 1.2, size: 0.17, colour: INK, gravity: -34, drag: 0.5 });
    particles.spray("silk", 1 + n * 3, e.x, e.y, -e.dx, e.dy, { spread: 1.3, speed: [3, 12], life: 1, size: 0.13, colour: BONE, gravity: -8, drag: 2.2 });
  },
  hurt(e, { larva, lighting, camera, streaks, particles }) {
    larva.hurt();
    lighting.drain();
    camera.shake(0.55);
    camera.kick(e.x, e.y, 0.3);
    lighting.flash(e.x, e.y, 5, 0.6, RED);
    if (e.by === "barrier" || e.by === "web" || e.by === "lift") {
      // Stopped dead: everything you were carrying goes on without you.
      streaks.stop();
      camera.shake(0.4);
      camera.kick(e.x, e.y, 0.6);
      particles.spray("shard", 10, e.x, e.y + 0.4, 0, -1, { spread: 1.8, speed: [4, 17], life: 1.2, size: 0.13, colour: GRIT, gravity: -34, drag: 0.4 });
      particles.spray("spark", 9, e.x, e.y + 0.4, 0, -1, { spread: 1.7, speed: [8, 26], life: 0.5, size: 0.055, colour: mix3(PALE, RED, 0.5), gravity: -20, drag: 2 });
      camera.nudge(0, 0.35);
      for (const o of [-1, 1]) particles.spray("dust", 4, e.x + o, e.y + 0.3, o, -0.15, { spread: 0.3, speed: [5, 14], life: 0.7, size: 0.9, colour: CHALK, gravity: 0, drag: 3.5 });
    }
    particles.spray("silk", 6, e.x, e.y - 0.5, 0, 1, { spread: 1.6, speed: [3, 11], life: 1.1, size: 0.13, colour: BONE, gravity: -8, drag: 2 });
    particles.spray("spark", 8, e.x, e.y, 0, 1, { spread: 3.1, speed: [7, 18], life: 0.3, size: 0.05, colour: RED, gravity: -8, drag: 3.5 });
  },
  dead(_e, { thread }) {
    thread.snap();
  },
  latch(e, { larva, particles, lighting }) {
    larva.jolt(-e.side * 3, -1);
    particles.spray("mote", 4, e.x, e.y, -e.side, 0.6, { spread: 1.1, speed: [2, 5], life: 0.8, size: 0.3, colour: GOLD, gravity: 1, drag: 3 });
    lighting.flash(e.x, e.y, 4, 0.35, GOLD);
  },
  burst(e, { lighting, camera, particles, impact }, sim) {
    // A lantern going is a treat, whatever threw you into it.
    impact.strike(e.x, e.y, e.fed ? 2 : 1, Math.PI / 2);
    lighting.flash(e.x, e.y, 5, 0.55, mix3(GOLD, PALE, 0.25));
    camera.shake(0.16);
    particles.spray("mote", 9, e.x, e.y, 0, 1, { spread: 3.1, speed: [2, 9], life: 1.2, size: 0.3, colour: GOLD, gravity: -3, drag: 2 });
    particles.spray("tuft", 12, e.x, e.y, 0, 1, { spread: 3.1, speed: [5, 16], life: 1.1, size: 0.22, colour: [0.85, 0.45, 0.2], gravity: -18, drag: 2 });
    if (e.fed) {
      lighting.flash(e.x, e.y, 6, 0.9, GOLD);
      camera.kick(e.x, e.y, 0.3);
      particles.spray("spark", 12, e.x, e.y, 0, 1, { spread: 3.1, speed: [8, 24], life: 0.45, size: 0.06, colour: mix3(GOLD, PALE, 0.3), gravity: -14, drag: 2 });
      // What was inside it finds its way to you.
      for (let i = 0; i < 10; i++) {
        const u = i / 10;
        particles.add("mote", e.x + (sim.larva.x - e.x) * u, e.y + (sim.larva.y - e.y) * u, 0, 0, { life: 0.35 + u * 0.5, size: 0.34, colour: GOLD, gravity: 0, drag: 1 });
      }
    }
    particles.spray("goo", 7, e.x, e.y, 0, 1, { spread: 2.2, speed: [4, 14], life: 0.8, size: 0.14, colour: [0.9, 0.5, 0.2], gravity: -30, drag: 1 });
    particles.spray("shard", 7, e.x, e.y, 0, 1, { spread: 2.6, speed: [3, 13], life: 1, size: 0.13, colour: INK, gravity: -30, drag: 0.5 });
    particles.spray("silk", 5, e.x, e.y + 0.6, 0, 1, { spread: 2, speed: [2, 7], life: 1, size: 0.13, colour: BONE, gravity: -6 });
  },
  slimed(e, { larva, camera, lighting, particles }) {
    larva.jolt(Math.sign(e.x || 1) * 5, 0);
    camera.shake(0.25);
    lighting.flash(e.x, e.y, 3.5, 0.3, PALE);
    particles.spray("goo", 10, e.x, e.y, -Math.sign(e.x), 0.4, { spread: 2, speed: [3, 12], life: 0.7, size: 0.14, colour: WET, gravity: -26, drag: 1 });
  },
  wriggle(e, { larva, camera, particles }) {
    larva.heave();
    camera.shake(0.09);
    particles.spray("goo", 4, e.x, e.y - 0.6, 0, 1, { spread: 3.1, speed: [3, 9], life: 0.5, size: 0.1, colour: WET, gravity: -26, drag: 1 });
    particles.spray("silk", 1, e.x, e.y - 0.6, 0, 1, { spread: 3.1, speed: [2, 6], life: 0.8, size: 0.12, colour: BONE, gravity: -10 });
  },
  tore(e, { larva, camera, lighting, particles }) {
    larva.jolt(0, 5);
    camera.shake(e.by === "spikes" ? 0.4 : 0.25);
    lighting.flash(e.x, e.y, 4, 0.4, PALE);
    particles.spray("goo", 12, e.x, e.y - 0.6, 0, 1, { spread: 3.1, speed: [5, 17], life: 0.7, size: 0.15, colour: WET, gravity: -28, drag: 1 });
    particles.spray("silk", 6, e.x, e.y - 0.6, 0, 1, { spread: 3.1, speed: [3, 10], life: 1, size: 0.13, colour: BONE, gravity: -8 });
  },
  mend(_e, { particles, lighting }, sim) {
    // It rises through it, from the tail to the head.
    for (let i = 0; i < 8; i++) {
      const o = i % 2 ? 1 : -1;
      particles.add("mote", sim.larva.x + o * 0.4, sim.larva.y - 1.4 + i * 0.16, o * 0.8, 1.6 + i * 0.25, { life: 0.7 + i * 0.07, size: 0.3, colour: GOLD, gravity: 1.5, drag: 1.4 });
    }
    lighting.flash(sim.larva.x, sim.larva.y, 4, 0.5, GOLD);
  },
  soar(e, { trail, streaks, particles, lighting, camera }) {
    trail.clear();
    const k = Math.min(1.3, e.power);
    streaks.start(0.5 + 0.5 * k);
    particles.spray("dust", 4, e.x, e.y - 0.8, -e.side * 0.1, -1, { spread: 0.3, speed: [4, 15], life: 0.65, size: 0.9, colour: CHALK, gravity: 0, drag: 3.5 });
    particles.spray("silk", 2 + Math.round(k * 4), e.x, e.y - 0.8, e.side * 0.2, -1, { spread: 0.6, speed: [3, 12], life: 0.9, size: 0.11, colour: BONE, gravity: -6 });
    particles.spray("shard", 4, e.x + e.side * 0.4, e.y, -e.side, -0.6, { spread: 0.8, speed: [3, 9], life: 0.9, size: 0.08, colour: GRIT, gravity: -26, drag: 0.4 });
    if (k >= LINE.TAUT) {
      lighting.flash(e.x, e.y - 0.8, 4.5, 0.45 * k, mix3(PALE, GOLD, 0.55));
      particles.spray("spark", Math.round(8 * k), e.x, e.y, 0, -1, { spread: 0.7, speed: [6, 22], life: 0.4, size: 0.05, colour: mix3(PALE, GOLD, 0.6), gravity: 0, drag: 2 });
    }
    camera.nudge(0, 0.3 * k);
    if (k < LINE.FULL) return;
    // The whole wall feels that one go.
    camera.shake(0.18 + 0.5 * (k - LINE.FULL));
    camera.kick(e.x, e.y - 1, 0.35 * k);
    for (const o of [-1, 1]) particles.spray("dust", 5, e.x, e.y - 1.2, o, -0.25, { spread: 0.35, speed: [6, 18], life: 0.6, size: 1, colour: CHALK, gravity: 0, drag: 4 });
  },
  sink(e, { larva, lighting, camera, particles }) {
    larva.jolt(0, 5);
    lighting.flash(e.x, e.y, 5, 0.6, mix3(GOLD, RED, 0.3));
    camera.shake(0.3);
    particles.spray("shard", 6, e.x, e.y, 0, -1, { spread: 1.6, speed: [3, 11], life: 0.9, size: 0.12, colour: INK, gravity: -30, drag: 0.5 });
    particles.spray("spark", 8, e.x, e.y, 0, -1, { spread: 1.8, speed: [5, 15], life: 0.35, size: 0.05, colour: PALE, gravity: -12, drag: 2 });
  },
  chew(e, { larva, camera, particles }) {
    larva.jolt((e.n % 2 ? 1 : -1) * 4, 3);
    camera.kick(e.x, e.y, 0.14 + 0.05 * Math.min(4, e.n));
    camera.shake(0.14 + 0.04 * Math.min(4, e.n));
    particles.spray("shard", 4, e.x, e.y, 0, -1, { spread: 1.9, speed: [3, 12], life: 0.9, size: 0.13, colour: INK, gravity: -32, drag: 0.5 });
    particles.spray("silk", 2, e.x, e.y, 0, -1, { spread: 1.9, speed: [2, 8], life: 1, size: 0.12, colour: BONE, gravity: -10 });
    particles.spray("spark", 5, e.x, e.y, 0, -1, { spread: 2.2, speed: [5, 14], life: 0.3, size: 0.045, colour: mix3(PALE, GOLD, 0.5), gravity: -10, drag: 2 });
  },
  zip(e, { trail, lighting, particles }) {
    trail.clear();
    lighting.flash(e.x, e.y, 3.5, 0.3, PALE);
    particles.spray("silk", 4, e.x, e.y, -e.side, 0, { spread: 0.6, speed: [4, 14], life: 0.7, size: 0.12, colour: BONE, gravity: -6 });
    particles.spray("spark", 5, e.side * 9.8, e.y, -e.side, 0.2, { spread: 1.1, speed: [3, 12], life: 0.4, size: 0.045, colour: PALE, gravity: -10, drag: 2 });
  },
  moult(_e, { lighting, particles }, sim) {
    // Not a bang: a breath let out. What was too small for it drifts off as light.
    lighting.flash(sim.larva.x, sim.larva.y, 7, 0.5, mix3(PALE, GOLD, 0.35));
    particles.spray("mote", 14, sim.larva.x, sim.larva.y - 0.7, 0, 1, { spread: 2.2, speed: [0.6, 3.6], life: 2.2, size: 0.24, colour: mix3(PALE, GOLD, 0.4), gravity: 1.2, drag: 1.4 });
  }
};
