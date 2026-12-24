/** Two sides to grip, and up to take in silk. */
import type { Dir } from "../sim/types.ts";
import type { Latch } from "./latch.ts";

const KEYS: Record<string, -1 | 1> = {
  ArrowLeft: -1, KeyA: -1, KeyQ: -1, ArrowRight: 1, KeyD: 1
};
type Step = -1 | 0 | 1;
/** In the menu there is also up and down. */
const STEPS: Record<string, readonly [Step, Step]> = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0], KeyQ: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1], KeyZ: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1]
};
/** Standard pad buttons. */
const PAD = { A: 0, B: 1, START: 9, UP: 12, DOWN: 13 } as const;
/** The d-pad, and either shoulder on that side. */
const PAD_LEFT = [14, 4, 6];
const PAD_RIGHT = [15, 5, 7];
/** How far a stick goes over before it counts, and how far back before it stops counting. */
const STICK = { ON: 0.4, OFF: 0.25 } as const;
/** Pixels past the middle of the screen before a finger already down has changed sides. A thumb at rest wanders. */
const MIDDLE = 24;

export class Input {
  touch = matchMedia("(pointer: coarse)").matches;
  /** Any deliberate press; used to dismiss cards and unlock sound. */
  onPress: () => void = () => undefined;
  onPause: () => void = () => undefined;
  onMute: () => void = () => undefined;
  /** While the menu is open: sideways, down. */
  onStep: (x: Step, y: Step) => void = () => undefined;
  onConfirm: () => void = () => undefined;
  onBack: () => void = () => undefined;
  /** The menu has the controls. */
  menu = false;
  private held: { id: string; dir: -1 | 1 }[] = [];
  /** Holds on for you between taps, if you like it that way. */
  latch: Latch | null = null;
  private readonly up = new Set<string>();
  private readonly starts = new Map<string, number>();

  get reel(): boolean {
    return this.up.size > 0 || this.padWas.y === -1;
  }

  private padDir: Dir = 0;
  /** Whether the way you are holding is an older hold, showing through since a newer one was lifted. By hand, and on a pad. */
  private older = false;
  private padOlder = false;
  private padWas = { a: false, b: false, s: false, l: false, r: false, x: 0 as Step, y: 0 as Step };
  /** When a direction held in the menu moves again. */
  private padT = 0;
  /** The pad being played on, if that is what is being played on. */
  private pad: Gamepad | null = null;
  /** A press too short to have been seen by any step still counts for one. */
  private tap: Dir = 0;

