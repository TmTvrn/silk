/**
 * The building: which floor's stone is where, and the landings between them.
 * Two floors can be on screen at once, with a sill between.
 */
import { runJob } from "../../shared/job.ts";
import { clamp01, damp, wrap } from "../../shared/math.ts";
import { FLOORS } from "../../sim/floors.ts";
import { isDark, isListening } from "../../sim/hush.ts";
import type { Sim } from "../../sim/sim.ts";
import { ARENA } from "../../sim/tuning.ts";
import type { Compositor, Layer, LayerPlacement } from "../engine/compositor.ts";
import type { GL } from "../engine/gl.ts";
import type { Light } from "../engine/lights.ts";
import type { Mood } from "../engine/mood.ts";
import { ShapeBatch } from "../engine/shapeBatch.ts";
import type { FloorLayers } from "./floorPaint.ts";
import { FloorPaint } from "./floorPaint.ts";
import { decorOf } from "./floors/index.ts";
import type { Moment } from "./life/life.ts";
import { meeting } from "./life/meeting.ts";
import type { HouseName, LayerName } from "./painted/pictures.ts";
import { HOUSE } from "./painted/pictures.ts";
import { paintForeground } from "./paint/foreground.ts";
import { STOREY } from "./paint/sizes.ts";
import { GreatCloth } from "./shaft/cloth.ts";
import { Needle, drawNeedle, needleAngle, placeOf } from "./shaft/dial.ts";
import { paintDoor } from "./shaft/door.ts";
import { LANDING } from "./shaft/landing.ts";
import { THICK } from "./shaft/nearWall.ts";
import { Outside } from "./shaft/outside.ts";
import { WAY_DOWN, ahead, passing, placeAt } from "./wayDown.ts";

/** How fast each depth goes by, next to the walls you climb. */
const DEPTH = { back: 0.62, rails: 0.86, near: 1, foreground: 1.5 } as const;
/** Where the sill is, when you are level with a landing. */
const SILL_Y = -9.4;
const FAR = 400;
/** Where the near wall starts, and how wide the room beyond it is painted. */
const EDGE = ARENA.HALF_WIDTH - 0.7;
const ROOM = 22;

/** How much air there is between you and each. */
const AIR = { back: 0.36, landing: 0.16, rails: 0.14, near: 0.05 } as const;

/** How far back the deepest places in the finished back wall seem to go, in world units, as you move past them. */
const DEEP = 5;
/** There is less air in front of real things. They stand back by being dull, not by being hidden. */
const CLEARER = 0.62;
/** The walls you climb are in more shade once they are real, and you have to see where they are. */
const CLIMBED = 1.45;
/** The doors are the lightest metal in the house, and are not what you are to look at. */
const LEAVES = 0.62;
/** Milliseconds a frame for sending finished pictures to the card. */
const SENDING = 1.5;

/** A piece of back wall, in world heights. */
export interface Stretch {
  floor: number;
  /** Where its storeys are counted from. */
  foot: number;
  /** Its sill, and the next one's. */
  low: number;
  top: number;
}
interface Doorway {
  floor: number;
  /** Which of its landings this is: 0 at the bottom, and then the ones on the way up. */
  nth: number;
  /** World height of the landing, before any scrolling; and of where its walls are measured from, which is the same but for one floor on the way down. */
  origin: number;
  laid: number;
  /** 0 shut, 1 as far open as she lets them go. */
  open: number;
  /** Seconds that you have had to look in. */
  seen: number;
}

const doorway = (floor: number, origin: number, nth: number): Doorway => ({ floor, nth, origin, laid: origin, open: 0, seen: 0 });
/** Units over your head at which a floor has gone by for good. */
const GONE = 60;

/** How much a doorway still matters, by where its sill is: all of it while you hang there, and less as it goes down behind you. */
const company = (sill: number, floor: number): number => {
  // There is daylight behind the last one, and it would follow you up.
  const least = floor === FLOORS.length - 1 ? 0 : 0.45;
  return least + (1 - least) * clamp01((sill - SILL_Y + 13) / 11);
};

export class Hotel {
  private readonly compositor: Compositor;
  private readonly paint: FloorPaint;
  private readonly foreground: Layer;
  private readonly leaf: Layer;
  /** What there is where some of the wall has gone. */
  private readonly outside: Outside;
  /** What she is making, behind her while she makes it. */
  private readonly cloth: GreatCloth;
  /** The landing you were last at, or are going down past; and every landing there is just now, from the bottom up: that one, and the one before while it can still be seen. */
  private here: Doorway | null = null;
  private ways: Doorway[] = [];
  private falling = false;
  /** How far the lights are out, and whether she is listening. */
  private night = 0;
  private hark = 0;
  /** Whether she has turned round. */
  private duel = 0;
  private readonly needle = new Needle();
  /** Whatever in the building moves by itself. */
  private readonly life: ShapeBatch;

