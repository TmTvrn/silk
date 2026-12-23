import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { Guest } from "../guests/guest.ts";
import { Husk } from "../guests/husk.ts";
import { Clutch } from "../staff/clutch.ts";
import { Dormitory } from "../staff/dormitory.ts";
import { Errand } from "../staff/errand.ts";
import type { Tenant } from "../tenant.ts";
import { NEAR_WALL } from "../tenant.ts";
import type { Watch } from "../watch.ts";
import { Scene } from "./scene.ts";
import { Traveller, drawCase, drawHat } from "./traveller.ts";

const AWAY = NEAR_WALL + 1.4;
/** Whether you are level with him, near enough to be civil to. */
const passing = (w: Watch, me: Traveller): boolean => Math.abs(w.youY - me.y - 1) < 6;

/** Lobby. He has been waiting to settle his bill. He lifts his hat to you, and thinks he might just go. */
function lobby(shelf: number): Tenant {
  let met = 0;
  return new Scene({
    me: new Traveller(-3.4, shelf, 1),
    act: (_t, w, me) => {
      if (met > 0 || passing(w, me)) met += w.dt;
      const greets = met > 0.2 && met < 1.7;
      if (met < 2.1) me.dir = w.youX > me.x ? 1 : -1;
      me.hold({ hat: greets ? 1 : 0 }, w.dt);
      return met > 2.1 && !me.walkTo(AWAY, 1.7, w.dt);
    }
  });
}

/** Linen. He has found some sheets, and knotted them. */
function linen(): Tenant {
  const sway = (y: number, w: Watch): number => 0.6 + Math.sin(y * 0.3 + w.time * 0.8) * 0.12 * w.calm;
  const me = new Traveller(0.6, 2.4, 1);
  me.luggage = false;
  let slip = 0;
  return new Scene({
    me,
    act: (t, w) => {
      // Hand, and hand; and once, not.
      if (slip === 0 && t > 3.1) slip = 0.5;
      slip = slip > 0 ? Math.max(-1, slip - w.dt) || -1 : slip;
      me.y += w.dt * (slip > 0.18 ? -3.4 : slip > 0 ? 0 : 0.35 + 0.75 * Math.max(0, Math.sin(t * 4.4)));
      me.x = sway(me.y + 1.4, w);
      me.back = slip > -1 && slip < 0 ? 1 : 0;
      me.hold({ climb: 1, low: 0.25 }, w.dt);
      return false;
    },
    behind: (s, w) => {
      for (let i = 0; i < 9; i++) {
        const y = 13.2 - i * 1.35;
        s.limb(sway(y, w), y, sway(y - 1.35, w), y - 1.35, 0.15, 0.1, w.silk, 0.5, 0);
        s.limb(sway(y, w) - 0.13, y - 0.04, sway(y, w) + 0.13, y + 0.05, 0.16, 0.16, w.silk, 0.6, 0);
        for (const o of [-1, 1]) s.limb(sway(y, w) + o * 0.12, y, sway(y, w) + o * 0.42, y - 0.24 - o * 0.06, 0.09, 0.03, w.silk, 0.6, 0);
        s.line(sway(y, w) - 0.12, y - 0.1, sway(y, w) + 0.1, y + 0.12, 0.026, 0.026, w.dusk, 0.8);
      }
      const x = me.x + Math.sin(w.time * 1.9) * 0.16 * w.calm;
      s.line(me.x, me.y + 0.7, x, me.y - 0.9, 0.024, 0.024, w.silk, 0.9);
      drawCase(s, w, x, me.y - 0.85, me.size, (me.x - x) * 0.7);
    }
  });
}

/** Kitchens. He runs. They do not. */
function kitchens(shelf: number): Tenant {
  const me = new Traveller(-AWAY, shelf, 1);
  const y = shelf + 0.45;
  return new Scene({
    me,
    cast: [new Errand(71, [[-AWAY - 1, y], [AWAY, y]], { size: 0.66, pace: 3.7, bold: true, after: 1.4 }, 4)],
    act: (t, w) => {
      // One look behind him, which he regrets.
      const looks = t > 2.7 && t < 3.5;
      me.back = looks ? 1 : 0;
      me.hold({ low: looks ? 0.5 : 0 }, w.dt);
      return !looks && !me.walkTo(AWAY, 3.1, w.dt);
    }
  });
}

/** And a little further up, on his way to the larder. They have brought his things. */
function larder(shelf: number): Tenant {
  const LIFTED = shelf + 1.3;
  const me = new Traveller(-AWAY, LIFTED, 1);
  me.luggage = false;
  me.laid = 1.45;
  const y = shelf + 0.4;
  const pace = 1.5;
  return new Scene({
    me,
    cast: [new Errand(72, [[-AWAY - 2, y], [AWAY + 2, y]], { size: 0.6, pace: 2.55, bold: true }, 4)],
    act: (t, w) => {
      me.x = -AWAY + t * pace;
      me.y = LIFTED + Math.sin(t * 6) * 0.03;
      me.back = Math.sin(t * 1.4) > 0.6 ? 1 : 0;
      me.hold({ hat: passing(w, me) ? 0.8 : 0 }, w.dt);
      return false;
    },
    before: (s, w) => drawCase(s, w, me.x - 3.7, shelf + 1.65, me.size, Math.sin(w.time * 5) * 0.06)
  });
}

