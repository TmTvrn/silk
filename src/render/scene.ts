import type { Point } from "../shared/point.ts";
import type { SimEvent } from "../sim/events.ts";
import { dispatch } from "../sim/events.ts";
import type { Sim } from "../sim/sim.ts";
import { Camera } from "./camera.ts";
import { drawDustMotes, dustFootfalls, grindLift } from "./effects/dust.ts";
import { FallingThorns } from "./effects/fallingThorns.ts";
import { FreedMoths } from "./effects/freedMoths.ts";
import { wearAway } from "./effects/hardships.ts";
import { Impact } from "./effects/impact.ts";
import { Particles } from "./effects/particles.ts";
import type { Cast } from "./effects/reactions/reactions.ts";
import { REACTIONS } from "./effects/reactions/reactions.ts";
import { Streaks } from "./effects/streaks.ts";
import { Trail } from "./effects/trail.ts";
import { Compositor } from "./engine/compositor.ts";
import type { GL } from "./engine/gl.ts";
import { ShapeBatch } from "./engine/shapeBatch.ts";
import { FinaleView } from "./finale/finaleView.ts";
import { Hotel } from "./hotel/hotel.ts";
import { LarvaRig } from "./larva/larvaRig.ts";
import { Lighting } from "./lighting.ts";
import { PLUCKS } from "./line/plucks.ts";
import { Thread } from "./line/thread.ts";
import { Residents } from "./props/residents.ts";
import { drawBolts } from "./props/slime/spitting.ts";
import { Tenants } from "./tenants/tenants.ts";
import type { Depth, Stage } from "./stage/stage.ts";
import type { Troupe } from "./stage/troupe.ts";
import type { Puppet } from "./weaver/puppet/puppet.ts";
import { WeaverRig } from "./weaver/weaverRig.ts";

/**
 * Everything you see. This is only the order of things: what moves before what,
 * and what is drawn over what. How each of them looks is in its own file.
 */
export class Scene implements Cast {
  readonly camera = new Camera();
  readonly lighting = new Lighting();
  weaver = new WeaverRig();
  readonly larva = new LarvaRig(0, -3.6);
  readonly thread = new Thread();
  readonly particles = new Particles();
  readonly trail = new Trail();
  readonly impact = new Impact();
  readonly streaks = new Streaks();
  readonly fallingThorns = new FallingThorns();
  readonly freedMoths = new FreedMoths();
  readonly residents = new Residents();
  /** Those on the other side of the wall. */
  private readonly tenants: Tenants;
  /** How far the drawn shaft is behind the simulated one, between two steps of it. */
  lag = 0;
  private readonly finale = new FinaleView();
  private readonly gl: GL;
  private readonly compositor: Compositor;
  private readonly shapes: ShapeBatch;
  private readonly hotel: Hotel;
  private time = 0;
  /** The Weaver in the round, once she is here. */
  private puppet: Puppet | null = null;
  /** Settled when she is, or when it is known that she is not coming. */
  readonly dressed: Promise<void>;
  /** Where everything modelled stands, once there is one; and everybody on it who is not her. */
  private stage: Stage | null = null;
  private troupe: Troupe | null = null;
  private readonly waiting: (() => void)[] = [];
  private tooMuch = false;

  constructor(gl: GL, quality: number) {
    this.gl = gl;
    this.compositor = new Compositor(gl);
    this.shapes = new ShapeBatch(gl);
    this.hotel = new Hotel(gl, this.compositor, this.shapes, quality);
    this.tenants = new Tenants(gl, this.shapes);
    this.dressed = this.sendForHer();
  }

