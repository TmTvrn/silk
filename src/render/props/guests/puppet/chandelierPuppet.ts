/** The chandelier. The arms are where the game says, to the inch; the glass on them is not, and has to catch up. */
import * as THREE from "three";
import { BEADS, LUSTRES, REACHES } from "../../../../../assets/puppets/chandelier.js";
import { clamp, damp } from "../../../../shared/math.ts";
import { Spring } from "../../../../shared/spring.ts";
import type { Chandelier } from "../../../../sim/types.ts";
import { bonesOf, joint } from "../../puppet/joints.ts";
import type { Senses } from "../../senses.ts";
import { braced, intoBeat, liftOf } from "../draw/chandelier.ts";
import type { GuestMind } from "../mind.ts";
import type { GuestPuppet } from "./guestPuppets.ts";

const K = 100 / 117.65;

interface ArmOf {
  readonly bone: THREE.Object3D;
  readonly cup: THREE.Object3D;
  readonly lustres: readonly THREE.Object3D[];
  /** From this cup to the next one in, or to the stem. */
  readonly beads: readonly THREE.Object3D[];
  readonly side: -1 | 1;
  readonly reach: number;
  readonly pair: number;
  readonly swing: Spring;
}

export class ChandelierPuppet implements GuestPuppet<"chandelier"> {
  readonly root: THREE.Group;
  private readonly stem: THREE.Object3D;
  private readonly arms: readonly ArmOf[];
  private whose = -1;
  private lift = 0;
  private speed = 0;

  constructor(root: THREE.Group) {
    this.root = root;
    const bones = bonesOf(root);
    this.stem = joint(bones, "stem");
    this.arms = REACHES.flatMap((reach, pair) => ([-1, 1] as const).map((side) => {
      const s = side < 0 ? "L" : "R";
      return {
        bone: joint(bones, `arm${pair}${s}`), cup: joint(bones, `cup${pair}${s}`), side, reach, pair, swing: new Spring(),
        lustres: LUSTRES.map((_, j) => joint(bones, `lustre${pair}${s}${j}`)), beads: Array.from({ length: BEADS }, (_, j) => joint(bones, `bead${pair}${s}${j}`))
      };
    }));
  }

  pose(g: Chandelier, m: GuestMind, now: Senses): void {
    const { arms, root, stem } = this;
    const lift = liftOf(g);
    if (this.whose !== g.id) {
      this.whose = g.id;
      this.lift = lift;
      this.speed = 0;
    }
    if (now.dt > 0) this.speed += ((lift - this.lift) / now.dt - this.speed) * damp(30, now.dt);
    this.lift = lift;
    const t = m.clock;
    const beat = intoBeat(g, m);
    // It dips to each beat, and is lifted off its chain when the arms go up.
    const dip = -0.16 * Math.exp(-beat * 7) * Math.cos(beat * 14) * (g.beat === 2 ? -1.6 : 1);
    const nerves = braced(g, m) * now.sway;
    root.position.set(0, g.y + dip * now.sway, 0);
    stem.rotation.z = 0.006 * Math.sin(t * 0.8) * now.sway + clamp(m.rock.at * 0.02, -0.05, 0.05);

    for (const arm of arms) {
      const { beads, bone, cup, lustres, pair, reach, side, swing } = arm;
      const shiver = nerves * 0.012 * Math.sin(t * 46 + pair * 2 + side) - (g.beat === 1 ? nerves * 0.02 : 0);
      const a = lift + shiver + 0.004 * Math.sin(t * 1.3 + pair) * now.sway;
      bone.rotation.z = side * a;
      cup.rotation.z = -side * a - side * clamp(this.speed * 0.02, -0.25, 0.25);
      // Thrown up, the glass is left behind; brought up short, it goes on.
      swing.speed += (clamp(this.speed, -14, 14) * 1.5 - Math.sin(t * 1.7 + pair) * 0.3 + m.rock.at * 0.6) * now.dt * now.sway * 6;
      swing.to(0, now.dt, 6.5 - pair * 0.6, 0.1);
      const hang = clamp(swing.at, -1.3, 1.3);
      lustres.forEach((lustre, j) => {
        lustre.rotation.z = -side * a + side * hang * (0.6 + 0.15 * j) + 0.03 * Math.sin(t * 3 + j * 1.7 + pair) * now.sway;
        lustre.rotation.y = t * 0.6 + j;
      });
      // A string of beads hangs from cup to cup, and the nearer they come the deeper it goes.
      const inner = REACHES[pair + 1] ?? 0.45;
      const [x0, y0] = [reach * Math.cos(a), reach * Math.sin(a)];
      const [x1, y1] = [inner * Math.cos(a), inner * Math.sin(a) + (pair === 2 ? 0.5 : 0)];
      const apart = Math.hypot(x1 - x0, y1 - y0);
      const sag = Math.sqrt(Math.max(0.08, (reach - inner) ** 2 * 1.08 - apart * apart)) * 0.55 + 0.1;
      beads.forEach((bead, j) => {
        const k = (j + 1) / (BEADS + 1);
        const deep = 4 * k * (1 - k);
        bead.position.set(side * (x0 + (x1 - x0) * k + hang * deep * 0.5) * K, (y0 + (y1 - y0) * k - deep * sag - Math.abs(hang) * deep * 0.15) * K, 0.5);
        bead.rotation.set(0, t + j, hang * side);
      });
    }
  }
}
