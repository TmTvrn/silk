import { LINE } from "../../../sim/tuning.ts";
import { mix3 } from "../../engine/colour.ts";
import { BONE, GOLD, INK, PALE, RED } from "../../palette.ts";
import { WET } from "../../props/creatures.ts";
import { CHALK, MIST } from "../dust.ts";
import type { Reactions } from "./reactions.ts";

/** What the shaft does about you: every grip, leap, bite and bruise, as light, matter and a knock to the camera. */
export const LARVA_REACTIONS: Reactions = {
  cling(e, { larva, particles }) {
    larva.bump(0.8);
    particles.spray("dust", 5, e.x, e.y, -e.side, 0.2, { spread: 1.2, speed: [0.5, 2.5], life: 0.7, size: 0.9, colour: MIST, gravity: 0 });
    particles.spray("shard", 3, e.x, e.y, -e.side, 0.4, { spread: 0.8, speed: [2, 6], life: 0.8, size: 0.07, colour: [0.12, 0.12, 0.14], gravity: -26, drag: 0.4 });
  },
  full(_e, { particles }, sim) {
    particles.spray("spark", 7, sim.larva.x, sim.larva.y, -sim.larva.side, 1, { spread: 1.4, speed: [3, 9], life: 0.35, size: 0.05, colour: GOLD, gravity: 0, drag: 3 });
  },
  slip(e, { larva, particles, camera }) {
    larva.bump(1);
    particles.spray("silk", 6, e.x, e.y, -Math.sign(e.x), 0.5, { spread: 1.2, speed: [2, 9], life: 0.9, size: 0.12, colour: BONE, gravity: -10 });
    camera.shake(0.2);
  },
  leap(e, { particles }) {
    particles.spray("dust", 5, e.x, e.y, -e.side, 0.4, { spread: 0.8, speed: [1, 4], life: 0.5, size: 0.9, colour: MIST, gravity: 0 });
  },
  fling(e, { trail, particles, lighting, camera }) {
    trail.clear();
    const k = e.power;
    particles.spray("silk", 3 + Math.round(k * 6), e.x, e.y, e.side, -0.3, { spread: 1.2, speed: [2, 8], life: 0.8, size: 0.1, colour: BONE, gravity: -9 });
    particles.spray("dust", 6, e.x, e.y, -e.side, -0.4, { spread: 1, speed: [1, 5], life: 0.6, size: 1.1, colour: CHALK, gravity: 0 });
    if (k >= LINE.TAUT) lighting.flash(e.x, e.y, 4, 0.7 * k, mix3(PALE, GOLD, 0.5));
    camera.shake(0.12 * k);
  },
  hit(e, { particles, camera, impact, lighting }) {
    if (e.damage === 0) {
      // On the shell, and no harm done.
      particles.spray("dust", 4, e.x, e.y, -e.dx, -e.dy, { spread: 1.2, speed: [1, 4], life: 0.4, size: 0.7, colour: [0.4, 0.4, 0.45], gravity: 0 });
      camera.shake(0.1);
      return;
    }
    const k = e.damage / 4;
    impact.strike(e.x, e.y, 0.5 + k * 0.7, Math.atan2(e.dy, e.dx));
    lighting.flash(e.x, e.y - 0.5, 7 + 5 * k, 1.1 + 1.6 * k, mix3(PALE, GOLD, 0.45));
    camera.kick(e.x, e.y, 0.35 + 0.65 * k);
    camera.shake(0.28 + 0.5 * k);
    particles.spray("spark", 12 + e.damage * 6, e.x, e.y, -e.dx, -e.dy, { spread: 1.25, speed: [8, 34], life: 0.5, size: 0.055, colour: mix3(PALE, GOLD, 0.6), gravity: -18, drag: 2.2 });
    particles.spray("shard", 5 + e.damage * 3, e.x, e.y, e.dx, e.dy, { spread: 1.3, speed: [5, 20], life: 1.2, size: 0.17, colour: INK, gravity: -34, drag: 0.5 });
    particles.spray("silk", 3 + e.damage * 2, e.x, e.y, -e.dx, e.dy, { spread: 1.6, speed: [3, 12], life: 1.1, size: 0.13, colour: BONE, gravity: -8 });
  },
  hurt(e, { larva, lighting, camera, streaks, particles }) {
    larva.hurt();
    larva.bump(1);
    lighting.drain();
    camera.shake(0.6);
    camera.kick(e.x, e.y, 0.3);
    lighting.flash(e.x, e.y, 5, 1.6, RED);
    if (e.by === "barrier" || e.by === "lift") {
      // Stopped dead: everything you were carrying goes on without you.
      streaks.stop();
      camera.shake(0.4);
      camera.kick(e.x, e.y, 0.6);
      particles.spray("shard", 14, e.x, e.y + 0.4, 0, -1, { spread: 1.8, speed: [4, 17], life: 1.2, size: 0.13, colour: [0.1, 0.09, 0.1], gravity: -34, drag: 0.4 });
      particles.spray("spark", 14, e.x, e.y + 0.4, 0, -1, { spread: 1.7, speed: [8, 26], life: 0.5, size: 0.055, colour: mix3(PALE, RED, 0.5), gravity: -20, drag: 2 });
      for (const o of [-1, 1]) particles.spray("dust", 6, e.x + o, e.y, o, -0.2, { spread: 0.6, speed: [3, 12], life: 0.9, size: 1.4, colour: [0.55, 0.52, 0.5], gravity: 0, drag: 2 });
    }
    particles.spray("silk", 9, e.x, e.y, 0, 1, { spread: 3.1, speed: [3, 13], life: 1.1, size: 0.13, colour: BONE, gravity: -9 });
    particles.spray("spark", 12, e.x, e.y, 0, 1, { spread: 3.1, speed: [5, 18], life: 0.4, size: 0.05, colour: RED, gravity: -10, drag: 2 });
  },
  dead(_e, { thread }) {
    thread.snap();
  },
  latch(e, { larva, particles, lighting }) {
    larva.bump(1);
    particles.spray("mote", 5, e.x, e.y, -e.side, 0, { spread: 1.4, speed: [1, 4], life: 0.6, size: 0.26, colour: GOLD, gravity: -2 });
    lighting.flash(e.x, e.y, 4, 0.5, GOLD);
  },
  burst(e, { lighting, camera, particles }, sim) {
    if (e.fed) {
      lighting.flash(e.x, e.y, 6, 1.7, GOLD);
      camera.kick(e.x, e.y, 0.3);
      particles.spray("spark", 18, e.x, e.y, 0, 1, { spread: 3.1, speed: [6, 22], life: 0.55, size: 0.06, colour: mix3(GOLD, PALE, 0.3), gravity: -14, drag: 2 });
      // What was inside it finds its way to you.
      for (let i = 0; i < 14; i++) {
        const u = i / 14;
        particles.add("mote", e.x + (sim.larva.x - e.x) * u, e.y + (sim.larva.y - e.y) * u, 0, 0, { life: 0.35 + u * 0.5, size: 0.34, colour: GOLD, gravity: 0, drag: 1 });
      }
    }
    particles.spray("goo", 9, e.x, e.y, 0, 1, { spread: 3.1, speed: [4, 14], life: 0.8, size: 0.14, colour: [0.9, 0.5, 0.2], gravity: -30, drag: 1 });
    particles.spray("shard", 9, e.x, e.y, 0, 1, { spread: 3.1, speed: [3, 13], life: 1, size: 0.13, colour: INK, gravity: -30, drag: 0.5 });
    particles.spray("silk", 5, e.x, e.y + 0.6, 0, 1, { spread: 2, speed: [2, 7], life: 1, size: 0.13, colour: BONE, gravity: -6 });
  },
  slimed(e, { larva, camera, lighting, particles }) {
    larva.bump(1);
    camera.shake(0.25);
    lighting.flash(e.x, e.y, 3.5, 0.6, PALE);
    particles.spray("goo", 12, e.x, e.y, -Math.sign(e.x), 0.4, { spread: 2, speed: [3, 12], life: 0.7, size: 0.14, colour: WET, gravity: -26, drag: 1 });
  },
  wriggle(e, { larva, camera, particles }) {
    larva.heave();
    camera.shake(0.09);
    particles.spray("goo", 4, e.x, e.y - 0.6, 0, 1, { spread: 3.1, speed: [3, 9], life: 0.5, size: 0.1, colour: WET, gravity: -26, drag: 1 });
    particles.spray("silk", 1, e.x, e.y - 0.6, 0, 1, { spread: 3.1, speed: [2, 6], life: 0.8, size: 0.12, colour: BONE, gravity: -10 });
  },
  tore(e, { larva, camera, lighting, particles }) {
    larva.bump(1);
    camera.shake(e.by === "spikes" ? 0.4 : 0.25);
    lighting.flash(e.x, e.y, 4, 0.9, PALE);
    particles.spray("goo", 16, e.x, e.y - 0.6, 0, 1, { spread: 3.1, speed: [5, 17], life: 0.7, size: 0.15, colour: WET, gravity: -28, drag: 1 });
    particles.spray("silk", 6, e.x, e.y - 0.6, 0, 1, { spread: 3.1, speed: [3, 10], life: 1, size: 0.13, colour: BONE, gravity: -8 });
  },
  mend(_e, { particles, lighting }, sim) {
    particles.spray("mote", 9, sim.larva.x, sim.larva.y - 0.6, 0, 1, { spread: 3.1, speed: [0.5, 3], life: 0.9, size: 0.34, colour: GOLD, gravity: 2 });
    lighting.flash(sim.larva.x, sim.larva.y, 4, 0.9, GOLD);
  },
  soar(e, { trail, streaks, particles, lighting, camera }) {
    trail.clear();
    const k = Math.min(1.3, e.power);
    streaks.start(0.5 + 0.5 * k);
    particles.spray("dust", 9, e.x, e.y, -e.side, -1.2, { spread: 0.9, speed: [2, 9], life: 0.8, size: 1.3, colour: CHALK, gravity: 0 });
    particles.spray("silk", 4 + Math.round(k * 6), e.x, e.y, e.side * 0.2, -1, { spread: 0.9, speed: [3, 12], life: 0.9, size: 0.11, colour: BONE, gravity: -6 });
    particles.spray("shard", 4, e.x + e.side * 0.4, e.y, -e.side, -0.6, { spread: 0.8, speed: [3, 9], life: 0.9, size: 0.08, colour: [0.13, 0.13, 0.14], gravity: -26, drag: 0.4 });
    if (k >= LINE.TAUT) {
      lighting.flash(e.x, e.y, 5, 0.9 * k, mix3(PALE, GOLD, 0.55));
      particles.spray("spark", Math.round(8 * k), e.x, e.y, 0, -1, { spread: 0.7, speed: [6, 22], life: 0.4, size: 0.05, colour: mix3(PALE, GOLD, 0.6), gravity: 0, drag: 2 });
    }
    camera.shake(0.16 * k);
  },
  sink(e, { larva, lighting, camera, particles }) {
    larva.bump(1);
    lighting.flash(e.x, e.y, 5, 1, mix3(GOLD, RED, 0.3));
    camera.shake(0.3);
    particles.spray("shard", 6, e.x, e.y, 0, -1, { spread: 1.6, speed: [3, 11], life: 0.9, size: 0.12, colour: INK, gravity: -30, drag: 0.5 });
    particles.spray("spark", 8, e.x, e.y, 0, -1, { spread: 1.8, speed: [5, 15], life: 0.35, size: 0.05, colour: PALE, gravity: -12, drag: 2 });
  },
  chew(e, { larva, camera, particles }) {
    larva.bump(0.7);
    camera.kick(e.x, e.y, 0.14 + 0.05 * Math.min(4, e.n));
    camera.shake(0.14 + 0.04 * Math.min(4, e.n));
    particles.spray("shard", 4, e.x, e.y, 0, -1, { spread: 1.9, speed: [3, 12], life: 0.9, size: 0.13, colour: INK, gravity: -32, drag: 0.5 });
    particles.spray("silk", 2, e.x, e.y, 0, -1, { spread: 1.9, speed: [2, 8], life: 1, size: 0.12, colour: BONE, gravity: -10 });
    particles.spray("spark", 5, e.x, e.y, 0, -1, { spread: 2.2, speed: [5, 14], life: 0.3, size: 0.045, colour: mix3(PALE, GOLD, 0.5), gravity: -10, drag: 2 });
  },
  zip(e, { trail, lighting, particles }) {
    trail.clear();
    lighting.flash(e.x, e.y, 4, 0.7, PALE);
    particles.spray("silk", 6, e.x, e.y, -e.side, 0, { spread: 0.6, speed: [4, 14], life: 0.7, size: 0.12, colour: BONE, gravity: -6 });
    particles.spray("spark", 7, e.side * 9.8, e.y, -e.side, 0.2, { spread: 1.1, speed: [3, 12], life: 0.4, size: 0.045, colour: PALE, gravity: -10, drag: 2 });
  },
  moult(_e, { lighting, particles }, sim) {
    lighting.flash(sim.larva.x, sim.larva.y, 9, 1.5, mix3(PALE, GOLD, 0.35));
    particles.spray("mote", 22, sim.larva.x, sim.larva.y - 0.6, 0, 1, { spread: 3.1, speed: [0.3, 3.4], life: 2.4, size: 0.26, colour: mix3(PALE, GOLD, 0.4), gravity: 1.2, drag: 0.8 });
  }
};
