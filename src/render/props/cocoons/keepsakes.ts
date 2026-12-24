/** What each of them still has on. Small, dull, and never in the way of the face. */
import { vary } from "../../../shared/math.ts";
import type { Rgb } from "../../engine/colour.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import { BONE, INK, PALE, WET } from "../../palette.ts";
import type { Frame } from "../frame.ts";
import type { Keepsake } from "./guests.ts";
import type { Sleeper } from "./sleeper.ts";

const SIDES = [-1, 1] as const;
const BRASS: Rgb = [0.34, 0.25, 0.13];
const WINE: Rgb = [0.24, 0.09, 0.1];
const CARD: Rgb = [0.56, 0.5, 0.42];
const PAPER: Rgb = [0.72, 0.67, 0.6];
const LEAF: Rgb = [0.13, 0.2, 0.1];
const SMOKE: Rgb = [0.3, 0.28, 0.28];

type Draw = (s: ShapeBatch, at: Frame, m: Sleeper) => void;

/** A thing on a string from (u, v), always a little behind. Leaves its end in `end`. */
const end = { u: 0, v: 0 };
function dangle(s: ShapeBatch, at: Frame, m: Sleeper, u: number, v: number, l: number): void {
  const a = -m.swing.at * 0.8 - m.swing.speed * 0.12 + Math.sin(m.clock * 2.6 + m.id) * 0.06;
  end.u = u + Math.sin(a) * l;
  end.v = v - Math.cos(a) * l;
  at.line(s, u, v, end.u, end.v, 0.018, 0.018, BONE, 0.7);
}

/** The part of it that is only breath, water or light, and is drawn over the modelled ones as well. */
export const OVER: Readonly<Partial<Record<Keepsake, Draw>>> = {
  bubble(s, at, m) {
    if (m.wake > 0.6) return;
    const k = 0.5 + 0.5 * Math.sin(m.clock * 1.5);
    const r = 0.05 + 0.13 * k * k;
    at.ball(s, 0.1 + r * 0.7, 0.14 + r * 0.3, r, WET, 1.2, 1.4, 0.05, 0.3);
    at.ball(s, 0.07 + r * 0.5, 0.17 + r * 0.7, r * 0.18, PALE, 0, 0, 0.8);
  },
  smoke(s, at, m) {
    for (let i = 0; i < 4; i++) {
      const k = (m.clock * 0.35 + i / 4) % 1;
      s.glow(at.X(0, -1) + Math.sin(k * 7 + i) * 0.14 + 0.36 * k, at.Y(0, -1) + k * 2, 0.14 + 0.3 * k, SMOKE, 0.2 * Math.sin(k * Math.PI));
    }
  },
  rain(s, at, m) {
    // One gathers at the end, and goes.
    const k = (m.clock * 0.45) % 1;
    if (k < 0.7) at.ball(s, 0, -1.2, 0.055 * (k / 0.7), WET, 1, 1.6, 0.15);
    else at.limb(s, 0, -1.2 - (k - 0.7) * (k - 0.7) * 30, 0, -1.1 - (k - 0.7) * (k - 0.7) * 26, 0.045, 0.01, WET, 1, 1.6, 0.15, 1 - (k - 0.7) * 3);
  },
  split(s, at, m) {
    s.glow(at.X(0, -0.7), at.Y(0, -0.7), 0.5, [1, 0.72, 0.4], 0.3 + 0.06 * Math.sin(m.clock * 1.5));
  }
};

