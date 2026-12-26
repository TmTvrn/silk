import { FINALE } from "../../../sim/tuning.ts";
import { mix3 } from "../../engine/colour.ts";
import { BONE, GOLD, INK, PALE, RED } from "../../palette.ts";
import { MORTAR } from "../dust.ts";
import type { Reactions } from "./reactions.ts";

/** What the building does: floors, doors, the lift, the things that hang and break in it, and the end. */
export const SHAFT_REACTIONS: Reactions = {
  cut(e, { particles }) {
    particles.spray("silk", 3, e.x, e.y + 0.6, 0, 1, { spread: 1, speed: [1, 6], life: 0.9, size: 0.11, colour: BONE, gravity: -8 });
    particles.spray("spark", 6, e.x, e.y, 0, 1, { spread: 3.1, speed: [4, 12], life: 0.35, size: 0.045, colour: PALE, gravity: 0, drag: 3 });
  },
  shed(e, { fallingThorns, particles }, sim) {
    fallingThorns.knock(e.x, e.y, e.side, sim.floor);
    particles.spray("dust", 6, e.x, e.y, -e.side, 0, { spread: 1, speed: [1, 6], life: 0.7, size: 1, colour: MORTAR, gravity: 0 });
    particles.spray("shard", 5, e.x, e.y, -e.side, 0.3, { spread: 1, speed: [3, 10], life: 0.9, size: 0.1, colour: INK, gravity: -30, drag: 0.5 });
  },
  floor(_e, { camera, particles, lighting }, sim) {
    // You did not come down to the Cellar by the lift. The laundry has had its say.
    if (sim.plan.last === "truce") return;
    camera.shake(0.45);
    // The doors have not been opened for a long time.
    for (const o of [-1, 1]) particles.spray("dust", 14, o * 4.6, 1.4, -o, -0.5, { spread: 1, speed: [0.6, 5], life: 2, size: 1.5, colour: [0.62, 0.6, 0.56], gravity: -3, drag: 1.4 });
    particles.spray("mote", 12, 0, -3, 0, 1, { spread: 1.6, speed: [0.4, 2.4], life: 2.2, size: 0.16, colour: lighting.mood.warm, gravity: 0.6, drag: 0.6 });
  },
  climb(_e, { camera, particles }, sim) {
    camera.shake(0.3);
    for (const o of [-1, 1]) particles.spray("dust", 9, o * 9.4, 11, -o, -1, { spread: 0.9, speed: [1, 6], life: 1.6, size: 1.4, colour: MORTAR, gravity: -6, drag: 1 });
    particles.spray("shard", 9, sim.weaver.x, 14, 0, -1, { spread: 1.2, speed: [1, 7], life: 1.7, size: 0.1, colour: INK, gravity: -24, drag: 0.4 });
  },
  duel(_e, { camera, lighting, particles }, sim) {
    // She is there already, and has her back to you, or has not. Nothing is coming down on anybody.
    if (sim.plan.last) return camera.shake(0.2);
    // First her weight on the cables, then the dust she knocks loose, then her.
    camera.shake(0.7);
    lighting.flash(0, 15, 16, 1.3, mix3(PALE, RED, 0.25));
    for (let i = 0; i < 7; i++) particles.spray("dust", 5, -9 + i * 3, 15, 0, -1, { spread: 0.5, speed: [6, 24], life: 1.5, size: 1.6, colour: [0.5, 0.48, 0.48], gravity: -8, drag: 1.1 });
    particles.spray("shard", 16, 0, 15, 0, -1, { spread: 1.2, speed: [4, 18], life: 1.8, size: 0.12, colour: [0.12, 0.11, 0.12], gravity: -26, drag: 0.3 });
  },
  freed(e, { freedMoths, lighting, camera, particles }, sim) {
    freedMoths.release(e.x, e.y, sim.larva.vx * 0.12, e.id);
    lighting.flash(e.x, e.y, 7, 1.3, GOLD);
    camera.shake(0.12);
    particles.spray("silk", 13, e.x, e.y, 0, 1, { spread: 3.1, speed: [2, 10], life: 1.4, size: 0.16, colour: BONE, gravity: -5 });
    particles.spray("mote", 14, e.x, e.y, 0, 1, { spread: 1.4, speed: [1, 6], life: 1.5, size: 0.3, colour: GOLD, gravity: 3 });
    // The threads she had round them, let go all at once.
    for (const o of [-1, 1]) particles.spray("silk", 4, e.x + o * 0.5, e.y + 0.3, o, 0.6, { spread: 0.7, speed: [7, 15], life: 0.8, size: 0.24, colour: PALE, gravity: -12, drag: 2 });
  },
  crush(e, { camera, particles }) {
    camera.shake(0.5);
    for (let i = -3; i <= 3; i++) {
      particles.spray("shard", 2, e.x + i * 1.2, e.y, 0, 1, { spread: 1.4, speed: [6, 18], life: 0.9, size: 0.16, colour: INK, gravity: -34 });
      particles.spray("spark", 2, e.x + i * 1.2, e.y, 0, 1, { spread: 1.2, speed: [8, 20], life: 0.5, size: 0.06, colour: RED, gravity: -30, drag: 2 });
    }
  },
  tear(e, { lighting, camera, particles }, sim) {
    lighting.flash(e.x, e.y, 6, 1.2, PALE);
    camera.kick(e.x, e.y, 0.35);
    camera.shake(0.4);
    for (let i = -4; i <= 4; i++) {
      particles.spray("silk", 3, e.x + i * 0.9, e.y, sim.larva.vx, sim.larva.vy, { spread: 1.5, speed: [4, 16], life: 1.3, size: 0.2, colour: BONE, gravity: -10 });
      particles.spray("spark", 2, e.x + i * 0.9, e.y, sim.larva.vx, sim.larva.vy, { spread: 1.2, speed: [6, 20], life: 0.5, size: 0.06, colour: RED, gravity: -16, drag: 2 });
    }
  },
  lift(e, { camera, particles, lighting }) {
    camera.shake(e.on ? 0.5 : 0.35);
    if (e.on) for (const o of [-1, 1]) particles.spray("dust", 12, o * 9, -15, -o * 0.3, 1, { spread: 0.6, speed: [4, 16], life: 2, size: 1.7, colour: lighting.mood.warm, gravity: 4, drag: 1 });
  },
  kept(_e, { lighting }) {
    lighting.flash(FINALE.PERCH.x, FINALE.PERCH.y, 12, 0.8, PALE);
  },
  slipping(_e, { lighting, camera, trail }, sim) {
    lighting.flash(sim.weaver.x, sim.weaver.y, 22, 2.4, PALE);
    camera.kick(sim.weaver.x, sim.weaver.y, 1);
    camera.shake(0.8);
    trail.clear();
  },
  hanging(_e, { camera, particles }) {
    camera.shake(0.7);
    particles.spray("dust", 12, 0, 10, 0, -1, { spread: 2.4, speed: [1, 6], life: 1.6, size: 1.3, colour: PALE, gravity: 0 });
  },
  letgo(_e, { thread, particles }) {
    thread.snap();
    particles.spray("silk", 5, FINALE.PERCH.x, FINALE.PERCH.y - 0.6, 0, -1, { spread: 0.9, speed: [1, 4], life: 1.4, size: 0.13, colour: BONE, gravity: -4 });
  }
};
