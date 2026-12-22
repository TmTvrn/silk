/** Two directions, however you hold them: keys, either half of the screen, or a pad. */
import type { Dir } from "./sim/types.ts";

const KEYS: Record<string, -1 | 1> = {
  ArrowLeft: -1, KeyA: -1, KeyQ: -1, ArrowRight: 1, KeyD: 1
};

export class Input {
  touch = matchMedia("(pointer: coarse)").matches;
  /** Any deliberate press; used to dismiss cards and unlock sound. */
  onPress: () => void = () => undefined;
  onPause: () => void = () => undefined;
  onMute: () => void = () => undefined;
  private held: { id: string; dir: -1 | 1 }[] = [];
  private padDir: Dir = 0;

  constructor(surface: HTMLElement) {
    addEventListener("keydown", (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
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
        // Leave the footer links and buttons usable from the keyboard.
        if (e.target instanceof HTMLElement && e.target.closest("a,button")) return;
        e.preventDefault();
        this.onPress();
      }
    });
    addEventListener("keyup", (e) => this.lift(e.code));
    addEventListener("blur", () => this.clear());
    surface.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.touch = e.pointerType !== "mouse";
      this.press(`p${e.pointerId}`, e.clientX < innerWidth / 2 ? -1 : 1);
      this.onPress();
    });
    surface.addEventListener("pointermove", (e) => {
      const h = this.held.find((p) => p.id === `p${e.pointerId}`);
      const dir = e.clientX < innerWidth / 2 ? -1 : 1;
      if (h && h.dir !== dir) this.press(h.id, dir);
    });
    for (const n of ["pointerup", "pointercancel"] as const) addEventListener(n, (e) => this.lift(`p${e.pointerId}`));
    surface.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  private press(id: string, dir: -1 | 1): void {
    this.lift(id);
    this.held.push({ id, dir });
  }
  private lift(id: string): void {
    this.held = this.held.filter((h) => h.id !== id);
  }
  clear(): void {
    this.held = [];
  }

  /** The most recent press wins, so you can roll from one side to the other. */
  get dir(): Dir {
    return this.held[this.held.length - 1]?.dir ?? this.padDir;
  }

  poll(): void {
    let dir: Dir = 0;
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad) continue;
      const x = pad.axes[0] ?? 0;
      if (x < -0.4 || pad.buttons[14]?.pressed) dir = -1;
      else if (x > 0.4 || pad.buttons[15]?.pressed) dir = 1;
    }
    if (dir !== 0 && this.padDir === 0) this.onPress();
    this.padDir = dir;
  }
}
