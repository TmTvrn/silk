/** The Bellhop as a counter bell with legs. He waits on a bell-pull, runs on air, and rings with his whole body. */
import * as THREE from "three";
import { clamp01, lerp } from "../../../../shared/math.ts";
import type { Bellhop } from "../../../../sim/types.ts";
import { GUESTS } from "../../../../sim/tuning.ts";
import { bonesOf, joint } from "../../puppet/joints.ts";
import type { Senses } from "../../senses.ts";
import type { GuestMind } from "../mind.ts";
import type { GuestPuppet } from "./guestPuppets.ts";
import { blink, kick, lookAtYou, SHUT_LID, stand } from "./posing.ts";

/** Where his middle is above his soles. */
const MIDDLE = 1.15;
const SIDES = [["L", -1], ["R", 1]] as const;
/** Where each one's bell-pull is from the middle of him. */
const held = new WeakMap<GuestMind, THREE.Vector3>();
const at = new THREE.Vector3();
const turn = new THREE.Quaternion();

export class BellhopPuppet implements GuestPuppet<"bellhop"> {
  readonly root: THREE.Group;
  private readonly b: Record<"jacket" | "bell" | "dome" | "hot" | "face" | "mouth" | "smile" | "cap" | "hammer" | "pull", THREE.Object3D>;
  private readonly sides;

  constructor(root: THREE.Group) {
    this.root = root;
    const bones = bonesOf(root);
    const get = (n: string): THREE.Object3D => joint(bones, n);
    this.b = {
      jacket: get("jacket"), bell: get("bell"), dome: get("dome"), hot: get("hot"), face: get("face"), mouth: get("mouth"), smile: get("smile"),
      cap: get("cap"), hammer: get("hammer"), pull: get("pull")
    };
    this.sides = SIDES.map(([k, s]) => ({
      s, eye: get(`eye${k}`), lid: get(`lid${k}`), brow: get(`brow${k}`), arm: get(`arm${k}`), fore: get(`fore${k}`), hand: get(`hand${k}`),
      leg: get(`leg${k}`), shin: get(`shin${k}`), foot: get(`foot${k}`)
    }));
  }

  pose(g: Bellhop, m: GuestMind, now: Senses): void {
    const { b } = this;
    const { clock: t, since } = m;
    const comes = g.mood === "comes";
    const rings = g.mood === "rings" || g.mood === "left";
    const thrown = g.mood === "thrown";
    const waits = g.mood === "waits";
    const fuse = rings ? clamp01(g.clock / GUESTS.BELLHOP.FUSE) : 0;
    const ding = rings ? kick(since.warns, 6) : 0;
    const bang = m.left > 0;

    // Each ding throws the whole of him up, long and thin, and he lands short and fat. At the last he swells.
    const hop = rings ? Math.sin(clamp01(since.warns / 0.3) * Math.PI) : 0;
    const swell = 1 + 0.2 * clamp01((fuse - 0.86) / 0.14);
    const squash = rings ? 0.16 * hop - 0.13 * kick(Math.abs(since.warns - 0.34), 14) : comes ? 0.05 * Math.sin(m.gait * 2.4) : 0;
    const going = Math.atan2(m.vy, m.vx);
    const lean = comes ? (m.vx > 0 ? going * 0.55 - 0.35 : -(Math.PI - Math.abs(going)) * Math.sign(going || 1) * 0.55 + 0.35) : 0;
    const angle = bang ? 0 : thrown ? -g.clock * 15 : comes ? lean : waits ? Math.sin(t * 1.3) * 0.07 + m.rock.at * 0.05 : Math.sin(t * 55) * 0.07 * fuse;
    const yaw = comes ? Math.sign(m.vx || 1) * 0.75 : waits ? Math.sin(t * 0.5) * 0.25 : thrown ? 0.2 : (now.youX > g.x ? 1 : -1) * 0.3;
    stand(this.root, g.x, g.y + hop * 0.42, 0, MIDDLE, angle, yaw, 0, swell * (1 - squash), swell * (1 + squash));

    // The hammer draws back all the while and is on him at the ding.
    const beat = rings ? clamp01(since.warns / (GUESTS.BELLHOP.FUSE / 3)) : 0;
    b.hammer.rotation.z = rings ? lerp(0.12, -1.05, beat < 0.12 ? beat * 2 : beat ** 0.6) + 0.18 * Math.sin(since.warns * 60) * ding : -0.75 + (comes ? 0.4 * Math.sin(m.gait * 5) : 0);
    b.bell.rotation.set(comes ? 0.12 : 0, 0, Math.sin(since.warns * 48) * 0.13 * ding + (waits ? Math.sin(t * 1.3 + 0.8) * 0.06 : 0));
    // Redder and redder, and red hot at each ding.
    b.hot.visible = !bang && rings && (since.warns < 0.08 + 0.36 * fuse || fuse > 0.86);
    b.dome.visible = !bang && !b.hot.visible;
    b.cap.rotation.z = (comes ? -0.25 : 0) * Math.sign(m.vx || 1) + Math.sin(since.warns * 30) * 0.2 * ding + (thrown ? 0.3 * Math.sin(t * 30) : 0);
    b.cap.position.y = 0.807 + 0.25 * hop + (thrown ? 0.12 : 0);

    // His face: pleased, more pleased, and then a little less sure.
    const joy = thrown ? 1 : comes ? 0.85 : rings ? 0.45 + 0.4 * hop : 0.25 * m.alert;
    b.mouth.visible = joy > 0.2;
    b.smile.visible = !b.mouth.visible;
    b.mouth.scale.set(rings && fuse > 0.66 ? 0.8 : 1, 0.35 + joy * 0.95, 1);
    const wide = rings ? 1 + 0.22 * fuse : comes ? 1.08 : 1;
    for (const { brow, eye, lid, s } of this.sides) {
      if (thrown) eye.rotation.set(Math.sin(t * 20 + s) * 0.3, Math.cos(t * 20 + s) * 0.3, 0);
      else if (waits && m.alert < 0.2) eye.rotation.set(0.1, Math.sin(t * 0.9) * 0.45, 0);
      else lookAtYou(eye, now, g.x, g.y);
      eye.scale.setScalar(wide);
      lid.scale.setScalar(wide);
      lid.rotation.x = thrown ? -1.25 : Math.max(waits ? 0.95 - 0.5 * m.alert : 0.2, blink(t) * SHUT_LID);
      brow.position.y = 0.357 + (comes || thrown ? 0.07 : 0.03 * Math.sin(t)) + 0.08 * hop + 0.06 * fuse;
      brow.rotation.z = s * (rings ? -0.45 * fuse : 0.06);
    }
    this.limbs(g, m, fuse, hop);
    this.pull(g, m, now);

    // What is left of him afterwards is a cap.
    for (const o of [b.face, b.hammer, b.jacket]) o.visible = !bang;
    b.cap.scale.setScalar(1);
    if (!bang) return;
    b.cap.position.y += Math.sin(Math.min(1, m.left * 2) * Math.PI * 0.6) * 1.6 - m.left * 0.8;
    b.cap.rotation.z = m.left * 5;
    b.cap.scale.setScalar(1 - clamp01((m.left - 0.9) * 3));
  }

