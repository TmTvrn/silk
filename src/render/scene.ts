import type { SimEvent } from "../sim/events.ts";
import { dispatch } from "../sim/events.ts";
import type { Sim } from "../sim/sim.ts";
import { Camera } from "./camera.ts";
import { drawDustMotes, dustFootfalls, grindLift } from "./effects/dust.ts";
import { FallingThorns } from "./effects/fallingThorns.ts";
import { FreedMoths } from "./effects/freedMoths.ts";
import { Impact } from "./effects/impact.ts";
import { Particles } from "./effects/particles.ts";
import type { Cast } from "./effects/reactions/reactions.ts";
import { REACTIONS } from "./effects/reactions/reactions.ts";
import { Streaks } from "./effects/streaks.ts";
import { Trail } from "./effects/trail.ts";
import type { Rgb } from "./engine/colour.ts";
import { Compositor } from "./engine/compositor.ts";
import type { GL } from "./engine/gl.ts";
import { ShapeBatch } from "./engine/shapeBatch.ts";
import { FinaleView } from "./finale/finaleView.ts";
import { Hotel } from "./hotel/hotel.ts";
import { LarvaRig } from "./larva/larvaRig.ts";
import { Lighting } from "./lighting.ts";
import { PLUCKS } from "./line/plucks.ts";
import { Thread } from "./line/thread.ts";
import { drawBarriers } from "./props/barriers.ts";
import { drawLift } from "./props/lift.ts";
import { Residents } from "./props/residents.ts";
import { drawBolts } from "./props/slime/spitting.ts";
import { Tenants } from "./tenants/tenants.ts";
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

  constructor(gl: GL, quality: number) {
    this.gl = gl;
    this.compositor = new Compositor(gl);
    this.shapes = new ShapeBatch(gl);
    this.hotel = new Hotel(gl, this.compositor, this.shapes, quality);
    this.tenants = new Tenants(gl, this.shapes);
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
    weaver.update(sim, simDt);
    this.larva.update(sim, this.thread.lead, simDt);

    particles.update(simDt, sim.scrollV);
    streaks.update(sim.scrollV, dt);
    this.trail.update(sim.larva, simDt);
    this.impact.update(dt);
    this.fallingThorns.update(simDt);
    this.freedMoths.update(sim.larva, sim.scrollV, simDt);
    this.residents.update(sim, camera.reduced, simDt);
    grindLift(sim.lift, particles, camera.y - 17, lighting.mood.warm, dt);
    dustFootfalls(weaver.footfalls, particles, camera);

    this.hotel.update(sim, dt);
    lighting.update(sim, dt);
    this.finale.update(sim, camera.reduced, dt);
    camera.update(sim, streaks.rush, dt);
    this.thread.update(sim, weaver.mouthHand, this.larva.hold, dt, simDt);
    this.tenants.update(sim, this.hotel.stretches(sim), camera.view, camera.reduced, dt);
    const met = this.tenants.greeting();
    if (met) this.larva.greet(met.x, met.y);
  }

  render(sim: Sim): void {
    const { camera, compositor, finale, hotel, lighting, shapes, time } = this;
    camera.frame(time);
    const { view } = camera;
    const mood = lighting.now(time);
    const lights = lighting.lights(sim, this.thread.gold, finale.light(sim, mood.moon), hotel.light(sim, mood));

    compositor.begin({ view, mood, lights, danger: lighting.shadow(sim), time, still: camera.reduced });
    hotel.drawFar(sim, view);
    this.tenants.draw(compositor);
    hotel.drawNear(sim, view);
    shapes.begin();
    this.weaver.light(mood, camera.reduced);
    this.drawShapes(shapes, sim, mood.moon);
    shapes.flush(view, camera.pixel, mood, lights, time);
    hotel.drawForeground(sim);
    compositor.finish(this.gl.drawingBufferWidth, this.gl.drawingBufferHeight, lighting.drained * 0.85);
  }

  /** Back to front. */
  private drawShapes(s: ShapeBatch, sim: Sim, moon: Rgb): void {
    const { camera, finale, lag, larva, residents, time, weaver } = this;
    residents.look(camera);
    const herself = !finale.hidesWeaver(sim);
    this.hotel.drawNeedles(s, sim, time);
    finale.drawRoof(s, sim, this.lighting.mood.moon);
    s.offsetY = lag;
    residents.drawSlime(s, sim);
    s.offsetY = 0;
    if (herself) weaver.drawBehind(s, sim);

    // What is fixed to the shaft goes past with the painted walls, not with the last step of the game.
    s.offsetY = lag;
    if (sim.lift) drawLift(s, sim.lift, sim.floor, time, camera.y - camera.halfHeight);
    drawBarriers(s, sim.barriers, sim.floor, time);
    residents.drawCocoons(s, sim);
    residents.drawBrood(s, sim);
    residents.drawThorns(s, sim);
    s.offsetY = 0;

    residents.drawAim(s, sim);
    if (herself) weaver.drawFront(s, sim);
    residents.drawLanterns(s, sim, lag);
    this.fallingThorns.draw(s);
    residents.drawFalling(s);
    this.thread.draw(s, sim, weaver.mouthHand, finale.morning, time);
    this.trail.draw(s);
    this.streaks.draw(s, sim.scroll, camera, this.lighting.mood.moon);
    weaver.drawSevered(s);
    drawBolts(s, sim.bolts, time);
    finale.drawKeeping(s, sim, moon, time);
    if (!finale.hidesLarva(sim)) larva.draw(s, sim, time);
    this.freedMoths.draw(s);
    finale.drawMorning(s, sim, this.lighting.mood.moon);
    this.particles.draw(s);
    this.impact.draw(s);
    drawDustMotes(s, sim.scroll, this.streaks.rush, camera.reduced, moon, time);
  }
}