export const KEEPSAKES: Readonly<Partial<Record<Keepsake, Draw>>> = {
  key(s, at, m) {
    dangle(s, at, m, 0.42, -0.2, 0.42);
    const { u, v } = end;
    s.ring(at.X(u, v - 0.07), at.Y(u, v - 0.07), 0.065, 0.02, BRASS, 1.1);
    at.limb(s, u, v - 0.13, u, v - 0.36, 0.026, 0.024, BRASS, 1, 0.8);
    for (const d of [0.27, 0.34]) at.line(s, u, v - d, u + 0.08, v - d, 0.022, 0.018, BRASS, 1);
  },
  tassel(s, at, m) {
    // Tied back, like the ones in the lobby.
    at.limb(s, -0.5, -0.3, 0.5, -0.38, 0.06, 0.06, WINE, 0.6, 0.3);
    dangle(s, at, m, 0.46, -0.36, 0.2);
    for (let i = -1; i <= 1; i++) at.limb(s, end.u + i * 0.03, end.v, end.u + i * 0.06, end.v - 0.26, 0.04, 0.03, WINE, 0.4, 0);
  },
  napkin(s, at) {
    at.limb(s, -0.2, 0.02, 0, -0.34, 0.1, 0.05, PAPER, 0.5, 0);
    at.limb(s, 0.2, 0.02, 0, -0.34, 0.1, 0.05, PAPER, 0.5, 0);
    at.limb(s, 0, 0, 0, -0.3, 0.12, 0.06, PAPER, 0.4, 0);
  },
  peg(s, at) {
    for (const o of SIDES) at.limb(s, o * 0.05, 1.16, o * 0.035, 0.78, 0.04, 0.05, [0.3, 0.22, 0.14], 0.8, 0.2);
    at.line(s, -0.09, 0.98, 0.09, 0.98, 0.02, 0.02, [0.3, 0.3, 0.32], 1);
  },
  bubble: (s, at, m) => OVER.bubble?.(s, at, m),
  scarf(s, at, m) {
    for (let i = 0; i < 2; i++) at.limb(s, -0.46, -0.08 - i * 0.14, 0.46, -0.12 - i * 0.14, 0.1, 0.1, i ? [0.25, 0.3, 0.38] : [0.32, 0.38, 0.47], 0.6, 0);
    dangle(s, at, m, -0.4, -0.26, 0.12);
    at.limb(s, end.u, end.v + 0.06, end.u - 0.03, end.v - 0.34, 0.09, 0.11, [0.32, 0.38, 0.47], 0.6, 0);
  },
  smoke(s, at, m) {
    at.limb(s, 0.02, -0.88, 0.03, -1.12, 0.26, 0.14, [0.05, 0.034, 0.028], 0.6, 0);
    OVER.smoke?.(s, at, m);
  },
  ticket(s, at, m) {
    dangle(s, at, m, -0.4, -0.24, 0.24);
    drawCard(s, at, end.u, end.v - 0.17, 0.13, 0.17);
  },
  frill(s, at, m) {
    // The paper frill they put on a cutlet.
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.34 + m.swing.at * 0.4;
      at.limb(s, i * 0.045, -0.98, Math.sin(a) * 0.36, -1.02 - Math.cos(a) * 0.26, 0.06, 0.05, PAPER, 0.5, 0, 0.04);
    }
  },
  bow(s, at) {
    for (const o of SIDES) at.limb(s, 0, -0.2, o * 0.24, -0.2 + 0.02 * o, 0.045, 0.11, WINE, 0.8, 0.5);
    at.ball(s, 0, -0.2, 0.06, WINE, 0.8, 0.5);
  },
  feet(s, at, m) {
    // All sixteen.
    for (let i = 0; i < 16; i++) {
      const o = i % 2 ? 1 : -1;
      const v = -0.16 - Math.floor(i / 2) * 0.115;
      const w = 0.6 * Math.sqrt(Math.max(0.1, 1 - Math.pow((v + 0.16) / 1.02, 2)));
      const wag = Math.sin(m.clock * 2.4 - Math.floor(i / 2) * 0.8 + (o > 0 ? 1.4 : 0)) * 0.035;
      at.limb(s, o * w * 0.94, v, o * (w + 0.1), v - 0.05 + wag, 0.05, 0.045, [0.8, 0.7, 0.57], 0.7, 0.1);
    }
  },
  leaf(s, at) {
    at.limb(s, 0.1, -0.62, 0.4, -0.36, 0.03, 0.13, LEAF, 0.7, 0.3);
    at.limb(s, 0.4, -0.36, 0.62, -0.14, 0.13, 0.015, LEAF, 0.7, 0.3);
    at.line(s, 0.06, -0.66, 0.58, -0.18, 0.012, 0.01, [0.3, 0.38, 0.22], 0.9);
  },
  rain(s, at, m) {
    for (let i = 0; i < 4; i++) {
      const u = (vary(m.id, 40 + i) - 0.5) * 0.8;
      const v = -0.2 - vary(m.id, 50 + i) * 0.6;
      at.ball(s, u, v, 0.04, WET, 1, 1.6, 0.1, 0.8);
    }
    OVER.rain?.(s, at, m);
  },
  twin(s, at, m) {
    // The little one, tied on beside it.
    const u = 0.82;
    const v = -0.36 + Math.sin(m.clock * 1.1) * 0.02;
    const a = Math.sin(m.clock * 2.1) * 0.012;
    at.line(s, 0.44, 0.1, u, v + 0.3, 0.02, 0.02, BONE, 0.8);
    s.wound(at.X(u, v + 0.12), at.Y(u, v + 0.12), at.X(u + a, v - 0.26), at.Y(u + a, v - 0.26), 0.21 + a, 0.09, [0.66, 0.58, 0.47], 0.7, 1.3, 0.16, 13);
    at.ball(s, u, v + 0.12, 0.13, [0.1, 0.066, 0.05], 0.2, 0);
    at.ball(s, u, v + 0.11, 0.1, [0.88, 0.79, 0.66], 0.4, 0, 0.12);
    for (const o of SIDES) at.line(s, u + o * 0.042 - 0.02, v + 0.115, u + o * 0.042 + 0.02, v + 0.115, 0.011, 0.011, INK, 1);
  },
  loose(s, at, m) {
    // The end of it, going somewhere.
    let pu = 0.1;
    let pv = -1.1;
    for (let i = 1; i <= 7; i++) {
      const nu = 0.1 + Math.sin(i * 1.25 + m.clock * 0.9) * (0.3 - i * 0.03) - m.swing.speed * 0.03 * i;
      const nv = -1.1 - i * 0.17;
      at.line(s, pu, pv, nu, nv, 0.026, 0.024, BONE, 0.85 * (1 - i / 9));
      pu = nu;
      pv = nv;
    }
  },
  stitches(s, at) {
    for (let i = 0; i < 9; i++) {
      const u = -0.44 + i * 0.11;
      at.line(s, u, -0.38 + (i % 2) * 0.09, u + 0.11, -0.38 + ((i + 1) % 2) * 0.09, 0.018, 0.018, [0.2, 0.12, 0.09], 0.9);
    }
    at.line(s, -0.48, -0.44, 0.48, -0.44, 0.014, 0.014, [0.2, 0.12, 0.09], 0.8);
  },
  needle(s, at) {
    at.limb(s, -0.72, -0.2, 0.7, -0.66, 0.022, 0.008, [0.5, 0.51, 0.55], 1.4, 1.4);
    at.ball(s, -0.74, -0.19, 0.05, BONE, 0.9, 0.5);
  },
  feather(s, at, m) {
    const a = 0.7 + Math.sin(m.clock * 1.7) * 0.06 - m.swing.speed * 0.1;
    const tu = -0.3 - Math.cos(a) * 0.62;
    const tv = -0.3 + Math.sin(a) * 0.62;
    at.line(s, -0.3, -0.3, tu, tv, 0.014, 0.01, PALE, 0.8);
    for (let i = 1; i <= 5; i++) {
      const k = i / 5.5;
      const l = 0.16 * Math.sin(k * 2.6);
      for (const o of SIDES) at.line(s, -0.3 + (tu + 0.3) * k, -0.3 + (tv + 0.3) * k, -0.3 + (tu + 0.3) * k - Math.cos(a + o * 0.7) * l, -0.3 + (tv + 0.3) * k + Math.sin(a + o * 0.7) * l, 0.022, 0.01, PALE, 0.55);
    }
  },
  split(s, at, m) {
    // It had begun to come undone by itself.
    OVER.split?.(s, at, m);
    at.limb(s, 0.02, -0.4, -0.02, -1, 0.02, 0.055, PALE, 0, 0, 0.7);
  }
};

function drawCard(s: ShapeBatch, at: Frame, u: number, v: number, w: number, h: number): void {
  at.limb(s, u, v + h * 0.5, u, v - h * 0.5, w, w, CARD, 0.6, 0);
  for (let i = 0; i < 3; i++) at.line(s, u - w * 0.6, v + 0.07 - i * 0.07, u + w * (0.6 - i * 0.2), v + 0.07 - i * 0.07, 0.012, 0.012, INK, 0.7);
}