  constructor(gl: GL, compositor: Compositor, shapes: ShapeBatch, quality: number) {
    this.compositor = compositor;
    this.life = new ShapeBatch(gl, 700, shapes);
    this.outside = new Outside(gl);
    this.cloth = new GreatCloth(compositor, quality);
    this.paint = new FloorPaint(compositor, quality);
    this.foreground = runJob(compositor.upload(paintForeground(9)));
    this.leaf = runJob(compositor.upload(runJob(paintDoor(Math.round(34 * quality)))));
  }

  /** A new game, or the same floor again. */
  reset(sim: Sim): Doorway {
    this.outside.clear();
    this.cloth.clear();
    this.needle.set(placeOf(sim.floor));
    this.falling = false;
    this.night = this.hark = this.duel = 0;
    this.here = doorway(sim.floor, sim.landing + sim.scroll, sim.ascent);
    this.ways = [this.here];
    return this.here;
  }

  update(sim: Sim, dt: number): void {
    this.outside.update(sim, dt);
    this.cloth.update(sim, dt);
    this.night += ((isDark(sim) ? 1 : 0) - this.night) * damp(isDark(sim) ? 1.6 : 1, dt);
    this.hark += ((isDark(sim) && isListening(sim) ? 1 : 0) - this.hark) * damp(isListening(sim) ? 14 : 4, dt);
    this.duel += ((sim.phase === "duel" ? 1 : 0) - this.duel) * damp(1.8, dt);
    if (sim.phase === "fall") return this.goDown(sim, dt);
    if (this.falling) this.landed(sim);
    const origin = sim.landing + sim.scroll;
    let here = this.here ?? this.reset(sim);
    // A new floor, or the next landing up on the same one. The last stays until it is out of sight.
    if (sim.floor !== here.floor || origin > here.origin + 2) {
      const next = doorway(sim.floor, origin, sim.ascent);
      this.ways = [here, next];
      here = this.here = next;
    } else if (origin < here.origin - 2) here.origin = here.laid = origin;
    const y = here.origin - sim.scroll;
    if (y < -44) this.ways = [here];
    const below = this.ways.length > 1 ? this.ways[0] : undefined;
    if (below) below.open *= Math.exp(-1.4 * dt);
    this.paint.of(here.floor);
    this.order(sim, here, below, dt);

    // The doors part as you draw level, and close behind you.
    const level = sim.act !== "sleep" && sim.weaver.mode !== "wake" && y < 9 && y > -26;
    here.open += ((level ? 1 : 0) - here.open) * damp(level ? 2.6 : 1.4, dt);
    if (level && here.open > 0.7) here.seen += dt;
    else if (here.open < 0.05) here.seen = 0;
    if (y > 24) this.needle.set(placeOf(Math.max(0, here.floor - 1)));
    else this.needle.update(placeOf(here.floor), dt);
  }

  /** Sends for what will be wanted next, and lets go of what will not. */
  private order(sim: Sim, here: Doorway, below: Doorway | undefined, dt: number): void {
    const { paint } = this;
    const { floor } = here;
    // Before you go all the way down there is a good while in which to make ready everything you will pass.
    const down = sim.plan.falls && sim.phase !== "rest" ? ahead(0).slice(1) : [];
    const next = sim.act === "won" ? 0 : Math.min(floor + 1, FLOORS.length - 1);
    paint.shelf.want(below?.floor ?? floor, floor, ...(sim.phase === "cut" || (sim.phase === "duel" && down.length) ? down.slice(0, 2) : [next]));
    paint.shelf.update(dt, SENDING, floor, below?.floor);
    // The floor below is out of sight for good; its paint can go, once the next is wanted.
    if (below && below.floor !== floor) return;
    paint.keepOnly(floor, next, ...down);
    paint.prepare(2.5, ...(down.length ? down : [next]));
  }