/** Ballroom. Somebody has been kind enough to leave him his hat. */
class PutToBed implements Tenant {
  private readonly shelf: number;
  private readonly guest = new Guest(333, 4.9, 6.2, { kind: "beetle", how: "reaches", size: 1.55 });

  constructor(shelf: number) {
    this.shelf = shelf;
  }

  update(w: Watch): void {
    this.guest.update(w);
  }
  draw(s: ShapeBatch, w: Watch): void {
    const { guest: g } = this;
    g.draw(s, w);
    const over = g.angle + g.effort * 0.5 * Math.sin(g.clock * 9);
    drawHat(s, w, g.x - Math.sin(g.angle) * 0.2, g.y + 0.32, 1.8, Math.cos(over), Math.sin(over));
    drawCase(s, w, 6.6, this.shelf + 0.84, 1.8, 0);
  }
}

/** Winter Garden. Out again, and with some of it still on him. There are children asleep. */
function garden(shelf: number): Tenant {
  const me = new Traveller(-AWAY + 2, shelf, 1);
  const from = me.x - 3;
  return new Scene({
    me,
    cast: [new Clutch(44, { x: 1.6, y: shelf + 0.55, r: 0.75 }, true)],
    act: (t, w) => {
      const waits = t > 4 && t < 6;
      me.hold({ low: 0.55, hush: waits ? 1 : 0 }, w.dt);
      return !waits && !me.walkTo(AWAY, t < 4 ? 1.25 : 2, w.dt);
    },
    behind: (s, w) => {
      let [px, py] = [me.x - 0.3, me.y + 0.9];
      for (let i = 1; i <= 7; i++) {
        const x = Math.max(from, me.x - 0.3 - i * 0.62);
        const y = me.y + 0.9 * Math.max(0, 1 - i * 0.42) + 0.05 + Math.sin(w.time * 2 - i) * 0.04;
        s.line(px, py, x, y, 0.024, 0.02, w.silk, 0.9);
        [px, py] = [x, y];
      }
    }
  });
}

/** Nursery. On tiptoe. The one that is awake will not say anything if he does not. */
function nursery(shelf: number): Tenant {
  return new Scene({
    me: new Traveller(-AWAY + 2.4, shelf, 1),
    cast: [new Dormitory(55, 0.4, shelf + 0.36, 8)],
    act: (t, w, me) => {
      const caught = t > 3.4 && t < 6;
      me.hold({ low: 0.35, hush: caught && t > 3.8 ? 1 : 0, hat: t > 5.2 && t < 6 ? 0.7 : 0 }, w.dt);
      return !caught && !me.walkTo(AWAY, t < 3.4 ? 1.7 : 1.5, w.dt);
    }
  });
}

/** Loom. If one keeps quite still, one might be anybody. */
function loom(shelf: number): Tenant {
  const y = shelf + 0.45;
  return new Scene({
    me: new Traveller(0.1, shelf, -1),
    cast: [
      ...[-3.8, -1.6, 1.8, 4].map((x, i) => new Husk(660 + i, x, shelf + 3.7 + (i % 2) * 0.5, 1.35)),
      new Errand(66, [[AWAY, y], [-AWAY, y]], { size: 0.62, pace: 3.3, after: 0.8 }, 2)
    ],
    act: (t, w, me) => {
      const safe = t > 6.4;
      me.back = t > 5 && t < 6.2 ? 1 : 0;
      me.hold({ low: safe ? 0.2 : 1 }, w.dt);
      return safe && !me.walkTo(AWAY, 1.8, w.dt);
    }
  });
}

/** Roof. He has all his things with him, and the sun is nearly up. After you. */
function roof(shelf: number): Tenant {
  const me = new Traveller(0.4, shelf + 0.44, 1);
  me.luggage = false;
  return new Scene({
    me,
    act: (_t, w) => {
      const greets = passing(w, me);
      me.dir = greets && w.youX < me.x ? -1 : 1;
      me.hold({ low: 1, hat: greets ? 1 : 0.12 }, w.dt);
      return false;
    },
    behind: (s, w) => drawCase(s, w, me.x - 0.1, shelf + 0.72, 1.6, 0)
  });
}

/** Where on each floor to find him, by storey. */
export function travellerOn(floor: number, storey: number, shelf: number): Tenant | null {
  switch (floor * 10 + storey) {
    case 2: return lobby(shelf);
    case 13: return linen();
    case 22: return kitchens(shelf);
    case 24: return larder(shelf);
    case 32: return new PutToBed(shelf);
    case 43: return garden(shelf);
    case 53: return nursery(shelf);
    case 62: return loom(shelf);
    case 74: return roof(shelf);
    default: return null;
  }
}
