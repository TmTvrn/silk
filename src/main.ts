import "@fontsource/im-fell-english/latin-400-italic.css";
import "@fontsource/josefin-sans/latin-300.css";
import "@fontsource/josefin-sans/latin-400.css";
import "./ui/style.css";
import { Input } from "./app/input.ts";
import type { Taught } from "./app/save.ts";
import { Save, newClimb } from "./app/save.ts";
import { SoundEngine } from "./audio/soundEngine.ts";
import { stock } from "./audio/stock.ts";
import { createContext } from "./render/engine/gl.ts";
import { Scene } from "./render/scene.ts";
import type { SimEvent } from "./sim/events.ts";
import { COCOONS_PER_FLOOR, FLOORS, instarAt } from "./sim/floors.ts";
import { Sim } from "./sim/sim.ts";
import { DT } from "./sim/tuning.ts";
import type { Difficulty, Dir, Hurt } from "./sim/types.ts";
import { utter } from "./story/speech.ts";
import { ENDINGS, FLOOR_STORY, FREED, HANGING, KEPT, LOST, MOULT, TAKEN, WAKE } from "./story/story.ts";
import { Hints } from "./ui/hints.ts";
import type { Moult } from "./ui/hud.ts";
import { Ui, clock, el } from "./ui/hud.ts";
import { Menu } from "./ui/menu.ts";
import { Voice } from "./ui/subtitles.ts";

/** Lines from a list, in a shuffled order that never says one twice running. */
function deal(lines: readonly string[]): () => string {
  let left: string[] = [];
  let last = "";
  return () => {
    if (left.length === 0) left = [...lines].filter((s) => s !== last);
    last = left.splice(Math.floor(Math.random() * left.length), 1)[0] ?? "";
    return last;
  };
}