  private limbs(g: Bellhop, m: GuestMind, fuse: number, hop: number): void {
    const { clock: t } = m;
    const stride = m.gait * 2.4;
    for (const { arm, foot, fore, hand, leg, s, shin } of this.sides) {
      const p = stride + (s > 0 ? Math.PI : 0);
      const wave = Math.sin(t * 23 + s * 1.3);
      arm.visible = leg.visible = m.left === 0;
      hand.rotation.set(0, 0, 0);
      // A raised arm goes out round the rim of the bell, and in front of it.
      const raised = g.mood === "waits" ? (s > 0 ? 1.1 : m.alert) : g.mood === "comes" ? 0 : g.mood === "thrown" ? 1 : hop;
      arm.position.set(s * (0.408 + 0.2 * raised), 0.28 + 0.05 * raised, (g.mood === "waits" && s > 0 ? 0.1 : 0.75) * raised);
      foot.rotation.set(0, 0, 0);
      switch (g.mood) {
        case "waits": {
          // One hand on the pull. The other checks that his cap is on, when there is somebody to be smart for.
          const smart = s < 0 ? m.alert : 0;
          arm.rotation.set(0, 0, s > 0 ? 1.13 : lerp(0.7, -1.4, smart));
          fore.rotation.set(0, 0, s > 0 ? -0.28 : 0.2 + 0.1 * Math.sin(t * 9) * smart);
          leg.rotation.set(0.12 * Math.sin(t * 1.3 + s), 0, s * 0.1);
          shin.rotation.set(0.25 + 0.2 * Math.sin(t * 1.9 + s * 2), 0, 0);
          break;
        }
        case "comes":
          arm.rotation.set(Math.sin(p) * 1.1, s * -0.5, -s * 0.5);
          fore.rotation.set(-0.6, 0, s * 1.1);
          leg.rotation.set(-Math.sin(p) * 1.25 - 0.2, 0, 0);
          shin.rotation.set(0.75 + 0.75 * Math.cos(p), 0, 0);
          foot.rotation.x = 0.4 * Math.sin(p);
          break;
        case "thrown":
          arm.rotation.set(0.5 * wave, 0, s * (0.7 + 0.8 * wave));
          fore.rotation.set(0, 0, s * (0.4 + 0.7 * Math.sin(t * 31 + s)));
          leg.rotation.set(-1.0 * wave, 0, s * 0.55);
          shin.rotation.set(0.7 + 0.7 * Math.cos(t * 27 + s), 0, 0);
          break;
        default:
          // Everything he has goes up with the ding.
          arm.rotation.set(0, 0, s * (lerp(-0.5, 1, hop) + 0.1 * Math.sin(t * 40) * fuse));
          fore.rotation.set(0, 0, s * lerp(0.2, 0, hop));
          hand.rotation.z = s * 0.4 * Math.sin(t * 24) * hop;
          leg.rotation.set(-0.35 * hop, 0, s * 0.45 * hop);
          shin.rotation.set(0.9 * hop, 0, 0);
      }
    }
  }

  /** It hangs from the ceiling and not from him: when he lets go it stays where it was, and springs up. */
  private pull(g: Bellhop, m: GuestMind, now: Senses): void {
    const { b: { pull }, root } = this;
    const waits = g.mood === "waits";
    pull.visible = m.left === 0 && (waits || (g.mood === "comes" && m.since.stirs < 0.6));
    if (!pull.visible) return;
    const from = held.get(m) ?? new THREE.Vector3();
    held.set(m, from);
    if (waits) {
      // Where his glove is, from the middle of him.
      this.sides[1]?.hand.getWorldPosition(from);
      root.parent?.worldToLocal(from);
      from.sub(at.set(g.x, g.y - 0.15, 0));
    } else {
      from.x -= m.vx * now.dt;
      from.y -= m.vy * now.dt;
    }
    pull.position.copy(from).add(at.set(g.x, g.y + (waits ? 0 : 40 * m.since.stirs ** 2), 0)).sub(root.position);
    pull.position.applyQuaternion(turn.copy(root.quaternion).invert()).divide(root.scale);
    pull.quaternion.copy(turn);
  }
}