  /** It is a few megabytes, and the game does not wait for it: until each of them comes, or without them, they are drawn. */
  private async sendForHer(): Promise<void> {
    try {
      const { Stage } = await import("./stage/stage.ts");
      const stage = (this.stage = new Stage(this.gl, () => new Promise((calm) => this.waiting.push(calm))));
      const { Puppet } = await import("./weaver/puppet/puppet.ts");
      this.puppet = await Puppet.hire(stage);
      const { Troupe } = await import("./stage/troupe.ts");
      this.troupe = new Troupe(stage, { larva: this.larva, residents: this.residents, tenants: this.tenants, freedMoths: this.freedMoths, fallingThorns: this.fallingThorns, finale: this.finale });
      await this.troupe.here;
    } catch (err) {
      console.warn("Some of them stay as drawn.", err);
    }
  }

  resize(w: number, h: number): void {
    this.camera.resize(w, h);
    this.compositor.resize(w, h);
  }

  /** A new fight keeps the painted shaft and resets everything alive. */
  reset(sim: Sim): void {
    this.weaver = new WeaverRig();
    this.larva.place(sim.larva.x, sim.larva.y);
    this.camera.reset();
    this.thread.reset();
    this.finale.reset();
    for (const effect of [this.particles, this.trail, this.impact, this.fallingThorns, this.freedMoths, this.residents, this.tenants]) effect.clear();
    this.streaks.stop();
    this.hotel.reset(sim);
    this.lighting.reset(sim);
  }

  on(event: SimEvent, sim: Sim): void {
    dispatch(REACTIONS, event, this, sim);
    dispatch(PLUCKS, event, this.thread, sim);
    this.residents.on(event);
    this.tenants.on(event);
  }

  /** `dt` is time in the room; `simDt` is time in the fight, which stops for a blow. */
  update(sim: Sim, dt: number, simDt: number): void {
    const { camera, lighting, particles, streaks, weaver } = this;
    this.time += dt;
    // Putting her together takes a moment, and nobody should lose a leap to it.
    if (sim.act !== "fight" || sim.phase === "rest") {
      this.waiting.shift()?.();
      if (this.tooMuch) this.dismiss();
    }
    weaver.update(sim, simDt);
    this.puppet?.update(sim, weaver, dt, simDt);
    this.larva.update(sim, this.thread.lead, simDt);

    particles.update(simDt, sim.scrollV);
    streaks.update(sim.scrollV, dt);
    this.trail.update(sim.larva, simDt);
    this.impact.update(dt);
    this.fallingThorns.update(simDt);
    this.freedMoths.update(sim.larva, sim.scrollV, simDt);
    this.residents.update(sim, camera.reduced, simDt);
    grindLift(sim.lift, particles, camera.y - 17, lighting.mood.warm, dt);
    wearAway(sim, particles, simDt);
    dustFootfalls(weaver.footfalls, particles, camera);

    this.hotel.update(sim, dt);
    lighting.update(sim, dt);
    this.finale.update(sim, camera.reduced, dt);
    camera.update(sim, streaks.rush, dt);
    this.thread.shows = weaver.night.shows;
    this.thread.update(sim, this.mouthHand, this.larva.hold, dt, simDt);
    this.tenants.update(sim, this.hotel.stretches(sim), camera.view, camera.reduced, dt);
    const met = this.tenants.greeting();
    if (met) this.larva.greet(met.x, met.y);
    this.troupe?.update(sim, camera, dt, simDt);
  }

  /** She is more than this machine can carry: from the next quiet moment she is drawn with a pen, which costs next to nothing. */
  drawHer(): void {
    this.tooMuch = true;
  }
  private dismiss(): void {
    this.troupe?.dismiss();
    this.puppet = this.troupe = this.stage = null;
    this.waiting.length = 0;
  }

  /** Where your line is held. */
  private get mouthHand(): Point {
    return this.puppet?.mouth ?? this.weaver.mouthHand;
  }

