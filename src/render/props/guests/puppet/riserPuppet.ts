/** An early riser, in her nightgown. She is asleep, and going up all the same. You can have hold of her hem. */
import * as THREE from "three";
import { approach, clamp } from "../../../../shared/math.ts";
import type { Riser } from "../../../../sim/types.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import { GOLD, PALE } from "../../../palette.ts";
import { strokeOf, wingAt } from "../../cocoons/puppet/moths.ts";
import { bonesOf, joint } from "../../puppet/joints.ts";
import type { Senses } from "../../senses.ts";
import type { GuestMind } from "../mind.ts";
import type { GuestPuppet } from "./guestPuppets.ts";

/** World units to one of the model's, and how far the middle of her is above where you hold on. */
const SIZE = 0.66;
const HEM = 1.25;
const SIDES = [["L", 1], ["R", -1]] as const;
/** Where the wick is, from the joint of the candle. */
const WICK = new THREE.Vector3(0.03, 0.74, 0);
const at = new THREE.Vector3();
/** How far into a beat each of them is, and how wide it is: they change their pace, but not in the middle of a stroke. */
const flight = new WeakMap<GuestMind, { beat: number; sweep: number }>();

export class RiserPuppet implements GuestPuppet<"riser"> {
  readonly root: THREE.Group;
  private readonly b;
  private readonly sides;
  private readonly gown: readonly THREE.Object3D[];
  private readonly ends: readonly THREE.Object3D[];
  private flicker = 0;

  constructor(root: THREE.Group) {
    this.root = root;
    const bones = bonesOf(root);
    const get = (n: string): THREE.Object3D => joint(bones, n);
    this.b = { head: get("head"), candle: get("candle"), scarf: get("scarf") };
    this.sides = SIDES.map(([k, s]) => ({ s, wing: get(`wing${k}`), hind: get(`hind${k}`), arm: get(`arm${k}`), fore: get(`fore${k}`), feeler: get(`feeler${k}`), slipper: get(`slipper${k}`) }));
    this.gown = [0, 1, 2].map((i) => get(`gown${i}`));
    this.ends = [0, 1, 2, 3].map((i) => get(`end${i}`));
    root.scale.setScalar(SIZE);
    root.rotation.order = "ZYX";
  }

  pose(g: Riser, m: GuestMind, now: Senses): void {
    const { b, root } = this;
    const { clock: t } = m;
    const held = now.toYou(g.x, g.y) < 0.9 && g.shy <= 0;
    const goes = g.shy > 0 || g.outside > 0;
    // With somebody on her hem she has to work for it.
    const rate = held ? 15 : goes ? 12 : 6.5;
    const wings = flight.get(m) ?? { beat: t * rate, sweep: 0.55 };
    flight.set(m, wings);
    // On her own she only fans herself up: wings that shut behind her would take the moth out of her.
    wings.sweep = approach(wings.sweep, held ? 0.9 : goes ? 0.8 : 0.55, now.dt * 2);
    const { beat, sweep } = wings;
    wings.beat += rate * now.dt;
    const stroke = strokeOf(beat);
    const lift = -Math.sin(stroke) * (held ? 0.1 : 0.16);
    const drift = clamp(m.vx / 9, -1, 1);
    root.position.set(g.x + 0.12 * Math.sin(t * 0.9), g.y + HEM + lift, 0);
    root.rotation.set(-0.08 + 0.05 * Math.sin(stroke), 0.18 * Math.sin(t * 0.5) + 0.2 * drift, -0.16 * drift + 0.05 * Math.sin(t * 0.9 + 1));

    b.head.scale.setScalar(1.3);
    b.head.rotation.set(-0.22 + 0.05 * Math.sin(t * 0.7), 0.06 * Math.sin(t * 0.6), 0.1 * Math.sin(t * 0.8) - 0.1 * drift);
    for (const { arm, feeler, fore, hind, s, slipper, wing } of this.sides) {
      const fw = wingAt(stroke, 1);
      const hw = wingAt(strokeOf(beat - 0.5), 1);
      wing.rotation.set(0, -s * fw.swing * sweep, s * fw.lift);
      hind.rotation.set(0, -s * hw.swing * sweep * 0.8, s * hw.lift);
      feeler.rotation.z = s * (0.1 * Math.sin(t * 1.9 + s) - 0.05);
      // She walks, a little, as people do in their sleep. The free hand feels the way.
      arm.rotation.set(0.1 * Math.sin(t * 1.3 + s), 0, s > 0 ? 0.12 * Math.sin(t * 1.1) - 0.3 : 0.12 + 0.05 * Math.sin(t * 1.3));
      fore.rotation.set(0, 0, s > 0 ? 0.25 * Math.sin(t * 1.1 - 0.7) : 0);
      slipper.rotation.x = 0.35 * Math.sin(t * 2.2 + s * 1.5);
    }
    // The gown is always a little behind the rest of her, and each flounce behind the last.
    const drag = -clamp(m.vx * 0.05, -0.35, 0.35);
    this.gown.forEach((o, i) => {
      o.rotation.set(0.05 * Math.sin(t * 1.6 - i * 0.8), 0, drag * 0.5 + 0.045 * Math.sin(t * 1.4 - i * 0.9));
      const puff = 1 + 0.045 * Math.sin(stroke - 0.6 - i * 0.7);
      o.scale.set(puff, 1, puff);
    });
    this.ends.forEach((o, i) => {
      o.rotation.z = (i === 0 ? 0.5 + drag : 0) + (0.16 + 0.07 * i) * Math.sin(t * 3.1 - i * 0.95);
    });
    b.candle.rotation.z = -root.rotation.z;
    this.flicker = 0.85 + 0.1 * Math.sin(t * 23) + 0.08 * Math.sin(t * 37);
  }

  shine(s: ShapeBatch, scale: number): void {
    at.copy(WICK).applyMatrix4(this.b.candle.matrixWorld).multiplyScalar(1 / scale);
    const { x, y } = at;
    const k = this.flicker;
    s.glow(x, y + 0.1, 0.8, GOLD, 0.4 * k);
    s.line(x, y, x + 0.02 * Math.sin(k * 40), y + 0.3 * k, 0.075, 0.015, GOLD, 1, 0.8);
    s.line(x, y + 0.03, x, y + 0.17 * k, 0.04, 0.012, PALE, 1, 0.8);
  }
}
