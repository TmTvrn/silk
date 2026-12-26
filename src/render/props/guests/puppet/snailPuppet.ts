/** The Snail, on the wall with his luggage. He does everything slowly, except be surprised. */
import * as THREE from "three";
import { clamp01 } from "../../../../shared/math.ts";
import type { Snail } from "../../../../sim/types.ts";
import { bonesOf, joint } from "../../puppet/joints.ts";
import type { Senses } from "../../senses.ts";
import type { GuestMind } from "../mind.ts";
import type { GuestPuppet } from "./guestPuppets.ts";
import { blink, kick, LIFE, lookAtYou, SHUT_LID } from "./posing.ts";

const SIDES = [["L", -1], ["R", 1]] as const;
/** Seconds that a slide goes on in him after it is over. */
const RATTLED = 0.35;
/** Where his monocle is tied, and where it ends up when it falls out, in the model's own units. */
const BOW = new THREE.Vector3(0.6, 1.36, 0.7);
const DROPPED = new THREE.Vector3(0.2, 0.62, 0.95);
const UP = new THREE.Vector3(0, 1, 0);
const at = new THREE.Vector3();
const way = new THREE.Vector3();

/** How put out he is, 0 to 1: all at once while he slides, and then he collects himself. */
export const shockOf = (g: Snail, m: GuestMind): number => (g.push > 0 && m.since.acts < 5 ? 1 : kick(Math.max(0, m.since.acts - RATTLED), 2.4));

export class SnailPuppet implements GuestPuppet<"snail"> {
  readonly root: THREE.Group;
  private readonly b;
  private readonly sides;
  private readonly rest = new Map<THREE.Object3D, THREE.Vector3>();

  constructor(root: THREE.Group) {
    this.root = root;
    const bones = bonesOf(root);
    const get = (n: string): THREE.Object3D => joint(bones, n);
    this.b = {
      foot: get("foot"), shell: get("shell"), neck: get("neck"), head: get("head"), hatbox: get("hatbox"), hatbox2: get("hatbox2"), case: get("case"), valise: get("valise"), handle: get("handle"),
      monocle: get("monocle"), ribbon: get("ribbon")
    };
    this.sides = SIDES.map(([k, s]) => ({ s, stalk: get(`stalk${k}`), eye: get(`eye${k}`), lid: get(`lid${k}`), brow: get(`brow${k}`), tache: get(`tache${k}`) }));
    for (const o of [this.b.hatbox, ...this.sides.map((e) => e.brow)]) this.rest.set(o, o.position.clone());
  }

