/** Somebody small in a handkerchief on a thread. It wakes one eye at a time, and then it wants a word with you. */
import type * as THREE from "three";
import { clamp, clamp01, ease, lerp } from "../../../../shared/math.ts";
import { GUESTS } from "../../../../sim/tuning.ts";
import type { Sleeper } from "../../../../sim/types.ts";
import { bonesOf, joint } from "../../puppet/joints.ts";
import type { Senses } from "../../senses.ts";
import type { GuestMind } from "../mind.ts";
import type { GuestPuppet } from "./guestPuppets.ts";
import { blink, kick, lookAtYou, SHUT_LID, stand } from "./posing.ts";

/** Which eye is next, and when in its stirring. */
const OPENS = [["A", 0.08], ["D", 0.26], ["B", 0.4], ["C", 0.52]] as const;
const SIDES = [["L", -1], ["R", 1]] as const;

/** How far that eye is open, 0 to 1. The first ones have second thoughts. */
const openness = (g: Sleeper, from: number): number => (g.awake ? ease((g.clock - from) / 0.09) * (g.clock < GUESTS.SLEEPER.STIR - 0.2 ? 0.65 + 0.35 * Math.sin((g.clock - from) * 14) : 1) : 0);

export class SleeperPuppet implements GuestPuppet<"sleeper"> {
  readonly root: THREE.Group;
  private readonly b;
  private readonly eyes;
  private readonly legs;
  private readonly brows;
  private readonly browAt: number;

  constructor(root: THREE.Group) {
    this.root = root;
    const bones = bonesOf(root);
    const get = (n: string): THREE.Object3D => joint(bones, n);
    this.b = { body: get("body"), head: get("head"), cap: get("cap"), cap1: get("cap1"), cap2: get("cap2"), pom: get("pom"), mouth: get("mouth"), sling: get("sling") };
    this.eyes = OPENS.map(([k, from]) => ({ from, eye: get(`eye${k}`), lid: get(`lid${k}`), lash: get(`lash${k}`) }));
    this.brows = SIDES.map(([k, s]) => ({ s, brow: get(`brow${k}`) }));
    this.browAt = this.brows[0]?.brow.position.y ?? 0;
    this.legs = SIDES.flatMap(([k, s]) => [0, 1, 2].map((i) => ({ s, i, leg: get(`leg${i}${k}`), foot: get(`foot${i}${k}`) })));
  }

  pose(g: Sleeper, m: GuestMind, now: Senses): void {
    const { b } = this;
    const { clock: t } = m;
    const { STIR } = GUESTS.SLEEPER;
    const out = m.left > 0;
    const stirs = g.awake && g.clock < STIR && !out;
    const chases = g.awake && g.clock >= STIR && !out;
    const breath = Math.sin(t * 1.7);
    // It sits bolt upright at the third eye, and gathers itself before it comes.
    const jump = stirs ? Math.sin(clamp01((g.clock - 0.4) / 0.2) * Math.PI) : 0;
    const crouch = stirs ? ease((g.clock - 0.62) / 0.18) : 0;
    const fury = chases ? 1 : crouch;
    const run = t * 26;
    const lean = chases ? clamp(m.vx * -0.05, -0.5, 0.5) : 0;
    const swing = Math.sin(t * 0.8) * 0.06;
    const tall = 1 + (g.awake ? 0.16 * jump - 0.15 * crouch * (chases ? 0 : 1) : 0.045 * breath);
    stand(this.root, g.x, g.y + 0.3 * jump + (chases ? 0.07 * Math.abs(Math.sin(run * 0.5)) : 0), 0, 0, out ? m.left * 7 * g.side : lean, 0, 0, (chases ? 1.12 : 1) / Math.sqrt(tall), tall);

    b.sling.visible = !out && (!g.awake || g.clock < STIR + 0.45);
    // It hangs straight down whichever way the sleeper leans, and shivers no more than so long a thread can.
    b.sling.rotation.z = g.awake ? 0.03 * Math.sin(t * 16) * kick(g.clock, 1.5) - lean : swing;
    // Let go of, it springs up.
    b.sling.position.y = 150 / 117.65 + (chases ? 34 * (g.clock - STIR) ** 2 + (g.clock - STIR) * Math.max(0, -m.vy) : 0);
    b.body.rotation.z = g.awake ? 0.06 * Math.sin(run * 0.5) : swing * 1.3;
    b.head.rotation.set(chases ? -0.1 : g.awake ? 0 : 0.18, 0, g.awake ? 0.1 * Math.sin(run * 0.5) * fury : 0.2 + 0.03 * breath);
    b.cap.position.y = 0.459 + 0.28 * jump;
    b.cap1.rotation.z = g.awake ? 0.7 * jump - lean * 1.4 + 0.12 * Math.sin(t * 19) : 0.07 * breath;
    b.cap2.rotation.z = g.awake ? 0.9 * jump - lean * 1.8 + 0.25 * Math.sin(t * 19 - 1) : 0.1 * Math.sin(t * 1.7 - 0.6);
    b.pom.rotation.z = 0.3 * Math.sin(t * (g.awake ? 19 : 1.7) - 1.6);
    const snore = 0.55 + 0.45 * breath;
    b.mouth.scale.set(g.awake ? 1 + 0.9 * fury : 0.6 + 0.4 * snore, g.awake ? 0.5 + 0.9 * fury + 0.4 * jump : 0.5 + 0.7 * snore, 1);

    for (const { eye, from, lash, lid } of this.eyes) {
      const open = out ? 0 : openness(g, from) * (chases ? 1 - blink(t, 2.9) : 1);
      const seen = open > 0.06;
      eye.visible = lid.visible = seen;
      lash.visible = !seen;
      // It is still cross with the top half of its eyes.
      lid.rotation.x = lerp(SHUT_LID, lerp(0.7, 1.55, fury), open);
      eye.scale.setScalar(1 + 0.25 * jump);
      lid.scale.copy(eye.scale);
      lookAtYou(eye, now, g.x, g.y);
    }
    for (const { brow, s } of this.brows) {
      brow.visible = g.awake;
      brow.position.y = this.browAt + 0.12 * jump - 0.06 * fury;
      brow.rotation.z = s * lerp(-0.2, 0.62, fury);
    }
    for (const { foot, i, leg, s } of this.legs) {
      const p = run + i * 2.1 + (s > 0 ? Math.PI : 0);
      const reach = i === 0 ? fury : 0;
      leg.rotation.set(0, 0, g.awake ? s * (0.45 * Math.sin(p) * fury + 0.8 * reach + 0.6 * jump) : s * (-0.4 + 0.04 * breath));
      foot.rotation.set(0, 0, g.awake ? s * 0.6 * Math.cos(p) * fury : s * -0.5);
    }
  }
}
