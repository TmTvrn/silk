/**
 * Her lines, set in the world. They arrive a word at a time beside her, one
 * after another, and give way the moment you have something better to do.
 */
import { confine, damp } from "../../shared/math.ts";
import type { Point } from "../../shared/point.ts";
import type { Utterance, Word } from "../../story/speech.ts";
import { utter } from "../../story/speech.ts";
import { node, standAt } from "../dom.ts";
import { edge } from "../edge.ts";
import { rem, wide } from "../window.ts";

interface Waiting {
  text: string;
  /** The one of its kind that must be heard: what she says later leans on it. */
  first: boolean;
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
  /** In a narrow window: whether it is over her. Once it is under her it stays there, or it would have to pass through her. */
  over: boolean;
}

/** Where she and everything else is this frame. Heights and places are fractions of the window, unless they say pixels. */
export interface Staging {
  her: Point;
  /** The end of her spool and the tips of her palps: between them is her, and nobody writes on her. */
  above: number;
  below: number;
  /** For the last conversation: under where she hangs, whatever the window. */
  ending: number | null;
  /** How much of the window's top is taken by the strands, where the gold word is, and where the brickwork ends, in pixels. */
  top: number;
  word: number | null;
  wall: number;
  /** How far across it whoever is with you reaches, under the strands, in pixels. */
  kin: number;
  /** Where you are. */
  you: Point;
}

/** Clear space round a line, in rems: between it and her, or the brickwork; and between it and you, or what your hands need to know. */
const GAP = 1;
const APART = 2.7;
/** Whoever is with you hangs under the strands for a moment, this deep, in rems. */
export const KIN = 3;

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
  /** In the middle of a line, and not only about to say one, or done and leaving it up. */
  get talking(): boolean {
    return this.now !== null && this.now.t < this.now.u.dur;
  }

  /** Lines to come, each `wait` seconds after the one before has gone. */
  say(lines: readonly string[], first = 0, wait = 0.35): void {
    this.queue.push(...lines.map((text, i) => ({ text, first: i === 0, wait: i ? wait : first })));
    if (!this.now) this.gap = this.queue[0]?.wait ?? 0;
  }

  /** One thing more, if you are still there when she gets to it. */
  add(text: string, wait: number): void {
    this.queue.push({ text, first: false, wait });
    if (!this.now && this.queue.length === 1) this.gap = wait;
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

  /** You have set off. She finishes what she is saying and leaves it there; but if she had not begun on this landing, she says the first of that too, and does not wait about in between. */
  trail(): void {
    const next = this.queue.filter((l) => l.first);
    if (next.length && !this.talking) this.hush();
    this.queue = next;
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
    const { her, top, word, wall, ending, you } = stage;
    const { left, right, bottom } = edge();
    const gap = rem(GAP);
    let x = her.x * W;
    let y: number;
    if (ending !== null) {
      // Under her as she hangs there; at her side if the window is not tall enough for both.
      y = wide() ? her.y * H : ending * H;
      if (wide()) x += (stage.below - her.y) * H + n.w / 2;
    } else if (n.side) {
      x = n.side < 0 ? wall - gap - n.w / 2 : W - wall + gap + n.w / 2;
      y = her.y * H;
    } else {
      const over = stage.above * H - gap - n.h / 2;
      const under = stage.below * H + gap + n.h / 2;
      // It may have begun as she was on her way somewhere, and she may not leave it room.
      n.over &&= over - n.h / 2 > top - gap;
      // They have only a moment up there. She stands clear of them, or under herself.
      if (n.over && stage.kin > 0 && over - n.h / 2 < top + rem(KIN)) {
        x = Math.max(x, stage.kin + gap / 2 + n.w / 2);
        n.over = x + n.w / 2 < W - right;
        if (!n.over) x = her.x * W;
      }
      y = n.over ? over : Math.max(top + rem(KIN) + n.h / 2, under);
      // Whatever she is saying, what your hands need to know comes first, and nobody writes on you either. She goes on past it, not back up over herself.
      const room = n.h / 2 + rem(APART);
      const taken = word === null ? [] : [word];
      if (Math.abs(you.x * W - x) < n.w / 2 + gap) taken.push(you.y * H);
      const [first, last] = [Math.min(...taken), Math.max(...taken)];
      if (y > first - room && y < last + room) y = last + room < H - bottom - n.h / 2 ? last + room : first - room;
    }
    x = confine(x, left + n.w / 2, W - right - n.w / 2);
    y = confine(y, top + n.h / 2, H - bottom - n.h / 2);
    this.place ??= { x, y };
    // She moves faster than anyone can read, so it only drifts after her, unless she is about to walk through it.
    const k = damp(1.8 + Math.min(5, Math.abs(y - this.place.y) / 40), dt);
    this.place.x += (x - this.place.x) * k;
    this.place.y += (y - this.place.y) * k;
    standAt(n.el, this.place.x, this.place.y);
  }

  private start(text: string, { her, above, top, wall, ending }: Staging): void {
    const el = node("p", "hers");
    // On the side that has the room when she begins. When she is in the middle, that is the left: the signs hang on the right.
    const side = ending === null && wide() ? (her.x < 0.48 ? 1 : -1) : 0;
    if (side) {
      el.classList.add(side < 0 ? "left" : "right");
      el.style.maxWidth = `${Math.round(wall - rem(GAP) - (side < 0 ? edge().left : edge().right))}px`;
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
    const [w, h] = [el.offsetWidth, el.offsetHeight];
    this.now = { el, words, u, t: 0, stay: 0.9 + text.length * 0.022, w, h, side, over: above * innerHeight - rem(GAP) - h > top };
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