  constructor(surface: HTMLElement) {
    addEventListener("keydown", (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      this.pad = null;
      if (this.menu) this.menuKey(e);
      else this.playKey(e);
    });
    addEventListener("keyup", (e) => this.lift(e.code));
    addEventListener("blur", () => this.clear());
    surface.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (this.menu || e.button > 0) return;
      this.pad = null;
      this.touch = e.pointerType !== "mouse";
      const id = `p${e.pointerId}`;
      this.press(id, e.clientX < innerWidth / 2 ? -1 : 1);
      this.starts.set(id, e.clientY);
      this.onPress();
    });
    surface.addEventListener("pointermove", (e) => {
      const id = "p" + e.pointerId;
      const start = this.starts.get(id);
      if (start !== undefined && start - e.clientY > 48) {
        this.lift(id);
        this.up.add(id);
        this.latch?.clear();
        return;
      }
      const h = this.held.find((p) => p.id === id);
      if (h && (e.clientX - innerWidth / 2) * -h.dir > MIDDLE) this.press(h.id, h.dir > 0 ? -1 : 1);
    });
    for (const n of ["pointerup", "pointercancel"] as const) addEventListener(n, (e) => this.lift(`p${e.pointerId}`));
    surface.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  private playKey(e: KeyboardEvent): void {
    if (STEPS[e.code]?.[1] === -1) {
      e.preventDefault();
      if (!e.repeat) {
        this.touch = false;
        this.up.add(e.code);
        this.latch?.clear();
        this.onPress();
      }
      return;
    }
    const dir = KEYS[e.code];
    if (dir) {
      e.preventDefault();
      this.touch = false;
      if (e.repeat) return;
      this.press(e.code, dir);
      this.onPress();
    } else if (e.repeat) return;
    else if (e.code === "Escape" || e.code === "KeyP") this.onPause();
    else if (e.code === "KeyM") this.onMute();
    else if (e.code === "Space" || e.code === "Enter") {
      // Leave the footer buttons usable from the keyboard.
      if (e.target instanceof HTMLElement && e.target.closest("a,button")) return;
      e.preventDefault();
      this.onPress();
    } else if (e.key.length === 1 || e.key.startsWith("Arrow")) this.onPress();
  }

  private menuKey(e: KeyboardEvent): void {
    const step = STEPS[e.code];
    if (step) {
      e.preventDefault();
      this.onStep(...step);
    } else if (e.code === "Space" || e.code === "Enter") {
      e.preventDefault();
      if (!e.repeat) this.onConfirm();
    } else if (e.repeat) return;
    else if (e.code === "Escape" || e.code === "Backspace" || e.code === "KeyP") {
      e.preventDefault();
      this.onBack();
    } else if (e.code === "KeyM") this.onMute();
  }

  private press(id: string, dir: -1 | 1): void {
    if (this.latch) {
      this.latch.press(dir);
      return;
    }
    this.held = this.held.filter((h) => h.id !== id);
    this.held.push({ id, dir });
    this.tap = dir;
    this.older = false;
  }
  private lift(id: string): void {
    this.up.delete(id);
    this.starts.delete(id);
    const was = this.held.at(-1);
    this.held = this.held.filter((h) => h.id !== id);
    const now = this.held.at(-1);
    if (was && now && was.dir !== now.dir) this.older = true;
  }
  clear(): void {
    this.up.clear();
    this.starts.clear();
    this.held = [];
    this.tap = 0;
    this.latch?.clear();
  }

  /** The most recent press wins, so you can roll from one side to the other. */
  get dir(): Dir {
    if (this.latch) return this.latch.side;
    return this.held[this.held.length - 1]?.dir ?? this.padDir;
  }
  /** Whether that is an older press again, not a new one. */
  get again(): boolean {
    if (this.latch) return false;
    return this.held.length ? this.older : this.padOlder;
  }
  /** The direction for the next step of the game. */
  take(): Dir {
    if (this.latch) return this.latch.take();
    const t = this.tap;
    this.tap = 0;
    return this.dir || t;
  }

  poll(): void {
    const was = this.padWas;
    const now = { a: false, b: false, s: false, l: false, r: false, x: 0 as Step, y: 0 as Step };
    const pads = navigator.getGamepads?.() ?? [];
    const { pad: mine } = this;
    if (mine && !pads.some((p) => p?.connected && p.index === mine.index)) {
      // Its battery went, or its lead came out. That is not letting go.
      this.pad = null;
      if (!this.menu) this.onPause();
    }
    for (const pad of pads) {
      if (!pad?.connected) continue;
      const on = (n: number): boolean => pad.buttons[n]?.pressed ?? false;
      const [ax, ay] = [pad.axes[0] ?? 0, pad.axes[1] ?? 0];
      const l = ax < -(was.l ? STICK.OFF : STICK.ON) || PAD_LEFT.some(on);
      const r = ax > (was.r ? STICK.OFF : STICK.ON) || PAD_RIGHT.some(on);
      const y: Step = ay < -0.5 || on(PAD.UP) ? -1 : ay > 0.5 || on(PAD.DOWN) ? 1 : 0;
      if (l || r || y || on(PAD.A) || on(PAD.B) || on(PAD.START)) this.pad = pad;
      now.l ||= l;
      now.r ||= r;
      now.y ||= y;
      now.a ||= on(PAD.A);
      now.b ||= on(PAD.B);
      now.s ||= on(PAD.START);
    }
    // Both at once: the later one, as with the keys.
    if (now.l && now.r) now.x = was.l === was.r ? was.x || -1 : was.l ? 1 : -1;
    else now.x = now.l ? -1 : now.r ? 1 : 0;
    this.padWas = now;
    const [a, b, s] = [now.a && !was.a, now.b && !was.b, now.s && !was.s];
    if (this.menu) {
      this.padDir = 0;
      const t = performance.now();
      const turned = now.x !== was.x || now.y !== was.y;
      if ((now.x || now.y) && (turned || t > this.padT)) {
        this.padT = t + (turned ? 380 : 130);
        // A stick is never pushed quite straight: up and down win.
        this.onStep(now.y ? 0 : now.x, now.y);
      }
      if (a) this.onConfirm();
      else if (b || s) this.onBack();
      return;
    }
    const pushed = now.x !== 0 && was.x !== now.x;
    if (pushed) this.padOlder = was.l && was.r;
    if (pushed && this.latch && !this.padOlder) this.latch.press(now.x as -1 | 1);
    this.padDir = this.latch ? 0 : now.x;
    if (now.y === -1 && was.y !== -1) this.latch?.clear();
    if (s) this.onPause();
    else if (a || b || pushed) this.onPress();
  }

  /** Felt through a pad, if you are holding one that can. */
  rumble(strong: number, weak: number, ms: number): void {
    const motor = this.pad?.vibrationActuator;
    if (!motor) return;
    void motor.playEffect("dual-rumble", { startDelay: 0, duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => undefined);
  }
}
