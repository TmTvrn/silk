/** The Shears on her rail: she leans into it as she goes, looks closely, and closes them a notch at a time. */
import type * as THREE from "three";
import { clamp, smooth } from "../../../../shared/math.ts";
import type { Shears } from "../../../../sim/types.ts";
import type { Senses } from "../../senses.ts";
import { facing, gape, LONG, railOf, WIDE } from "../draw/shears.ts";
import type { GuestMind } from "../mind.ts";
import { blink, Doll, LIFE } from "./doll.ts";
import type { GuestPuppet } from "./guestPuppets.ts";

const SIDES = ["L", "R"] as const;
/** Half as long as the piece of rail that is made. */
const HALF = 0.5;
/** They were made for a smaller person. */
const LARGE = LONG / 1.34;

export class ShearsPuppet implements GuestPuppet<"shears"> {
  readonly root: THREE.Group;
  private readonly doll: Doll;

  constructor(root: THREE.Group) {
    this.root = root;
    this.doll = new Doll(root);
  }

  pose(g: Shears, m: GuestMind, now: Senses): void {
    const { doll, root } = this;
    doll.rest();
    root.position.set(g.x, g.y, 0);
    this.rail(g, m.left > 0);

    const body = doll.part("body");
    const snap = m.since.acts < 0.3 ? 1 - m.since.acts / 0.3 : 0;
    const close = g.blades > 0 ? 1 - gape(g.blades) : 0;
    const lean = clamp(m.vx * 0.05, -0.35, 0.35) * (1 - 0.6 * Math.min(1, close * 4)) * (facing(g, m) < 0 ? -1 : 1);
    // She turns round on the spot when she changes her mind.
    const way = facing(g, m);
    const side = way < 0 ? -1 : 1;
    body.rotation.set(0, (Math.PI / 2) * (1 - way) - 0.3 * way, m.left * 8 - (lean + m.rock.at * 0.06 + snap * 0.1));
    body.position.set(body.position.x * way, body.position.y + Math.sin(m.clock * 2) * 0.012 + snap * 0.05, 0);
    for (const n of ["A", "B"]) doll.part(`wheel${n}`).rotation.z = -m.gait * 7;

    // Her tail winds up as they close, and all of it goes into the last of them.
    doll.parts("tail", 6).forEach((tail, i) => {
      tail.rotation.z += Math.sin(m.clock * 1.8 - i * 0.6) * 0.02 - (i < 3 ? 1 : -1) * 0.035 * close + snap * 0.04;
    });
    // Whatever the rest of her does, they are held level: they are at work.
    const shears = doll.part("shears");
    shears.rotation.z += lean + m.rock.at * 0.06 - snap * 0.14 + (g.blades > 0 ? Math.sin(m.clock * 60) * 0.02 * close : 0);
    shears.scale.setScalar(LARGE);
    const open = gape(g.blades) * WIDE;
    doll.part("bladeA").rotation.z = open;
    doll.part("bladeB").rotation.z = -open;

    const head = doll.part("head");
    // Oh. Oh, no. Not the good ones.
    const sorry = m.sorry > 0 ? smooth(Math.min(1, m.sorry * 3)) * smooth(Math.min(1, (1 - m.sorry) * 9)) : 0;
    body.position.y += 0.22 * sorry * Math.abs(Math.sin(m.clock * 9)) * m.sorry;
    const busy = g.blades >= 0 && m.alert > 0.2 ? 1 : 0;
    head.rotation.z = -0.1 - 0.22 * close + Math.sin(m.clock * 1.7) * 0.05 + snap * 0.3;
    head.position.x += 0.06 * close;
    head.rotation.y = 0.75 * sorry * Math.sin(m.clock * 13);
    doll.part("hat").rotation.z = lean * 0.5 + m.rock.at * 0.1 + snap * 0.25;
    const gu = clamp((now.youX - g.x) / 6, -1, 1) * side;
    const gv = clamp((now.youY - g.y) / 6, -1, 1);
    SIDES.forEach((side, i) => {
      const o = i * 2 - 1;
      // When she is not looking at you she is looking at her work.
      doll.look(side, busy ? gu * 0.7 : 0.1, close > 0 ? -1 : busy ? gv : -0.5, m.left > 0 ? 0 : (0.18 + blink(m.clock, 4.3) + 0.2 * close) * (1 - sorry));
      doll.part(`feeler${side}`).rotation.z = Math.sin(m.clock * 2.3 + o) * 0.1 - lean + 0.35 * close - 0.8 * sorry;
      doll.part(`whisk${side}`).rotation.z = Math.sin(m.clock * 2.3 + o - 0.8) * 0.2 - lean * 1.5;
      doll.part(`jaw${side}`).rotation.x = o * (0.1 + 0.15 * Math.sin(m.clock * (4 + 12 * close)));
      // She feels along the thread; and with nothing to do she sews.
      const sew = Math.sin(m.clock * 3.1 + i * 1.6);
      doll.part(`arm${side}`).rotation.z = 0.12 * sew + 0.25 * close + 1.15 * sorry + (m.left > 0 ? 1.4 * Math.sin(m.clock * 20 + o) : 0);
      doll.part(`fore${side}`).rotation.z = 0.2 * Math.sin(m.clock * 3.1 + i * 1.6 - 0.7) + 0.2 * close + 1.2 * sorry;
      for (let n = 0; n < 2 + i; n++) {
        const step = Math.sin(m.gait * 5 + n * 2.1 + i * Math.PI) * Math.min(1, Math.abs(m.vx) / 4);
        doll.part(`thigh${n}${side}`).rotation.z = step * 0.24 + (m.left > 0 ? Math.sin(m.clock * 22 + n) * 0.6 : 0);
        doll.part(`shin${n}${side}`).rotation.z = -step * 0.3;
      }
    });
    for (let i = 0; i < 2; i++) {
      doll.part(`tape${i}`).rotation.z = -lean * 1.4 + Math.sin(m.clock * 2 + i) * 0.07;
      doll.part(`tip${i}`).rotation.z = -lean * 1.2 + Math.sin(m.clock * 2 + i - 0.9) * 0.12;
    }
  }

  /** Where it is fixed, however far along it she is. It stays when she does not. */
  private rail(g: Shears, off: boolean): void {
    const { doll } = this;
    const [a, b] = railOf(g);
    const rail = doll.part("rail");
    rail.visible = doll.part("endL").visible = doll.part("endR").visible = !off;
    rail.position.x = ((a + b) / 2 - g.x) / LIFE;
    rail.scale.x = (b - a) / (2 * HALF);
    doll.part("endL").position.x = (a - g.x) / LIFE;
    doll.part("endR").position.x = (b - g.x) / LIFE;
  }
}