function start(): void {
  const canvas = document.getElementById("shaft") as HTMLCanvasElement;
  const gl = createContext(canvas);
  const query = new URLSearchParams(location.search);
  /** ?qa=1 stops the clock and hands stepping to a script; ?qa=live lets the bot play in real time. */
  const qa = query.get("qa");
  let pilot: ((s: Sim) => Dir) | null = null;

  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Neither a script nor a jump to a floor by its address is anyone's climb.
  const save = new Save(calm, qa !== null || query.has("floor"));
  const { options } = save.data;

  const scene = new Scene(gl, Math.min(1.35, Math.max(0.8, Math.min(devicePixelRatio, 2) * Math.min(innerHeight, 1100) / 900)));
  const audio = new SoundEngine();
  const input = new Input(canvas);
  const voice = new Voice(el("voices"));
  const hints = new Hints(save.data.learned);
  voice.onSpeak = (u) => {
    audio.speak(u);
    scene.weaver.temper.talk = u.dur;
  };
  voice.onHush = () => {
    audio.hush();
    scene.weaver.temper.talk = 0;
  };
  hints.onLearn = () => save.write();

  let seed = Number(query.get("seed")) || (Date.now() & 0xffff);
  let climb = save.data.climb ?? newClimb("true", Math.max(0, Math.min(FLOORS.length - 1, Number(query.get("floor")) || 0)));
  /** Playing a floor off the board while another climb waits: this one is not kept. */
  let visit = false;
  /** Time already on the climb's clock when this attempt began. */
  let base = climb.time;
  let sim = new Sim(seed, { floor: climb.floor, difficulty: climb.ease, freed: climb.freed });
  let scale = Math.min(2, devicePixelRatio);
  let paused = false;
  /** After the menu, the game waits until you have hold of things again. */
  let gate: { side: Dir; t: number } | null = null;
  let title = true;
  /** Seconds since the fight ended; cards wait for the moment to land. */
  let over = -1;
  /** You asked to go again before the card was even up. */
  let eager = false;
  let killer: Hurt = "drop";
  let lastDir: Dir = 0;
  /** How long you have been holding on, at the end. */
  let holding = 0;
  /** What she has already said this climb; she does not repeat herself after a fall. */
  let said = new Set<string>();
  const nextLost = deal(LOST);
  const nextTaken = deal(TAKEN);

  // ── Putting things into effect ──────────────────────────────────────────

  const applyOptions = (): void => {
    const o = save.data.options;
    scene.camera.jolt = o.shake ? 1 : 0;
    scene.lighting.glare = o.flashes ? 1 : 0.2;
    scene.camera.reduced = !o.shake;
    hints.on = o.hints;
    audio.setLevels(o);
  };
  const setMuted = (m: boolean): void => {
    audio.unlock();
    audio.setMuted(m);
    ui.setMuted(m);
    save.data.options.muted = m;
    save.write();
  };
  const ui = new Ui(() => setMuted(!audio.muted), () => {
    audio.unlock();
    openMenu();
  });
  audio.muted = options.muted;
  ui.setMuted(options.muted);
  applyOptions();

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

  // ── Climbs ──────────────────────────────────────────────────────────────

  const bank = (): void => {
    climb.time = base + sim.stats.time;
  };
  const keep = (): void => {
    if (!visit && sim.act !== "won") save.data.climb = climb;
    save.data.reached = Math.max(save.data.reached, climb.floor);
    save.write();
  };
  /** What this floor's skin is for, if it still needs saying. */
  const lesson = (floor: number): Moult | null => {
    const n = instarAt(floor);
    const skill = ([null, "bite", "zip", "clear"] as const)[n] as Taught | null;
    return skill && !save.data.learned[skill] && hints.on ? MOULT[n] ?? null : null;
  };
  const say = (key: string, lines: readonly string[], first = 0, wait?: number): void => {
    if (said.has(key)) return;
    said.add(key);
    voice.say(lines, first, wait);
  };

  /** Begins again: at the title, on a landing, or in the thick of it. */
  const restart = (toTitle: boolean, how: { duel?: boolean; awake?: boolean } = {}): void => {
    base = climb.time;
    sim = new Sim(++seed, { floor: climb.floor, difficulty: climb.ease, freed: climb.freed, ...how });
    scene.reset(sim);
    title = toTitle;
    if (!toTitle) scene.thread.straighten();
    over = -1;
    eager = false;
    gate = null;
    paused = false;
    holding = 0;
    audio.company = climb.freed.length;
    // The key that retries is also your first swing; the title waits for a fresh one.
    if (toTitle) input.clear();
    ui.begin();
    voice.clear();
    el("voices").classList.remove("end");
    hints.begin();
    ui.title(toTitle, climb.floor);
    snap();
  };
  const toTitle = (): void => {
    menu.close();
    input.menu = false;
    visit = false;
    const old = climb.ease;
    climb = save.data.climb ?? newClimb(old === "gentle" ? "gentle" : "true");
    said = new Set();
    restart(true);
  };
  /** The first pull on the line. */
  const setOff = (): void => {
    title = false;
    scene.thread.pull();
    ui.title(false);
    if (sim.act === "sleep") return;
    if (climb.duel) sim.begin("duel");
    else greet(0.9);
  };
  /** A landing says its name, and she says her piece. */
  const greet = (first: number): void => {
    ui.arrive(sim.floor, lesson(sim.floor));
    say(`arrive${sim.floor}`, (FLOOR_STORY[sim.floor] as { arrive: readonly string[] }).arrive, first, 0.5);
  };
  const again = (): void => restart(false, { duel: climb.duel, awake: true });

  // ── The menu ────────────────────────────────────────────────────────────

  const openMenu = (): void => {
    if (menu.open || over >= 0 && sim.act === "won") return;
    if (!title) {
      paused = true;
      gate = { side: lastDir, t: 0 };
      bank();
      if (sim.act !== "won") save.write();
    }
    input.clear();
    input.menu = true;
    menu.show();
  };
  const leaveMenu = (): void => {
    menu.close();
    input.clear();
    input.menu = false;
    paused = false;
  };
  const menu = new Menu({
    save,
    playing: () => !title,
    ease: () => climb.ease,
    resume: leaveMenu,
    floor: (n) => {
      leaveMenu();
      const old = save.data.climb;
      if (old && old.floor === n) {
        climb = old;
        climb.duel = false;
        visit = false;
      } else {
        visit = old !== null;
        // Those already out stay out, so whoever is left is easy to see.
        climb = newClimb(climb.ease, n, save.data.freed);
      }
      said = new Set();
      restart(false, { awake: true });
      keep();
      greet(1.2);
    },
    fresh: (ease: Difficulty) => {
      save.data.climb = null;
      climb = newClimb(ease);
      save.write();
      leaveMenu();
      visit = false;
      said = new Set();
      restart(true);
    },
    title: () => {
      bank();
      if (!visit) keep();
      toTitle();
    },
    erase: () => {
      save.erase();
      hints.learned = save.data.learned;
      toTitle();
    },
    gentle: (on) => {
      const { larva: l } = sim;
      const was = climb.ease;
      climb.ease = on ? "gentle" : "true";
      if (was === climb.ease) return;
      if (!visit) save.data.climb = climb;
      // At once: whoever asks for this needs it now, not at the next landing.
      sim.difficulty = climb.ease;
      l.maxHp += on ? 2 : -2;
      l.hp = on ? l.hp + 2 : Math.max(1, Math.min(l.maxHp, l.hp));
      save.write();
    },
    changed: (k) => {
      applyOptions();
      if (k === "music" || k === "sound" || k === "voice") audio.sample(k);
      save.write();
    },
    tick: (on) => {
      audio.unlock();
      audio.tick(on);
    }
  });
  input.onStep = (x, y) => menu.step(x, y);
  input.onConfirm = () => menu.confirm();
  input.onBack = () => menu.back();
  input.onPause = openMenu;
  input.onMute = () => setMuted(!audio.muted);
  input.onPress = () => {
    audio.unlock();
    if (sim.act === "won") {
      if (over > 8 + told() && !menu.open) credits();
    } else if (over > 0.25) again();
    else if (sim.larva.state === "dead" && sim.larva.stateTime > 0.25) eager = true;
  };
  const credits = (): void => {
    ui.away();
    input.clear();
    input.menu = true;
    menu.roll();
  };

  // On touch screens sound may only start as a finger lifts.
  addEventListener("pointerup", () => audio.unlock());
  if (!qa) {
    addEventListener("blur", () => {
      if (!title && over < 0) openMenu();
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        audio.resume();
        return;
      }
      if (!title && over < 0) openMenu();
      audio.suspend();
    });
    addEventListener("pagehide", () => {
      if (title || sim.act === "won") return;
      bank();
      save.write();
    });
  }

  // ── What happens ────────────────────────────────────────────────────────

  const story = (n: number): (typeof FLOOR_STORY)[number] => FLOOR_STORY[n] as (typeof FLOOR_STORY)[number];
  const react = (e: SimEvent): void => {
    scene.on(e, sim);
    audio.on(e, sim);
    hints.met(e, sim);
    feel(e);
    switch (e.type) {
      case "wake":
        say("wake", WAKE, 0.5, 0.3);
        break;
      case "floor":
        bank();
        climb.floor = e.floor;
        climb.duel = false;
        keep();
        greet(1.2);
        break;
      case "climb":
        bank();
        climb.since = climb.time;
        voice.trail();
        ui.depart();
        break;
      case "duel":
        bank();
        climb.duel = true;
        keep();
        ui.depart();
        voice.hush();
        say(`duel${e.floor}`, [story(e.floor).duel], 0.5);
        break;
      case "half":
        say(`half${sim.floor}`, [story(sim.floor).half], 0.5);
        break;
      case "lift":
        if (e.on) say(`lift${sim.floor}`, [story(sim.floor).lift ?? ""].filter(Boolean), 0.8);
        break;
      case "leg": {
        bank();
        const n = FLOORS.length - 1 - e.left;
        const took = climb.time - climb.since;
        const best = save.data.floors[n] ?? 0;
        if (best === 0 || took < best) save.data.floors[n] = took;
        save.write();
        voice.hush(false);
        say(`leg${n}`, [story(n).leg], 0.45);
        break;
      }
      case "freed":
        climb.freed.push(e.id);
        if (!save.data.freed.includes(e.id)) save.data.freed.push(e.id);
        audio.company = climb.freed.length;
        keep();
        {
          const at = scene.camera.project(e.x, e.y);
          const line = FREED[e.id] ?? "";
          voice.free(line, at);
          audio.squeak(utter(line, 0.115), e.id);
          // She has noticed, after they have had their say.
          const floor = Math.floor(e.id / COCOONS_PER_FLOOR);
          if (!said.has(`taken${floor}`) && !voice.speaking) say(`taken${floor}`, [nextTaken()], 2.4);
        }
        break;
      case "hanging":
        // Nothing else is asked of you here. She goes first.
        voice.hush(false);
        voice.say(HANGING, 1.1, 4);
        el("voices").classList.add("end");
        break;
      case "letgo":
        voice.hush(false);
        break;
      case "kept":
        voice.hush(false);
        voice.say(KEPT, 1.4, 1.8);
        break;
      case "dead":
        killer = e.by;
        voice.hush(false);
        climb.falls++;
        bank();
        if (!visit) keep();
        break;
      default:
        break;
    }
  };
  const feel = (e: SimEvent): void => {
    // Whoever turned off the shaking screen would not thank us for a shaking hand.
    if (!save.data.options.shake) return;
    if (e.type === "hit" && e.damage > 0) input.rumble(0.35 + e.damage * 0.12, 0.5, 90 + e.damage * 25);
    else if (e.type === "hurt") input.rumble(0.9, 0.7, 240);
    else if (e.type === "leg") input.rumble(1, 1, 460);
    else if (e.type === "land") input.rumble(0.8, 0.2, 180);
    else if (e.type === "full") input.rumble(0, 0.35, 45);
    else if (e.type === "chew") input.rumble(0.3, 0.6, 60);
    else if (e.type === "hanging") input.rumble(0.7, 0.3, 300);
  };

  /** Holding on takes longer to tell. */
  const told = (): number => (sim.kept ? 7.6 : 0);
  const finish = (): void => {
    bank();
    const first = !save.finished;
    save.data.endings[sim.kept ? "kept" : "let"] = true;
    const whole = climb.from === 0;
    const best = save.data.best[climb.ease] ?? 0;
    if (whole && (best === 0 || climb.time < best)) save.data.best[climb.ease] = climb.time;
    if (!visit) save.data.climb = null;
    save.write();
    const note = first ? "There is another way up now, on one strand."
      : !whole ? "" : best === 0 || climb.time < best ? "your fastest yet" : `best ${clock(best)}`;
    ui.won(sim.kept ? ENDINGS.kept : ENDINGS.let, climb, note, sim.kept);
  };

  // ── Time ────────────────────────────────────────────────────────────────

  // The simulation runs at 120 Hz whatever the display does; positions are blended between steps.
  const old = { lx: 0, ly: 0, wx: 0, wy: 0, tilt: 0, scroll: 0, t: 0 };
  const snap = (): void => {
    const { larva: l, weaver: w } = sim;
    Object.assign(old, { lx: l.x, ly: l.y, wx: w.x, wy: w.y, tilt: w.tilt, scroll: sim.scroll, t: sim.time });
  };
  snap();
  let shown = 0;
  const blended = (a: number, draw: (simDt: number) => void): void => {
    const { larva: l, weaver: w } = sim;
    const now = { lx: l.x, ly: l.y, wx: w.x, wy: w.y, tilt: w.tilt, scroll: sim.scroll, t: sim.time };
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
    if (title && dir !== 0) setOff();
    lastDir = dir;
    if (sim.act === "finale" && sim.weaver.mode === "hang") holding = dir === 0 ? 0 : holding + DT;
    sim.step(dir);
    for (const e of sim.drain()) react(e);
  };

  const present = (dt: number, a: number, draw = true): void => {
    if (over >= 0 || sim.act === "won" || sim.act === "lost") {
      const was = over;
      over = Math.max(0, over) + dt;
      if (sim.act === "lost" && was < 0.06 && over >= 0.06) {
        if (eager) {
          again();
          return;
        }
        const line = nextLost();
        ui.lost(line, killer, input.touch);
        audio.speak(utter(line));
      }
      if (sim.act === "won" && was < 0) ui.quiet();
      if (sim.act === "won" && was < 4.6 + told() && over >= 4.6 + told()) finish();
      if (sim.act === "won" && was < 9 + told() && over >= 9 + told()) ui.ask(input.touch ? "tap to go on" : "any key to go on");
    }
    blended(a, (simDt) => {
      scene.update(sim, dt, simDt);
      if (draw) scene.render(sim);
      if (title && menu.open) return;
      ui.wall(scene.camera.project(-11.9, 0).x * innerWidth);
      // Words hang below you in the air, and beside you on a wall, where there is always room.
      const l = sim.larva;
      const w = sim.weaver;
      const lean: Dir = sim.act === "finale" ? 1 : l.state === "cling" ? (-l.side as Dir) : 0;
      const at = scene.camera.project(l.x + lean * 1.5, l.y - (lean ? 1.1 : 3.1));
      const want = gate && gate.side !== 0 ? (input.touch ? "hold on" : gate.side < 0 ? "hold  ←" : "hold  →")
        : title && sim.act !== "sleep" ? (input.touch ? "hold either side" : "hold  ←  or  →")
        : hints.want(sim, dt, input.touch);
      const word = ui.frame(sim, dt, want, { x: at.x * innerWidth, y: at.y * innerHeight, lean }, 1 - Math.min(0.72, holding * 0.075));
      // Hers are beside her, or in a narrow window over her, or under her when she is at the top of the frame.
      const end = sim.act === "finale" || sim.act === "won";
      const off = end ? -9.4 : w.y > 8.5 ? -5.4 : 5.2;
      voice.frame(dt, scene.camera.project(w.x, w.y + off), 62, word, end ? null : scene.camera.project(w.x, w.y).y);
    });
    audio.update(sim, title, menu.open && !title);
  };

  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    paused = true;
  });
  canvas.addEventListener("webglcontextrestored", () => location.reload());

  if (query.has("floor") && !qa) {
    title = false;
    scene.thread.straighten();
    ui.title(false);
    greet(1);
  } else ui.title(true, climb.floor);

  if (qa) {
    const live = qa === "live";
    void import("./app/qa.ts").then(({ attach }) => attach({
      sim: () => sim,
      step,
      settle: () => blended(1, (simDt) => scene.update(sim, simDt || DT, simDt)),
      present: (dt, draw) => present(dt, 1, draw),
      restart: (t) => {
        climb.duel = false;
        if (sim.act === "won") climb = newClimb(climb.ease);
        said = new Set();
        restart(t);
      },
      at: (n) => (climb = newClimb(climb.ease, n)),
      greet: () => greet(0.2),
      fly: (fn) => (pilot = live ? fn : null)
    }));
    if (!live) return;
  }

  setTimeout(stock, 700);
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
    input.poll();
    if (paused) {
      // The picture stops, the music goes on behind a door.
      audio.update(sim, title, true);
      return;
    }
    const dt = Math.min(0.05, real);
    governor(real);
    if (gate) {
      gate.t += dt;
      if (input.dir !== 0 || (gate.side === 0 && gate.t > 0.4)) gate = null;
      acc = 0;
      present(dt, 1);
      return;
    }
    acc += dt;
    while (acc >= DT) {
      step(pilot ? pilot(sim) : input.menu ? 0 : input.take());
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
