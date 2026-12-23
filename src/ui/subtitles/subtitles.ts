/**
 * Her lines, set in the world. They arrive a word at a time beside her, one
 * after another, and give way the moment you have something better to do.
 */
import { confine, damp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Utterance, Word } from "../../story/speech.ts";
import { utter } from "../../story/speech.ts";
import { node, standAt } from "../dom.ts";

interface Waiting {
  text: string;
  /** Seconds after the one before has gone. */
  wait: number;
}
interface Spoken {
  el: HTMLElement;
  words: HTMLElement[];
  u: Utterance;
  t: number;
  /** Seconds it is left up after its last word. */
  stay: number;
  /** Its size, in pixels, and which side of the shaft it stands, if it is not in it. */
  w: number;
  h: number;
  side: number;
}

/** Where she and everything else is this frame. Heights and places are fractions of the window, unless they say pixels. */
export interface Staging {
  her: Point;
  /** The end of her spool and the tips of her palps: between them is her, and nobody writes on her. */
  above: number;
  below: number;
  /** For the last conversation: under where she hangs, whatever the window. */
  ending: number | null;
  /** How much of the window's top is taken, where the gold word is, and where the brickwork ends, in pixels. */
  top: number;
  word: number | null;
  wall: number;
}

/** Clear space round a line, and the least room beside the shaft that is worth standing in. In pixels. */
const GAP = 16;
const ROOM = 190;
/** Wide enough for a line to stand beside her, in the rooms. */
const roomy = (wall: number): boolean => innerWidth > innerHeight * 1.3 && wall - GAP * 2 > ROOM;

export class Subtitles {
  /** Sounds a line as it starts, and stops it if it is cut off. */
  onSpeak: (u: Utterance) => void = () => undefined;
  onHush: () => void = () => undefined;
  private readonly box: HTMLElement;
  private queue: Waiting[] = [];
  private now: Spoken | null = null;
  private gap = 0;
  /** Where the line is drawn, in pixels. */
  private place: Point | null = null;

  constructor(box: HTMLElement) {
    this.box = box;
    // Fetched before she needs it: a line measured in another hand would be set in the wrong place.
    void document.fonts.load("italic 400 30px 'IM Fell English'");
  }

  get speaking(): boolean {
    return this.now !== null || this.queue.length > 0;
  }

  /** Lines to come, each `wait` seconds after the one before has gone. */
  say(lines: readonly string[], first = 0, wait = 0.35): void {
    this.queue.push(...lines.map((text, i) => ({ text, wait: i ? wait : first })));
    if (!this.now) this.gap = this.queue[0]?.wait ?? 0;
  }

  /** Stops her where she is. A line that is nearly out is allowed to be. */
  hush(soft = true): void {
    this.queue = [];
    const n = this.now;
    if (!n) return;
    if (soft && n.t > n.u.dur) {
      n.stay = Math.min(n.stay, 0.5);
      return;
    }
    this.onHush();
    this.drop();
  }

  /** You have set off. She finishes what she is saying, or says the first of it, and leaves it there. */
  trail(): void {
    this.queue.length = this.now ? 0 : Math.min(1, this.queue.length);
    this.gap = Math.min(this.gap, 0.35);
  }

  /** Everything goes at once: a new start. */
  clear(): void {
    this.hush(false);
    this.place = null;
    this.box.classList.remove("end");
  }
  /** Set for the last conversation. */
  setForEnding(): void {
    this.box.classList.add("end");
  }

  update(dt: number, staging: Staging): void {
    if (!this.now) {
      const next = this.queue[0];
      if (!next || (this.gap -= dt) > 0) return;
      this.queue.shift();
      this.start(next.text, staging);
    }
    const n = this.now;
    if (!n) return;
    n.t += dt;
    n.words.forEach((s, i) => {
      if (n.t >= (n.u.words[i] as Word).at) s.classList.add("on");
    });
    if (n.t > n.u.dur + n.stay) this.drop();
    this.follow(n, dt, staging);
  }

  /** In the rooms beside her if there is width for it. Otherwise over her or under her, wherever there is height. */
  private follow(n: Spoken, dt: number, stage: Staging): void {
    const W = innerWidth;
    const H = innerHeight;
    const { her, top, word, wall, ending } = stage;
    let x = confine(her.x * W, n.w / 2 + GAP, W - n.w / 2 - GAP);
    let y: number;
    if (ending !== null) y = ending * H;
    else if (n.side) {
      x = n.side < 0 ? wall - GAP - n.w / 2 : W - wall + GAP + n.w / 2;
      y = her.y * H;
    } else y = stage.above * H - n.h - 6 > top ? stage.above * H - n.h / 2 - 6 : stage.below * H + n.h / 2 + 6;
    y = confine(y, top + n.h / 2, H - n.h / 2 - 24);
    // Whatever she is saying, what your hands need to know comes first.
    const room = n.h / 2 + 30;
    if (word !== null && !n.side && Math.abs(y - word) < room) y = word - room < top + n.h / 2 ? word + room : word - room;
    this.place ??= { x, y };
    // She moves faster than anyone can read, so it only drifts after her, unless she is about to walk through it.
    const k = damp(1.8 + Math.min(5, Math.abs(y - this.place.y) / 40), dt);
    this.place.x += (x - this.place.x) * k;
    this.place.y += (y - this.place.y) * k;
    standAt(n.el, this.place.x, this.place.y);
  }

  private start(text: string, { her, wall, ending }: Staging): void {
    const el = node("p", "hers");
    // On the side that has the room when she begins. When she is in the middle, that is the left: the signs hang on the right.
    const side = ending === null && roomy(wall) ? (her.x < 0.48 ? 1 : -1) : 0;
    if (side) {
      el.classList.add(side < 0 ? "left" : "right");
      el.style.maxWidth = `${Math.round(wall - GAP * 2)}px`;
    }
    this.box.append(el);
    // The whole line is there for a screen reader; only its look arrives by the word. Each sentence has a line of its own.
    const u = utter(text);
    let phrase: HTMLElement | null = null;
    const words = u.words.map((w, i) => {
      const s = node("span", "said", w.text);
      s.style.setProperty("--n", String(i));
      if (phrase) phrase.append(" ");
      else el.append((phrase = node("span", "phrase")), " ");
      phrase.append(s);
      if (/[.?!]$/.test(w.text)) phrase = null;
      return s;
    });
    this.now = { el, words, u, t: 0, stay: 0.9 + text.length * 0.022, w: el.offsetWidth, h: el.offsetHeight, side };
    this.place = null;
    this.onSpeak(u);
  }

  private drop(): void {
    const n = this.now;
    if (!n) return;
    this.now = null;
    n.el.classList.add("gone");
    setTimeout(() => n.el.remove(), 700);
    this.gap = this.queue[0]?.wait ?? 0;
  }
}
