/** The guests and the furniture: who is in sight, who has just gone, and whether each is drawn or stood on the stage. */
import type { SimEvent } from "../../../sim/events.ts";
import type { Deed, Guest, GuestKind, GuestOf } from "../../../sim/types.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { Memories } from "../memories.ts";
import type { Senses } from "../senses.ts";
import type { View } from "../view.ts";
import type { Drawing } from "./drawings.ts";
import { DRAWINGS } from "./drawings.ts";
import { cutBy } from "./draw/cutting.ts";
import { drawCord } from "./cords.ts";
import { carriedOff, mindOthers, shineMeeting } from "./meetings.ts";
import { drawGuestShine } from "./shine.ts";
import { GuestMind } from "./mind.ts";

/** Seconds that they are still to be seen after they have been got the better of. */
const LEAVES = 1.4;
/** Those who lose their hold, and go down past you. The rest are fixed to the shaft. */
const FALLS: ReadonlySet<GuestKind> = new Set(["silverfish", "shears", "lodger", "maitre", "grabber", "sleeper"]);
/** Those who go of their own accord, and have something to show for it: a bang, the last of the steam, going back to bed, or having had what they came for. The shaft being swept, or her swallowing one, is not a bang. */
const lingers = ({ last, since }: GuestMind): boolean =>
  last.kind === "sleeper" || (last.kind === "grabber" && last.on) || (last.kind === "bellhop" && since.acts < 0.1) || (last.kind === "kettle" && last.mood === "blows");
/** Those who stick out a long way from where the game has them, or whose pulling is felt a long way down. */
const REACH: { readonly [K in GuestKind]?: number } = { longGuest: 22, snail: 6, sky: 4, draught: 6, letter: 5, chandelier: 5, bellhop: 6, riser: 5, grabber: 14 };

export class GuestLife {
  /** Of whom there are puppets, for those who come from now on. */
  readonly modelled = new Set<GuestKind>();
  /** Told how far the shaft is from where the game has it, just before the picture is taken. */
  follow: (lag: number) => void = () => undefined;
  /** Puts the light on those that are modelled, once they are in the picture. */
  shine: (s: ShapeBatch) => void = () => undefined;
  private readonly now: Senses;
  private readonly told = new Map<number, { deed: Deed; by?: GuestKind }[]>();
  /** Who did something to whom since the last frame, and where. */
  private readonly between: { by: GuestKind; x: number; y: number }[] = [];
  private readonly leaving: GuestMind[] = [];
  private readonly minds = new Memories((g: Guest) => {
    const m = new GuestMind(g);
    m.modelled = this.modelled.has(g.kind);
    return m;
  }, (m) => {
    this.tell(m);
    if (m.since.foiled < 0.1 || m.since.leaves < 0.1 || lingers(m)) this.leaving.push(m);
  });

  constructor(now: Senses) {
    this.now = now;
  }
  clear(): void {
    this.minds.clear();
    this.told.clear();
    this.between.length = 0;
    this.leaving.length = 0;
  }
  on(event: SimEvent): void {
    if (event.type !== "guest") return;
    const deeds = this.told.get(event.id);
    if (deeds) deeds.push(event);
    else this.told.set(event.id, [event]);
    // She is only sorry about cloth. The others had it coming.
    if (event.by && event.deed === "foiled" && (event.kind === "sheet" || event.kind === "cloth")) this.between.push({ by: event.by, x: event.x, y: event.y });
  }
  private tell(m: GuestMind): void {
    for (const { by, deed } of this.told.get(m.id) ?? []) m.did(deed, by);
  }

  update(guests: readonly Guest[], scrollSpeed: number): void {
    const { now } = this;
    const fall = scrollSpeed * now.dt;
    this.minds.update(guests, (g, m) => {
      m.update(g, now, fall);
      this.tell(m);
      if (g.kind === "maitre") mindOthers(m, g, guests, now);
      if (this.between.some((b) => b.by === g.kind && Math.abs(b.y - g.y) < 6)) m.sorry = 1;
    });
    this.told.clear();
    this.between.length = 0;
    for (const m of this.leaving) if (m.left === 0 && m.by === "shears") {
      const her = guests.find((g) => g.kind === "shears" && Math.abs(g.y - m.last.y) < 6);
      if (her) cutBy(m, her.x);
    }
    for (const m of this.leaving) {
      m.age(now.dt);
      m.left += now.dt;
      m.last.y -= fall;
      if (carriedOff(m, now.dt) || !FALLS.has(m.last.kind)) continue;
      m.last.y += (5 - 34 * m.left) * now.dt;
      m.last.x -= m.last.side * 2.6 * now.dt;
    }
    for (let i = this.leaving.length - 1; i >= 0; i--) if ((this.leaving[i] as GuestMind).left > LEAVES) this.leaving.splice(i, 1);
  }

  /** Everybody who shows, with what is on their mind. */
  private *here(guests: readonly Guest[], view: View): Generator<[Guest, GuestMind]> {
    for (const g of guests) {
      const m = this.minds.of(g);
      if (view.shows(g.y, REACH[g.kind] ?? 3)) yield [g, m];
      // Those who were here before their puppets change over out of sight.
      else m.modelled = this.modelled.has(g.kind);
    }
    for (const m of this.leaving) if (view.shows(m.last.y, REACH[m.last.kind] ?? 3)) yield [m.last, m];
  }

  pose(guests: readonly Guest[], view: View, to: (g: Guest, m: GuestMind, now: Senses) => void): void {
    for (const [g, m] of this.here(guests, view)) if (m.modelled) to(g, m, this.now);
  }
  unmodel(): void {
    this.modelled.clear();
    this.clear();
    this.follow = this.shine = () => undefined;
  }

  draw(s: ShapeBatch, guests: readonly Guest[], view: View): void {
    this.follow(s.offsetY);
    for (const g of guests) if (g.y < view.low && !view.shows(g.y, REACH[g.kind] ?? 3)) drawCord(s, g, this.minds.of(g), view);
    for (const [g, m] of this.here(guests, view)) if (!m.modelled) drawOne(s, g, m, this.now);
  }
  /** What shines, or hangs in the air, is over everybody whichever way they are shown. */
  drawOver(s: ShapeBatch, guests: readonly Guest[], view: View): void {
    // What shines on a puppet is where the picture has it already.
    const { offsetY } = s;
    s.offsetY = 0;
    this.shine(s);
    s.offsetY = offsetY;
    for (const [g, m] of this.here(guests, view)) {
      drawGuestShine(s, g, m, this.now);
      shineMeeting(s, g, m);
    }
  }
}

function drawOne<K extends GuestKind>(s: ShapeBatch, g: GuestOf<K>, m: GuestMind, now: Senses): void {
  (DRAWINGS[g.kind as K] as Drawing<K>)(s, g, m, now);
}