  /** She has let go, or you have. Everything you came up past is put back under you, with its doors open. */
  private goDown(sim: Sim, dt: number): void {
    const { paint } = this;
    const { fallen } = sim.falling;
    if (!this.falling) {
      this.falling = true;
      const from = sim.scroll + fallen;
      const laid = this.here?.laid ?? from;
      this.ways = WAY_DOWN.map(({ at, floor }, i) => ({ ...doorway(floor, from - at, 0), ...(i ? {} : { laid }), open: 1 })).reverse();
    }
    // What has gone by overhead.
    this.ways = this.ways.filter((w, i) => i === 0 || w.origin - sim.scroll < GONE || (this.ways[i - 1] as Doorway).origin - sim.scroll < GONE);
    this.here = this.ways.find((w) => w.floor === passing(fallen)) ?? this.here;
    const wanted = ahead(fallen);
    const seen = this.ways.filter((w) => w.origin - sim.scroll > -GONE);
    for (const w of seen) w.seen += dt;
    paint.shelf.want(...new Set([...seen.map((w) => w.floor), ...wanted.slice(0, 3)]));
    paint.shelf.update(dt, SENDING * 3, ...seen.map((w) => w.floor));
    paint.keepOnly(...seen.map((w) => w.floor), ...wanted);
    paint.prepare(4, ...wanted);
    this.needle.set(placeAt(fallen));
  }

  /** The bottom. There is nothing over you now that you can see. */
  private landed(sim: Sim): void {
    this.falling = false;
    const last = this.ways[0];
    if (!last || last.floor !== sim.floor) return void this.reset(sim);
    last.origin = last.laid = sim.landing + sim.scroll;
    this.here = last;
    this.ways = [last];
  }

  /** Where a landing's sill is drawn, at some depth. */
  private sill(at: Doorway, sim: Sim, depth: number = DEPTH.back): number {
    return SILL_Y + (at.origin - sim.scroll) * depth;
  }

  /** What comes out of the lift doors. */
  light(sim: Sim, mood: Mood): Light | null {
    // On the way down it is whichever is nearest.
    const off = (at: Doorway): number => Math.abs(this.sill(at, sim) + LANDING.SILL + 5);
    const here = this.ways.reduce((a, b) => (this.falling && off(b) < off(a) ? b : a), this.here as Doorway);
    const y = this.sill(here, sim) + LANDING.SILL + 5;
    if (here.open < 0.02 || y < -26 || y > 24) return null;
    return { x: 0, y, radius: 6.5, strength: 1.5 * here.open * mood.lamps * company(y - LANDING.SILL - 5, here.floor), colour: [mood.warm[0] * 1.05, mood.warm[1] * 1.45, mood.warm[2] * 2.2] };
  }

  /** One layer of a floor: as the game paints it, and over that as it was made by hand, once that has come. */
  private lay(layers: FloorLayers, which: LayerName, o: LayerPlacement): void {
    const { compositor: c, paint } = this;
    const made = paint.shelf.of(layers.floor, which);
    if (!made || made.there < 1) c.draw(layers[which], o);
    if (made?.layer) c.draw(made.layer, { ...o, alpha: made.there, depth: which === "back" ? DEEP : 0, fog: o.fog * CLEARER, light: o.light * (which === "near" ? CLIMBED : 1) });
  }

  /** The same for what the whole house has in common. */
  private layHouse(which: HouseName, drawn: Layer, o: LayerPlacement, light = 1): void {
    const { compositor: c, paint } = this;
    const made = paint.shelf.of(HOUSE, which);
    const [there, alpha] = [made?.there ?? 0, o.alpha ?? 1];
    // What can be seen through has to go as the other comes.
    if (there < 1) c.draw(drawn, { ...o, alpha: o.unlit ? alpha * (1 - there) : alpha });
    if (made?.layer) c.draw(made.layer, { ...o, alpha: alpha * there, fog: o.fog * CLEARER, light: o.light * light });
  }

  /** Everything behind whoever lives here: the back wall, what moves on it, and the landings. */
  drawFar(sim: Sim, view: Float32Array): void {
    // No wider than the shaft: the near walls would only cover it.
    this.eachFloor(sim, view, DEPTH.back, (layers, scroll, y0, y1) =>
      this.lay(layers, "back", { left: -14, scroll: wrap(scroll, layers.back.height), bump: 3.2, fog: AIR.back, light: 0.95, lamps: 0.75, clip: [-EDGE - 1, EDGE + 1, y0, y1] }));
    this.drawWallLife(sim, view);

    for (const at of this.ways) this.drawLanding(at, sim, view);
  }