  pose(g: Snail, m: GuestMind, now: Senses): void {
    const { b, root } = this;
    const { clock: t } = m;
    const slides = g.push > 0 && m.since.acts < 5;
    const shock = shockOf(g, m);
    // It goes on in him after the slide is over: a wobble that starts big.
    const since = m.since.acts;
    const wobble = slides ? 0 : Math.sin(since * 17) * kick(Math.max(0, since - RATTLED), 3.2) * (since < 5 ? 1 : 0);
    const creep = Math.sin(t * 0.9);
    const huff = Math.max(0, 1 - Math.abs(m.since.bumped - 0.25) * 3);

    root.position.set(g.x + (slides ? Math.sin(t * 90) * 0.05 : 0), g.y, 0);
    root.scale.set(g.side * LIFE, LIFE * (1 + 0.05 * (slides ? 1 : 0) + 0.02 * wobble), LIFE);
    b.foot.scale.set(1, 1 + 0.018 * creep + (slides ? 0.06 : 0), 1);
    // His luggage is the last to hear of anything.
    b.shell.rotation.z = 0.012 * creep + (slides ? 0.13 : 0) - 0.1 * wobble + m.rock.at * 0.05;
    b.case.rotation.z = (slides ? 0.1 : 0) - 0.09 * Math.sin(since * 21) * kick(since, 1.8);
    b.hatbox.position.copy(this.rest.get(b.hatbox) as THREE.Vector3);
    b.hatbox.position.y += slides ? -0.04 : 0.22 * Math.abs(Math.sin(since * 9)) * kick(since, 2.6) * (since < 5 ? 1 : 0);
    b.hatbox.rotation.z = 0.14 * Math.sin(since * 11) * kick(since, 2);
    b.hatbox2.rotation.z = 0.2 * Math.sin(since * 13 + 1) * kick(since, 1.8);
    b.valise.rotation.z = (slides ? 0.14 : 0) - 0.13 * Math.sin(since * 19 - 0.6) * kick(since, 1.6);
    b.handle.rotation.z = 0.05 * Math.sin(t * 1.7) + 0.4 * wobble;

    b.neck.rotation.z = 0.03 * Math.sin(t * 0.7) - 0.1 * shock + 0.1 * wobble;
    b.neck.scale.setScalar(1 + 0.015 * Math.sin(t * 1.8));
    b.head.scale.setScalar(1.1);
    b.head.rotation.z = 0.05 * Math.sin(t * 0.55 + 1) + (slides ? 0.12 : 0) - 0.1 * wobble + 0.12 * huff;
    b.head.rotation.y = -0.12 + 0.2 * Math.sin(t * 0.4) * (1 - m.alert) * (1 - shock);
    for (const { brow, eye, lid, s, stalk, tache } of this.sides) {
      // Sliding up, everything soft on him streams down behind.
      stalk.rotation.z = s * (-0.06 * Math.sin(t * 0.8 + s) - (slides ? 0.75 : 0)) - 0.35 * wobble * s;
      stalk.scale.set(1, 1 + 0.28 * shock * (slides ? 0.4 : 1) + 0.12 * huff, 1);
      eye.scale.setScalar(1 + 0.3 * shock);
      lid.scale.copy(eye.scale);
      lookAtYou(eye, now, g.x, g.y + 3);
      if (g.side < 0) eye.rotation.y *= -1;
      eye.rotation.y += shock * 0.5 * Math.sin(t * 40) * (slides ? 1 : 0);
      // Half shut is how he sees the world. One eyebrow is enough for most of it.
      lid.rotation.x = Math.max((1.42 - 0.3 * m.alert + (s > 0 ? 0.25 : -0.15)) * (1 - shock), blink(t + s * 0.03, 5.3) * SHUT_LID * (1 - shock), 1.9 * huff);
      brow.position.copy(this.rest.get(brow) as THREE.Vector3);
      brow.position.y += 0.2 * shock + (s < 0 ? 0.07 * m.alert : 0) - 0.12 * huff;
      brow.rotation.z = -s * 0.35 * huff + s * 0.15 * shock;
      tache.rotation.z = s * (0.05 * Math.sin(t * 1.8) - (slides ? 0.7 : 0) + 0.35 * huff) + 0.4 * wobble * s;
    }
    this.monocle(shock, since);
  }

  /** It drops out of his eye when he is surprised, and goes back when he has remembered who he is. */
  private monocle(shock: number, since: number): void {
    const { b: { monocle, ribbon }, root, sides } = this;
    const [left] = sides;
    if (!left) return;
    const out = clamp01(shock * 3);
    root.updateWorldMatrix(false, true);
    root.worldToLocal(left.eye.getWorldPosition(at));
    at.z += 0.24;
    way.copy(DROPPED);
    way.x += 0.3 * Math.sin(since * 7) * shock;
    monocle.position.copy(at).lerp(way, out);
    monocle.rotation.set(0, out * since * 6, 0);
    way.copy(monocle.position).addScaledVector(UP, 0.3 * (out > 0.5 ? 1 : -1)).sub(BOW);
    ribbon.position.copy(BOW);
    // It was made one unit of the shaft long.
    ribbon.scale.set(1, way.length() * LIFE, 1);
    ribbon.quaternion.setFromUnitVectors(UP, way.normalize());
  }
}
