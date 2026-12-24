import type { Sim } from "../sim/sim.ts";
import { DT } from "../sim/tuning.ts";
import type { Dir } from "../sim/types.ts";
import type { Game } from "./game.ts";
import type { Resolution } from "./resolution.ts";

/** Real time in, steps of 120 Hz out, and a picture of wherever that leaves you. */
export class Loop {
  /** Has the controls instead of you, if it is there. */
  pilot: ((sim: Sim) => Dir) | null = null;
  private readonly game: Game;
  private readonly resolution: Resolution;
  private last = 0;
  /** Seconds not yet simulated. */
  private owed = 0;
  private over = false;

  constructor(game: Game, resolution: Resolution) {
    this.game = game;
    this.resolution = resolution;
  }

  /** For good: there is nothing left to draw on. */
  stop(): void {
    this.over = true;
  }
  start(): void {
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  private readonly frame = (now: number): void => {
    if (this.over) return;
    requestAnimationFrame(this.frame);
    const { game } = this;
    const real = (now - this.last) / 1000;
    this.last = now;
    game.input.poll();
    if (game.pause.stopped) {
      game.playOn();
      return;
    }
    const dt = Math.min(0.05, real);
    this.resolution.measure(real);
    if (game.pause.holds(game.input.dir, dt)) {
      this.owed = 0;
      game.present(dt, 1);
      return;
    }
    this.owed += dt;
    while (this.owed >= DT) {
      const mine = !this.pilot && !game.input.menu;
      game.sim.control.again = mine && game.input.again;
      game.step(this.pilot ? this.pilot(game.sim) : mine ? game.input.take() : 0, mine && game.input.reel);
      this.owed -= DT;
    }
    game.present(dt, this.owed / DT);
  };
}
