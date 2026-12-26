/** The kettle on its chain. Cold it only sways; then the needle goes round into the red, the lid cannot keep still, and it blows. */
import type * as THREE from "three";
import { clamp01, lerp } from "../../../../shared/math.ts";
import { GUESTS } from "../../../../sim/tuning.ts";
import type { Kettle } from "../../../../sim/types.ts";
import { bonesOf, joint } from "../../puppet/joints.ts";
import type { GuestMind } from "../mind.ts";
import type { GuestPuppet } from "./guestPuppets.ts";
import { kick, stand } from "./posing.ts";

const { BLOW, WHISTLE } = GUESTS.KETTLE;
/** The needle from its peg into the red. */
const PEG = 3.5;
const RED_LINE = -0.35;

export class KettlePuppet implements GuestPuppet<"kettle"> {
  readonly root: THREE.Group;
  private readonly b;
  private readonly lidAt: number;

  constructor(root: THREE.Group) {
    this.root = root;
    const bones = bonesOf(root);
    const get = (n: string): THREE.Object3D => joint(bones, n);
    this.b = { pot: get("pot"), cold: get("cold"), hot: get("hot"), spout: get("spout"), whistle: get("whistle"), lid: get("lid"), bail: get("bail"), chain: get("chain"), needle: get("needle") };
    this.lidAt = this.b.lid.position.y;
  }

  pose(g: Kettle, m: GuestMind): void {
    const { b } = this;
    const { clock: t } = m;
    const boils = g.mood === "whistles" ? clamp01(g.clock / WHISTLE) : g.mood === "blows" ? 1 : 0;
    const blows = g.mood === "blows" && m.left === 0;
    // It draws itself in just before, and then there is no holding it.
    const breath = g.mood === "whistles" ? clamp01((boils - 0.75) * 4) : 0;
    const burst = blows ? kick(g.clock - WHISTLE, 5) : 0;
    const shake = boils * (blows ? 0.07 : 0.02 + 0.045 * boils);
    const sway = Math.sin(t * 1.1) * 0.035 + m.rock.at * 0.05;

    // When it has nothing left in it the hook lets go.
    const falls = m.left * m.left * 26;
    stand(this.root, g.x + Math.sin(t * 97) * shake, g.y - falls + Math.cos(t * 83) * shake + 0.25 * burst, 0, 0, m.left * 1.4);
    b.pot.rotation.z = sway * 1.4 + Math.sin(t * 61) * shake * 0.4 + 0.16 * burst;
    b.pot.scale.set(1 + 0.05 * boils - 0.1 * breath + 0.18 * burst, 1 - 0.04 * boils + 0.09 * breath - 0.12 * burst, 1);
    b.bail.rotation.z = sway;
    b.chain.rotation.z = sway * 0.3;
    b.chain.visible = m.left === 0;
    // Red hot in beats that come quicker and quicker.
    b.hot.visible = boils > 0 && (blows || Math.sin(boils * boils * 34) > 0.1 - boils * 0.9);
    b.cold.visible = !b.hot.visible;

    const rattle = Math.max(0, Math.sin(t * (30 + 22 * boils)));
    b.lid.position.y = this.lidAt + (0.05 + 0.26 * boils) * rattle * boils + (blows ? 0.9 * Math.min(1, (g.clock - WHISTLE) * 9) * clamp01((WHISTLE + BLOW - g.clock) * 4) : 0) - 0.05 * breath;
    b.lid.rotation.z = Math.sin(t * 37) * 0.26 * boils;
    b.whistle.rotation.z = -1.5 * clamp01(boils * 5) - 0.12 * Math.sin(t * 70) * boils;
    b.spout.scale.setScalar(1 + 0.05 * Math.sin(t * 60) * boils);
    b.needle.rotation.z = lerp(PEG + 0.05 * Math.sin(t * 1.3), RED_LINE, 1 - (1 - boils) ** 3) + 0.14 * Math.sin(t * 71) * boils;
  }
}