  render(sim: Sim): void {
    const { camera, compositor, finale, hotel, lighting, shapes, time } = this;
    camera.frame(time);
    const { view } = camera;
    const { drawingBufferWidth: w, drawingBufferHeight: h } = this.gl;
    const mood = lighting.now(time);
    const lights = lighting.lights(sim, this.thread.gold, finale.light(mood.moon), hotel.light(sim, mood));

    compositor.begin({ view, mood, lights, danger: lighting.shadow(sim), time, still: camera.reduced });
    hotel.drawFar(sim, view);
    // One picture does for every floor in sight.
    const rooms = this.stage?.photograph("rooms", view, w, h, mood, lights) ?? null;
    if (this.stage) compositor.resume();
    this.tenants.draw(compositor, rooms);
    hotel.drawNear(sim, view);
    shapes.begin();
    this.weaver.light(mood, camera.reduced);
    const flush = (): void => shapes.flush(view, camera.pixel, mood, lights, time);
    /** Lays in whoever is modelled at one depth, over everything drawn so far. */
    const lay = (depth: Depth): void => {
      if (!this.stage?.peopled(depth)) return;
      flush();
      const taken = this.stage.photograph(depth, view, w, h, mood, lights);
      if (taken) compositor.figure(taken);
      else compositor.resume();
      shapes.begin();
    };
    this.drawShapes(shapes, sim, lay);
    flush();
    hotel.drawForeground(sim);
    compositor.finish(w, h, lighting.drained * 0.85, lighting.closed);
  }

  /** Back to front. `lay` lays in whoever is modelled at a depth. */
  private drawShapes(s: ShapeBatch, sim: Sim, lay: (depth: Depth) => void): void {
    const { moon } = this.lighting.mood;
    const { camera, finale, lag, larva, residents, time, weaver } = this;
    residents.look(camera);
    const herself = !finale.hidesWeaver(sim);
    this.hotel.drawNeedles(s, sim, time);
    finale.drawRoof(s, sim, this.lighting.mood.moon);
    s.offsetY = lag;
    residents.drawSlime(s, sim);
    s.offsetY = 0;
    if (herself) weaver.drawBackdrop(s, sim, residents.view);
    // While she is still arriving, the drawing is under her.
    const drawn = herself && (this.puppet?.there ?? 0) < 1;
    if (drawn) weaver.drawBehind(s, sim);

    // What is fixed to the shaft goes past with the painted walls, not with the last step of the game.
    s.offsetY = lag;
    residents.drawWreckage(s, sim);
    residents.drawGuests(s, sim);
    residents.drawCocoons(s, sim);
    residents.drawBrood(s, sim);
    residents.drawThorns(s, sim);
    s.offsetY = 0;
    lay("shaft");
    s.offsetY = lag;
    residents.drawOverShaft(s, sim);
    s.offsetY = 0;

    residents.drawAim(s, sim);
    if (drawn) weaver.drawFront(s, sim);
    if (herself && this.puppet) {
      weaver.drawUnder(s, sim, this.puppet);
      lay("her");
      weaver.drawOver(s, sim, this.puppet);
    }
    residents.drawLanterns(s, sim, lag);
    this.fallingThorns.draw(s);
    residents.drawFalling(s);
    lay("front");
    residents.drawOverFront(s, sim, lag);
    this.thread.draw(s, sim, this.mouthHand, finale.morning, time);
    this.trail.draw(s);
    this.streaks.draw(s, sim.scroll, camera, this.lighting.mood.moon);
    weaver.drawSevered(s, this.puppet !== null);
    drawBolts(s, sim.bolts, time);
    finale.drawKeeping(s, sim, moon, time);
    if (!finale.hidesLarva(sim)) larva.draw(s, sim, time);
    if (!finale.hidesLarva(sim)) {
      lay("you");
      larva.drawOver(s, sim, time);
      weaver.drawDay(s, sim);
    }
    this.freedMoths.draw(s);
    finale.drawMorning(s, sim, this.lighting.mood.moon);
    lay("air");
    this.particles.draw(s);
    this.impact.draw(s);
    drawDustMotes(s, sim.scroll, this.streaks.rush, camera.reduced, moon, time);
  }
}
