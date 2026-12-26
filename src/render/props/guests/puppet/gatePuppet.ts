/** The lift gate. It folds the way a real one does: the straps are as long as they ever were, so as it narrows they stand up. */
import type * as THREE from "three";
import { CELLS, HANGS, SHUT, STRAP } from "../../../../../assets/puppets/gate.js";
import { ARENA } from "../../../../sim/tuning.ts";
import type { Gate } from "../../../../sim/types.ts";
import { clamp, clamp01, damp } from "../../../../shared/math.ts";
import { Spring } from "../../../../shared/spring.ts";
import { bonesOf, joint } from "../../puppet/joints.ts";
import type { Senses } from "../../senses.ts";
import { runningOf } from "../draw/gate.ts";
import type { GuestMind } from "../mind.ts";
import type { GuestPuppet } from "./guestPuppets.ts";

const W = ARENA.HALF_WIDTH;
const PIN = STRAP / 2;

export class GatePuppet implements GuestPuppet<"gate"> {
  readonly root: THREE.Group;
  private readonly posts: readonly THREE.Object3D[];
  /** By fold, row and which way it leans. */
  private readonly straps: readonly THREE.Object3D[];
  private readonly charms: readonly THREE.Object3D[];
  private readonly swing = new Spring();
  private readonly xs: number[] = new Array<number>(CELLS + 1).fill(0);
  private readonly rise: number[] = new Array<number>(CELLS + 1).fill(0);
  private whose = -1;
  private lead = 0;
  private speed = 0;

  constructor(root: THREE.Group) {
    this.root = root;
    const bones = bonesOf(root);
    this.posts = this.xs.map((_, i) => joint(bones, `post${i}`));
    this.straps = Array.from({ length: CELLS * 4 }, (_, i) => joint(bones, `strap${i >> 2}${(i >> 1) & 1}${i & 1}`));
    this.charms = HANGS.map((name) => joint(bones, `charm.${name}`));
    joint(bones, "pocketL").position.x = (-W * 100) / 117.65;
    joint(bones, "pocketR").position.x = (W * 100) / 117.65;
  }

  pose(g: Gate, m: GuestMind, now: Senses): void {
    const { root, rise, xs } = this;
    const k = 1 / root.scale.x;
    const { side } = g;
    // Told to go, it goes at once, and does not come back.
    const cover = (g.x1 - g.x0) * (m.left > 0 ? Math.max(0, 1 - m.left * 5) : 1);
    if (this.whose !== g.id) {
      this.whose = g.id;
      this.lead = cover;
      this.speed = 0;
      this.swing.set(0);
    }
    if (now.dt > 0) this.speed += ((cover - this.lead) / now.dt - this.speed) * damp(18, now.dt);
    this.lead = cover;
    root.position.set(0, g.y + m.rock.at * 0.12, 0);

    // It is folded from the end that moves: that end bunches first, and is the last to let go.
    const open = 1 - cover / (2 * W);
    const back = side * (W + CELLS * SHUT * open);
    const across = side * (W - cover) - back;
    const bunch = clamp(this.speed * -0.012, -0.22, 0.22) * 4 * open * (1 - open) + 0.12 * open * (1 - open);
    const running = runningOf(g, m);
    const shut = m.since.warns;
    const rattle = Math.exp(-shut * 5) * now.sway;
    for (let i = 0; i <= CELLS; i++) {
      const t = i / CELLS;
      xs[i] = running + back + across * (t + bunch * Math.sin(Math.PI * t));
    }
    // It hangs from one side, so what is furthest out hangs lowest until it is home.
    const droop = 0.2 * clamp01(cover / 8) * clamp01(open * 6);
    // Somebody's head, underneath.
    const knock = Math.exp(-m.since.bumped * 7) * Math.sin(m.since.bumped * 30) * 0.5;
    this.posts.forEach((post, i) => {
      const t = i / CELLS;
      const x = xs[i] as number;
      const near = Math.exp(-((x - now.youX) ** 2) / 5);
      const y = -droop * t * t + rattle * 0.12 * Math.sin(shut * 62 - i * 1.7) + knock * near;
      const wide = (Math.abs((xs[Math.min(CELLS, i + 1)] as number) - (xs[Math.max(0, i - 1)] as number)) / (i % CELLS ? 2 : 1));
      rise[i] = Math.sqrt(Math.max(0.05, STRAP * STRAP - Math.min(STRAP * 0.97, wide) ** 2));
      post.position.set(x * k, y * k, 0.02 * (i % 3));
      post.rotation.z = clamp(this.speed * -0.004, -0.09, 0.09) * -side * t + rattle * 0.05 * Math.sin(shut * 55 + i * 2.3) + Math.sin(now.time * 0.9 + i * 0.5) * 0.004 * now.sway;
    });
    this.straps.forEach((strap, n) => {
      const i = n >> 2;
      const [x0, x1] = [xs[i] as number, xs[i + 1] as number];
      const [a, b] = [this.posts[i] as THREE.Object3D, this.posts[i + 1] as THREE.Object3D];
      const h = Math.min(PIN, ((rise[i] as number) + (rise[i + 1] as number)) / 2);
      const up = (n >> 1) & 1 ? 1 : -1;
      const lean = n & 1 ? 1 : -1;
      strap.position.set(((x0 + x1) / 2) * k, (a.position.y + b.position.y) / 2 + ((up * h) / 2) * k, 0);
      strap.rotation.z = lean * Math.atan2(h, Math.abs(x1 - x0));
    });

    // Whatever is hung on it goes on after it has stopped.
    this.swing.speed += (clamp(this.speed * 0.05, -2, 2) * -side + Math.sin(m.clock * 1.1) * 0.12) * now.sway * now.dt * 22 + now.jolt * 0.8;
    this.swing.to(0, now.dt, 5.5, 0.14);
    this.charms.forEach((charm, i) => {
      charm.visible = i === now.floor;
      charm.rotation.z = clamp(this.swing.at, -1.2, 1.2);
    });
  }
}
