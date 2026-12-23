import "@fontsource/josefin-sans/latin-300.css";
import "@fontsource/josefin-sans/latin-400.css";
import "./style.css";
import { Audio } from "./audio.ts";
import { Input } from "./input.ts";
import { createContext } from "./render/gl.ts";
import { Scene } from "./render/scene.ts";
import { Sim } from "./sim/sim.ts";
import { DT } from "./sim/tuning.ts";
import type { Attack, Dir, Hurt, SimEvent } from "./sim/types.ts";
import { Ui } from "./ui.ts";

const store = {
  get(k: string): string | null {
    try {
      return localStorage.getItem(`silk.${k}`);
    } catch {
      return null;
    }
  },
  set(k: string, v: string): void {
    try {
      localStorage.setItem(`silk.${k}`, v);
    } catch {
      // Private windows: play on without a record.
    }
  }
};

function start(): void {
  const canvas = document.getElementById("shaft") as HTMLCanvasElement;
  const gl = createContext(canvas);
  const query = new URLSearchParams(location.search);
  /** ?qa=1 stops the clock and hands stepping to a script; ?qa=live lets the bot play in real time. */
  const qa = query.get("qa");
  let pilot: ((s: Sim) => Dir) | null = null;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  const scene = new Scene(gl, Math.min(1.35, Math.max(0.8, Math.min(devicePixelRatio, 2) * Math.min(innerHeight, 1100) / 900)));
  const audio = new Audio();
  const input = new Input(canvas);
  scene.reduced = calm.matches;
  calm.addEventListener("change", () => (scene.reduced = calm.matches));

  let seed = Number(query.get("seed")) || (Date.now() & 0xffff);
  /** Where the climb goes on from after a fall. */
  let floor = Number(query.get("floor")) || 0;
  let sim = new Sim(seed, { floor });
  let scale = Math.min(2, devicePixelRatio);
  let paused = false;
  let title = true;
  /** Seconds since the fight ended; cards wait for the moment to land. */
  let over = -1;
  let killer: Hurt = "drop";

  const ui = new Ui(() => setMuted(!audio.muted));
  const setMuted = (m: boolean): void => {
    audio.unlock();
    audio.setMuted(m);
    ui.setMuted(m);
    store.set("muted", m ? "1" : "0");
  };
  audio.muted = store.get("muted") === "1";
  ui.setMuted(audio.muted);
  ui.title(true);
  if (floor > 0) scene.unravel = 1;

  const fit = (): void => {
    // More than this many pixels is spent on nothing the eye can find in fog.
    const k = Math.min(scale, Math.sqrt(3.4e6 / Math.max(1, innerWidth * innerHeight)));
    const w = Math.max(1, Math.round(innerWidth * k));
    const h = Math.max(1, Math.round(innerHeight * k));
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w;
    canvas.height = h;
    scene.resize(w, h);
  };
  fit();
  addEventListener("resize", fit);

  const restart = (toTitle: boolean): void => {
    if (sim.scene === "won") floor = 0;
    sim = new Sim(++seed, { floor });
    scene.reset(sim);
    title = toTitle;
    if (!toTitle || floor > 0) scene.unravel = 1;
    over = -1;
    // The key that retries is also your first swing; the title waits for a fresh one.
    if (toTitle) input.clear();
    ui.begin();
    ui.title(toTitle);
    snap();
  };

  const setPaused = (on: boolean): void => {
    if (paused === on || (on && (title || over >= 0))) return;
    paused = on;
    ui.paused(on, input.touch);
    if (on) audio.suspend();
    else audio.resume();
  };
  input.onPress = () => {
    audio.unlock();
    if (paused) setPaused(false);
    else if (over > (sim.scene === "won" ? 5.2 : 0.75)) restart(sim.scene === "won");
  };
  input.onPause = () => setPaused(!paused);
  input.onMute = () => setMuted(!audio.muted);
  // On touch screens sound may only start as a finger lifts.
  addEventListener("pointerup", () => {
    if (!paused) audio.unlock();
  });
  addEventListener("blur", () => setPaused(true));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      setPaused(true);
      audio.suspend();
    } else if (!paused) audio.resume();
  });

  const react = (e: SimEvent): void => {
    scene.on(e, sim);
    audio.on(e, sim);
    if (e.k === "floor") floor = e.floor;
    if (e.k === "splat" || (e.k === "hit" && e.counter)) ui.spent("spit");
    else if (e.k === "land") ui.spent("drop");
    else if (e.k === "tore" || e.k === "burst" || e.k === "leap") ui.met(e, sim);
    else if (e.k === "yank") ui.spent("yank" satisfies Attack);
    else if (e.k === "dead") {
      killer = e.by;
      ui.teachAgain(e.by);
    }
  };

  // The simulation runs at 120 Hz whatever the display does; positions are blended between steps.
  const old = { lx: 0, ly: 0, wx: 0, wy: 0, tilt: 0, scroll: 0, t: 0 };
  const snap = (): void => {
    const { larva: l, weaver: w } = sim;
    Object.assign(old, { lx: l.x, ly: l.y, wx: w.x, wy: w.y, tilt: w.tilt, scroll: sim.scroll, t: sim.t });
  };
  snap();
  let shown = 0;
  const blended = (a: number, draw: (simDt: number) => void): void => {
    const { larva: l, weaver: w } = sim;
    const now = { lx: l.x, ly: l.y, wx: w.x, wy: w.y, tilt: w.tilt, scroll: sim.scroll, t: sim.t };
    const mix = (k: keyof typeof old): number => old[k] + (now[k] - old[k]) * a;
    // A teleport (new scene) is not a movement.
    const jump = Math.hypot(now.lx - old.lx, now.ly - old.ly) > 3;
    if (!jump) [l.x, l.y] = [mix("lx"), mix("ly")];
    [w.x, w.y, w.tilt, sim.scroll] = [mix("wx"), mix("wy"), mix("tilt"), mix("scroll")];
    scene.lag = now.scroll - sim.scroll;
    const t = mix("t");
    const simDt = Math.max(0, Math.min(0.05, t - shown));
    shown = t;
    draw(simDt);
    [l.x, l.y, w.x, w.y, w.tilt, sim.scroll] = [now.lx, now.ly, now.wx, now.wy, now.tilt, now.scroll];
  };

  const step = (dir: Dir): void => {
    snap();
    if (title && dir !== 0) {
      title = false;
      scene.pull();
      ui.title(false);
    }
    sim.step(dir);
    for (const e of sim.drain()) react(e);
  };

  const present = (dt: number, a: number, draw = true): void => {
    if (over >= 0 || sim.scene === "won" || sim.scene === "lost") {
      const was = over;
      over = Math.max(0, over) + dt;
      if (sim.scene === "lost" && was < 0.55 && over >= 0.55) ui.lost(killer, sim, input.touch);
      if (sim.scene === "won" && was < 4.6 && over >= 4.6) {
        const best = Number(store.get("best")) || 0;
        const time = sim.stats.time;
        ui.won(time, best || time, best === 0, sim.stats.hurts === 0, input.touch);
        if (best === 0 || time < best) store.set("best", String(time));
      }
    }
    blended(a, (simDt) => {
      scene.setScroll(sim.scroll);
      scene.update(sim, dt, simDt);
      if (draw) scene.render(sim);
      // Words hang below you in the air, and beside you on a wall, where there is always room.
      const l = sim.larva;
      const lean: Dir = sim.scene === "finale" ? 1 : l.state === "cling" ? (-l.side as Dir) : 0;
      const at = scene.project(l.x + lean * 1.5, l.y - (lean ? 1.1 : 3.1));
      ui.frame(sim, dt, { x: at.x * innerWidth, y: at.y * innerHeight, lean }, input.touch);
    });
    audio.frame(sim, title);
  };

  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    paused = true;
  });
  canvas.addEventListener("webglcontextrestored", () => location.reload());

  if (qa) {
    const live = qa === "live";
    void import("./qa.ts").then(({ attach }) => attach({
      sim: () => sim,
      step,
      settle: () => blended(1, (simDt) => scene.update(sim, simDt || DT, simDt)),
      present: (dt, draw) => present(dt, 1, draw),
      restart,
      at: (n) => (floor = n),
      fly: (fn) => (pilot = live ? fn : null)
    }));
    if (!live) return;
  }

  let last = performance.now();
  let acc = 0;
  // If the machine cannot keep up, trade sharpness for smoothness, but only while that
  // helps: a phone capped at 30 frames a second is not slow, and should stay sharp.
  let count = -60; // the first second is loading, not playing
  let spent = 0;
  let before = 0;
  let settled = false;
  const governor = (real: number): void => {
    if (settled || real > 0.25) return;
    if (count++ < 0) return;
    spent += real;
    if (count < 60) return;
    const mean = spent / count;
    count = spent = 0;
    if (before && mean > before * 0.88) {
      scale /= 0.78;
      settled = true;
    } else if (mean > 0.0215 && scale > 0.6) {
      before = mean;
      scale *= 0.78;
    } else {
      before = 0;
      return;
    }
    fit();
  };
  const loop = (now: number): void => {
    requestAnimationFrame(loop);
    const real = (now - last) / 1000;
    last = now;
    if (paused) return;
    const dt = Math.min(0.05, real);
    governor(real);
    input.poll();
    acc += dt;
    while (acc >= DT) {
      step(pilot ? pilot(sim) : input.dir);
      acc -= DT;
    }
    present(dt, acc / DT);
  };
  requestAnimationFrame(loop);
}

try {
  start();
} catch (err) {
  console.error(err);
  document.body.classList.add("broken");
}