  /** Everything in front of them: the lift's rails, what hangs from those, and the near walls. */
  drawNear(sim: Sim, view: Float32Array): void {
    const { still } = this.compositor.now;
    this.cloth.draw(this.life, still);
    this.eachFloor(sim, view, DEPTH.rails, (layers, scroll, y0, y1) =>
      this.lay(layers, "rails", { left: -12, scroll: wrap(scroll, layers.rails.height), bump: 3, fog: AIR.rails, light: 0.72, lamps: 0.4, sway: still ? 0.03 : 0.13, clip: [-FAR, FAR, y0, y1] }));
    this.drawHungLife(sim, view);

    // Very wide windows see into the next rooms along.
    const wide = (view[2] as number) + 1 > EDGE + ROOM;
    this.eachFloor(sim, view, DEPTH.near, (layers, scroll, y0, y1) => {
      const wall = (mirror: boolean, left: number, shift: number, light: number, x0: number, x1: number): void =>
        this.lay(layers, "near", { left, mirror, scroll: wrap(scroll + shift, layers.near.height), bump: 3.4, fog: AIR.near, light, lamps: 0.42, clip: [x0, x1, y0, y1] });
      wall(false, EDGE, 0, 0.85, EDGE, FAR);
      if (wide) wall(false, -EDGE - ROOM * 2, 26, 0.45, -FAR, FAR);
      wall(true, -EDGE, 26, 0.85, -FAR, -EDGE);
      if (wide) wall(true, EDGE + ROOM * 2, 0, 0.45, -FAR, FAR);
    });
    if ((view[2] as number) > EDGE + THICK) this.drawCompany(sim, view);
    this.outside.draw(sim, this.compositor.now);
  }

  /** The back wall of each floor in sight: the sill it is measured up from, and where the next floor's begins. */
  stretches(sim: Sim): readonly Stretch[] {
    return this.ways.map((at, i) => {
      const next = this.ways[i + 1];
      return { floor: at.floor, foot: this.sill(at, sim) + (at.laid - at.origin) * DEPTH.back, low: this.sill(at, sim), top: next ? this.sill(next, sim) : FAR };
    });
  }

  /** Draws one depth of every floor in sight, each to its own side of the sill. */
  private eachFloor(sim: Sim, view: Float32Array, depth: number, draw: (layers: FloorLayers, scroll: number, y0: number, y1: number) => void): void {
    const [foot, head] = [(view[1] as number) - (view[3] as number) - 1, (view[1] as number) + (view[3] as number) + 1];
    this.ways.forEach((at, i) => {
      const next = this.ways[i + 1];
      const low = i ? this.sill(at, sim, depth) : -FAR;
      const high = next ? this.sill(next, sim, depth) : FAR;
      if (high < foot || low > head) return;
      draw(this.paint.of(at.floor), -this.sill(at, sim, depth) - (at.laid - at.origin) * depth, low, high);
    });
  }

  private drawLanding(at: Doorway, sim: Sim, view: Float32Array): void {
    const { compositor: c } = this;
    const { open } = at;
    const y = this.sill(at, sim);
    if (Math.abs(y - (view[1] as number)) > (view[3] as number) + LANDING.H) return;
    this.lay(this.paint.of(at.floor), "landing", {
      left: -LANDING.W / 2, scroll: -y, bump: 3.2, fog: AIR.landing, light: 0.95, lamps: 0.25 + 0.75 * open * company(y, at.floor), clip: [-FAR, FAR, y, y + LANDING.H - 0.05]
    });
    const slide = LANDING.HALF * 0.86 * open;
    const foot = y + LANDING.SILL;
    const { room, behind = 0 } = decorOf(at.floor).life;
    if (room && open > 0.02) {
      const clip = [-LANDING.HALF, LANDING.HALF, foot + behind, foot + LANDING.TALL - LANDING.HEAD] as const;
      room(this.moment(sim, at.floor, AIR.landing, clip), foot, open, at.seen, at.nth);
      if (at.nth > 1) meeting(at.floor, this.moment(sim, at.floor, AIR.landing, clip), foot, open, at.seen);
      c.handled(this.life, AIR.landing, clip, foot);
    }
    for (const side of [-1, 1]) {
      this.layHouse("door", this.leaf, {
        left: side * (LANDING.HALF + slide), mirror: side > 0, scroll: -foot, bump: 3, fog: AIR.landing, light: 0.8, lamps: 0,
        clip: [side < 0 ? -LANDING.HALF : 0, side < 0 ? 0 : LANDING.HALF, foot + 0.24, foot + LANDING.TALL - LANDING.HEAD]
      }, LEAVES);
    }
    const needle = this.paint.shelf.of(HOUSE, "needle");
    if (needle?.layer) c.piece(needle.layer, {
      x: 0, y: y + LANDING.DIAL + 0.06, angle: needleAngle(this.shown(at), c.now.time) - Math.PI / 2,
      bump: 2, fog: AIR.landing * CLEARER, light: 0.95, lamps: 0, alpha: needle.there
    });
  }

  /** Where the needle over a landing has got to. On the way down they all run backwards together. */
  private shown(at: Doorway): number {
    return at === this.here || this.falling ? this.needle.at : placeOf(at.floor);
  }

