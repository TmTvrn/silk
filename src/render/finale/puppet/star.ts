/** You, as a moth, near enough to count the hairs: the whole model, with every joint of it alive. */
import type * as THREE from "three";
import { clamp01, ease, lerp } from "../../../shared/math.ts";
import { HIND_LAG, strokeOf, wingAt } from "../../props/cocoons/puppet/moths.ts";
import type { Bones } from "../../props/puppet/joints.ts";
import { bonesOf, joint } from "../../props/puppet/joints.ts";
import type { Cast, Script } from "../../stage/cast.ts";
import type { First } from "../morning.ts";

const DETAIL = 0.06;
/** The model beside the drawing's, which has a wing three units long. */
const SIZE = 0.76;
/** With the sun behind it: the light comes through the wings and goes round the fur. */
const SUN = [0.74, 0.47, 0.25] as const;
const TAIL = [0, 1, 2, 3, 4, 5] as const;
const SIDES = [["L", 1], ["R", -1]] as const;

export class Star {
  readonly root: THREE.Group;
  private readonly bones: Bones;
  private readonly script: Script<"moth">;

  static async hire(cast: Cast): Promise<Star> {
    const { next, script } = await cast.hire("moth", { detail: DETAIL });
    return new Star(next(), script);
  }
  private constructor(root: THREE.Group, script: Script<"moth">) {
    this.root = root;
    this.script = script;
    this.bones = bonesOf(root);
    root.visible = false;
    for (const m of Object.values(root.userData.mats as Record<string, THREE.MeshStandardMaterial>)) {
      m.color.r *= SUN[0];
      m.color.g *= SUN[1];
      m.color.b *= SUN[2];
    }
  }

  pose({ beat, born, fly, size, spread, x, y }: First, t: number): void {
    const { bones, root, script } = this;
    const stroke = strokeOf(beat);
    const flown = ease(fly / 1.4);
    const k = size * SIZE * ease(born * 1.8);
    root.visible = k > 0.01;
    // Thrown up on the downstroke; and before it has let go, shivering itself dry.
    const shiver = Math.sin(t * 46) * 0.012 * spread * (1 - flown) * ease((t - 2.2) / 0.6);
    root.position.set(x + shiver, y - Math.sin(stroke) * 0.16 * size * spread, 1);
    root.scale.setScalar(Math.max(k, 1e-3));
    const across = Math.cos(fly * 0.55) * flown;
    root.rotation.set(-0.1 + (0.16 * Math.sin(fly * 0.9) - Math.sin(stroke) * 0.08) * flown, across * 0.38 + Math.sin(t * 1.1) * 0.1 * (1 - flown), across * -0.13, "ZYX");

    script.fold(root, 1 - spread);
    for (const [side, o] of SIDES) {
      for (const [pair, lag] of [["wing", 0], ["hind", HIND_LAG]] as const) {
        const { flex, lift, swing } = wingAt(stroke - lag, spread);
        const wing = joint(bones, pair + side);
        wing.rotation.set(0, o * swing, o * lift, "YXZ");
        // They come out a crumple, and fill.
        wing.scale.setScalar(lerp(0.62, 1, spread));
        joint(bones, `${pair}${side}Tip`).rotation.y = o * flex;
      }
      const quiver = Math.sin(t * 9 + o) * 0.05 * (0.4 + spread) + Math.sin(stroke) * 0.05 * flown;
      joint(bones, `feeler${side}`).rotation.set(0, 0, o * (lerp(-0.7, 0, ease(t - 1.2)) + quiver));
      joint(bones, `plume${side}`).rotation.z = o * (lerp(-0.6, 0, ease(t - 1.6)) + quiver * 1.6);
      for (let i = 0; i < 3; i++) {
        // Holding on, then feeling for something to hold, then tucked up.
        const feel = Math.sin(t * (3.1 + i * 0.7) + i * 2 + o) * (0.16 - 0.1 * flown);
        joint(bones, `leg${i}${side}`).rotation.set(0.35 * flown, 0, o * (feel + 0.25 * flown));
        joint(bones, `foot${i}${side}`).rotation.z = o * (feel * 1.3 - 0.4 * flown);
      }
    }
    // It hangs, and swings behind the stroke; and pumps, while there is something to pump.
    const pump = Math.sin(t * 5) * 0.045 * clamp01(1.4 - spread) * (1 - flown);
    for (const i of TAIL) joint(bones, `tail${i}`).rotation.set(Math.sin(beat - 1.1 - i * 0.35) * 0.045 * spread + pump + 0.04 * flown, 0, Math.sin(fly * 0.55 - 0.5 - i * 0.2) * 0.05 * flown);
    // The first thing it does is look at what it has got.
    const looks = ease((t - 2.4) / 0.4) * (1 - ease((t - 3.5) / 0.3));
    joint(bones, "head").rotation.set(0.12 * looks - 0.08 * flown, Math.sin((t - 2.4) * 2.8) * 0.55 * looks + across * 0.25, Math.sin(t * 1.3) * 0.05);
  }
}