  /** Now, for whatever lives on one floor, at one depth and in one part of the world. */
  private moment({ freed }: Sim, floor: number, air: number, clip: NonNullable<LayerPlacement["clip"]>): Moment {
    const { compositor: c, life, paint } = this;
    const { time, mood, still } = c.now;
    return {
      s: life, t: time, calm: still ? 0.25 : 1, mood, freed, night: this.night, hark: this.hark, duel: this.duel,
      piece: (which, { light = 1, ...at }, drawn) => {
        const made = paint.shelf.of(floor, which);
        if (!made || made.there < 1) drawn();
        if (!made?.layer) return;
        // What has been drawn so far is behind it.
        c.alive(life, air, clip);
        c.piece(made.layer, { ...at, bump: 2.4, fog: air * CLEARER, light: light * 0.95, lamps: 0, alpha: made.there, clip });
      }
    };
  }

  /** What moves by itself on the back wall. */
  private drawWallLife(sim: Sim, view: Float32Array): void {
    this.eachFloor(sim, view, DEPTH.back, (layers, scroll, y0, y1) => {
      const { wall } = decorOf(layers.floor).life;
      if (!wall) return;
      const m = this.moment(sim, layers.floor, AIR.back, [-EDGE - 1, EDGE + 1, y0, y1]);
      eachTile(-scroll, STOREY, view, y0, y1, (top, n) => wall(m, top, wrap(-1 - n, 3), n));
      this.compositor.alive(this.life, AIR.back, [-EDGE - 1, EDGE + 1, y0, y1]);
    });
  }
  /** What hangs from the rails, in the shaft with you but well behind. */
  private drawHungLife(sim: Sim, view: Float32Array): void {
    this.eachFloor(sim, view, DEPTH.rails, (layers, scroll, y0, y1) => {
      const { hung } = decorOf(layers.floor).life;
      if (!hung) return;
      const m = this.moment(sim, layers.floor, AIR.rails, [-EDGE - 1, EDGE + 1, y0, y1]);
      eachTile(-scroll, layers.rails.height, view, y0, y1, (top, n) => hung(m, top, n));
      this.compositor.handled(this.life, AIR.rails, [-EDGE - 1, EDGE + 1, y0, y1], -scroll);
    });
  }

  /** Whoever is in the rooms on either side. */
  private drawCompany(sim: Sim, view: Float32Array): void {
    this.eachFloor(sim, view, DEPTH.near, (layers, scroll, y0, y1) => {
      const { rooms } = decorOf(layers.floor);
      const m = this.moment(sim, layers.floor, AIR.near, [-FAR, FAR, y0, y1]);
      for (const side of [-1, 1]) {
        eachTile(-scroll, STOREY, view, y0, y1, (top, n) => {
          // The left wall is the right one, two storeys up.
          const foot = top - STOREY;
          rooms[wrap(side > 0 ? n : n + 2, 3)]?.stir?.({ ...m, x: (u) => side * (EDGE + THICK + u), foot, id: n * 2 + (side > 0 ? 1 : 0), above: foot - (view[1] as number) });
        });
        const [near, far] = [EDGE + THICK, EDGE + ROOM];
        this.compositor.handled(this.life, AIR.near, side > 0 ? [near, far, y0, y1] : [-far, -near, y0, y1], -scroll);
      }
    });
  }

  /** The needles over the doors, still finding the floor as you hang there. */
  drawNeedles(s: ShapeBatch, sim: Sim, t: number): void {
    const left = 1 - (this.paint.shelf.of(HOUSE, "needle")?.there ?? 0);
    for (const at of this.ways) drawNeedle(s, this.sill(at, sim) + LANDING.DIAL, this.shown(at), at.open, t, left);
  }

  drawForeground(sim: Sim): void {
    const { hung } = this.outside;
    if (hung <= 0) return;
    this.layHouse("foreground", this.foreground, { left: -13, scroll: sim.scroll * DEPTH.foreground, bump: 1, fog: 0.05, light: 0.3, lamps: 0, alpha: 0.5 * hung, unlit: true });
  }
}

/** Everything `size` high, stacked up from `foot`, that can be seen between `y0` and `y1`: how high its top is, and which it is. */
function eachTile(foot: number, size: number, view: Float32Array, y0: number, y1: number, draw: (top: number, n: number) => void): void {
  const low = Math.max(y0, (view[1] as number) - (view[3] as number));
  const high = Math.min(y1, (view[1] as number) + (view[3] as number));
  for (let n = Math.floor((low - foot) / size); foot + n * size < high; n++) draw(foot + (n + 1) * size, n);
}
